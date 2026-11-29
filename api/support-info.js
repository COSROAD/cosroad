// COSROAD — 정부 지원사업 공고 조회 프록시 (기업마당 + 정부24 보조금24)
//
// ── 공식 명세 대조 (검증 3원칙 A) ───────────────────────────────────────────
// [1] 기업마당 지원사업정보 API
//     명세: https://www.bizinfo.go.kr/apiDetail.do?id=bizinfoApi   (2025.10.22 수정본)
//     요청 URL : https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do   호출방식 GET
//     요청 파라미터(명세 표 그대로):
//       crtfcKey(서비스키, 필수) · dataType(rss|json) · searchCnt(조회건수)
//       searchLclasId(분야) · hashtags(해시태그) · pageUnit · pageIndex
//     ※ crtfcKey 는 "기업마당에서 발급받은 서비스 인증키" — 공공데이터포털 키와 별개.
//        그래서 env 를 BIZINFO_KEY 로 분리한다.
//     응답 item 필드(명세 표 그대로):
//       title(공고명) · link(공고URL) · seq(공고ID) · author(소관기관명)
//       excInsttNm(수행기관명) · description(사업개요내용) · lcategory(지원분야대분류)
//       pubDate(등록일자) · reqstDt(신청기간 "20220727 ~ 20220930") · trgetNm(지원대상)
//       inqireCo(조회수) · hashTags · totCnt · pblancNm(공고명)
//     RSS(XML) 예시에만 나오는 동의 필드: pblancUrl · pblancId · jrsdInsttNm ·
//       pldirSportRealmLclasCodeNm · reqstBeginEndDe · bsnsSumryCn (JSON 예시에도 이어짐)
//     응답 봉투(명세의 JSON 예시): { "jsonArray": { ..., "item":[ {...} ] } }
//       → 실제 배포본이 { "jsonArray":[ ... ] } 평면 배열로 오는 사례가 있어 두 형태 모두 수용.
//
// [2] 행정안전부_대한민국 공공서비스(혜택) 정보 (정부24 / 보조금24)
//     데이터 페이지: https://www.data.go.kr/data/15113968/openapi.do
//       → '활용명세(상세기능)' 탭과 참고문서 내려받기는 로그인해야 열린다(비로그인 404).
//     공개된 공식 기계판독 명세(로그인 불필요):
//       https://infuser.odcloud.kr/oas/docs?namespace=gov24/v1  → serviceDetail 전체 명세
//       https://infuser.odcloud.kr/oas/docs?namespace=gov24/v3  → 봉투·인증만 있고 paths 비어 있음
//     host/basePath : api.odcloud.kr / /api      (v1·v3 OAS 동일)
//     인증          : serviceKey(query) 또는 Authorization(header)  (v1·v3 OAS 동일)
//     요청 파라미터 : page · perPage · returnType · cond[SVC_ID::EQ]
//     응답 봉투     : { page, perPage, totalCount, currentCount, matchCount, data:[...] }
//     serviceDetail 응답 필드(v1 OAS 그대로):
//       SVC_ID · 지원유형 · 서비스명 · 서비스목적 · 신청기한 · 지원대상 · 선정기준
//       지원내용 · 신청방법 · 구비서류 · 접수기관명 · 문의처전화번호
//       온라인신청사이트URL · 수정일시 · 소관기관명 · 행정규칙 · 자치법규 · 법령
//     버전: 공지 NOTICE_0000000002221(2021) = v1 의 serviceList/serviceDetail/supportConditions,
//           공지 NOTICE_0000000004156(2025.06.13) = v3/serviceDetail 에 구비서류 2개 추가.
//       → v3 를 먼저 호출하고 실패하면 v1 로 재시도한다. 필드는 아래 확인된 이름으로만 읽는다.
//
//     ★ v3 실응답 필드 20개 (2026-08 Vercel 로그로 실제 확인 — 로그인 없이는 명세를
//       볼 수 없어 미확인으로 남겨뒀던 항목. 이제 확정):
//         공무원확인구비서류 · 구비서류 · 문의처 · 법령 · 본인확인필요구비서류 ·
//         서비스ID · 서비스명 · 서비스목적 · 선정기준 · 소관기관명 · 수정일시 ·
//         신청기한 · 신청방법 · 온라인신청사이트URL · 자치법규 · 접수기관명 ·
//         지원내용 · 지원대상 · 지원유형 · 행정규칙
//     v1 OAS 대비 차이:
//       · SVC_ID 없음 → v3 의 식별자는 서비스ID (v195에서 id가 전부 'g24_'로 뭉친 원인)
//       · 문의처전화번호 → 문의처 로 이름이 바뀜 (이 코드는 쓰지 않음)
//       · 구비서류 2종(공무원확인·본인확인필요) 추가 — 공지 내용과 일치
//     이 코드가 읽는 서비스명·소관기관명·접수기관명·신청기한·지원유형·지원대상·
//     온라인신청사이트URL 은 위 목록에 모두 있어 그대로 유효.
//
// ── [3] 「지역을 따로 주는 칸이 있나」 공식 문서 대조 (코스로드51 · 검증 원칙 A) ──────
//     기업마당 (위 [1] 과 같은 명세 페이지, 2026-11-06 다시 받아 확인)
//       · 요청 파라미터: crtfcKey · dataType · searchCnt · searchLclasId · **hashtags** ·
//         pageUnit · pageIndex  → **지역 전용 파라미터는 없다.** 지역은 `hashtags` 로만 준다.
//         해시태그 코드표 = 분야 8개(금융·기술·인력·수출·내수·창업·경영·기타) +
//         **지역 16개**(서울·부산·대구·인천·**전남광주**·대전·울산·세종·경기·강원·충북·충남·
//         전북·경북·경남·제주)  ← `전남광주` 가 **한 이름**이다(전남+광주 묶음).
//       · 응답 item: title·link·seq·author·excInsttNm·description·lcategory·pubDate·reqstDt·
//         trgetNm·inqireCo·flpthNm·fileNm·printFlpthNm·printFileNm·**hashTags**·totCnt·
//         pblancNm·pblancUrl·pblancId·jrsdInsttNm·bsnsSumryCn·reqstMthPapersCn·refrncNm·
//         rceptEngnHmpgUrl·pldirSportRealmLclasCodeNm·creatPnttm·reqstBeginEndDe
//         → **지역명·지자체 전용 칸은 없다.** 지역은 `hashTags` 안에 섞여 온다
//           (명세 예시 `"2022,금융,충북,대전,중소벤처기업부"`). 그래서 이 코드는 `hashTags` 를
//           **`tags` 로 따로 담아** 지역 판정의 네 번째 신호로 쓴다(v281-1).
//     정부24/보조금24 (위 [2] 의 공식 OAS, 같은 날 다시 확인)
//       · serviceDetail 응답 18칸(SVC_ID·지원유형·서비스명·서비스목적·신청기한·지원대상·
//         선정기준·지원내용·신청방법·구비서류·접수기관명·문의처전화번호·온라인신청사이트URL·
//         수정일시·소관기관명·행정규칙·자치법규·법령) → **지역 칸 없음** ·
//         요청 cond 도 `SVC_ID` 하나뿐이라 **지역으로 거를 수 없다.**
//       → 그래서 정부24 항목은 `tags:''` 로 두고 **제목·기관 이름**으로만 지역을 본다.
//     ※ 이 코드가 지역 판정에 쓰는 글자(regionHay) = 제목(title) + 기관(org: author·jrsdInsttNm·
//       excInsttNm / 소관기관명·접수기관명) + 분야(field: lcategory·지원유형) · 그리고 tags.
//
// 키는 Vercel 환경변수에만 둔다: DATA_GO_KR_KEY (정부24) / BIZINFO_KEY (기업마당)
// ────────────────────────────────────────────────────────────────────────────

/* ★ v325(78-E): 사용 횟수 제한 한 벌 (lib/rate-limit.js · 78-B 결함 6) */
import { rlGuard } from '../lib/rate-limit.js';

/* 업종별 키워드 — 제목 + 분야 + 기관 문자열을 대상으로 서버에서 필터 */
const BIZ_KEYWORDS = {
  academy:   ['교육', '학원', '교습', '돌봄', '아동', '청소년', '통학'],
  public:    ['요양', '복지', '돌봄', '사회서비스', '노인', '장애'],
  logistics: ['물류', '운송', '화물', '유통'],
  delivery:  ['택배', '배송', '물류', '운송']
};

/* ── 범위 넓히기 (v245, 사장님 결정 2026-10-25) ───────────────────────────────
   전에는 업종 키워드만 봐서 소상공인·경영지원·교육부 공고가 대부분 빠졌다.
   이제 네 가지 중 하나만 맞아도 통과한다:
     ① 업종 키워드  ② 업종 기관  ③ 공통 키워드  ④ 공통 기관
   기업마당 분야 대분류(경영·금융·인력)도 공통 키워드로 잡힌다.
   ★ 범위가 넓어진 만큼 50건 제한에서 업종 공고가 밀릴 수 있어,
     finalize 가 '업종 매치'를 먼저 담고 '공통만 매치'를 뒤에 담는다. */
const COMMON_KEYWORDS = [
  '소상공인', '중소기업', '자영업', '경영', '운영자금', '정책자금',
  '인건비', '고용', '디지털', '스마트', '금융', '인력'
];
/* 업종과 맞닿은 부처·청 — item.org(소관·수행·접수기관)에서 찾는다 */
const BIZ_ORGS = {
  academy:   ['교육부', '교육청'],
  public:    ['보건복지부'],
  logistics: ['국토교통부'],
  delivery:  ['국토교통부']
};
const COMMON_ORGS = ['중소벤처기업부', '소상공인시장진흥공단'];

const MAX_ITEMS = 50;

/* ── 지역 필터 (v211) ──────────────────────────────────────────────────────
   17개 시도 표. official = 정식 명칭, alias = 짧은 별칭·옛 명칭.
   ★ 동명 지명 함정: '광주'는 광주광역시와 경기 광주시가 겹친다(고성·강서구 등도 유사).
     그래서 "타 지역이므로 제외" 판정에는 official 만 쓰고, alias 는 "우리 지역이므로
     통과" 판정에만 쓴다. 제외는 확실할 때만 한다.
   ※ '강원도'·'전라북도'·'제주도' 같은 옛 명칭은 지시문대로 alias 로만 두었다 —
     타 지역 제외에는 쓰이지 않으므로 그 표기의 공고는 전국 공고처럼 통과한다. */
const SIDO_LIST = [
  { key: '서울', official: '서울특별시',     alias: ['서울', '서울시'] },
  { key: '부산', official: '부산광역시',     alias: ['부산', '부산시'] },
  { key: '대구', official: '대구광역시',     alias: ['대구', '대구시'] },
  { key: '인천', official: '인천광역시',     alias: ['인천', '인천시'] },
  { key: '광주', official: '광주광역시',     alias: ['광주', '광주시'] },
  { key: '대전', official: '대전광역시',     alias: ['대전', '대전시'] },
  { key: '울산', official: '울산광역시',     alias: ['울산', '울산시'] },
  { key: '세종', official: '세종특별자치시', alias: ['세종', '세종시'] },
  { key: '경기', official: '경기도',         alias: ['경기'] },
  { key: '강원', official: '강원특별자치도', alias: ['강원', '강원도'] },
  { key: '충북', official: '충청북도',       alias: ['충북'] },
  { key: '충남', official: '충청남도',       alias: ['충남'] },
  { key: '전북', official: '전북특별자치도', alias: ['전북', '전라북도'] },
  { key: '전남', official: '전라남도',       alias: ['전남'] },
  { key: '경북', official: '경상북도',       alias: ['경북'] },
  { key: '경남', official: '경상남도',       alias: ['경남'] },
  { key: '제주', official: '제주특별자치도', alias: ['제주', '제주도'] }
];

/* ── 짧은 이름 → 시도 키 (v281-1 · 코스로드51) ────────────────────────────
   공고 제목·해시태그는 **짧은 이름**을 쓴다(`[전남]`·`경남`·`전남광주`). v211 은 정식 명칭만
   보았기 때문에 그런 공고가 「지역 표기 없음 = 전국 공고」로 통과했다(사장님 11-06 캡처).
   ★ `전남광주` 는 **기업마당 해시태그 코드표에 실제로 있는 이름**이다(공식 명세 대조) —
     전남과 광주를 한 태그로 묶어 둔 것이라 **두 지역 모두**로 센다. */
const SHORT_TO_KEYS = {
  '서울': ['서울'], '서울시': ['서울'], '부산': ['부산'], '부산시': ['부산'],
  '대구': ['대구'], '대구시': ['대구'], '인천': ['인천'], '인천시': ['인천'],
  '광주': ['광주'], '광주시': ['광주'], '대전': ['대전'], '대전시': ['대전'],
  '울산': ['울산'], '울산시': ['울산'], '세종': ['세종'], '세종시': ['세종'],
  '경기': ['경기'], '강원': ['강원'], '강원도': ['강원'],
  '충북': ['충북'], '충남': ['충남'], '전북': ['전북'], '전라북도': ['전북'],
  '전남': ['전남'], '경북': ['경북'], '경남': ['경남'],
  '제주': ['제주'], '제주도': ['제주'],
  '전남광주': ['전남', '광주']          /* 기업마당 지역 해시태그(전남+광주 묶음) */
};
/* 낱말 단위 「제외」에 쓰는 짧은 이름 — 다른 뜻으로 자주 쓰이는 이름은 **뺀다.**
   ★ `경기` 제외: 「경기 침체」·「경기장」·「경기 활성화」가 지역과 무관하게 쓰인다.
     (머리말 `[경기]` 안에서는 쓴다 — 그 자리는 지역이 거의 확실하다)
   ※ `대전`·`세종` 은 **낱말 단위**라 「대전환」·「세종대왕」에 안 걸린다(뒤가 한글이면 낱말이 아니다). */
const WORD_NAMES = ['서울', '서울시', '부산', '부산시', '대구', '대구시', '인천', '인천시',
  '광주', '광주시', '대전', '대전시', '울산', '울산시', '세종', '세종시',
  '강원', '강원도', '충북', '충남', '전북', '전라북도', '전남', '경북', '경남',
  '제주', '제주도', '전남광주'];
/* 기관 이름에 **붙어 있는** 도 약칭 — 「(재)전남정보문화산업진흥원」·「경남테크노파크」.
   기관명에서 이 여섯 글자는 지역을 뜻하지 않는 경우를 찾기 어렵다.
   ★ 광역시 이름(대전·광주·세종·경기 등)은 **넣지 않는다** — 「대전환」류 오탐이 생긴다. */
const ORG_GLUE_NAMES = ['전남', '전북', '경남', '경북', '충남', '충북', '강원'];

const isHangul = (ch) => !!ch && /[가-힣]/.test(ch);
/* 낱말 단위로 **정확히 같은** 이름이 있나 — 한글이 붙어 있으면 낱말이 아니다.
   ★ 코스로드55: `wordKeys`·`orgGlueKeys` 가 **각자 적어 두었던** 셈을 한 함수로 모았다.
     **시군구도 이 함수를 쓴다** — 전에는 시군구만 `indexOf` 였고, 그래서 「서울특별시 강서구」가
     인천 **서구** 업체에 통과했다(「강서구」 안의 「서구」 · 실측). 세 자리가 따로 적혀 있으면
     한쪽만 고쳐져 또 어긋난다.
   frontOnly = **앞 경계만** 본다 — 기관명 약칭(「전남정보문화산업진흥원」)과
     시군구(「중구청」·「중구의」)는 뒤에 말이 붙는 것이 정상이다.
     짧은 시도 이름은 **뒤도** 봐야 한다(「대전환」·「세종대왕」을 안 잡으려고 · 코스로드51). */
function hasWord(str, name, frontOnly) {
  const s = String(str || ''), n = String(name || '');
  if (!n) return false;
  let at = s.indexOf(n);
  while (at >= 0) {
    if (!isHangul(s.charAt(at - 1)) && (frontOnly || !isHangul(s.charAt(at + n.length)))) return true;
    at = s.indexOf(n, at + 1);
  }
  return false;
}
/* 같은 키를 한 번만 담는다 */
function pushKeys(out, name) {
  const ks = SHORT_TO_KEYS[name];
  if (!ks) return;
  for (let i = 0; i < ks.length; i++) { if (out.indexOf(ks[i]) < 0) out.push(ks[i]); }
}
/* ① 기업마당 해시태그(지역 칸) — "2026,금융,충북,대전,중소벤처기업부" 꼴.
   공식 명세: 응답 hashTags · 요청 hashtags 코드표에 지역 16개가 있다. */
function tagKeys(tags) {
  const out = [];
  String(tags || '').split(/[,·/|、\s]+/).forEach(function (t) {
    const s = String(t || '').trim();
    if (s) pushKeys(out, s);
  });
  return out;
}
/* ② 제목 맨 앞 꺾쇠·괄호 머리말 — "[전남광주·제주] …" · "(경남) …" · "【부산】 …" */
function headKeys(s) {
  const m = String(s || '').match(/^\s*[[({【〔<]([^\])}】〕>]{1,40})[\])}】〕>]/);
  if (!m) return [];
  const out = [];
  m[1].split(/[,·/|、\s]+/).forEach(function (t) {
    const x = String(t || '').trim();
    if (x) pushKeys(out, x);
  });
  return out;
}
/* ③ 낱말 단위로 **정확히 같은** 짧은 이름 (앞뒤가 한글이 아니어야 한다) */
function wordKeys(s) {
  const str = String(s || '');
  const out = [];
  for (let i = 0; i < WORD_NAMES.length; i++) {
    const n = WORD_NAMES[i];
    if (hasWord(str, n)) pushKeys(out, n);          /* 코스로드55: 셈은 `hasWord` 한 벌 */
  }
  return out;
}
/* ④ 기관 이름에 붙어 있는 도 약칭 (한글 덩어리의 **맨 앞**이면 인정) */
function orgGlueKeys(org) {
  const str = String(org || '');
  const out = [];
  for (let i = 0; i < ORG_GLUE_NAMES.length; i++) {
    const n = ORG_GLUE_NAMES[i];
    if (hasWord(str, n, true)) pushKeys(out, n);     /* 코스로드55: 앞 경계만 — 같은 함수 */
  }
  return out;
}

/* 사용자가 보낸 sido 값(짧은 키 '인천' 또는 정식 명칭 '인천광역시') → 표의 항목 */
function findSido(v) {
  const s = String(v || '').trim();
  if (!s) return null;
  for (let i = 0; i < SIDO_LIST.length; i++) {
    const e = SIDO_LIST[i];
    if (s === e.key || s === e.official) return e;
  }
  for (let i = 0; i < SIDO_LIST.length; i++) {
    const e = SIDO_LIST[i];
    if (e.alias.indexOf(s) >= 0) return e;
  }
  return null;
}

/* 지역 판정 — 우리 지역 + 지역 표기 없는 전국·정부 공고만 통과.
   ── 판정 순서 (강한 신호 우선 · 코스로드55에서 **시군구를 맨 뒤로** 옮겼다) ──
     1) 우리 시도 **정식 명칭**이 있으면  → 통과 (타 시도와 공동 공고여도 우리 것)
     2) 다른 시도 **정식 명칭**이 있으면  → 제외 (확실한 타 지역)
     3) **지역 해시태그**(기업마당 지역 칸)가 있으면 → 우리 것이 있으면 통과, 없으면 제외
     4) 제목 **머리말 꺾쇠·괄호** 안에 시도 이름이 있으면 → 우리 것이 있으면 통과, 없으면 제외
     5) 우리 시도 짧은 별칭이 아무 데나 있으면 → 통과
     6) **낱말 단위**로 짧은 이름이 있으면 → 우리 것이 있으면 통과, 없으면 제외
     7) **기관 이름에 붙은** 도 약칭이 있으면 → 우리 것이 있으면 통과, 없으면 제외
     8) 우리 **시군구**가 낱말로 있으면   → 통과 (사용자가 직접 지정한 값)
     9) 아무 것도 없으면                → 통과 (전국·정부 공고로 간주)
   ★★ **시군구는 시도 신호가 아니다**(코스로드55) — 전에는 1)이 아니라 **맨 앞**에 있었고 글자만
     보아서, 인천 **중구** 업체에 「[부산] 부산광역시 **중구** …」가, 인천 **서구** 업체에
     「서울특별시 강**서구** …」가 통과했다(겹치는 구 이름 전수 **73칸** 실측).
     구·군 이름은 여러 시도에 **같은 이름으로 있다**(중구·동구·서구·남구·북구·강서구·고성군…)
     → 다른 시도 신호가 하나라도 있으면 **우리 시군구 글자가 있어도 제외**하고,
       우리 시도 신호가 **함께** 있으면(공동 공고) 통과한다(1·3·4·5·6이 그 자리다).
     ★ 8)까지 내려오면 시도 신호가 하나도 없으므로 9)로도 통과한다 — 그래도 줄을 남겨 둔
       까닭은 **정책을 코드에 그대로 적어 두기** 위해서다(이 쪽지의 번호와 코드가 같다).
   ★ 정식 명칭(1·2)을 해시태그(3)보다 **앞에** 둔 이유 — 기업마당 지역 태그 `전남광주` 는
     전남과 광주를 **묶어** 둔 이름이라, 「광주광역시 …」 공고가 전남 업체에도 통과해 버린다.
     제목·기관의 정식 명칭이 더 정확하므로 그쪽을 먼저 본다(실측으로 확인).
   ★ **확실할 때만 뺀다** — 전국·정부 공고(중소벤처기업부·교육부…)가 빠지면 안 된다.
     그래서 짧은 이름은 ⓐ 해시태그 ⓑ 머리말 ⓒ 낱말 단위 ⓓ 기관명 앞머리 **네 자리에서만**
     쓰고, 「경기」처럼 다른 뜻으로 흔한 이름은 낱말 단위에서 **뺐다**(WORD_NAMES 쪽지 참고). */
function regionPass(hay, sidoEntry, sigungu, tags, org) {
  if (!sidoEntry && !sigungu) return true;          /* 필터 미설정 — 기존과 동일 */
  const s = String(hay || '');
  const mine = sidoEntry ? sidoEntry.key : '';
  /* 1·2) 정식 명칭 — 가장 강한 신호 */
  if (sidoEntry && s.indexOf(sidoEntry.official) >= 0) return true;
  for (let i = 0; i < SIDO_LIST.length; i++) {
    const e = SIDO_LIST[i];
    if (mine && e.key === mine) continue;
    if (s.indexOf(e.official) >= 0) return false;    /* 다른 시도 정식 명칭 → 타 지역 */
  }
  /* 3) 지역 해시태그 (기업마당의 구조화된 지역 칸) */
  const tk = tagKeys(tags);
  if (tk.length) return mine ? tk.indexOf(mine) >= 0 : false;
  if (!sidoEntry) return true;                      /* 시군구만 지정 — 여기까지면 통과 */
  /* 4) 제목 머리말 */
  const hk = headKeys(s);
  if (hk.length) return hk.indexOf(mine) >= 0;
  /* 5) 우리 짧은 별칭이 아무 데나 */
  for (let i = 0; i < sidoEntry.alias.length; i++) {
    if (s.indexOf(sidoEntry.alias[i]) >= 0) return true;
  }
  /* 6) 낱말 단위 짧은 이름 */
  const wk = wordKeys(s);
  if (wk.length) return wk.indexOf(mine) >= 0;
  /* 7) 기관 이름에 붙은 도 약칭 */
  const ok = orgGlueKeys(org);
  if (ok.length) return ok.indexOf(mine) >= 0;
  /* 8) 우리 시군구 — **낱말 단위**(앞 경계)로만 본다. 자리는 **맨 뒤**다(위 쪽지 ★★) */
  if (sigungu && hasWord(s, sigungu, true)) return true;
  /* 9) 아무 시도 신호도 없다 → 전국·정부 공고로 간주 */
  return true;
}

/* 지역 판정 대상 문자열 — 공통 변환된 항목의 제목 + 기관명(소관·수행) + 분야(해시태그) */
function regionHay(it) {
  return String(it.title || '') + ' ' + String(it.org || '') + ' ' + String(it.field || '');
}

/* 오늘(한국시간) YYYY-MM-DD — Vercel 서버는 UTC라 KST로 맞춘다 */
function todayKST() {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

/* 신청기간 문자열에서 종료일 뽑기.
   기업마당 reqstDt 예: "20220727 ~ 20220930"
   정부24 신청기한 예: "2024-01-01 ~ 2024-12-31" / "접수기관별 상이" / "예산 소진시 마감"
   → 문자열 안의 날짜 토큰을 모두 찾아 마지막 것을 종료일로 본다. 없거나 실제 날짜가
     아니면 '' (지시문: 파싱 실패 시 목록에는 표시). */
function parseEndDate(text) {
  const s = String(text || '');
  if (!s) return '';
  const found = [];
  const re = /(\d{4})[.\-/]?\s?(\d{2})[.\-/]?\s?(\d{2})/g;
  let m;
  while ((m = re.exec(s))) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1900 || y > 2999 || mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    /* 실제 존재하는 날짜인지 확인 (2월 30일 같은 값 배제) */
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) continue;
    found.push(y + '-' + m[2] + '-' + m[3]);
  }
  return found.length ? found[found.length - 1] : '';
}

function hasAny(hay, list) {
  for (let i = 0; i < list.length; i++) { if (hay.indexOf(list[i]) >= 0) return true; }
  return false;
}

/* 업종 키워드 / 검색어 필터 (v245)
   검사 대상 = 제목 + 분야 + 기관(item.org).
   반환: 0 = 제외 / 2 = 업종 매치(업종 키워드·업종 기관) / 1 = 공통만 매치.
   ★ 검색어(q)가 있을 때 동작은 **종전 그대로** — 제목+분야에서 q 만 찾는다(기관은 안 본다). */
function matchFilter(item, biz, q) {
  const titleField = (String(item.title || '') + ' ' + String(item.field || ''));
  if (q) return titleField.indexOf(q) >= 0 ? 2 : 0;
  const hay = titleField + ' ' + String(item.org || '');
  const keys = BIZ_KEYWORDS[biz];
  if (!keys) return 2;                                   /* 업종 지정이 없으면 전부 통과(종전과 같음) */
  if (hasAny(hay, keys)) return 2;                       /* ① 업종 키워드 */
  const orgs = BIZ_ORGS[biz] || [];
  if (hasAny(String(item.org || ''), orgs)) return 2;    /* ② 업종 기관 */
  if (hasAny(hay, COMMON_KEYWORDS)) return 1;            /* ③ 공통 키워드 */
  if (hasAny(String(item.org || ''), COMMON_ORGS)) return 1; /* ④ 공통 기관 */
  return 0;
}

/* 공통 마무리: 키워드 필터 → 마감 지난 공고 제외 → 지역 필터 → 50건 제한.
   ★ 50건 제한은 반드시 지역 필터 '뒤'에 온다 — 앞에 두면 타 지역 공고가 50칸을
     채워 우리 지역 공고가 잘려나간다.
   ★ v245: 범위를 넓히면서 공통 공고가 50칸을 채워 업종 공고가 밀리는 일이 생긴다 →
     업종 매치를 먼저 담고 공통만 매치를 뒤에 담은 뒤 50건으로 자른다.
     (마감·지역 필터 위치는 그대로 — 50건 제한 앞이다) */
function finalize(items, biz, q, region) {
  const today = todayKST();
  const sidoEntry = region ? findSido(region.sido) : null;
  const sigungu = region ? String(region.sigungu || '').trim() : '';
  const bizHit = [];      /* 업종 키워드·업종 기관 */
  const commonHit = [];   /* 공통만 */
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || !it.title) continue;
    const m = matchFilter(it, biz, q);
    if (!m) continue;
    if (it.endDate && it.endDate < today) continue;   /* 종료일이 오늘 이전이면 제외 */
    /* v281-1: 지역 해시태그(`it.tags`)와 기관명(`it.org`)을 **따로** 넘긴다 —
       태그는 구조화된 지역 칸이고, 기관명은 붙어 쓰는 약칭을 보는 자리다. */
    if (!regionPass(regionHay(it), sidoEntry, sigungu, it.tags, it.org)) continue;
    (m === 2 ? bizHit : commonHit).push(it);
    if (bizHit.length >= MAX_ITEMS) break;            /* 업종만으로 이미 50칸이면 더 볼 필요 없다 */
  }
  return bizHit.concat(commonHit).slice(0, MAX_ITEMS);
}

/* 응답을 text로 받고 JSON.parse 실패 시 원문을 로그로 남긴다 (검증 3원칙 C) */
async function fetchJson(url, label, headers) {
  const r = await fetch(url, headers ? { headers } : undefined);
  const raw = await r.text();
  try {
    return { ok: true, json: JSON.parse(raw) };
  } catch (parseErr) {
    console.error(label + ' 응답이 JSON 아님:', r.status, raw.slice(0, 200));
    return { ok: false, status: r.status, raw: raw };
  }
}

/* ── 기업마당 ── */
async function loadBizinfo(biz, q, region) {
  const KEY = (process.env.BIZINFO_KEY || '').trim();
  if (!KEY) {
    return { ok: false, message: '서버에 기업마당 키(BIZINFO_KEY)가 없습니다. 기업마당에서 API 사용신청 후 발급받아 넣어주세요.' };
  }
  const url = 'https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do'
    + '?crtfcKey=' + encodeURIComponent(KEY)
    + '&dataType=json'
    + '&searchCnt=200';           /* 필터 전이라 넉넉히 받고 서버에서 50건으로 줄인다 */

  const got = await fetchJson(url, 'support-info(bizinfo)');
  if (!got.ok) return { ok: false, message: '기업마당 응답 형식 오류' };

  /* 봉투 두 형태 모두 수용: {jsonArray:{item:[...]}} · {jsonArray:[...]} */
  const box = got.json && got.json.jsonArray;
  let rows = [];
  if (Array.isArray(box)) rows = box;
  else if (box && Array.isArray(box.item)) rows = box.item;
  else if (box && box.item) rows = [box.item];
  else if (Array.isArray(got.json)) rows = got.json;

  const items = rows.map(function (r) {
    const period = String(r.reqstDt || r.reqstBeginEndDe || '').trim();
    return {
      id:      'bz_' + String(r.seq || r.pblancId || r.link || r.pblancUrl || '').trim(),
      title:   String(r.title || r.pblancNm || '').trim(),
      org:     String(r.author || r.jrsdInsttNm || r.excInsttNm || '').trim(),
      period:  period,
      endDate: parseEndDate(period),
      field:   String(r.lcategory || r.pldirSportRealmLclasCodeNm || r.hashTags || '').trim(),
      /* ★ v281-1(코스로드51): 해시태그를 **따로** 담는다.
         공식 명세에 지역 전용 칸은 없지만, `hashTags` 에 지역 태그 16개 중 하나가
         들어온다("2026,금융,충북,대전,중소벤처기업부"). 지금까지는 `field` 가
         `lcategory` 를 먼저 쓰기 때문에 **지역 태그가 버려지고 있었다.** */
      tags:    String(r.hashTags || '').trim(),
      url:     String(r.link || r.pblancUrl || '').trim(),
      src:     'bizinfo'
    };
  });
  return { ok: true, items: finalize(items, biz, q, region) };
}

/* 문자열 → 짧은 결정적 해시 (djb2). 같은 문자열이면 언제나 같은 값이라
   NEW 판정 기준으로 쓸 수 있다. 단순 charCode 합산은 글자 순서가 다른 제목끼리
   쉽게 겹쳐서, 순서를 반영하는 djb2로 충돌을 줄였다. */
function shortHash(s) {
  let h = 5381;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    h = (((h << 5) + h) + str.charCodeAt(i)) | 0;   // h*33 + c
  }
  return (h >>> 0).toString(36);
}

/* 정부24 항목 식별자 — v3 의 식별자는 '서비스ID' (실응답으로 확인, SVC_ID는 없음).
   v1 로 떨어졌을 때를 위해 SVC_ID 도 받아두고, 둘 다 없을 때만 해시로 내려간다.
   어떤 경우에도 항목마다 고유하고 매번 같은 값이어야 seen/NEW 판정이 맞는다. */
function gov24Id(r) {
  const svc = String(r['서비스ID'] || '').trim();
  if (svc) return svc;
  const alt = String(r['SVC_ID'] || '').trim();
  if (alt) return alt;
  const name = String(r['서비스명'] || '').trim();
  const org = String(r['소관기관명'] || r['접수기관명'] || '').trim();
  if (!name && !org) return '';
  return 'h' + shortHash(name + '|' + org);
}

/* ── 정부24 (보조금24) ── */
async function loadGov24(biz, q, region) {
  const KEY = (process.env.DATA_GO_KR_KEY || '').trim();
  if (!KEY) {
    return { ok: false, message: '서버에 공공데이터포털 키(DATA_GO_KR_KEY)가 없습니다.' };
  }
  /* 공지대로 v3 우선, 실패하면 v1로 재시도 (필드 이름은 공식 OAS 그대로) */
  const versions = ['v3', 'v1'];
  let lastMsg = '';
  for (let v = 0; v < versions.length; v++) {
    const url = 'https://api.odcloud.kr/api/gov24/' + versions[v] + '/serviceDetail'
      + '?page=1&perPage=300&returnType=JSON'
      + '&serviceKey=' + encodeURIComponent(KEY);
    const got = await fetchJson(url, 'support-info(gov24 ' + versions[v] + ')');
    if (!got.ok) { lastMsg = '정부24 응답 형식 오류'; continue; }

    const j = got.json;
    if (j && (j.code || j.msg) && !Array.isArray(j.data)) {
      /* odcloud 인증/권한 오류는 {code:-401, msg:"인증키는 필수 항목 입니다."} 형태 */
      console.error('support-info(gov24 ' + versions[v] + ') 오류:', j.code, j.msg);
      lastMsg = '정부24 조회 실패 (' + (j.msg || j.code) + ')';
      continue;
    }
    const rows = (j && Array.isArray(j.data)) ? j.data : [];
    const items = rows.map(function (r) {
      const period = String(r['신청기한'] || '').trim();
      return {
        id:      'g24_' + gov24Id(r),
        title:   String(r['서비스명'] || '').trim(),
        org:     String(r['소관기관명'] || r['접수기관명'] || '').trim(),
        period:  period,
        endDate: parseEndDate(period),
        field:   String(r['지원유형'] || r['지원대상'] || '').trim(),
        /* 정부24(보조금24)에는 **지역 칸이 아예 없다**(공식 OAS 대조 — 위 머리글 [2] 참고).
           그래서 지역은 제목·기관 이름으로만 본다. */
        tags:    '',
        url:     String(r['온라인신청사이트URL'] || '').trim(),
        src:     'gov24'
      };
    });
    return { ok: true, items: finalize(items, biz, q, region) };
  }
  return { ok: false, message: lastMsg || '정부24 조회 실패' };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }

  const src = String((req.query && req.query.src) || '').trim();
  const biz = String((req.query && req.query.biz) || '').trim();
  const q = String((req.query && req.query.q) || '').trim().slice(0, 40);
  /* 지역 필터 (선택) — 없으면 필터하지 않아 기존과 완전히 동일하게 동작한다 */
  const region = {
    sido:    String((req.query && req.query.sido) || '').trim().slice(0, 20),
    sigungu: String((req.query && req.query.sigungu) || '').trim().slice(0, 20)
  };

  if (src !== 'bizinfo' && src !== 'gov24') {
    return res.status(400).json({ ok: false, message: 'src는 bizinfo 또는 gov24여야 합니다.' });
  }
  if (biz && !BIZ_KEYWORDS[biz]) {
    return res.status(400).json({ ok: false, message: '지원하지 않는 업종입니다.' });
  }

  /* ★ v325(78-E): **사용 횟수 제한** — 기업마당·공공데이터 키를 쓰는데 로그인도 빈도
     제한도 없었다(78-B 결함 6). 키를 쓰기 **전에** 센다. 숫자는 `lib/rate-limit.js` 에 있다.
     ★ CORS '*' 는 **그대로** — 읽기만 하는 공개 조회다. */
  const rl = await rlGuard(req, 'support-info');
  if (rl) return res.status(rl.code).json({ ok: false, message: rl.message });

  try {
    const out = (src === 'bizinfo') ? await loadBizinfo(biz, q, region) : await loadGov24(biz, q, region);
    if (!out.ok) return res.status(200).json({ ok: false, message: out.message });
    return res.status(200).json({ ok: true, items: out.items });
  } catch (e) {
    console.error('support-info 오류:', e && e.message);
    return res.status(500).json({ ok: false, message: '서버 오류: ' + (e && e.message ? e.message : String(e)) });
  }
}

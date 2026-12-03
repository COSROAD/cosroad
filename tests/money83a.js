/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드83-A — 정부 지원사업 「돈 나오는 공고」만 (api/support-info.js)
   ① 「돈」 판정 단위 시험 — 통과·빼기·살림 갈래 각 5개 이상 · 꼬리표·금액
   ② 기관 표 — 약칭·정식·산하 · 업종 넷
   ③ 기업마당 **공개 목록 화면에서 받은 실제 공고 120건**(tests/fixtures/bizinfo83a.json · 키 0 · API 0)을
      고치기 전(5c407fa)·뒤 `finalize` 에 넣어 업종 넷 전/후 표 + 빠진·남은 제목 견본(res_83a.json)
   ④ 보조금24 흉내 — 지원대상이 사업자·기관·시설인 것만 · 개인·가구 대상 빠짐
   ⑤ 검색어(q)는 돈·대상 판정을 안 건다(종전 그대로) · 융자는 맨 뒤
   ★ 바깥 통신 0 — 소스에서 함수를 뜯어 와 돌린다 · 시계는 2026-12-03 KST 로 못 박는다 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');

const OLD_REF = process.env.COS_API_OLD_REF || '5c407fa';   /* v343 = 고치기 전 */
const readOld = () => cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':api/support-info.js', { maxBuffer: 1 << 26 }).toString();
const readNew = () => fs.readFileSync(COS_ROOT + '/api/support-info.js', 'utf8');
const NOW = Date.UTC(2026, 11, 3, 3, 0, 0);               /* 2026-12-03 12:00 KST */
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

function load(src) {
  const code = src
    .replace(/^import [^;]*;$/mg, '')
    .replace(/^export default async function handler[\s\S]*$/m, '')
    + '\nreturn { finalize: finalize, matchFilter: matchFilter,'
    + ' isMoneySupport: typeof isMoneySupport==="function"?isMoneySupport:null,'
    + ' moneyInfo: typeof moneyInfo==="function"?moneyInfo:null,'
    + ' moneyMax: typeof moneyMax==="function"?moneyMax:null,'
    + ' orgHit: typeof orgHit==="function"?orgHit:null,'
    + ' entityTarget: typeof entityTarget==="function"?entityTarget:null,'
    + ' dayOf: typeof dayOf==="function"?dayOf:null };';
  return new Function('process', 'console', 'fetch', 'Date', code)(
    { env: {} }, { log: () => {}, error: () => {} }, async () => { throw new Error('no net'); }, FixedDate);
}
const OLD = load(readOld());
const NEW = load(readNew());

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(60) + String(got).slice(0, 40) + (ok ? '' : '   (기대 ' + want + ')'));
};
const BIZ = ['academy', 'public', 'logistics', 'delivery'];
const NAME = { academy: '학원', public: '공공', logistics: '물류', delivery: '택배' };

/* 기업마당 응답 행 → 서버 매핑과 같은 꼴(loadBizinfo 의 map 을 그대로 흉내 · 새 칸 포함) */
const parseEnd = (p) => { const m = String(p || '').match(/(\d{4})-(\d{2})-(\d{2})\s*$/); return m ? m[0].trim() : ''; };
function bzItem(r) {
  return { id: 'bz_' + r.seq, title: r.title, org: r.author || r.jrsdInsttNm || r.excInsttNm || '',
    orgs: [r.author, r.jrsdInsttNm, r.excInsttNm].filter(Boolean).join(' · '),
    desc: r.description || '', trgt: r.trgetNm || '', pub: r.pubDate || '',
    period: r.reqstDt, endDate: parseEnd(r.reqstDt), field: r.lcategory || '', tags: r.hashTags || '', url: r.link, src: 'bizinfo' };
}

console.log('════ ① 「돈」 판정 단위');
{
  const M = (t, extra) => NEW.isMoneySupport(Object.assign({ title: t, field: '', desc: '', tags: '' }, extra || {}));
  /* 통과 */
  ck('통과 — 지원금', M('2026년 소상공인 경영개선 지원금 지원'), true);
  ck('통과 — 보조금', M('화물차 유가보조금 지급 안내'), true);
  ck('통과 — 바우처', M('수출바우처 사업 참여기업 추가 모집'), true);
  ck('통과 — 고용장려금', M('2026 고용장려금 신청 안내'), true);
  ck('통과 — 정책자금(융자)', M('2026년 중소기업 정책자금 융자 공고'), true);
  ck('통과 — 금액 꼴만(개요)', M('청년 창업 지원사업', { desc: '기업당 최대 3,000만원 지원' }), true);
  ck('통과 — 감면', M('소상공인 전기요금 감면 신청'), true);
  /* 빼기 */
  ck('빼기 — 설명회', M('2026 상반기 지원사업 설명회 개최 안내', { desc: '지원사업 소개' }), false);
  ck('빼기 — 박람회 참가기업 모집', M('2026 물류 박람회 참가기업 모집', { desc: '부스 제공' }), false);
  ck('빼기 — 교육생 모집', M('디지털 마케팅 아카데미 교육생 모집', { desc: '무료 교육' }), false);
  ck('빼기 — 공모전', M('스마트 물류 아이디어 공모전', { desc: '상금 수여' }), false);
  ck('빼기 — 채용', M('2026 청년 인턴 채용 공고'), false);
  ck('빼기 — 세미나', M('경영 혁신 세미나 개최'), false);
  ck('빼기 — 돈 말 없음(디지털 전환)', M('중소기업 디지털 전환 사업 안내', { desc: '전문가 진단 제공' }), false);
  /* 살림 — 빼기 말 + 제목에 돈 말 */
  ck('살림 — 컨설팅 + 바우처', M('소상공인 컨설팅 바우처 지원 공고'), true);
  ck('살림 — 참가기업 모집 + 지원금', M('해외 전시회 참가기업 모집(참가비 지원금)'), true);
  ck('살림 — 교육생 모집 + 수당', M('직업훈련 교육생 모집(훈련수당 지급)'), true);
  ck('살림 — 채용 + 인건비', M('청년 채용 인건비 지원사업'), true);
  ck('살림 — 행사 + 보조금', M('지역축제 행사 보조금 공모'), true);
  ck('살림 — 박람회 + 참가경비 지원(실제 공고 꼴)', M('2026년 2차 중소기업 박람회 참가경비 지원사업 공고'), true);
  ck('★ 빼기 말 + 돈 말이 개요에만 → 뺀다', M('2026 지원사업 설명회 개최', { desc: '보조금 사업 안내' }), false);
  /* 꼬리표 */
  const K = (t, d) => NEW.moneyInfo({ title: t, field: '', desc: d || '', tags: '' });
  ck('꼬리표 💵 cash', K('경영개선 지원금').money, 'cash');
  ck('꼬리표 🎫 voucher', K('수출바우처 모집').money, 'voucher');
  ck('꼬리표 👷 labor', K('청년 인건비 지원').money, 'labor');
  ck('꼬리표 🏦 loan', K('정책자금 융자 공고').money, 'loan');
  ck('꼬리표 🧾 relief', K('전기요금 감면').money, 'relief');
  ck('★ 제목 말이 먼저(제목 지원금 · 개요 융자)', K('창업 지원금', '융자 연계 가능').money, 'cash');
  ck('금액 — 최대 3,000만원', K('창업 지원', '기업당 최대 3,000만원').max, '최대 3,000만원');
  ck('금액 — 업체당 500만원', K('지원', '업체당 500만원 이내').max, '업체당 500만원');
  ck('금액 — 2억원', K('지원', '총 2억원 규모').max, '최대 2억원');
  ck('금액 — 30백만원 → 3,000만원', K('지원', '최대 30백만원 이내').max, '최대 3,000만원');
  ck('금액 — 3천만원 → 3,000만원', K('지원', '업체당 3천만원').max, '업체당 3,000만원');
  ck('금액 — 없음', K('지원', '자세한 사항 공고문').max, '');
  ck('날짜 — 20261202 → 2026-12-02', NEW.dayOf('20261202'), '2026-12-02');
  ck('날짜 — 2026-12-02 10:00', NEW.dayOf('2026-12-02 10:00:00'), '2026-12-02');
}

console.log('\n════ ② 기관 표 (약칭·정식·산하)');
{
  ck('학원 — 교육청', NEW.orgHit('서울특별시교육청', 'academy'), '교육청');
  ck('학원 — 소진공', NEW.orgHit('소상공인시장진흥공단', 'academy'), '소진공');
  ck('학원 — 지방중기청', NEW.orgHit('경기지방중소벤처기업청', 'academy'), '중기부');
  ck('★ 학원 — 중진공은 아님', NEW.orgHit('중소벤처기업진흥공단', 'academy'), '');
  ck('공공 — 보건복지부', NEW.orgHit('보건복지부', 'public'), '복지부');
  ck('공공 — 사회서비스원(산하)', NEW.orgHit('인천시사회서비스원', 'public'), '복지부');
  ck('공공 — 행정안전부', NEW.orgHit('행정안전부', 'public'), '행안부');
  ck('물류 — 중진공', NEW.orgHit('중소벤처기업진흥공단', 'logistics'), '중진공');
  ck('물류 — 신용보증재단', NEW.orgHit('인천신용보증재단', 'logistics'), '신보');
  ck('물류 — 기술보증기금', NEW.orgHit('기술보증기금', 'logistics'), '기보');
  ck('택배 — 국토부', NEW.orgHit('국토교통부', 'delivery'), '국토부');
  ck('★ 소관·수행 둘 다 본다(수행에만 소진공)', NEW.orgHit('인천광역시 · 소상공인시장진흥공단', 'academy'), '소진공');
  ck('★ 공공 — 교육부는 아님', NEW.orgHit('교육부', 'public'), '');
}

console.log('\n════ ③ 기업마당 실제 공고(공개 목록 화면) — 고치기 전/뒤');
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'bizinfo83a.json'), 'utf8'));
const ROWS = FIX.jsonArray;
ck('고정 자료 100건 이상', ROWS.length >= 100, true);
ck('  사업개요가 든 공고 100건 이상', ROWS.filter((r) => r.description).length >= 100, true);
const ITEMS = ROWS.map(bzItem);
const RES = { when: '2026-12-03 KST', total: ITEMS.length, biz: {} };
const allKept = {};
BIZ.forEach((b) => {
  const before = OLD.finalize(ITEMS.map((x) => Object.assign({}, x)), b, '', null);
  const after = NEW.finalize(ITEMS.map((x) => Object.assign({}, x)), b, '', null);
  const bt = before.map((x) => x.title), at = after.map((x) => x.title);
  const dropped = bt.filter((t) => at.indexOf(t) < 0);
  const added = at.filter((t) => bt.indexOf(t) < 0);
  RES.biz[b] = { before: bt.length, after: at.length, dropped: dropped.slice(0, 30), added: added.slice(0, 30),
    kept: after.slice(0, 30).map((x) => (x.money || '?') + (x.max ? '(' + x.max + ')' : '') + ' | ' + x.title + ' | ' + x.org) };
  after.forEach((x) => { allKept[x.title] = x; });
  console.log('  ' + NAME[b] + ': 전 ' + bt.length + '건 → 뒤 ' + at.length + '건 (빠짐 ' + dropped.length + ' · 새로 ' + added.length + ')');
  ck(NAME[b] + ' — 남은 것은 모두 돈 판정 통과', after.every((x) => NEW.isMoneySupport(ITEMS.find((i) => i.id === x.id))), true);
  ck(NAME[b] + ' — 남은 것은 모두 꼬리표가 있다', after.every((x) => !!x.money), true);
  ck(NAME[b] + ' — 빌리는 돈(🏦)은 모두 뒤쪽', (() => { const i = after.findIndex((x) => x.money === 'loan'); return i < 0 || after.slice(i).every((x) => x.money === 'loan'); })(), true);
  ck(NAME[b] + ' — 줄었다(넓은 말 통과분이 빠짐)', at.length < bt.length, true);
});
/* ★ 83-A 보정(사장님 12-03 14:10): 착한가격업소 지정 공고는 개요에 「감면」이 없어도 늘 남는다(🧾) */
['academy', 'logistics', 'delivery'].forEach((b) => {
  const kept = RES.biz[b].kept.join('\n');
  ck(NAME[b] + ' — 착한가격업소 김제·남원도 남음(🧾 relief)', /relief(\([^)]*\))? \| \[전북\] 김제시 2026년 착한가격업소/.test(kept) && /relief(\([^)]*\))? \| \[전북\] 남원시 2026년 하반기 착한가격업소/.test(kept), true);
});
ck('  착한가격업소 — 단위(개요에 감면 말 없음)', NEW.moneyInfo({ title: '[전북] 남원시 착한가격업소 지정 모집 공고', desc: '관내 업소 모집' }).money, 'relief');
/* 빼기 말이 제목에 있고 돈 말이 제목에 없는 공고는 어느 업종에도 안 남는다 */
const EXW = ['설명회', '박람회', '교육생', '공모전', '채용', '세미나', '포럼'];
const leak = Object.keys(allKept).filter((t) => EXW.some((w) => t.indexOf(w) >= 0) && !NEW.moneyInfo({ title: t }).money);
ck('★ 설명회·박람회·교육생·공모전·채용 등(제목에 돈 말 없음) 남은 것 0', leak.length, 0);
/* 대조 — 고치기 전에는 「돈 판정을 못 넘는」 공고가 업종 목록에 남아 있었다(설명회·모집·인증·직불제 등)
   ★ 처음에는 「빼기 말 + 제목에 돈 말 없음」만 셌는데, 그런 공고가 실제 120건에 1건(광양 「박람회 참가경비 지원」)뿐이었고
     그것은 사실 **돈 공고**라 「경비 지원」을 돈 말에 더했다 → 그 셈이 0이 되어 대조가 사라졌다. 그래서 더 넓은 꼴로 센다. */
const leakOld = [];
BIZ.forEach((b) => OLD.finalize(ITEMS.map((x) => Object.assign({}, x)), b, '', null).forEach((x) => {
  const full = ITEMS.find((i) => i.id === x.id);
  if (!NEW.isMoneySupport(full) && leakOld.indexOf(x.title) < 0) leakOld.push(x.title); }));
ck('(대조) 고치기 전에는 돈 판정을 못 넘는 공고가 남아 있었다(20건 이상)', leakOld.length >= 20, true);
ck('  그 공고들은 고친 뒤 어느 업종에도 없다', leakOld.every((t) => !allKept[t]), true);
RES.leakOld = leakOld.slice(0, 30);

console.log('\n════ ④ 보조금24 흉내 — 지원대상');
{
  const G = [
    ['소상공인 경영안정 지원금', '중소벤처기업부', '소상공인(사업자등록 필수)', '지원금 지급'],
    ['학원 방역물품 지원', '교육부', '교습소·학원 운영자', '물품 지원'],
    ['장기요양기관 인건비 지원', '보건복지부', '장기요양기관', '인건비 지원'],
    ['화물차 유가보조금', '국토교통부', '화물운송사업자', '유가보조금'],
    ['첫만남이용권', '보건복지부', '출생아 및 그 가구', '바우처 200만원'],
    ['아동수당', '보건복지부', '만 8세 미만 아동', '월 10만원'],
    ['청년도약계좌', '금융위원회', '만 19~34세 청년 개인', '기여금'],
    ['노인 일자리 지원', '보건복지부', '만 65세 이상 노인', '활동비'],
    ['소상공인 전기요금 특별지원', '중소벤처기업부', '연매출 3억 이하 소상공인', '최대 20만원'],
    ['요양원 시설 개보수 지원', '보건복지부', '노인요양시설', '시설 보조금'],
    ['어린이집 운영비 지원', '보건복지부', '어린이집(국공립 외)', '운영비 지원'],
    ['장애인 활동지원', '보건복지부', '장애인 본인', '바우처'],
    ['물류창고 스마트화 박람회', '국토교통부', '물류기업', '참가 지원']
  ].map((r, i) => ({ id: 'g24_' + i, title: r[0], org: r[1], orgs: r[1], trgt: r[2], desc: r[3], field: '현금', tags: '', period: '', endDate: '', url: '', src: 'gov24' }));
  const keep = (b) => NEW.finalize(G.map((x) => Object.assign({}, x)), b, '', null).map((x) => x.title);
  const oldKeep = (b) => OLD.finalize(G.map((x) => Object.assign({}, x)), b, '', null).map((x) => x.title);
  ck('공공 — 장기요양기관 인건비 남음', keep('public').indexOf('장기요양기관 인건비 지원') >= 0, true);
  ck('공공 — 요양원 시설 개보수 남음', keep('public').indexOf('요양원 시설 개보수 지원') >= 0, true);
  ck('공공 — 아동수당(개인) 빠짐', keep('public').indexOf('아동수당') < 0, true);
  ck('공공 — 첫만남이용권(가구) 빠짐', keep('public').indexOf('첫만남이용권') < 0, true);
  ck('공공 — 노인 일자리(개인) 빠짐', keep('public').indexOf('노인 일자리 지원') < 0, true);
  ck('공공 — 장애인 활동지원(개인) 빠짐', keep('public').indexOf('장애인 활동지원') < 0, true);
  ck('학원 — 학원 방역물품 남음', keep('academy').indexOf('학원 방역물품 지원') >= 0, true);
  ck('학원 — 소상공인 지원금 남음', keep('academy').indexOf('소상공인 경영안정 지원금') >= 0, true);
  ck('학원 — 청년도약계좌(개인) 빠짐', keep('academy').indexOf('청년도약계좌') < 0, true);
  ck('물류 — 화물차 유가보조금 남음', keep('logistics').indexOf('화물차 유가보조금') >= 0, true);
  ck('물류 — 박람회는 빼기', keep('logistics').indexOf('물류창고 스마트화 박람회') < 0, true);
  RES.gov24 = {}; BIZ.forEach((b) => { RES.gov24[b] = { before: oldKeep(b), after: keep(b) }; });
  ck('(대조) 고치기 전 공공은 아동수당까지 남았다', oldKeep('public').indexOf('아동수당') >= 0, true);
}

console.log('\n════ ⑤ 검색어 · 차례');
{
  const items = [
    { id: 'a', title: '물류 박람회 참가기업 모집', org: '국토교통부', orgs: '국토교통부', desc: '', field: '', tags: '', src: 'bizinfo' },
    { id: 'b', title: '물류 정책자금 융자', org: '중소벤처기업진흥공단', orgs: '중소벤처기업진흥공단', desc: '', field: '', tags: '', src: 'bizinfo' },
    { id: 'c', title: '물류 소상공인 지원금', org: '소상공인시장진흥공단', orgs: '소상공인시장진흥공단', desc: '', field: '', tags: '', src: 'bizinfo' }
  ];
  const q = NEW.finalize(items.map((x) => Object.assign({}, x)), 'logistics', '박람회', null).map((x) => x.id).join(',');
  ck('★ 검색어 「박람회」 → 박람회 공고가 나온다(돈 판정 안 건다)', q, 'a');
  const o = NEW.finalize(items.map((x) => Object.assign({}, x)), 'logistics', '', null).map((x) => x.id).join(',');
  ck('업종 목록 — 박람회 빠짐 · 융자(b)는 지원금(c) 뒤', o, 'c,b');
  ck('업종 지정 없음 → 전부(종전)', NEW.matchFilter(items[0], '', ''), 2);
}

fs.writeFileSync(path.join(require('os').tmpdir(), 'res_83a.json'), JSON.stringify(RES, null, 1));   /* 견본은 묶음 밖(임시 폴더)에 — 저장소에 안 쌓는다 */
console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 공고는 기업마당 공개 목록 화면에서 받은 고정 자료 — 키 0 · 실제 API 0 · 전/후 견본은 임시 폴더 res_83a.json');
if (fail) process.exitCode = 1;

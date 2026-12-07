// COSROAD — 열린 창구 **사용 횟수 제한** 한 벌 (v325 · 코스로드78-E)
//
// 왜 — 키를 쓰는 창구 여섯이 **로그인·빈도 제한 없이** 열려 있었다(78-B 결함 6):
//   `rc-quick`(티맵) · `kakao-search`(카카오 REST·네이버) · `support-info`(공공데이터)
//   · `barcode-info`(식품안전나라) · `search-addr`(티맵 — 77-B 에 지웠다) · `helper-chat`(Claude API — **돈**).
//   77-B: 실시간 위치 창구 `api/live.js` 가 `live`·`live-view` 두 줄을 더해 쓴다.
//   남이 마구 부르면 **그 날 그 기능이 멈추거나**(API 일 한도) **요금이 나간다**.
//
// ★ 세는 방법은 **이미 있는 꼴**을 따른다(`lib/otp-core.js` · `api/driver-auth.js rateLimited`):
//   · 요청자 IP 는 **`clientIp()` 그대로** 쓴다(`x-vercel-forwarded-for` → `x-forwarded-for` → …)
//   · 한 **트랜잭션**에서 읽고 쓴다 — 따로 읽고 쓰면 동시 요청이 한도를 넘긴다
//   · **넘긴 요청은 쓰지 않는다**(읽기 1번만) — 두드리는 쪽이 쓰기를 늘리지 못하게
//
// ★★ 자리: `rl` 컬렉션 — **서버(Admin SDK)만** 쓴다. 규칙에 `rl` 이라는 글자가 없으므로
//   「맞는 규칙이 없으면 거부」로 앱은 **읽지도 쓰지도 못한다**(`memberPins`·`staffPins` 와 같은 방식 ·
//   에뮬레이터로 못 박았다 — `tests/rulestest/t78e.mjs`). 그래서 **규칙은 0줄 바뀐다.**
//
// ★ IP 를 **해시로만** 적는다(원문은 안 남긴다) — `driverLogins.deviceId` 와 같은 태도.
// ★ 쓰기 수: **정상 한 번에 읽기 1 · 쓰기 1**(막힌 요청은 읽기 1 · 쓰기 0).
//
// ─ 창구별 숫자(아래 `LIMITS`)는 **정상 사용을 절대 막지 않을 만큼** 넉넉하게 잡았다.
//   근거는 각 줄 주석에 적었다(한 화면에서 몇 번 부르나).

import { createHash } from 'node:crypto';

const sha256 = (s) => createHash('sha256').update(String(s), 'utf8').digest('hex');

/* [창(ms), 최대] 묶음 — 짧은 창부터 본다 */
const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const LIMITS = {
  /* 주소 검색 — 사람이 타이핑하며 1~2회. **엑셀 가져오기**가 «회원» 1명당 1~4회를
     순차로 부른다(키워드 → 못 찾으면 주소 · 하차 주소가 다르면 ×2) →
     500명 올리면 최대 2,000회가 몇 분 안에 한 IP 에서 나간다. 그보다 **훨씬 위**로 잡는다. */
  'kakao-search': [[MIN, 600], [HOUR, 8000]],
  /* 티맵 경유지 최적화 — 운행 1회에 1번, 「5곳씩 이어가기」로 최대 ~10회.
     ★ 이 창구는 **로드잡과 공용**이고 그쪽 사용량은 모른다(짐작) → 넉넉히.
     ★ 한 학원 와이파이에서 기사 여러 명이 같은 IP 로 나갈 수 있다. */
  'rc-quick': [[MIN, 120], [HOUR, 1200]],
  /* 지원사업 공고 — 팝업 1 + 목록 1 + 기간 1. 한 사람이 하루에 몇 번. */
  'support-info': [[MIN, 60], [HOUR, 400]],
  /* 바코드 — 스캔마다 1회. 물류·택배에서 **연속 스캔**이 있다(1분에 수십). */
  'barcode-info': [[MIN, 180], [HOUR, 2000]],
  /* ★ `search-addr`(티맵 장소 검색)는 **77-B 에 지웠다** — 앱에서 부르는 곳 0곳이었다
     (78-E 전수 · 사장님 판단 11-30 ② · 함수 수 12 유지). */
  /* 실시간 위치 — 운행 열기·닫기·도착 예정(77-B · 꺼진 채).
     한 운행에 start 1 + eta 0~10(다시 최적화) + stop 1~3. 한 학원 와이파이에서 기사 여럿이
     같은 IP 로 나갈 수 있다(rc-quick 과 같은 까닭) → 차 20대 × 운행 2 × 15회 ≈ 600/시간 */
  'live': [[MIN, 60], [HOUR, 600]],
  /* 실시간 위치 **보기** — 보호자 화면이 15초마다 1번(사장님 판단 11-30 ⑤) = 1분 4번 · 2시간 480번.
     ★ 이동통신망은 **여러 사람이 IP 하나를 나눠 쓴다**(통신사 공유 IP) → 한 IP 뒤에 보호자
       **60명**이 동시에 봐도 안 막히게 1분 240 · 1시간 6,000(= 60명 × 4 × 60분 × 약 0.4). */
  'live-view': [[MIN, 240], [HOUR, 6000]],
  /* 날씨(86-C) — 기상청을 **부를 때만**(캐시에 맞으면 안 센다) 센다. 홈페이지 방문자·관리자 대시보드·기사 운행 머리.
     한 IP 에서 시도를 바꿔 가며 봐도 1분 30 · 1시간 300 이면 넉넉하다. 하루 전체는 아래 `DAY_CAP`. */
  'weather': [[MIN, 30], [HOUR, 300]],
  /* 도우미 AI — **돈이 든다**(claude-haiku-4-5 · 한 번 38~53원 어림).
     앱은 기기별 하루 30건으로 막지만 그 값은 **브라우저에 있어 고쳐 쓸 수 있다**
     → 서버에서 **IP 시간당**과 **하루 전체**(아래 `DAY_CAP`)를 함께 본다. */
  'helper-chat': [[MIN, 6], [HOUR, 20]],
  /* ★ 90-B: 앱 오류 모으기 — 한 기기는 같은 오류를 하루 한 번 · 한 페이지 10건까지만 보낸다(화면 쪽 문지기).
     한 IP 1분 10 · 1시간 60 · 하루 전체 1,000(아래 DAY_CAP) — 넘으면 조용히 버린다(늘 204). */
  'client-log': [[MIN, 10], [HOUR, 60]]
};

/* 모든 IP 를 합친 **하루 전체 상한** — 돈이 드는 창구만 둔다.
   근거(짐작): 한 번 38~53원 → 200회면 하루 7,600~10,600원이 최악값이다.
   평소에는 앱 문답표에서 답이 끝나므로 이 수에 닿지 않는다(닿으면 알려야 할 일이다). */
/* ★ 86-C: 날씨는 돈이 안 들지만 **기상청 개발계정 하루 한도**가 있다.
   ★ 86-C3: 중기를 끈 지금은 캐시에 안 맞은 요청 하나 = 기상청 **1번**(단기) → 2,500 × 1 = 2,500 < 10,000.
   숫자는 그대로 둔다 — 중기를 다시 켜도(`USE_MID` · 1번 → 3번) 2,500 × 3 = 7,500 < 10,000 으로 한도 안이다(결과_86C3 표). */
/* ★ 89-A: 홈페이지 챗봇 몫 `helper-chat-home` 100 — **전체 200 안의 일부**다(홈 요청은 둘 다 센다 · api/helper-chat.js).
   로그인 없는 공개 홈이라 앱 몫을 다 먹지 못하게 따로 뚜껑을 둔다(IP 제한은 같은 'helper-chat' 칸을 쓴다). */
export const DAY_CAP = { 'helper-chat': 200, 'helper-chat-home': 100, 'weather': 2500, 'client-log': 1000 };

export const TOO_MANY = '요청이 너무 잦아요. 잠시 뒤 다시 시도해 주세요.';
export const DAY_FULL = '오늘 도우미 사용량이 많아 잠시 쉬어요. 내일 다시 물어봐 주세요 🙏';

/* 요청자 IP — `lib/otp-core.js clientIp` 와 **같은 순서**다.
   ★ 거기서 import 하지 않고 같은 코드를 둔 까닭: `otp-core` 는 firebase-admin·알리고까지
     끌어오므로, 가벼운 창구(티맵·카카오 중계)가 그것을 import 하면 **찬 시작이 느려진다**.
     ★★ 두 곳이 **같은 순서**여야 한다 — 한쪽만 고치면 세는 IP 가 달라진다
     (묶음 `tests/rate78e.js` ② 가 두 글을 맞댄다). */
export function clientIp(req) {
  const pick = (v) => String(v || '').split(',')[0].trim();
  const h = (req && req.headers) || {};
  return pick(h['x-vercel-forwarded-for'])
      || pick(h['x-forwarded-for'])
      || pick(h['x-real-ip'])
      || String((req && req.socket && req.socket.remoteAddress) || 'unknown');
}

/* 날짜 칸은 **서버 KST** 로 — 한국에서 「오늘」이 바뀌는 때와 맞춘다
   (`api/driver-auth.js kstDateStr` 과 같은 셈). */
export function kstDateStr(ms) {
  const d = new Date((ms === undefined ? Date.now() : ms) + 9 * HOUR);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0')
    + '-' + String(d.getUTCDate()).padStart(2, '0');
}

/* 이 창구를 이 IP 가 너무 자주 불렀나 — 넘으면 **문구**, 통과하면 null.
   · 자리: `rl/<창구>.<sha256(ip)>`  (IP 원문 없음)
   · 넘긴 요청은 **쓰지 않는다**
   ★★ **시각을 하나하나 쌓지 않고 「1분 칸」에 수를 센다**(`b = { 분번호: 수 }`).
     까닭 — `otp-core` 는 한도가 작아(하루 몇 번) 시각 배열 40개로 충분하지만, 여기는
     `kakao-search` 가 **1시간 8,000**이다. 시각을 쌓으면 그 문서가 **8,000칸(약 112KB)**이 되고
     **호출마다 그것을 읽고 쓴다**(느리고 비싸다 — 78-E 에서 재 보고 바꿨다).
     1분 칸이면 가장 긴 창(1시간)에도 **60칸(약 1KB)**이다.
   ★ 그래서 셈은 **1분 단위**다 — 60초 창이 두 칸에 걸치면 실제로는 최대 2배까지 통과할 수 있다.
     **정상 사용을 막지 않는 쪽으로 넉넉한 것이 맞다**(이 제한은 남의 마구 부르기를 막는 것이다). */
export async function ipLimited(db, api, ip, now) {
  const wins = LIMITS[api];
  if (!wins) return null;                       /* 목록에 없는 창구는 세지 않는다 */
  const t = (now === undefined) ? Date.now() : now;
  const keep = wins[wins.length - 1][0];
  const cur = Math.floor(t / MIN);              /* 1분 칸 번호 */
  const ref = db.collection('rl').doc(api + '.' + sha256(ip));
  try {
    return await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const old = (((s.exists && s.data()) || {}).b) || {};
      const b = {};
      /* 가장 긴 창보다 오래된 칸은 버린다 */
      Object.keys(old).forEach((k) => {
        const m = Number(k);
        if (m * MIN > t - keep) b[k] = Number(old[k]) || 0;
      });
      for (const [win, max] of wins) {
        let n = 0;
        Object.keys(b).forEach((k) => { if (Number(k) * MIN > t - win) n += b[k]; });
        if (n >= max) return TOO_MANY;
      }
      b[String(cur)] = (b[String(cur)] || 0) + 1;
      tx.set(ref, { b: b, api: api, updatedAt: t });
      return null;
    });
  } catch (e) {
    /* ★ 세기가 깨졌으면 **막지 않는다** — 정상 사용을 멈추는 쪽이 더 나쁘다.
       (돈이 드는 창구의 하루 상한은 아래에서 따로 보므로 그쪽이 지킨다.) */
    console.log('[rl] 빈도 기록 실패 ' + api);
    return null;
  }
}

/* Firestore 손잡이 — **쓸 때 그 자리에서** 받아 온다(`await import`).
   ★★ 왜 맨 위에서 import 하지 않는가 — 이 한 벌을 쓰는 창구 여섯은 지금까지
     **firebase-admin 을 안 쓰던 가벼운 중계**다(티맵·카카오·공공데이터·바코드·AI).
     맨 위에 두면 그 여섯의 **찬 시작(cold start)이 모두** 느려진다. 안쪽 import 는
     한 번 받으면 그 뒤로는 캐시를 쓴다(Node ESM).
   ★ 환경변수가 없거나 깨졌으면 **null** 을 돌려준다 — 부르는 쪽은 그때 **세지 않고 통과**시킨다
     (세기 때문에 정상 사용이 멈추는 쪽이 더 나쁘다). */
let _rlDb = null, _rlDbTried = false;
export async function rlDb() {
  if (_rlDb) return _rlDb;
  if (_rlDbTried) return null;
  _rlDbTried = true;
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) { console.log('[rl] FIREBASE_SERVICE_ACCOUNT 없음 — 세지 않는다'); return null; }
    const { initializeApp, getApps, cert } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    if (!getApps().length) initializeApp({ credential: cert(JSON.parse(raw)) });
    _rlDb = getFirestore();
    return _rlDb;
  } catch (e) {
    console.log('[rl] Firestore 준비 실패 — 세지 않는다');
    return null;
  }
}

/* 창구 하나가 부르는 **한 줄** — 넘으면 `{ code, message }`, 통과하면 null.
   `ipLimited`(IP 빈도) → `dayCapped`(하루 전체) 순서로 본다. */
export async function rlGuard(req, api, now) {
  const db = await rlDb();
  if (!db) return null;                         /* 셀 수 없으면 통과(위 쪽지) */
  const ip = clientIp(req);
  const m1 = await ipLimited(db, api, ip, now);
  if (m1) return { code: 429, message: m1 };
  const m2 = await dayCapped(db, api, now);
  if (m2) return { code: 429, message: m2 };
  return null;
}

/* 돈이 드는 창구의 **하루 전체**(모든 IP 합) — 넘으면 문구, 통과하면 null.
   자리: `rl/day.<창구>.<YYYY-MM-DD>` · 날짜가 바뀌면 **새 문서**라 저절로 0부터다. */
export async function dayCapped(db, api, now) {
  const cap = DAY_CAP[api];
  if (!cap) return null;
  const t = (now === undefined) ? Date.now() : now;
  const ref = db.collection('rl').doc('day.' + api + '.' + kstDateStr(t));
  try {
    return await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const n = Number((((s.exists && s.data()) || {}).n) || 0);
      if (n >= cap) return DAY_FULL;
      tx.set(ref, { n: n + 1, api: api, updatedAt: t });
      return null;
    });
  } catch (e) {
    console.log('[rl] 하루 상한 기록 실패 ' + api);
    return null;                                /* 여기서도 막지 않는다 */
  }
}

// COSROAD — 실시간 위치 창구 (77-B · **꺼진 채**)
// Vercel: api/live.js
//
// 동작 다섯 (설계: 결과_77B0 B 표)
//   start — 기사·도우미(또는 관리자 + carId)가 운행을 연다 → **올리기 열쇠**(32자)를 돌려준다
//   push  — 열쇠로 한 점을 **덮어쓴다**(로그인 불필요 — 77-E 안드로이드도 같은 창구·같은 열쇠)
//   eta   — 열쇠로 그 운행의 도착 예정(`{회원id:'HH:MM'}`)을 갈아 끼운다
//   stop  — 열쇠 또는 그 차량 로그인으로 운행을 닫는다(좌표를 지운다 · 멱등)
//   view  — 보호자(로그인 없음)가 **토큰**으로 그 아이 몫만 본다(B-2 칸 전수 · 이 밖의 칸 0)
//
// ★★ 깃발 `LIVE_ON`(lib/live-core.js)이 거짓이면 **다섯 동작 모두** `why:'off'` 로 끝난다 —
//   Firestore·빈도 기록도 안 건드린다(그래서 올려도 바깥 동작 변화 0).
// ★★ 자리는 전부 **서버만** 쓴다(`carLive`·`liveView`·`departSent`) — 규칙 파일에 글자 0회.
// ★ 업체·차량은 **토큰 claim / 배정 문서**에서만 온다(본문 불신) — 도우미는 `callerCarScope` 한 벌.
// ★ 좌표·토큰·열쇠 원문은 **기록(console)에 남기지 않는다**.
// ★ 키는 Vercel 환경변수에만(절대규칙 1) — 새 환경변수 없음(FIREBASE_SERVICE_ACCOUNT 만 쓴다).

import { admin, whoIsCalling, callerCarScope, canSendFor, ALLOWED } from '../lib/send-guard.js';
import { rlGuard } from '../lib/rate-limit.js';
import * as LV from '../lib/live-core.js';

const OFF_MSG = '실시간 위치는 아직 준비 중이에요.';

function send(res, code, body) { return res.status(code).json(body); }
const no = (res, code, why, message) => send(res, code, { ok: false, why: why, message: message });

/* 머리 — CORS · POST 만 · 출처.
   ★ 출처(Origin)가 **없는** 요청은 `push`·`stop` 만 받는다 — 77-E 안드로이드(네이티브)는
     Origin 을 안 보낸다. 그 둘은 **열쇠**가 문지기다. 브라우저의 교차 출처 POST 는 늘 Origin 을 단다. */
function gate(req, res, action) {
  const origin = (req.headers && req.headers.origin) || '';
  res.setHeader('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'OPTIONS') { res.status(200).end(); return true; }
  if (req.method !== 'POST') { no(res, 405, 'method', 'POST만 허용됩니다.'); return true; }
  if (origin && !ALLOWED.includes(origin)) { no(res, 403, 'origin', '허용되지 않은 출처입니다.'); return true; }
  if (!origin && action !== 'push' && action !== 'stop') { no(res, 403, 'origin', '허용되지 않은 출처입니다.'); return true; }
  return false;
}

export default async function handler(req, res) {
  const b = (req.body && typeof req.body === 'object') ? req.body : {};
  const action = String(b.action || '');
  if (gate(req, res, action)) return;
  if (['start', 'push', 'eta', 'stop', 'view'].indexOf(action) < 0) return no(res, 400, 'action', '알 수 없는 요청이에요.');

  /* ★★ 깃발 — 다섯 동작 모두 여기서 끝난다(읽기·쓰기·빈도 기록 0) */
  if (!LV.LIVE_ON) return send(res, 200, { ok: false, why: 'off', message: OFF_MSG });

  /* 빈도 — IP 별(lib/rate-limit.js 한 벌). push 는 세지 않는다(아래 push 쪽지). */
  if (action !== 'push') {
    const rl = await rlGuard(req, action === 'view' ? 'live-view' : 'live');
    if (rl) return no(res, rl.code, 'rate', rl.message);
  }

  let A;
  try { A = admin(); }
  catch (e) { return no(res, 500, 'server', '서버 설정을 확인하지 못했어요. 관리자에게 알려 주세요.'); }

  const now = Date.now();
  try {
    if (action === 'view') return send(res, 200, await LV.viewOf(A, b.t, now));
    if (action === 'start') return await doStart(A, req, res, b, now);
    if (action === 'push') return await doPush(A, res, b, now);
    if (action === 'eta') return await doEta(A, res, b, now);
    return await doStop(A, req, res, b, now);
  } catch (e) {
    console.log('[live] 처리 실패 ' + action);
    return no(res, 500, 'server', '잠시 뒤 다시 시도해 주세요.');
  }
}

/* ── start ───────────────────────────────────────────────────────────────
   문지기: 로그인(익명 거부) → 업체(`canSendFor` — 기간·소유자 살아 있음·둘러보기 거부)
          → 차량(`callerCarScope` 한 벌 · 관리자는 본문 carId 를 **그 업체 차량 목록**에서 확인)
          → 업종·다리 → 동의(기사·도우미 — 처음이면 `consent:true` 일 때만 서버가 적는다)
   ★ 같은 차량에 이미 운행이 있으면 **새 runId·새 열쇠로 갈아 끼운다**(나중에 start 한 쪽이 이김 —
     기사·도우미 둘 다 올릴 수 있어도 열쇠는 하나뿐이다 · 사장님 판단 6). */
async function doStart(A, req, res, b, now) {
  const caller = await whoIsCalling(A, req);
  if (!caller) return no(res, 401, 'login', '다시 로그인해 주세요.');
  const staffSide = caller.driver || caller.helper;
  const org = staffSide ? caller.org : String(b.org || '');
  if (!org) return no(res, 400, 'org', '업체 정보가 빠졌어요.');
  const can = await canSendFor(A, caller, org);
  if (!can.ok) return no(res, can.code || 403, 'denied', '이용 기간이 끝났거나 권한이 없어 위치를 공유할 수 없어요.');

  const scope = await callerCarScope(A, caller);
  if (!scope.ok) return no(res, scope.code || 403, 'nocar', scope.message);
  let carId = scope.carId;
  let cName = '';
  if (!carId) {                                       /* 관리자 — 본문 차량을 그 업체 목록에서 확인 */
    carId = String(b.carId || '');
    cName = carId ? await LV.carName(A, org, carId) : '';
    if (!carId || !cName) return no(res, 400, 'nocar', '차량을 찾지 못했어요.');
  }
  const info = await LV.orgInfo(A, org, now);
  const leg = String(b.leg || '');
  if (!LV.legOk(info.biz, leg)) return no(res, 400, 'badleg', '운행 단계가 올바르지 않아요.');

  if (staffSide) {
    const dref = A.db.collection('orgs').doc(org).collection('drivers').doc(caller.uid);
    let had = false;
    try { const d = await dref.get(); had = !!(d.exists && Number((d.data() || {}).liveConsentAt) > 0); } catch (e) {}
    if (!had) {
      if (b.consent !== true) return send(res, 200, { ok: false, why: 'consent', message: '위치 공유 동의가 필요해요.' });
      await dref.set({ liveConsentAt: now }, { merge: true });
    }
  }

  await LV.cleanOrg(A, org, now);
  const key = LV.newKey();
  const run = {
    org: org, carId: String(carId), runId: LV.newToken(), leg: leg, day: LV.kstDateStr(now),
    keyHash: LV.sha256(key), by: String(caller.uid), startedAt: now, expiresAt: now + LV.RUN_MS,
    lat: null, lon: null, acc: null, at: 0, eta: LV.cleanEta(b.eta), ended: false
  };
  await A.db.collection(LV.COL_CAR).doc(LV.carDocId(org, carId)).set(run);
  return send(res, 200, { ok: true, runId: run.runId, key: key, expiresAt: run.expiresAt, every: LV.PUSH_EVERY });
}

/* 열쇠로 그 운행 문서를 연다(트랜잭션 안) — 맞으면 { c }, 아니면 { code, why, message } */
function checkRun(s, key, now) {
  if (!s.exists) return { code: 404, why: 'ended', message: '운행이 끝났어요.' };
  const c = s.data() || {};
  if (c.ended) return { code: 404, why: 'ended', message: '운행이 끝났어요.' };
  if (!c.keyHash || c.keyHash !== LV.sha256(key)) return { code: 403, why: 'key', message: '올리기 열쇠가 맞지 않아요.' };
  if (!(Number(c.expiresAt) > now)) return { code: 410, why: 'expired', message: '운행 시간이 지났어요.' };
  return { c: c };
}
const runRef = (A, b) => A.db.collection(LV.COL_CAR).doc(LV.carDocId(b.org, b.carId));
const idOk = (s) => /^[A-Za-z0-9_-]{1,80}$/.test(String(s || ''));

/* ── push ────────────────────────────────────────────────────────────────
   ★ IP 빈도를 **세지 않는다** — 정상 한 번에 Firestore 쓰기가 하나 더 붙어(10초마다)
     하루 무료 쓰기량을 두 배로 쓴다. 대신 ① 열쇠(192비트 무작위 · 해시만 저장) ② 같은 운행
     5초 미만 간격 거절(쓰기 0) ③ 2시간 상한 ④ 좌표 범위 — 가 문지기다. */
async function doPush(A, res, b, now) {
  if (!idOk(b.org) || !idOk(b.carId) || !LV.isKey(b.key)) return no(res, 400, 'bad', '요청이 올바르지 않아요.');
  if (!LV.geoOk(b.lat, b.lon)) return no(res, 400, 'geo', '위치 값이 올바르지 않아요.');
  const acc = Number(b.acc);
  const accV = (isFinite(acc) && acc >= 0 && acc <= 100000) ? Math.round(acc) : null;
  const ref = runRef(A, b);
  const out = await A.db.runTransaction(async (tx) => {
    const r = checkRun(await tx.get(ref), b.key, now);
    if (!r.c) return r;
    if (now - Number(r.c.at || 0) < LV.PUSH_MIN_MS) return { code: 429, why: 'soon', message: '너무 자주 올리고 있어요.' };
    tx.set(ref, Object.assign({}, r.c, { lat: Number(b.lat), lon: Number(b.lon), acc: accV, at: now }));
    return { ok: true };
  });
  if (!out.ok) return no(res, out.code, out.why, out.message);
  return send(res, 200, { ok: true, at: now });
}

/* ── eta ─────────────────────────────────────────────────────────────── */
async function doEta(A, res, b, now) {
  if (!idOk(b.org) || !idOk(b.carId) || !LV.isKey(b.key)) return no(res, 400, 'bad', '요청이 올바르지 않아요.');
  const eta = LV.cleanEta(b.eta);
  const ref = runRef(A, b);
  const out = await A.db.runTransaction(async (tx) => {
    const r = checkRun(await tx.get(ref), b.key, now);
    if (!r.c) return r;
    tx.set(ref, Object.assign({}, r.c, { eta: eta }));
    return { ok: true };
  });
  if (!out.ok) return no(res, out.code, out.why, out.message);
  return send(res, 200, { ok: true, n: Object.keys(eta).length });
}

/* ── stop ────────────────────────────────────────────────────────────────
   열쇠 **또는** 그 차량 로그인(기사·그 차량 도우미·그 업체 관리자)으로 닫는다.
   ★ 닫으면 **좌표·열쇠·도착 예정을 지운** 표시만 남긴다(`ended:true`) — 보는 쪽이 「운행이 끝났어요」를
     알 수 있게. 그 표시도 `expiresAt` 이 지나면 다음 `start` 의 청소가 지운다(이력 0).
   ★ 없으면 그냥 성공(멱등) — 로그아웃·차량 바뀜에서 여러 번 불려도 된다. */
async function doStop(A, req, res, b, now) {
  if (!idOk(b.org) || !idOk(b.carId)) return no(res, 400, 'bad', '요청이 올바르지 않아요.');
  let byLogin = false;
  if (!LV.isKey(b.key)) {
    const caller = await whoIsCalling(A, req);
    if (!caller) return no(res, 401, 'login', '다시 로그인해 주세요.');
    const staffSide = caller.driver || caller.helper;
    if (staffSide && caller.org !== String(b.org)) return no(res, 403, 'denied', '내 업체가 아니에요.');
    const can = await canSendFor(A, caller, String(b.org));
    if (!can.ok) return no(res, can.code || 403, 'denied', '권한이 없어요.');
    const scope = await callerCarScope(A, caller);
    if (!scope.ok) return no(res, scope.code || 403, 'nocar', scope.message);
    if (scope.carId && scope.carId !== String(b.carId)) return no(res, 403, 'nocar', '내 차량이 아니에요.');
    byLogin = true;
  }
  const ref = runRef(A, b);
  const out = await A.db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) return { ok: true, had: false };
    const c = s.data() || {};
    if (c.ended) return { ok: true, had: false };
    if (!byLogin && (!c.keyHash || c.keyHash !== LV.sha256(b.key))) {
      return { code: 403, why: 'key', message: '올리기 열쇠가 맞지 않아요.' };
    }
    tx.set(ref, { org: c.org, carId: c.carId, runId: c.runId, leg: c.leg, day: c.day,
                  keyHash: '', lat: null, lon: null, acc: null, at: 0, eta: {},
                  ended: true, endedAt: now, startedAt: c.startedAt, expiresAt: c.expiresAt });
    return { ok: true, had: true };
  });
  if (!out.ok) return no(res, out.code, out.why, out.message);
  return send(res, 200, { ok: true, had: out.had });
}

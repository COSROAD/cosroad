/* ══ 실시간 위치 — 서버 한 벌 (77-B · 꺼진 채) ═════════════════════════════════
   설계: 결과_77B0_실시간위치_서버설계_20261130.md (A 자료 꼴 · B 창구 · D-3 청소)
   쓰는 곳: `api/live.js`(start·push·eta·stop·view) · 77-D 에서 `api/driver-auth.js`(하원 PIN)
            와 `api/send-alimtalk.js`(출발 알림 일괄 발송)가 `issueView` 를 부른다.

   ★★ 깃발 `LIVE_ON` 이 **거짓인 동안 아무것도 안 한다** — 다섯 동작 모두 `why:'off'`.
     켜는 조건(사장님 11-29): 알림톡 템플릿 승인 + 위치 화면(77-C) + **위치기반서비스사업 신고 수리**.
   ★★ 자리(전부 **서버만** 쓴다 · 규칙 파일에 글자 0회 = 앱은 읽기·쓰기·목록·지우기 전부 거부):
     · `carLive/{org}_{carId}` — 차량당 **문서 하나 · 덮어쓰기**(이력 0) · 끝나면 좌표를 지운다
     · `liveView/{token}`      — 아이 한 명 · 한 다리 · 그날 하나 · **만료 뒤 지운다**
     · `departSent/{org}`      — 「출발 알림 나감」 하루 한 번 표시(`leaveSent` 와 같은 꼴 · 77-D 가 쓴다)
   ★ 업체 분리: 문서 이름 `{org}_{carId}`(② 길) + 안의 `org` 칸(③ 길) · org 는 **토큰 claim /
     운행 문서**에서만 온다(본문 불신).
   ★ 이 파일은 **firebase-admin 을 import 하지 않는다** — `A`(={db}) 를 받아 쓴다
     (묶음이 가짜 Firestore 로 그대로 돌릴 수 있다 · `lib/day-plan.js`·`lib/period.js` 와 같은 태도).
   ★ 좌표·토큰·열쇠 원문은 **기록(console)에 남기지 않는다**. */

import { randomBytes, createHash } from 'crypto';
import { isAliveUser } from './period.js';
import * as DP from './day-plan.js';

/* ── 깃발 (한 칸) ─────────────────────────────────────────────────────────── */
export const LIVE_ON = false;

/* ── 숫자 (전부 여기 한 곳) ──────────────────────────────────────────────── */
export const RUN_MS       = 2 * 3600 * 1000;   // 운행 하나의 상한 — 시작 + 2시간
export const VIEW_MS      = 2 * 3600 * 1000;   // 보기 토큰 — 발급 + 2시간(그날 자정을 넘기지 않음)
export const PUSH_MIN_MS  = 5000;              // 같은 운행에 5초 미만 간격은 거절(앱 주기 10초)
export const PUSH_EVERY   = 10000;             // 앱에 알려 주는 올리기 주기(77-C 가 쓴다)
export const ETA_MAX      = 200;               // 도착 예정 칸 수 상한
/* 한국 대략(제주·독도 포함) — 이 밖의 좌표는 받지 않는다 */
export const LAT_MIN = 33, LAT_MAX = 39, LON_MIN = 124, LON_MAX = 132;

export const COL_CAR  = 'carLive';
export const COL_VIEW = 'liveView';
export const COL_DEPART = 'departSent';

const KST = 9 * 3600 * 1000;
export const sha256 = (s) => createHash('sha256').update(String(s), 'utf8').digest('hex');

/* ── 토큰·열쇠 — **서버가 만든다**(앱이 보낸 값은 받지 않는다) ─────────────
   토큰: 16바이트(128비트) → base64url **22자** · 열쇠: 24바이트 → base64url **32자** */
export function newToken() { return randomBytes(16).toString('base64url'); }
export function newKey()   { return randomBytes(24).toString('base64url'); }
export const isToken = (s) => /^[A-Za-z0-9_-]{22}$/.test(String(s || ''));
export const isKey   = (s) => /^[A-Za-z0-9_-]{32}$/.test(String(s || ''));

/* 서버 KST 날짜 — `api/driver-auth.js kstDateStr` 과 같은 식 */
export function kstDateStr(ms) {
  const d = new Date((ms == null ? Date.now() : ms) + KST);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0')
       + '-' + String(d.getUTCDate()).padStart(2, '0');
}
/* 그날 KST 23:59:59.999 의 밀리초 */
export function kstDayEnd(ms) {
  const d = new Date((ms == null ? Date.now() : ms) + KST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999) - KST;
}

export const carDocId = (org, carId) => String(org) + '_' + String(carId);
const orgRef = (A, org) => A.db.collection('orgs').doc(String(org));

/* 다리 — 학원·공공 = 'pick'(등원) · 'drop'(하원) / 물류·택배 = 'depart'(출발) */
export function legOk(biz, leg) {
  if (biz === 'logistics' || biz === 'delivery') return leg === 'depart';
  return leg === 'pick' || leg === 'drop';
}
/* day-plan 에 넘길 다리 — 'depart' 는 기본(등원) 차량·주소를 쓴다 */
const dpLeg = (leg) => (leg === 'drop' ? 'drop' : 'pick');

/* 좌표 — 숫자이고 한국 안일 때만 */
export function geoOk(lat, lon) {
  const a = Number(lat), o = Number(lon);
  return isFinite(a) && isFinite(o) && a >= LAT_MIN && a <= LAT_MAX && o >= LON_MIN && o <= LON_MAX;
}

/* 도착 예정 — `{ 회원id: 'HH:MM' }` 꼴만 남긴다(그 밖의 칸·값은 버린다) */
export function cleanEta(eta) {
  const out = {};
  if (!eta || typeof eta !== 'object' || Array.isArray(eta)) return out;
  let n = 0;
  for (const k of Object.keys(eta)) {
    if (n >= ETA_MAX) break;
    const id = String(k);
    const v = String(eta[k] || '');
    if (!id || id.length > 40 || !/^[A-Za-z0-9_.:-]+$/.test(id)) continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) continue;
    out[id] = v; n++;
  }
  return out;
}

/* ── 업체 소유자 · 업종 · 살아 있나 ─────────────────────────────────────────
   ★ `api/driver-auth.js resolveOwnerUid`·`orgBizType`·`ownerAlive` 와 **같은 순서**다
     (77-D 에서 그쪽이 이것을 부르게 합칠 자리 — 지금은 driver-auth 를 안 건드렸다).
   ① 소유자 = `users` 에서 `orgId == org` · 기사·도우미 아님 · 승인 · 탈퇴 아님 · **하나일 때만**
     `_test` 는 마스터(`admins` 첫 문서)
   ② 업종 = 소유자 `users.bizType` → 없으면 `data/orgDriver.bizType` → 그래도 모르면 `academy`
   ③ 살아 있나 = 마스터면 참 · 아니면 `isAliveUser`(lib/period.js 한 벌) */
const BIZ_KNOWN = ['academy', 'public', 'logistics', 'delivery'];
export async function orgInfo(A, org, now) {
  const t = (now == null) ? Date.now() : now;
  const out = { ownerUid: '', alive: false, biz: 'academy', orgName: '', orgTel: '' };
  let owners = [];
  try {
    const snap = await A.db.collection('users').where('orgId', '==', String(org)).get();
    snap.forEach((d) => {
      const u = d.data() || {};
      if (u.role === 'driver' || u.role === 'helper') return;
      if (u.approved !== true || u.withdrawn === true) return;
      owners.push({ id: d.id, u: u });
    });
  } catch (e) { owners = []; }
  let bizGot = '';
  if (owners.length === 1) {
    out.ownerUid = owners[0].id;
    out.alive = isAliveUser(owners[0].u, t);
    bizGot = BIZ_KNOWN.indexOf(String(owners[0].u.bizType || '')) >= 0 ? String(owners[0].u.bizType) : '';
    try { if ((await A.db.collection('admins').doc(out.ownerUid).get()).exists) out.alive = true; } catch (e) {}
  } else if (/_test$/.test(String(org))) {
    try {
      const s = await A.db.collection('admins').limit(1).get();
      s.forEach((d) => { if (!out.ownerUid) out.ownerUid = d.id; });
      out.alive = !!out.ownerUid;
    } catch (e) {}
  }
  try {
    const os = await orgRef(A, org).collection('data').doc('orgDriver').get();
    const ov = (os.exists && os.data()) || null;
    if (ov && ov.value) {
      const o = JSON.parse(ov.value) || {};
      out.orgName = String(o.name || '');
      out.orgTel = String(o.tel || '');                         /* ★ 77-C: 기사 연락처가 없을 때 쓰는 업체 전화 */
      if (!bizGot && BIZ_KNOWN.indexOf(String(o.bizType || '')) >= 0) bizGot = String(o.bizType);
    }
  } catch (e) {}
  out.biz = bizGot || 'academy';
  return out;
}

/* 차량 이름 — `data/cars` 에서 찾는다(없으면 빈 글자) */
export async function carName(A, org, carId) {
  return (await carInfo(A, org, carId)).name;
}
/* ★ 77-C: 차량 한 대의 이름·기사 연락처 — `data/cars` 한 번 읽기.
   기사 연락처는 **차량관리 「연락처」 칸(`cars[].phone`)** 이다 — 기사 계정(PIN)에는 번호 칸이 없다. */
export async function carInfo(A, org, carId) {
  try {
    const s = await orgRef(A, org).collection('data').doc('cars').get();
    const list = JSON.parse(String(((s.exists && s.data()) || {}).value || '[]'));
    const c = Array.isArray(list) ? list.find((x) => x && String(x.id) === String(carId)) : null;
    return c ? { name: String(c.name || ''), phone: String(c.phone || '') } : { name: '', phone: '' };
  } catch (e) { return { name: '', phone: '' }; }
}
/* ★ 77-C: 위치 화면 「📞 기사에게 전화」 번호 — **한 벌**(사장님 12-01 18:17).
   ① 그 운행 차량의 기사 연락처(`cars[].phone`) → ② 없으면 업체 전화(`orgDriver.tel`) → ③ 없으면 빈 값(단추 없음).
   ★ 숫자·「-」·「+」 밖의 글자는 버린다(`tel:` 주소에 들어간다 · 9자 미만이면 번호가 아니다). */
export function telOf(carPhone, orgTel) {
  const clean = (x) => String(x || '').replace(/[^0-9+-]/g, '');
  const ok = (x) => x.replace(/[^0-9]/g, '').length >= 9;
  const a = clean(carPhone), b = clean(orgTel);
  return ok(a) ? a : (ok(b) ? b : '');
}

/* 그 차량에 **위치 공유를 동의한 사람**이 있나 — 기사(`drv_<org>_<car>`) 또는 그 차량 도우미.
   동의는 `orgs/{org}/drivers/{uid}.liveConsentAt` (start 창구가 서버에서 적는다). */
export async function carConsented(A, org, carId) {
  try {
    const s = await orgRef(A, org).collection('drivers').where('carId', '==', String(carId)).get();
    let ok = false;
    s.forEach((d) => { if (Number((d.data() || {}).liveConsentAt) > 0) ok = true; });
    return ok;
  } catch (e) { return false; }
}

/* ── 청소 — **그 업체의 만료된 문서만** 지운다(이력 0) ──────────────────────
   ★ `where('org','==',org)` 하나 — 남의 업체 문서는 **읽지도 지우지도 않는다**. */
export async function cleanOrg(A, org, now) {
  const t = (now == null) ? Date.now() : now;
  let n = 0;
  for (const col of [COL_CAR, COL_VIEW]) {
    try {
      const s = await A.db.collection(col).where('org', '==', String(org)).get();
      const dead = [];
      s.forEach((d) => {
        const v = d.data() || {};
        if (String(v.org || '') !== String(org)) return;          /* 한 번 더 — 남의 것은 안 건드린다 */
        if (!(Number(v.expiresAt) > t)) dead.push(d.ref);
      });
      for (const r of dead) { try { await r.delete(); n++; } catch (e) {} }
    } catch (e) {}
  }
  return n;
}

/* ── 보기 토큰 발급 — `issueView(A, org, m, leg, opt)` ─────────────────────
   부르는 곳(77-D): 하원 PIN(`driver-auth leaveNotify`) · 출발 알림 일괄 발송(`send-alimtalk`).
   · 차량·지점은 **서버가** `lib/day-plan.js` + **KST 오늘**로 정한다(앱이 보낸 요일·차량 불신)
   · 좌표 없는 지점이면 `place:null` — **기관 좌표로 바꾸지 않는다**(v156)
   · 같은 아이·같은 다리·같은 날은 **하나**(있으면 그 토큰을 다시 준다)
   반환: { ok:true, token, carId, reused } 또는 { ok:false, why }
     why: 'off'(깃발) · 'expired'(기간 끝) · 'badleg' · 'nocar'(그날 차량 없음)
          · 'consent'(그 차량 기사·도우미 동의 없음) · 'error'
   ★ 못 붙이면 **까닭을 돌려준다** — 77-D 가 그 까닭으로 「위치 없이 문자」로 떨어진다(사장님 판단 4). */
export async function issueView(A, org, m, leg, opt) {
  const o = opt || {};
  const now = (o.now == null) ? Date.now() : o.now;
  if (!LIVE_ON) return { ok: false, why: 'off' };
  if (!m || m.id == null || !org) return { ok: false, why: 'error' };
  const info = o.info || await orgInfo(A, org, now);
  if (!info.alive) return { ok: false, why: 'expired' };
  const biz = info.biz;
  if (!legOk(biz, leg)) return { ok: false, why: 'badleg' };
  const day = DP.todayDay(now);
  const carId = DP.dayCarOf(m, day, dpLeg(leg), biz);
  if (!carId) return { ok: false, why: 'nocar' };
  if (!(await carConsented(A, org, carId))) return { ok: false, why: 'consent' };
  const date = kstDateStr(now);
  const memberId = String(m.id);

  /* 같은 아이·다리·날이면 그 토큰을 다시 쓴다 — 그 업체 문서만 훑는다(만료는 건너뛴다) */
  try {
    const s = await A.db.collection(COL_VIEW).where('org', '==', String(org)).get();
    let hit = '';
    s.forEach((d) => {
      const v = d.data() || {};
      if (hit) return;
      if (String(v.memberId) === memberId && v.leg === leg && v.day === date
          && Number(v.expiresAt) > now && !v.closed) hit = d.id;
    });
    if (hit) return { ok: true, token: hit, carId: carId, reused: true };
  } catch (e) { return { ok: false, why: 'error' }; }

  const p = DP.dayPlaceOf(m, day, dpLeg(leg), biz);
  const place = (p && geoOk(p.lat, p.lon))
    ? { label: String(p.loc || ''), lat: Number(p.lat), lon: Number(p.lon) } : null;
  const token = newToken();
  const ci = await carInfo(A, org, carId);
  const doc = {
    org: String(org), memberId: memberId, carId: String(carId), leg: leg, day: date,
    name: String(m.name || ''), place: place,
    orgName: String(o.orgName || info.orgName || ''),
    carName: String(o.carName != null ? o.carName : ci.name),
    /* ★ 77-C: 「📞 기사에게 전화」 — 발급 때 한 번 정해 둔다(보기마다 `data/cars` 를 또 읽지 않게).
       보는 쪽에는 **wait·live 일 때만** 나간다(viewOf). */
    driverTel: telOf(ci.phone, info.orgTel),
    /* ★ 77-C2: 업종(앱 내부 값 넷 — academy·public·logistics·delivery) — 위치 화면이 업종 낱말을 정확히 쓰게.
       발급 때 한 번 둔다(보기마다 읽기 0 추가) · expired 응답에는 칸이 없다. */
    biz: (BIZ_KNOWN.indexOf(String(biz)) >= 0 ? String(biz) : ''),
    issuedAt: now, expiresAt: Math.min(now + VIEW_MS, kstDayEnd(now)), closed: ''
  };
  try { await A.db.collection(COL_VIEW).doc(token).set(doc); }
  catch (e) { return { ok: false, why: 'error' }; }
  return { ok: true, token: token, carId: String(carId), reused: false };
}

/* ── 「출발 알림 나감」 하루 한 번 표시 — `leaveSent`(lib/send-guard.js)와 **같은 꼴** ──
   `departSent/{org}` = { day, ids:{회원id:true} } · 날짜가 바뀌면 덮어쓴다(이력 0) · 트랜잭션.
   ★ **정말 나갔을 때만** 찍는다(`sent > 0` — v275 보정1) — 그 판단은 부르는 쪽(77-D)이 한다. */
export async function markDepartSent(A, org, memberId, now) {
  const id = String(memberId || '');
  if (!org || !id) return false;
  const ref = A.db.collection(COL_DEPART).doc(String(org));
  const day = kstDateStr(now);
  try {
    await A.db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const cur = (s.exists && s.data()) || null;
      const ids = (cur && String(cur.day || '') === day && cur.ids && typeof cur.ids === 'object') ? cur.ids : {};
      ids[id] = true;
      tx.set(ref, { day: day, ids: ids, updatedAt: (now == null ? Date.now() : now) });
    });
    return true;
  } catch (e) { return false; }
}
export async function departSentToday(A, org, memberId, now) {
  const id = String(memberId || '');
  if (!org || !id) return false;
  try {
    const s = await A.db.collection(COL_DEPART).doc(String(org)).get();
    if (!s.exists) return false;
    const v = s.data() || {};
    if (String(v.day || '') !== kstDateStr(now)) return false;
    return ((v.ids || {})[id] === true);
  } catch (e) { return false; }
}

/* ── 보기 — 그 아이에게 보일 것만 만든다 (B-2 칸 전수 · 이 밖의 칸 0) ─────────
   상태 판정은 **원본**(`orgs/{org}/carState/{carId}`)을 본다 — 새 원본을 만들지 않는다:
     하원 `dropDone[id] === 오늘` → done · 물류·택배 `delivDone[id] === 오늘` → done
     등원 `ride[id].on === false` **(그 끔이 오늘 것 — `rideOffToday`)** → ended (「태웠다」와 「오늘 안 탐」이 같은 값이라 중립 문구)
   ★ 77-C: B-2 에 **`driverTel`** 한 칸 — wait·live 일 때만 있다(사장님 12-01 18:17).
   ★ 77-C2: B-2 에 **`biz`** 한 칸(academy·public·logistics·delivery) — wait·live·done·ended 에 있고 **expired 에는 없다**
     (있는지 없는지 새지 않게 — 다른 칸과 같은 원칙 · 옛 토큰처럼 발급 때 칸이 없었으면 빈 글자).
   ★ done·ended·expired 면 **차량 위치를 아예 안 준다**(내린 뒤 같은 차 다른 아이 동선을 못 본다). */
const EXPIRED = Object.freeze({ ok: true, state: 'expired', orgName: '', carName: '', name: '',
  leg: '', place: null, car: null, eta: '', doneAt: '' });
export function expiredView() { return Object.assign({}, EXPIRED); }

export async function viewOf(A, token, now) {
  const t = (now == null) ? Date.now() : now;
  if (!isToken(token)) return expiredView();
  let v;
  try {
    const s = await A.db.collection(COL_VIEW).doc(String(token)).get();
    if (!s.exists) return expiredView();
    v = s.data() || {};
  } catch (e) { return expiredView(); }
  if (!(Number(v.expiresAt) > t) || v.closed || String(v.day || '') !== kstDateStr(t)) return expiredView();
  const base = {
    ok: true, state: 'wait',
    orgName: String(v.orgName || ''), carName: String(v.carName || ''), name: String(v.name || ''),
    leg: String(v.leg || ''),
    biz: (BIZ_KNOWN.indexOf(String(v.biz || '')) >= 0 ? String(v.biz) : ''),   /* ★ 77-C2 · expired 에는 없다 */
    place: (v.place && geoOk(v.place.lat, v.place.lon))
      ? { label: String(v.place.label || ''), lat: Number(v.place.lat), lon: Number(v.place.lon) } : null,
    car: null, eta: '', doneAt: ''
  };
  const org = String(v.org || ''), carId = String(v.carId || ''), mid = String(v.memberId || '');
  const date = kstDateStr(t);

  /* ★ 77-C: 「📞 기사에게 전화」 — **wait·live 일 때만** 칸이 생긴다(done·ended·expired 에는 칸 자체가 없다).
     번호가 없으면(차량 연락처·업체 전화 둘 다 없음) 빈 값 → 화면은 단추를 안 그린다. */
  const tel = String(v.driverTel || '');
  const withTel = (o) => { o.driverTel = tel; return o; };

  /* 그 아이 상태 — 원본 */
  try {
    const cs = await orgRef(A, org).collection('carState').doc(carId).get();
    const st = JSON.parse(String(((cs.exists && cs.data()) || {}).value || '{}')) || {};
    /* ★ 77-D: 완료 **시각**(`dropAt`·`delivAt` HH:MM — 앱이 날짜 칸 옆에 적는다)으로 `doneAt` 을 채운다 ·
       옛 자료(시각 없음)는 빈 값 그대로 · 꼴이 HH:MM 이 아니면 버린다 */
    const hm = (x) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(x || '')) ? String(x) : '');
    if (v.leg === 'drop' && String((st.dropDone || {})[mid] || '') === date) { base.state = 'done'; base.doneAt = hm((st.dropAt || {})[mid]); return base; }
    if (v.leg === 'depart' && String((st.delivDone || {})[mid] || '') === date) { base.state = 'done'; base.doneAt = hm((st.delivAt || {})[mid]); return base; }
    /* ★ 77-C: 「끔」이 **오늘 것**일 때만 ended — 어제 끈 것(`offDay` 가 어제)·기준일 뒤의 날짜 없는 옛 꺼짐은
       앱이 이미 풀어 보여 준다(`rideRollover`). 같은 뜻을 `lib/day-plan.js rideOffToday` 한 벌로 본다. */
    if (v.leg === 'pick' && st.ride && DP.rideOffToday(st.ride[mid], 'on', date, '')) { base.state = 'ended'; return base; }
  } catch (e) {}

  /* 차량 — 같은 날 · 같은 다리의 운행만 · 끝났으면 ended */
  try {
    const s = await A.db.collection(COL_CAR).doc(carDocId(org, carId)).get();
    if (!s.exists) return withTel(base);                          /* 아직 출발 전 */
    const c = s.data() || {};
    if (String(c.org || '') !== org || String(c.carId || '') !== carId) return withTel(base);
    if (String(c.day || '') !== date || c.leg !== v.leg) return withTel(base);   /* 다른 다리 운행은 안 보여 준다 */
    if (c.ended) { base.state = 'ended'; return base; }
    if (!(Number(c.expiresAt) > t)) { base.state = 'ended'; return base; }
    base.eta = String(((c.eta || {})[mid]) || '');
    if (geoOk(c.lat, c.lon) && Number(c.at) > 0) {
      base.state = 'live';
      base.car = { lat: Number(c.lat), lon: Number(c.lon), at: Number(c.at) };
    }
  } catch (e) {}
  return withTel(base);
}

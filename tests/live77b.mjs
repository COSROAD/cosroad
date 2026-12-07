/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR, join } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '..').replace(/\\/g, '/');
/* 코스로드77-B — 실시간 위치 **서버 뼈대**(꺼진 채) · 설계 결과_77B0 C-3 1~7
   보는 것
     ⓞ 깃발 꺼짐(실제 `api/live.js` 그대로) — 다섯 동작 모두 `why:'off'` · Firestore 0
     ① 토큰 22자 · 겹침 0 · 앱이 보낸 토큰 무시
     ② start — 기간 끝 · 남의 차량 · 도우미 배정 · 동의 · 관리자 차량 확인 · 둘러보기 · 익명
     ③ push — 열쇠 · 갈아 낀 운행 · 만료 · stop 뒤 · 5초 · 좌표 범위 · 기록에 좌표 0 · Origin 없음
     ④ view — **칸 전수 밖 0** · 다른 아이 0 · done/ended 뒤 위치 0 · 없는 토큰 = 남의 토큰 = 같은 답
     ⑤ 그날 차량·지점 — `lib/day-plan.js` + KST 오늘 · 좌표 없으면 place:null
     ⑥ 하루 한 번 — 같은 아이·다리·날 토큰 하나 · `departSent`
     ⑦ 로그아웃 짝(서버) — stop 멱등 · 청소는 **그 업체 만료 문서만**
     ⑧ 자리·문서 — `api/` 12 · `search-addr` 지움 · 빈도 표 · 규칙 0줄
   ★ 가짜 firebase-admin(모듈 고리로 바꿔 끼움) · 실서비스 Firestore 0 · 바깥 통신 0.
   ★ 깃발을 켠 판은 **임시 폴더에 만든 사본**으로만 돌린다(저장소 파일은 그대로 `false`). */
import fs from 'fs';
import os from 'os';
import cp from 'child_process';
import { registerHooks } from 'module';

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 60)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);

/* ── 가짜 firebase-admin ─────────────────────────────────────────────── */
const FB = globalThis.__FB = { db: null, auth: null };
const STUB = {
  'firebase-admin/app': 'export const initializeApp=()=>{}; export const getApps=()=>[1]; export const cert=(x)=>x;',
  'firebase-admin/auth': 'export const getAuth=()=>globalThis.__FB.auth;',
  'firebase-admin/firestore': 'export const getFirestore=()=>globalThis.__FB.db;'
};
registerHooks({
  resolve(spec, ctx, next) {
    if (STUB[spec]) return { url: 'data:text/javascript,' + encodeURIComponent(STUB[spec]), shortCircuit: true };
    return next(spec, ctx);
  }
});
process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"x"}';

let NOW = Date.UTC(2026, 10, 30, 6, 0, 0);          /* 2026-11-30 15:00 KST · 월요일 */
Date.now = () => NOW;

/* 가짜 Firestore — 경로 글자로 문서를 둔다 · 읽기·쓰기·지우기를 센다 */
const S = { docs: {}, reads: 0, writes: 0, deletes: 0, tokens: {}, logs: [] };
function reset() { S.docs = {}; S.reads = 0; S.writes = 0; S.deletes = 0; }
function snap(path) {
  const id = path.slice(path.lastIndexOf('/') + 1);
  const has = Object.prototype.hasOwnProperty.call(S.docs, path);
  return { exists: has, id: id, data: () => (has ? JSON.parse(JSON.stringify(S.docs[path])) : undefined), ref: ref(path) };
}
function ref(path) {
  return {
    _p: path, id: path.slice(path.lastIndexOf('/') + 1),
    get: async () => { S.reads++; return snap(path); },
    set: async (d, opt) => { S.writes++; S.docs[path] = (opt && opt.merge) ? Object.assign({}, S.docs[path] || {}, d) : JSON.parse(JSON.stringify(d)); },
    delete: async () => { S.deletes++; delete S.docs[path]; },
    collection: (c) => col(path + '/' + c)
  };
}
function col(prefix) {
  const list = (pred) => ({
    get: async () => {
      const rows = Object.keys(S.docs).filter((p) => p.indexOf(prefix + '/') === 0
        && p.slice(prefix.length + 1).indexOf('/') < 0 && pred(S.docs[p]));
      S.reads += Math.max(1, rows.length);
      return { forEach: (f) => rows.forEach((p) => f(snap(p))), size: rows.length };
    }
  });
  return {
    doc: (id) => ref(prefix + '/' + id),
    where: (f, op, v) => list((d) => d && d[f] === v),
    limit: () => list(() => true)
  };
}
FB.db = {
  collection: (c) => col(c),
  runTransaction: async (fn) => {
    const w = [];
    const tx = { get: async (r) => { S.reads++; return snap(r._p); },
                 set: (r, d) => { w.push([r._p, d]); } };
    const out = await fn(tx);
    w.forEach(([p, d]) => { S.writes++; S.docs[p] = JSON.parse(JSON.stringify(d)); });
    return out;
  }
};
FB.auth = { verifyIdToken: async (t) => { if (!S.tokens[t]) throw new Error('bad'); return S.tokens[t]; } };
const realLog = console.log;

/* ── 깃발을 켠 사본 만들기(임시 폴더 · 저장소는 안 건드린다) ───────────── */
const TMP = fs.mkdtempSync(join(os.tmpdir(), 'live77b-'));
const U = (p) => pathToFileURL(COS_ROOT + '/' + p).href;
/* ★ 77-C: 이 묶음은 **77-B 회차의 기록**이다 — 그 커밋의 글로 잰다(77-C 가 B-2 에 `driverTel` 한 칸을 더해
   작업트리로 재면 「칸 전수」가 거짓으로 깨진다). 77-C 의 칸·판정은 `live77c.mjs` 가 잰다. */
const B_REF = process.env.COS_SRC_NEW_REF || '9af9a21';
const atRef = (f) => LF(cp.execSync('git -C ' + COS_ROOT + ' show ' + B_REF + ':' + f, { maxBuffer: 1 << 26 }).toString());
const CORE_SRC = atRef('lib/live-core.js');
const API_SRC = atRef('api/live.js');
const coreOn = CORE_SRC.replace('export const LIVE_ON = false;', 'export const LIVE_ON = true;').replace("export const LIVE_ORGS = ['_test'];", "export const LIVE_ORGS = ['*'];")   /* ★ 77-G: 기관 목록 — 켠 판 = 전체 */
  .replace("from './period.js'", "from '" + U('lib/period.js') + "'")
  .replace("from './day-plan.js'", "from '" + U('lib/day-plan.js') + "'");
fs.writeFileSync(join(TMP, 'core.mjs'), coreOn);
const apiOn = API_SRC.replace("from '../lib/live-core.js'", "from '" + pathToFileURL(join(TMP, 'core.mjs')).href + "'")
  .replace("from '../lib/send-guard.js'", "from '" + U('lib/send-guard.js') + "'")
  .replace("from '../lib/rate-limit.js'", "from '" + U('lib/rate-limit.js') + "'");
fs.writeFileSync(join(TMP, 'api.mjs'), apiOn);

const OFF_API = (await import(U('api/live.js'))).default;
const OFF_CORE = await import(U('lib/live-core.js'));
const LV = await import(pathToFileURL(join(TMP, 'core.mjs')).href);
const API = (await import(pathToFileURL(join(TMP, 'api.mjs')).href)).default;

/* 요청·응답 */
function rq(body, tok, origin) {
  return { method: 'POST', body: body,
    headers: Object.assign(origin === null ? {} : { origin: origin || 'https://cosroad.com' },
      tok ? { authorization: 'Bearer ' + tok } : {}, { 'x-forwarded-for': '1.2.3.4' }),
    socket: {} };
}
function rs() {
  const r = { code: 0, body: null, h: {} };
  r.setHeader = (k, v) => { r.h[k.toLowerCase()] = v; };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  r.end = () => r;
  return r;
}
async function call(body, tok, origin, fn) {
  const r = rs();
  const logs = [];
  console.log = (...a) => logs.push(a.map(String).join(' '));
  try { await (fn || API)(rq(body, tok, origin), r); } finally { console.log = realLog; }
  S.logs.push(...logs);
  return r;
}

/* ── 씨앗 — 업체 A(학원) · 업체 B · 기간 끝 업체 C ────────────────────── */
const ORG = 'academy_acme', ORG_B = 'academy_beta', ORG_X = 'academy_dead';
const DAY = 86400000;
const M = [
  { id: 1, name: '가하은', carId: 'car1', phone: '01011112222', lat: 37.45, lon: 126.70, location: '인천 1' },
  { id: 2, name: '나도윤', carId: 'car1', phone: '01033334444', lat: 37.46, lon: 126.71, location: '인천 2' },
  /* 월요일만 하원차 car2 · 하차 장소 다름 */
  { id: 3, name: '다가을', carId: 'car1', phone: '01055556666', lat: 37.47, lon: 126.72, location: '인천 3',
    byDay: { '월': { carIdDrop: 'car2', dropLoc: '피아노학원', dropLat: 37.48, dropLon: 126.73 } } },
  { id: 4, name: '라좌표', carId: 'car1', phone: '01077778888', location: '좌표 없음' }
];
function seed() {
  reset();
  const put = (p, d) => { S.docs[p] = d; };
  put('users/OWNER', { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false, paidUntil: NOW + 30 * DAY });
  put('users/OWNER_B', { orgId: ORG_B, bizType: 'academy', approved: true, withdrawn: false, paidUntil: NOW + 30 * DAY });
  put('users/OWNER_X', { orgId: ORG_X, bizType: 'academy', approved: true, withdrawn: false, paidUntil: NOW - DAY });
  put('users/drv_' + ORG + '_car1', { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' });
  put('users/drv_' + ORG + '_car2', { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car2' });
  put('users/drv_' + ORG_X + '_car1', { role: 'driver', driverOrg: ORG_X, ownerUid: 'OWNER_X', carId: 'car1' });
  put('users/hlp_' + ORG + '_st1', { role: 'helper', driverOrg: ORG, ownerUid: 'OWNER', staffId: 'st1' });
  put('users/hlp_' + ORG + '_st2', { role: 'helper', driverOrg: ORG, ownerUid: 'OWNER', staffId: 'st2' });
  put('orgs/' + ORG + '/drivers/drv_' + ORG + '_car1', { carId: 'car1', ownerUid: 'OWNER' });
  put('orgs/' + ORG + '/drivers/drv_' + ORG + '_car2', { carId: 'car2', ownerUid: 'OWNER' });
  put('orgs/' + ORG + '/drivers/hlp_' + ORG + '_st1', { role: 'helper', staffId: 'st1', carId: 'car2', ownerUid: 'OWNER' });
  put('orgs/' + ORG + '/drivers/hlp_' + ORG + '_st2', { role: 'helper', staffId: 'st2', carId: '', ownerUid: 'OWNER' });
  put('orgs/' + ORG_X + '/drivers/drv_' + ORG_X + '_car1', { carId: 'car1', ownerUid: 'OWNER_X' });
  put('orgs/' + ORG + '/data/members', { value: JSON.stringify(M) });
  put('orgs/' + ORG + '/data/cars', { value: JSON.stringify([{ id: 'car1', name: '1호차' }, { id: 'car2', name: '2호차' }]) });
  put('orgs/' + ORG + '/data/orgDriver', { value: JSON.stringify({ name: '코스로드학원', bizType: 'academy' }) });
  S.tokens = {
    DRV1: { uid: 'drv_' + ORG + '_car1', driver: true, org: ORG, carId: 'car1', firebase: { sign_in_provider: 'custom' } },
    DRV2: { uid: 'drv_' + ORG + '_car2', driver: true, org: ORG, carId: 'car2', firebase: { sign_in_provider: 'custom' } },
    DRVX: { uid: 'drv_' + ORG_X + '_car1', driver: true, org: ORG_X, carId: 'car1', firebase: { sign_in_provider: 'custom' } },
    HLP1: { uid: 'hlp_' + ORG + '_st1', helper: true, org: ORG, staffId: 'st1', firebase: { sign_in_provider: 'custom' } },
    HLP2: { uid: 'hlp_' + ORG + '_st2', helper: true, org: ORG, staffId: 'st2', firebase: { sign_in_provider: 'custom' } },
    OWN: { uid: 'OWNER', firebase: { sign_in_provider: 'password' } },
    OWNB: { uid: 'OWNER_B', firebase: { sign_in_provider: 'password' } },
    ANON: { uid: 'anon1', firebase: { sign_in_provider: 'anonymous' } }
  };
}
const consent = (uid) => { S.docs['orgs/' + ORG + '/drivers/' + uid].liveConsentAt = NOW; };
const runDoc = (org, car) => S.docs['carLive/' + org + '_' + car];

/* ════════════════════════════════════════════════════════════════════ */
console.log(NL + '════ ⓞ 깃발 꺼짐 — 실제 `api/live.js` 그대로 (저장소 판)');
{
  /* ★ 77-G: 깃발이 **기관 목록**(`LIVE_ORGS = ['_test']`)이 되었다 — 이 묶음의 ORG 는 목록 밖이라 **꺼짐**이다.
     · 본문에 기관이 있는 셋(push·eta·stop)은 **읽기 0** 으로 off · start 는 로그인 확인 뒤(기관을 토큰에서 알아야 한다) off ·
       view 는 토큰 꼴이 틀리면 읽기 없이 「만료」(꼴이 맞으면 보기 문서 하나를 읽고 그 기관이 꺼졌으면 off — ⑤ 아래) */
  ck('저장소 `LIVE_ORGS` = ["_test"] (77-G 1단계)', JSON.stringify(OFF_CORE.LIVE_ORGS), '["_test"]');
  seed();
  const r0 = S.reads + S.writes + S.deletes;
  for (const a of ['push', 'eta', 'stop']) {
    const r = await call({ action: a, t: 'x', org: ORG, carId: 'car1', key: 'k' }, 'DRV1', undefined, OFF_API);
    ck('[' + a + '] → 200 · why:off', r.code + '/' + (r.body && r.body.why), '200/off');
  }
  ck('★ 목록 밖 기관 push·eta·stop — Firestore 읽기·쓰기·지우기 0', S.reads + S.writes + S.deletes - r0, 0);
  const rs = await call({ action: 'start', org: ORG, carId: 'car1', leg: 'drop' }, 'DRV1', undefined, OFF_API);
  ck('[start] → 200 · why:off (로그인 확인 뒤)', rs.code + '/' + (rs.body && rs.body.why), '200/off');
  const r1 = S.writes + S.deletes;
  const rv = await call({ action: 'view', t: 'x' }, null, undefined, OFF_API);
  ck('[view] 꼴 틀린 토큰 → 만료 · 쓰기는 빈도 기록 1뿐', (rv.body && rv.body.state) + '/' + (S.writes + S.deletes - r1), 'expired/1');
  const iv = await OFF_CORE.issueView(FB, ORG, M[0], 'drop');
  ck('★ 발급(issueView)도 꺼짐 까닭을 돌려준다', iv.ok + '/' + iv.why, 'false/off');
}

console.log(NL + '════ ① 토큰 22자 · 겹침 0 · 앱이 보낸 토큰 무시');
{
  const set = new Set(); let bad = 0;
  for (let i = 0; i < 1000; i++) { const t = LV.newToken(); if (!LV.isToken(t)) bad++; set.add(t); }
  ck('1,000번 만들어 꼴이 어긋난 수', bad, 0);
  ck('  겹침 0 (서로 다른 수 1,000)', set.size, 1000);
  ck('  길이 22 · base64url', /^[A-Za-z0-9_-]{22}$/.test(LV.newToken()), true);
  ck('열쇠 32자', LV.newKey().length + '/' + LV.isKey(LV.newKey()), '32/true');
  seed(); consent('drv_' + ORG + '_car1');
  const iv = await LV.issueView(FB, ORG, Object.assign({ token: 'AAAAAAAAAAAAAAAAAAAAAA' }, M[0]), 'drop');
  ck('발급 성공', iv.ok, true);
  ck('★ 앱(자료)이 준 토큰 글자를 쓰지 않는다', iv.token === 'AAAAAAAAAAAAAAAAAAAAAA', false);
  const v = await call({ action: 'view', t: 'AAAAAAAAAAAAAAAAAAAAAA' });
  ck('  그 글자로는 못 본다', v.body.state, 'expired');
  const doc = S.docs['liveView/' + iv.token];
  ck('토큰 문서 칸', Object.keys(doc).sort().join(','),
    'carId,carName,closed,day,expiresAt,issuedAt,leg,memberId,name,org,orgName,place');
  ck('  만료 = 발급 + 2시간(자정 안)', doc.expiresAt - doc.issuedAt, 2 * 3600 * 1000);
}

console.log(NL + '════ ② start — 문지기');
{
  seed();
  let r = await call({ action: 'start', leg: 'drop' }, null);
  ck('로그인 없음 → 401', r.code, 401);
  r = await call({ action: 'start', leg: 'drop' }, 'ANON');
  ck('익명 → 401', r.code, 401);
  r = await call({ action: 'start', leg: 'drop' }, 'DRVX');
  ck('★ 기간 끝 업체 기사 → 403 denied', r.code + '/' + r.body.why, '403/denied');
  ck('  그때 운행 문서 0', !!runDoc(ORG_X, 'car1'), false);
  r = await call({ action: 'start', leg: 'drop' }, 'DRV1');
  ck('처음(동의 전) → why:consent', r.code + '/' + r.body.why, '200/consent');
  ck('  동의 전에는 운행 문서를 안 만든다', !!runDoc(ORG, 'car1'), false);
  r = await call({ action: 'start', leg: 'drop', consent: true, carId: 'car2', org: ORG_B }, 'DRV1');
  ck('동의와 함께 → 성공', r.body.ok, true);
  ck('  서버가 동의를 적었다', S.docs['orgs/' + ORG + '/drivers/drv_' + ORG + '_car1'].liveConsentAt, NOW);
  ck('★ 본문 carId·org 를 믿지 않는다 — 토큰 차량 car1 문서', !!runDoc(ORG, 'car1') && !runDoc(ORG, 'car2') && !runDoc(ORG_B, 'car2'), true);
  ck('  열쇠 32자 · 주기 10초 · 만료 2시간', r.body.key.length + '/' + r.body.every + '/' + (r.body.expiresAt - NOW), '32/10000/7200000');
  const d = runDoc(ORG, 'car1');
  ck('★ 문서에 열쇠 원문이 없다(해시만)', JSON.stringify(d).indexOf(r.body.key) < 0 && d.keyHash === LV.sha256(r.body.key), true);
  ck('  운행 문서 칸', Object.keys(d).sort().join(','),
    'acc,at,by,carId,day,ended,eta,expiresAt,keyHash,lat,leg,lon,org,runId,startedAt');
  r = await call({ action: 'start', leg: 'pick', consent: true }, 'HLP2');
  ck('★ 배정 없는 도우미 → 403 nocar', r.code + '/' + r.body.why, '403/nocar');
  r = await call({ action: 'start', leg: 'drop', consent: true, carId: 'car1' }, 'HLP1');
  ck('도우미 — 배정 문서(car2)로 연다', r.body.ok && !!runDoc(ORG, 'car2') && runDoc(ORG, 'car2').by, 'hlp_' + ORG + '_st1');
  r = await call({ action: 'start', leg: 'depart', consent: true }, 'DRV2');
  ck('학원에서 다리 depart → 400 badleg', r.code + '/' + r.body.why, '400/badleg');
  r = await call({ action: 'start', leg: 'pick', org: ORG, carId: 'car9' }, 'OWN');
  ck('관리자 — 없는 차량 → 400 nocar', r.code + '/' + r.body.why, '400/nocar');
  r = await call({ action: 'start', leg: 'pick', org: ORG, carId: 'car2' }, 'OWN');
  ck('관리자 — 그 업체 차량이면 연다', r.body.ok, true);
  r = await call({ action: 'start', leg: 'pick', org: ORG, carId: 'car1' }, 'OWNB');
  ck('★ 남의 업체 관리자 → 403', r.code, 403);
  r = await call({ action: 'start', leg: 'pick', org: 'x_demo', carId: 'car1' }, 'OWN');
  ck('둘러보기(_demo) → 403', r.code, 403);
  r = await call({ action: 'start', leg: 'pick' }, 'DRV1', null);
  ck('Origin 없는 start → 403 origin', r.code + '/' + r.body.why, '403/origin');
  r = await call({ action: 'start', leg: 'pick' }, 'DRV1', 'https://evil.example');
  ck('남의 출처 → 403 origin', r.code + '/' + r.body.why, '403/origin');
}

console.log(NL + '════ ③ push — 열쇠 · 5초 · 범위 · 만료 · stop 뒤');
{
  seed(); consent('drv_' + ORG + '_car1');
  NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
  const st = (await call({ action: 'start', leg: 'drop' }, 'DRV1')).body;
  const P = (o, origin) => call(Object.assign({ action: 'push', org: ORG, carId: 'car1', key: st.key }, o), null, origin);
  NOW += 10000;
  let r = await P({ lat: 37.461234, lon: 126.705678, acc: 12 }, null);
  ck('★ Origin 없는 push(안드로이드 꼴) → 성공', r.code + '/' + r.body.ok, '200/true');
  ck('  한 점 덮어쓰기', runDoc(ORG, 'car1').lat + ',' + runDoc(ORG, 'car1').lon, '37.461234,126.705678');
  const w0 = S.writes;
  NOW += 3000;
  r = await P({ lat: 37.47, lon: 126.71 });
  ck('★ 5초 미만 → 429 · 쓰기 0', r.code + '/' + (S.writes - w0), '429/0');
  NOW += 7000;
  r = await P({ lat: 40.5, lon: 126.7 });
  ck('한국 밖 좌표 → 400 geo', r.code + '/' + r.body.why, '400/geo');
  r = await P({ lat: 37.47, lon: 126.71, key: LV.newKey() });
  ck('★ 틀린 열쇠 → 403 key', r.code + '/' + r.body.why, '403/key');
  r = await P({ lat: 37.47, lon: 126.71, carId: 'car2' });
  ck('  같은 열쇠로 남의 차량 → 404(문서 없음)', r.code, 404);
  /* 갈아 낀 운행 — 옛 열쇠는 안 된다(나중에 start 한 쪽이 이김) */
  const st2 = (await call({ action: 'start', leg: 'drop' }, 'DRV1')).body;
  NOW += 10000;
  r = await P({ lat: 37.47, lon: 126.71 });
  ck('★ 다시 start 한 뒤 옛 열쇠 → 403 key', r.code + '/' + r.body.why, '403/key');
  r = await P({ lat: 37.47, lon: 126.71, key: st2.key });
  ck('  새 열쇠는 된다', r.body.ok, true);
  /* eta */
  r = await call({ action: 'eta', org: ORG, carId: 'car1', key: st2.key,
                   eta: { 1: '15:20', 2: '25:00', 'a b': '15:30', 3: '15:40', x: { y: 1 } } });
  ck('eta — `HH:MM` 꼴만 남긴다', JSON.stringify(runDoc(ORG, 'car1').eta), '{"1":"15:20","3":"15:40"}');
  /* 기록에 좌표 0 */
  const all = S.logs.join(NL);
  ck('★ 기록(console)에 좌표·열쇠 0', /37\.4|126\.7/.test(all) || all.indexOf(st2.key) >= 0, false);
  /* stop 뒤 */
  r = await call({ action: 'stop', org: ORG, carId: 'car1', key: st2.key }, null, null);
  ck('stop(열쇠 · Origin 없음) → 성공', r.body.ok + '/' + r.body.had, 'true/true');
  ck('★ 닫으면 좌표·열쇠·도착 예정을 지운다', JSON.stringify([runDoc(ORG, 'car1').lat, runDoc(ORG, 'car1').keyHash, runDoc(ORG, 'car1').eta]), '[null,"",{}]');
  NOW += 10000;
  r = await P({ lat: 37.47, lon: 126.71, key: st2.key });
  ck('★ stop 뒤 push → 404 ended', r.code + '/' + r.body.why, '404/ended');
  /* 만료 */
  const st3 = (await call({ action: 'start', leg: 'drop' }, 'DRV1')).body;
  NOW += 2 * 3600 * 1000 + 1;
  r = await P({ lat: 37.47, lon: 126.71, key: st3.key });
  ck('★ 2시간 지나면 → 410 expired', r.code + '/' + r.body.why, '410/expired');
  NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
}

console.log(NL + '════ ④ view — 칸 전수 · 다른 아이 0 · 끝나면 위치 0');
{
  seed(); consent('drv_' + ORG + '_car1');
  const iv = await LV.issueView(FB, ORG, M[0], 'drop');           /* 가하은 · 하원 car1 */
  const st = (await call({ action: 'start', leg: 'drop', eta: { 1: '15:20', 2: '15:25' } }, 'DRV1')).body;
  let v = await call({ action: 'view', t: iv.token });
  ck('출발했지만 위치 전 → wait · car null', v.body.state + '/' + v.body.car, 'wait/null');
  NOW += 10000;
  await call({ action: 'push', org: ORG, carId: 'car1', key: st.key, lat: 37.455, lon: 126.705 });
  v = await call({ action: 'view', t: iv.token });
  const KEYS = 'car,doneAt,eta,leg,name,ok,orgName,carName,place,state'.split(',').sort().join(',');
  ck('★★ 응답 칸 = B-2 전수(밖의 칸 0)', Object.keys(v.body).sort().join(','), KEYS);
  ck('  live · 차량 한 점', v.body.state + '/' + v.body.car.lat, 'live/37.455');
  ck('  car 칸 = lat·lon·at 셋', Object.keys(v.body.car).sort().join(','), 'at,lat,lon');
  ck('  place 칸 = label·lat·lon 셋', Object.keys(v.body.place).sort().join(','), 'label,lat,lon');
  ck('  도착 예정은 **그 아이 몫 하나**', v.body.eta, '15:20');
  const txt = JSON.stringify(v.body);
  ck('★★ 다른 아이 이름·번호·id 0', /나도윤|다가을|라좌표|0103333|15:25/.test(txt), false);
  ck('  업체·차량 이름', v.body.orgName + '/' + v.body.carName, '코스로드학원/1호차');
  ck('  머리말 no-store · no-referrer', v.h['cache-control'] + '/' + v.h['referrer-policy'], 'no-store/no-referrer');
  /* 그 아이 하차 완료 → done · 위치 0 */
  S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify({ dropDone: { 1: '2026-11-30' } }) };
  v = await call({ action: 'view', t: iv.token });
  ck('★ 그 아이 하차 완료 → done · car null', v.body.state + '/' + v.body.car, 'done/null');
  ck('  그때 도착 예정도 비운다', v.body.eta, '');
  /* 어제 하차 완료는 아님 */
  S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify({ dropDone: { 1: '2026-11-29' } }) };
  v = await call({ action: 'view', t: iv.token });
  ck('  (대조) 어제 날짜면 live 그대로', v.body.state, 'live');
  /* 운행 끝 → ended */
  await call({ action: 'stop', org: ORG, carId: 'car1', key: st.key }, null, null);
  v = await call({ action: 'view', t: iv.token });
  ck('★ 운행 닫힘 → ended · car null', v.body.state + '/' + v.body.car, 'ended/null');
  /* 다른 다리 운행은 안 보여 준다 */
  const st2 = (await call({ action: 'start', leg: 'pick' }, 'DRV1')).body;
  NOW += 10000;
  await call({ action: 'push', org: ORG, carId: 'car1', key: st2.key, lat: 37.455, lon: 126.705 });
  v = await call({ action: 'view', t: iv.token });
  ck('★ 하원 토큰으로 등원 운행 위치 → wait · car null', v.body.state + '/' + v.body.car, 'wait/null');
  /* 등원 토큰 — 태움(on:false) → ended */
  const ivp = await LV.issueView(FB, ORG, M[1], 'pick');
  v = await call({ action: 'view', t: ivp.token });
  ck('등원 토큰 · 같은 다리 운행 → live', v.body.state, 'live');
  S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify({ ride: { 2: { on: false } } }) };
  v = await call({ action: 'view', t: ivp.token });
  ck('★ 등원 픽업됨(on:false) → ended(중립) · car null', v.body.state + '/' + v.body.car, 'ended/null');
  /* 없는 토큰 = 남의 업체 토큰 = 만료 = 같은 답 */
  const fake = await call({ action: 'view', t: LV.newToken() });
  const junk = await call({ action: 'view', t: '../../users/OWNER' });
  S.docs['liveView/BBBBBBBBBBBBBBBBBBBBBB'] = { org: ORG_B, memberId: '1', carId: 'car1', leg: 'drop', day: '2026-11-30',
    name: '남의아이', place: null, orgName: 'B', carName: 'B1', issuedAt: NOW, expiresAt: NOW - 1, closed: '' };
  const other = await call({ action: 'view', t: 'BBBBBBBBBBBBBBBBBBBBBB' });
  NOW += 3 * 3600 * 1000;
  const old = await call({ action: 'view', t: iv.token });
  NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
  const same = [fake, junk, other, old].map((x) => JSON.stringify(x.body));
  ck('★★ 없는 토큰 · 이상한 글자 · 만료 · 2시간 뒤가 **같은 답**', new Set(same).size, 1);
  ck('  그 답 = expired · 칸 전수 같음', fake.body.state + '/' + Object.keys(fake.body).sort().join(','), 'expired/' + KEYS);
  ck('  그 답에 이름 0', /남의아이|가하은/.test(same.join('')), false);
}

console.log(NL + '════ ⑤ 그날 차량·지점 — day-plan + KST 오늘');
{
  seed(); consent('drv_' + ORG + '_car1'); consent('drv_' + ORG + '_car2');
  ck('오늘(서버 KST) = 월', LV.kstDateStr(NOW) + ' ' + (await import(U('lib/day-plan.js'))).todayDay(NOW), '2026-11-30 월');
  let iv = await LV.issueView(FB, ORG, M[2], 'drop');
  const d = S.docs['liveView/' + iv.token];
  ck('★ 월요일 하원차 = car2(요일별)', d.carId, 'car2');
  ck('  지점 = 그날 하차 장소', d.place.label + ' ' + d.place.lat, '피아노학원 37.48');
  iv = await LV.issueView(FB, ORG, M[2], 'pick');
  ck('  같은 아이 등원은 기본 car1 · 집 주소', S.docs['liveView/' + iv.token].carId + ' ' + S.docs['liveView/' + iv.token].place.label, 'car1 인천 3');
  /* 화요일(KST)이 되면 기본으로 */
  NOW = Date.UTC(2026, 11, 1, 1, 0, 0);
  iv = await LV.issueView(FB, ORG, M[2], 'drop');
  ck('★ 화요일엔 기본 하원차 car1 · 기본 지점', S.docs['liveView/' + iv.token].carId + ' ' + S.docs['liveView/' + iv.token].place.label, 'car1 인천 3');
  /* UTC 로는 월요일인 KST 화요일 새벽 — 서버 KST 를 본다 */
  NOW = Date.UTC(2026, 10, 30, 16, 30, 0);              /* UTC 월 16:30 = KST 화 01:30 */
  iv = await LV.issueView(FB, ORG, M[2], 'drop');
  ck('  UTC 월 16:30(=KST 화) → 화요일 판정', S.docs['liveView/' + iv.token].carId, 'car1');
  NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
  iv = await LV.issueView(FB, ORG, M[3], 'drop');
  ck('★ 좌표 없는 지점 → place:null(기관 좌표로 안 바꿈)', S.docs['liveView/' + iv.token].place, 'null');
  /* 못 붙임 까닭 */
  seed();
  ck('동의 없음 → why:consent', (await LV.issueView(FB, ORG, M[0], 'drop')).why, 'consent');
  ck('기간 끝 → why:expired', (await LV.issueView(FB, ORG_X, M[0], 'drop')).why, 'expired');
  consent('drv_' + ORG + '_car1');
  ck('학원에 depart → why:badleg', (await LV.issueView(FB, ORG, M[0], 'depart')).why, 'badleg');
  ck('차량 없는 아이 → why:nocar', (await LV.issueView(FB, ORG, { id: 9, name: 'x' }, 'drop')).why, 'nocar');
  ck('도우미 동의로도 그 차량은 붙는다(car2)', await (async () => {
    seed(); S.docs['orgs/' + ORG + '/drivers/hlp_' + ORG + '_st1'].liveConsentAt = NOW;
    return (await LV.issueView(FB, ORG, M[2], 'drop')).ok; })(), true);
  /* 물류 — depart */
  seed();
  S.docs['users/OWNER'].bizType = 'logistics';
  consent('drv_' + ORG + '_car1');
  iv = await LV.issueView(FB, ORG, M[2], 'depart');
  ck('물류 depart → 기본 차량 car1(요일별 무시)', iv.ok + ' ' + iv.carId, 'true car1');
  ck('  물류에 drop → badleg', (await LV.issueView(FB, ORG, M[2], 'drop')).why, 'badleg');
}

console.log(NL + '════ ⑥ 하루 한 번 — 토큰 하나 · departSent');
{
  seed(); consent('drv_' + ORG + '_car1');
  const a = await LV.issueView(FB, ORG, M[0], 'drop');
  const b = await LV.issueView(FB, ORG, M[0], 'drop');
  ck('★ 같은 아이·다리·날 두 번 → 같은 토큰', a.token === b.token && b.reused, true);
  ck('  토큰 문서는 하나', Object.keys(S.docs).filter((p) => p.indexOf('liveView/') === 0).length, 1);
  const c = await LV.issueView(FB, ORG, M[0], 'pick');
  ck('  다른 다리는 따로', c.token !== a.token, true);
  NOW += DAY;
  const d = await LV.issueView(FB, ORG, M[0], 'drop');
  ck('  다음 날은 새 토큰', d.token !== a.token && !d.reused, true);
  NOW -= DAY;
  ck('departSent — 처음엔 거짓', await LV.departSentToday(FB, ORG, 1), false);
  await LV.markDepartSent(FB, ORG, 1);
  await LV.markDepartSent(FB, ORG, 2);
  ck('  찍은 뒤 참 · 둘 다 남음', (await LV.departSentToday(FB, ORG, 1)) + '/' + (await LV.departSentToday(FB, ORG, 2)), 'true/true');
  ck('  꼴 = {day, ids, updatedAt}', Object.keys(S.docs['departSent/' + ORG]).sort().join(','), 'day,ids,updatedAt');
  NOW += DAY;
  ck('★ 다음 날은 거짓', await LV.departSentToday(FB, ORG, 1), false);
  await LV.markDepartSent(FB, ORG, 3);
  ck('  다음 날 찍으면 그날 것으로 덮는다(이력 0)', JSON.stringify(S.docs['departSent/' + ORG].ids), '{"3":true}');
  NOW -= DAY;
  ck('  남의 업체 표시와 섞이지 않는다', await LV.departSentToday(FB, ORG_B, 3), false);
}

console.log(NL + '════ ⑦ 로그아웃 짝(서버) — stop 멱등 · 청소는 그 업체 만료만');
{
  seed(); consent('drv_' + ORG + '_car1');
  let r = await call({ action: 'stop', org: ORG, carId: 'car1' }, 'DRV1');
  ck('운행 없을 때 stop(로그인) → 성공(멱등)', r.body.ok + '/' + r.body.had, 'true/false');
  await call({ action: 'start', leg: 'drop' }, 'DRV1');
  r = await call({ action: 'stop', org: ORG, carId: 'car1' }, 'DRV1');
  ck('로그인으로 닫기', r.body.had, true);
  r = await call({ action: 'stop', org: ORG, carId: 'car1' }, 'DRV1');
  ck('  두 번째 stop 도 성공', r.body.ok + '/' + r.body.had, 'true/false');
  r = await call({ action: 'stop', org: ORG, carId: 'car2' }, 'DRV1');
  ck('★ 남의 차량을 로그인으로 닫기 → 403', r.code, 403);
  r = await call({ action: 'stop', org: ORG, carId: 'car1' }, null, null);
  ck('  Origin 없음 + 열쇠·로그인 없음 → 401(로그인 필요)', r.code, 401);
  /* 청소 */
  seed(); consent('drv_' + ORG + '_car1');
  S.docs['carLive/' + ORG + '_car9'] = { org: ORG, carId: 'car9', expiresAt: NOW - 1 };
  S.docs['liveView/OLDOLDOLDOLDOLDOLDOLD1'] = { org: ORG, expiresAt: NOW - 1 };
  S.docs['liveView/LIVELIVELIVELIVELIVE12'] = { org: ORG, expiresAt: NOW + 1000 };
  S.docs['carLive/' + ORG_B + '_car1'] = { org: ORG_B, carId: 'car1', expiresAt: NOW - 1 };
  S.docs['liveView/BBBOLDBBBOLDBBBOLDBBB1'] = { org: ORG_B, expiresAt: NOW - 1 };
  await call({ action: 'start', leg: 'drop' }, 'DRV1');
  ck('★ 그 업체 만료 문서 둘 지움', !S.docs['carLive/' + ORG + '_car9'] && !S.docs['liveView/OLDOLDOLDOLDOLDOLDOLD1'], true);
  ck('  그 업체 살아 있는 토큰은 남김', !!S.docs['liveView/LIVELIVELIVELIVELIVE12'], true);
  ck('★★ 남의 업체 만료 문서는 안 건드린다', !!S.docs['carLive/' + ORG_B + '_car1'] && !!S.docs['liveView/BBBOLDBBBOLDBBBOLDBBB1'], true);
}

console.log(NL + '════ ⑧ 자리·문서 — api 12 · search-addr · 빈도 표 · 규칙 0줄');
{
  const apis = fs.readdirSync(COS_ROOT + '/api').filter((f) => /\.js$/.test(f) && f !== 'weather.js' && f !== 'client-log.js'); /* 90-B(v363)가 더한 오류 모으기 창구도 뺀다 — 그 회차 묶음(clog90b)이 14를 잰다 */ /* 86-C(v352)가 더한 날씨 창구는 뺀다 — 그 회차 묶음(weather86c)이 13을 잰다 */
  ck('★ `api/` 파일 수 12', apis.length, 12);
  ck('  `search-addr.js` 없음 · `live.js` 있음', (apis.indexOf('search-addr.js') < 0) + '/' + (apis.indexOf('live.js') >= 0), 'true/true');
  const RLS = LF(fs.readFileSync(COS_ROOT + '/lib/rate-limit.js', 'utf8'));
  ck('빈도 표에 `search-addr` 줄 없음', /'search-addr':/.test(RLS), false);
  ck('  `live` 1분 60 · 1시간 600', /'live': \[\[MIN, 60\], \[HOUR, 600\]\]/.test(RLS), true);
  ck('  `live-view` 1분 240 · 1시간 6,000(15초 주기 × 60명)', /'live-view': \[\[MIN, 240\], \[HOUR, 6000\]\]/.test(RLS), true);
  const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
  ck('앱이 `search-addr` 를 부르는 곳 0', (APP.match(/search-addr/g) || []).length, 0);
  const RULES = LF(fs.readFileSync(COS_ROOT + '/firestore.rules', 'utf8'));
  ck('★★ 규칙에 carLive·liveView·departSent 글자 0', /carLive|liveView|departSent/.test(RULES), false);
  const changed = cp.execSync('git -C ' + COS_ROOT + ' status --porcelain', { maxBuffer: 1 << 24 }).toString();
  /* 커밋 전에는 작업트리, 커밋 뒤에는 **이 회차 커밋**(제목으로 찾는다)의 바뀐 파일을 본다.
     ★ 80-B: 전에는 「HEAD 가 이 회차일 때만」 커밋을 보아, 뒷 회차가 올라오자 **작업트리**로 떨어져
       뒷 회차의 `index.html` 변경을 이 회차 탓으로 셌다(거짓 실패) — 제목으로 그 커밋을 찾는다. */
  const TAB = String.fromCharCode(9);
  const row = cp.execSync('git -C ' + COS_ROOT + ' log --format=%H%x09%s -400', { maxBuffer: 1 << 24 }).toString()
    .split(NL).find((x) => x.slice(x.indexOf(TAB) + 1).indexOf('실시간 위치 서버 뼈대') === 0) || '';
  const ref77b = row.split(TAB)[0] || '';
  const names = ref77b
    ? cp.execSync('git -C ' + COS_ROOT + ' show --name-only --format= ' + ref77b).toString()
    : changed;
  ck('★★ firestore.rules · storage.rules 0줄', /firestore\.rules|storage\.rules/.test(names), false);
  ck('  index.html 0줄(앱·화면 변화 0)', /index\.html/.test(names), false);
  ck('  send-alimtalk·driver-auth 0줄(알림톡 변화 0)', /send-alimtalk|driver-auth/.test(names), false);
  ck('live-core 는 firebase-admin 을 import 하지 않는다', /from 'firebase-admin/.test(CORE_SRC), false);
  ck('api/live 에 console 로 좌표·열쇠를 적는 줄 0', /console\.log\([^)]*(lat|lon|key|token)/.test(API_SRC), false);
}

console.log(NL + '════ ⑨ 대조 시험 — 이 묶음이 결함을 **잡을 수 있는가**');
{
  /* 일부러 망가뜨린 사본 둘 — 같은 장면에서 위 검사가 **실패해야** 한다 */
  const bad1 = coreOn.replace("if (v.leg === 'drop' && String((st.dropDone || {})[mid] || '') === date) { base.state = 'done'; return base; }",
    "if (v.leg === 'drop' && String((st.dropDone || {})[mid] || '') === date) { base.state = 'done'; }");
  const bad2 = apiOn.replace("if (!c.keyHash || c.keyHash !== LV.sha256(key))", 'if (false)');
  ck('망가뜨릴 자리를 찾았다(둘)', (bad1 !== coreOn) + '/' + (bad2 !== apiOn), 'true/true');
  fs.writeFileSync(join(TMP, 'bad1.mjs'), bad1);
  fs.writeFileSync(join(TMP, 'bad2.mjs'), bad2);
  const LVB = await import(pathToFileURL(join(TMP, 'bad1.mjs')).href);
  const APIB = (await import(pathToFileURL(join(TMP, 'bad2.mjs')).href)).default;
  /* ① 하차 뒤에도 위치를 주는 판 */
  seed(); consent('drv_' + ORG + '_car1');
  const iv = await LVB.issueView(FB, ORG, M[0], 'drop');
  const st = (await call({ action: 'start', leg: 'drop' }, 'DRV1')).body;
  NOW += 10000;
  await call({ action: 'push', org: ORG, carId: 'car1', key: st.key, lat: 37.455, lon: 126.705 });
  S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify({ dropDone: { 1: '2026-11-30' } }) };
  const vb = await LVB.viewOf(FB, iv.token, NOW);
  ck('★ (대조) 망가진 판은 하차 뒤에도 위치를 준다 — 위 ④ 가 잡는 결함', vb.car !== null, true);
  /* ② 열쇠를 안 보는 판 */
  NOW += 10000;
  const rb = await call({ action: 'push', org: ORG, carId: 'car1', key: LV.newKey(), lat: 37.46, lon: 126.71 }, null, null, APIB);
  ck('★ (대조) 망가진 판은 틀린 열쇠도 받는다 — 위 ③ 이 잡는 결함', rb.code, 200);
  NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + (pass + fail) + ' 전부 통과'));
console.log('※ 가짜 firebase-admin — 실서비스 Firestore 0 · 바깥 통신 0 · 깃발 켠 판은 임시 사본');
process.exit(fail ? 1 : 0);

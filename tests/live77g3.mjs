/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '..').replace(/\\/g, '/');
/* 코스로드77-G3 — 철회한 기사는 다시 묻지 않음 · 옛 좌표 지우기 동작 삭제 · 위치 화면 업종 아이콘 (서버·앱 글 · 스텁)
   ① 철회한 기사 — start 가 `why:'revoked'`(consent:true 를 보내도 받지 않음 · 쓰기 0) · 다시 켜는 길은 consent grant 하나
   ② 처음 기사(동의·철회 둘 다 없음) — 종전대로 `consent` 로 물음 · consent:true 면 시작
   ③ 철회한 기사의 출발 알림 — issueView `consent` → 위치 없는 판(종전 길 그대로)
   ④ 앱 — liveStart 가 revoked 면 confirm 0 · 다시 동의 길은 ⚙ 하나(consent grant) · 문답표 한 줄
   ⑤ purgeLoginLoc 없음 — 400 알 수 없는 요청 · 소스 갈래 0
   ⑥ 위치 화면 업종 아이콘 — view.js CAR_SVG 넷 = tests/fixtures/icons77g3(드라이브 사본) 바이트 같음 · 모르는 업종 🚐 · 윤곽 밖 도형 0
   ★ 가짜 firebase-admin · 실서비스 Firestore 0 · 바깥 통신 0 · 발송 0. */
import fs from 'fs';
import { registerHooks } from 'module';

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 70)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);

const FB = globalThis.__FB = { db: null, auth: null };
const STUB = {
  'firebase-admin/app': 'export const initializeApp=()=>{}; export const getApps=()=>[1]; export const cert=(x)=>x;',
  'firebase-admin/auth': 'export const getAuth=()=>globalThis.__FB.auth;',
  'firebase-admin/firestore': 'export const getFirestore=()=>globalThis.__FB.db; export const FieldValue={};'
};
registerHooks({
  resolve(spec, ctx, next) {
    if (STUB[spec]) return { url: 'data:text/javascript,' + encodeURIComponent(STUB[spec]), shortCircuit: true };
    return next(spec, ctx);
  }
});
process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"x"}';
let NOW = Date.UTC(2026, 11, 2, 6, 0, 0);            /* 2026-12-02 15:00 KST · 수 */
Date.now = () => NOW;
const KDATE = '2026-12-02', DAY = '수';

const S = { docs: {}, reads: 0, writes: 0, deletes: 0, tokens: {}, seq: 0 };
function reset() { S.docs = {}; S.reads = 0; S.writes = 0; S.deletes = 0; }
function snap(path) {
  const id = path.slice(path.lastIndexOf('/') + 1);
  const has = Object.prototype.hasOwnProperty.call(S.docs, path);
  return { exists: has, id: id, data: () => (has ? JSON.parse(JSON.stringify(S.docs[path])) : undefined),
           get: (k) => (has ? S.docs[path][k] : undefined), ref: ref(path) };
}
function ref(path) {
  return {
    _p: path, id: path.slice(path.lastIndexOf('/') + 1),
    get: async () => { S.reads++; return snap(path); },
    set: async (d, opt) => { S.writes++; S.docs[path] = (opt && opt.merge) ? Object.assign({}, S.docs[path] || {}, d) : JSON.parse(JSON.stringify(d)); },
    update: async (d) => { S.writes++; S.docs[path] = Object.assign({}, S.docs[path] || {}, d); },
    delete: async () => { S.deletes++; delete S.docs[path]; },
    collection: (c) => col(path + '/' + c)
  };
}
function col(prefix) {
  const rowsOf = (pred) => Object.keys(S.docs).filter((p) => p.indexOf(prefix + '/') === 0
    && p.slice(prefix.length + 1).indexOf('/') < 0 && pred(S.docs[p]));
  const q = (pred, ord, lim, after) => ({
    where: (f, op, v) => q((d) => pred(d) && d && d[f] === v, ord, lim, after),
    orderBy: (f) => q(pred, f, lim, after),
    limit: (n) => q(pred, ord, n, after),
    startAfter: (d) => q(pred, ord, lim, d),
    get: async () => {
      let rows = rowsOf(pred);
      if (ord) rows.sort((a, b) => (S.docs[a][ord] > S.docs[b][ord] ? 1 : S.docs[a][ord] < S.docs[b][ord] ? -1 : (a < b ? -1 : 1)));
      if (after) { const i = rows.indexOf(after.ref ? after.ref._p : after._p); if (i >= 0) rows = rows.slice(i + 1); }
      if (lim) rows = rows.slice(0, lim);
      S.reads += Math.max(1, rows.length);
      const docs = rows.map((p) => snap(p));
      return { forEach: (f) => docs.forEach(f), docs: docs, size: docs.length, empty: !docs.length };
    }
  });
  const base = q(() => true);
  base.doc = (id) => ref(prefix + '/' + id);
  base.add = async (d) => { S.writes++; const id = 'auto' + (++S.seq); S.docs[prefix + '/' + id] = JSON.parse(JSON.stringify(d)); return ref(prefix + '/' + id); };
  return base;
}
FB.db = {
  collection: (c) => col(c),
  runTransaction: async (fn) => {
    const w = [];
    const tx = { get: async (r) => { S.reads++; return snap(r._p); }, set: (r, d) => { w.push([r._p, d]); } };
    const out = await fn(tx);
    w.forEach(([p, d]) => { S.writes++; S.docs[p] = JSON.parse(JSON.stringify(d)); });
    return out;
  }
};
FB.auth = { verifyIdToken: async (t) => { if (!S.tokens[t]) throw new Error('bad'); return S.tokens[t]; } };

const U = (p) => pathToFileURL(COS_ROOT + '/' + p).href;
const LV = await import(U('lib/live-core.js'));
const LIVE_API = (await import(U('api/live.js'))).default;
const ADM_API = (await import(U('api/admin-account.js'))).default;

function mkRes() {
  const r = { code: 200, body: null, headers: {} };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  r.end = () => r; r.setHeader = (k, v) => { r.headers[k] = v; };
  return r;
}
async function call(api, body, tok, origin) {
  const res = mkRes();
  const req = { method: 'POST', headers: { origin: origin === undefined ? 'https://cosroad.com' : origin }, body: body };
  if (tok) req.headers.authorization = 'Bearer ' + tok;
  await api(req, res);
  return res;
}

const ORG = '_test', OFF = 'academy_other';
const M = [
  { id: 1, name: '가하은', carId: 'car1', days: [DAY], phone: '010-1111-0001', location: '정문', lat: 37.451, lon: 126.701 },
  { id: 2, name: '나도윤', carId: 'car1', days: [DAY], phone: '010-1111-0002', location: '후문', lat: 37.452, lon: 126.702 },
  { id: 3, name: '다가을', carId: 'car1', days: [DAY], phone: '010-1111-0003', location: '놀이터', lat: 37.453, lon: 126.703 },
  { id: 4, name: '라라라', carId: 'car2', days: [DAY], phone: '010-1111-0004', location: '먼곳', lat: 37.46, lon: 126.71 },
  { id: 5, name: '마마마', carId: 'car1', days: ['월'], phone: '010-1111-0005', location: '쉬는날', lat: 37.47, lon: 126.72 }
];
function seed(org) {
  reset();
  S.docs['users/OWNER'] = { orgId: org, bizType: 'academy', approved: true, withdrawn: false, paidUntil: NOW + 30 * 864e5, plan: 'paid' };
  S.docs['orgs/' + org + '/data/members'] = { value: JSON.stringify(M) };
  S.docs['orgs/' + org + '/data/cars'] = { value: JSON.stringify([{ id: 'car1', name: '1호차', phone: '010-9999-0000' }, { id: 'car2', name: '2호차', phone: '010-8888-0000' }]) };
  S.docs['orgs/' + org + '/data/orgDriver'] = { value: JSON.stringify({ name: '코스로드학원', bizType: 'academy', tel: '032-111-2222' }) };
  S.docs['orgs/' + org + '/drivers/drv_' + org + '_car1'] = { carId: 'car1', ownerUid: 'OWNER', liveConsentAt: NOW - 1000 };
  S.docs['users/drv_' + org + '_car1'] = { role: 'driver', driverOrg: org, ownerUid: 'OWNER', carId: 'car1' };
  S.tokens.DRV = { uid: 'drv_' + org + '_car1', driver: true, org: org, carId: 'car1', firebase: { sign_in_provider: 'custom' } };
}

/* ★ 90-J(v372): 이 묶음은 그 회차 약속이라 앱 글을 **그 커밋**(v357)에서 읽는다 — 90-J 가 liveStart·liveEta 에 순서 칸(order)을 더해
   작업트리로 재면 거짓으로 깨진다(CLAUDE.md 검사 묶음 규칙 · srcAt(thisRef(N))). 커밋 전에는 작업트리. */
const _TRP = await import(pathToFileURL(COS_ROOT + '/tests/thisref.js').href).then((m) => m.default || m);
const _RP = _TRP.thisRef(357);
const APP = _RP ? LF(_TRP.srcAt(_RP)) : LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const VIEW = LF(fs.readFileSync(COS_ROOT + '/share/view.js', 'utf8'));
const VCSS = LF(fs.readFileSync(COS_ROOT + '/share/view.css', 'utf8'));
const DREF = (o) => 'orgs/' + o + '/drivers/drv_' + o + '_car1';

/* ═══ ① 철회한 기사 ═══ */
console.log(NL + '════ ① 철회한 기사 — 다시 묻지 않음');
{
  seed(ORG);
  await call(LIVE_API, { action: 'consent', op: 'revoke' }, 'DRV');
  const before = JSON.stringify(S.docs); const w0 = S.writes;
  const a = await call(LIVE_API, { action: 'start', leg: 'drop' }, 'DRV');
  ck('★ start → revoked', a.body.ok + '/' + a.body.why, 'false/revoked');
  ck('  안내 글 — ⚙ 에서 다시 동의', /⚙/.test(a.body.message || '') && /다시 동의/.test(a.body.message || ''), true);
  const b = await call(LIVE_API, { action: 'start', leg: 'drop', consent: true }, 'DRV');
  ck('★ consent:true 를 보내도 revoked(동의로 안 받음)', b.body.ok + '/' + b.body.why + '/' + !!b.body.key, 'false/revoked/false');
  const noRl = (j) => JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(j)).filter(([p]) => p.indexOf('rl/') !== 0)));  /* 빈도 셈(rl/)은 문지기 앞이라 뺀다 */
  ck('  빈도 셈 말고 문서 바뀜 0 · 동의 칸 그대로 0', (noRl(JSON.stringify(S.docs)) === noRl(before)) + ',' + S.docs[DREF(ORG)].liveConsentAt, 'true,0');
  ck('  동의 기록(grant) 안 생김', Object.keys(S.docs).filter((p) => p.indexOf('liveConsentLog/') === 0).map((p) => S.docs[p].kind).join(','), 'revoke');
  const g = await call(LIVE_API, { action: 'consent', op: 'grant' }, 'DRV');
  ck('⚙ 다시 동의(grant) → consent true', g.body.consent, true);
  const c = await call(LIVE_API, { action: 'start', leg: 'drop' }, 'DRV');
  ck('★ 다시 동의한 뒤 start → 열쇠 받음', c.body.ok + '/' + !!c.body.key, 'true/true');
  /* 도우미도 같은 문지기 — 같은 문서 꼴 */
  ck('  철회 판정은 서버 문서 한 칸(liveConsentOffAt)', /if \(!had && offAt > 0\) return send\(res, 200, \{ ok: false, why: \'revoked\'/.test(LF(fs.readFileSync(COS_ROOT + '/api/live.js', 'utf8'))), true);
}

/* ═══ ② 처음 기사 ═══ */
console.log(NL + '════ ② 처음 기사 — 종전대로 물음');
{
  seed(ORG);
  delete S.docs[DREF(ORG)].liveConsentAt;
  const a = await call(LIVE_API, { action: 'start', leg: 'drop' }, 'DRV');
  ck('★ 처음 → consent(물음)', a.body.ok + '/' + a.body.why, 'false/consent');
  const b = await call(LIVE_API, { action: 'start', leg: 'drop', consent: true }, 'DRV');
  ck('★ consent:true → 열쇠 · 동의 칸 찍힘', b.body.ok + '/' + !!b.body.key + '/' + (S.docs[DREF(ORG)].liveConsentAt > 0), 'true/true/true');
  ck('  기록 grant 1', Object.keys(S.docs).filter((p) => p.indexOf('liveConsentLog/') === 0).map((p) => S.docs[p].kind).join(','), 'grant');
  seed(ORG);
  S.docs[DREF(ORG)].liveConsentAt = 0;   /* 0 = 동의 없음 · 철회 시각도 없음 → 처음과 같다 */
  ck('  동의 0 · 철회 시각 없음 → consent', (await call(LIVE_API, { action: 'start', leg: 'drop' }, 'DRV')).body.why, 'consent');
}

/* ═══ ③ 출발 알림 — 위치 없는 판 ═══ */
console.log(NL + '════ ③ 철회한 기사의 출발 알림');
{
  seed(ORG);
  await call(LIVE_API, { action: 'consent', op: 'revoke' }, 'DRV');
  const iv = await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW });
  ck('★ 발급 → consent(알림은 위치 없는 판으로 떨어짐)', iv.ok + '/' + iv.why, 'false/consent');
  await call(LIVE_API, { action: 'consent', op: 'grant' }, 'DRV');
  ck('  다시 동의하면 발급 됨', (await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW })).ok, true);
}

/* ═══ ④ 앱 ═══ */
console.log(NL + '════ ④ 앱 — revoked 면 동의 창 0');
{
  const i0 = APP.indexOf('async function liveStart(leg){');
  const fn = APP.slice(i0, APP.indexOf('\nasync function ', i0 + 10) > 0 ? APP.indexOf('\nfunction ', i0 + 10) : i0 + 3000);
  const iR = fn.indexOf("why==='revoked') return false;"), iC = fn.indexOf('confirm(LIVE_CONSENT_MSG)');
  ck('★ liveStart — revoked 는 confirm 보다 앞에서 끝남', iR > 0 && iC > 0 && iR < iC, true);
  /* 실제로 돌려 본다 — confirm 부르는 수 */
  let conf = 0, calls = [];
  const g = { confirm: () => { conf++; return true; } };
  const liveApi = async (b) => { calls.push(JSON.stringify(b)); return { code: 200, body: { ok: false, why: g.WHY, message: 'x' } }; };
  const run = new Function('g', 'liveApi', 'var confirm = g.confirm; var LIVE_CONSENT_MSG = "m"; var _live = null; var etaMap = {};' +
    'function liveCan(){return true;} function getFbOrgId(){return "_test";} function driverLockedCarId(){return "car1";} function stopLive(){}' +
    fn.replace('async function liveStart(leg){', 'return (async function(leg){') + ')("drop");');
  g.WHY = 'revoked'; const r1 = await run(g, liveApi);
  ck('★ revoked → 거짓 · confirm 0 · 요청 1', r1 + '/' + conf + '/' + calls.length, 'false/0/1');
  conf = 0; calls = []; g.WHY = 'consent'; const r2 = await run(g, liveApi);
  ck('  처음(consent) → confirm 1 · 요청 2(두 번째 consent:true)', r2 + '/' + conf + '/' + calls.length + '/' + /"consent":true/.test(calls[1] || ''), 'false/1/2/true');
  ck('  confirm(LIVE_CONSENT_MSG) 자리 둘뿐(liveStart · ⚙ 다시 동의)', APP.split('confirm(LIVE_CONSENT_MSG)').length - 1, 2);
  ck('  ⚙ 다시 동의 = op grant 길', /op==='grant' && !confirm\(LIVE_CONSENT_MSG\)/.test(APP), true);
  ck('  문답표 — 철회 뒤 다시 안 물음 · ⚙ 다시 동의', /동의 창을 다시 띄우지 않아요<\/b> — 다시 켜려면 ⚙ 「위치 공유에 다시 동의」/.test(APP), true);
  /* ★ 그 회차(v357)의 약속 — 그 커밋의 글로 잰다(89-A 가 358 로 올렸다) */
  const _TR = (await import('module')).createRequire(import.meta.url)('./thisref.js');
  const _R = _TR.thisRef(357);
  const _A = _R ? LF(_TR.srcAt(_R)) : APP, _V = _R ? JSON.parse(String((await import('child_process')).execSync('git show ' + _R + ':version.json', { cwd: COS_ROOT }))).version : JSON.parse(fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version;
  ck('  APP_VERSION = version.json = 357 (그 회차 커밋)', (/const APP_VERSION = (\d+);/.exec(_A) || [])[1] + '/' + _V, '357/357');
}

/* ═══ ⑤ purgeLoginLoc 없음 ═══ */
console.log(NL + '════ ⑤ purgeLoginLoc — 없음');
{
  reset();
  S.docs['admins/MASTER'] = { role: 'master' };
  S.tokens.MST = { uid: 'MASTER', firebase: { sign_in_provider: 'password' } };
  S.docs['driverLogins/L0'] = { org: 'o', at: NOW, lat: 37.1, lng: 126.1, acc: 20 };
  const before = JSON.stringify(S.docs);
  const r = await call(ADM_API, { action: 'purgeLoginLoc', run: true }, 'MST');
  ck('★ 400 알 수 없는 요청이에요 · 문서 그대로', r.code + '/' + r.body.message + '/' + (JSON.stringify(S.docs) === before), '400/알 수 없는 요청이에요./true');
  const ADM = LF(fs.readFileSync(COS_ROOT + '/api/admin-account.js', 'utf8'));
  ck('  소스 — 동작 갈래 0 · 지운 까닭 쪽지 1', /action === 'purgeLoginLoc'/.test(ADM) + ',' + /77-G3\(사장님 12-06 22:22\)/.test(ADM), 'false,true');
  ck('  앱·서버 어디서도 안 부름', [APP, LF(fs.readFileSync(COS_ROOT + '/api/driver-auth.js', 'utf8'))].some((t) => /action\s*:\s*'purgeLoginLoc'/.test(t)), false);
}

/* ═══ ⑥ 위치 화면 업종 아이콘 ═══ */
console.log(NL + '════ ⑥ 위치 화면 업종 아이콘');
{
  const FILES = { academy: 'academy_school_bus.svg', public: 'public_white_van.svg', logistics: 'logistics_blue_truck.svg', delivery: 'delivery_orange_box.svg' };
  const i0 = VIEW.indexOf('const CAR_SVG = {'), i1 = VIEW.indexOf('\n};', i0);
  const CAR = new Function('return ' + VIEW.slice(i0 + 'const CAR_SVG = '.length, i1 + 2))();
  ck('★ 업종 넷(학원·공공·물류·택배)', Object.keys(CAR).join(','), 'academy,public,logistics,delivery');
  Object.keys(FILES).forEach((k) => {
    const f = fs.readFileSync(COS_ROOT + '/tests/fixtures/icons77g3/' + FILES[k], 'utf8');
    ck('  ' + k + ' = 드라이브 사본 바이트 같음 (' + Buffer.byteLength(f) + 'B)', CAR[k] === f, true);
    ck('  ' + k + ' — 직접 그린 SVG(바깥 그림·글꼴·스크립트 0)', /href=|<image|<script|<text|@import|url\(http/.test(f), false);
  });
  /* 윤곽 밖 도형 0 — 77-G2 의 삐져나온 옆면·뒷면(polygon) 없음 */
  ck('★ 옆면·뒷면 다각형(polygon) 0 — 그늘은 몸통 안 + 바닥 타원', Object.keys(CAR).every((k) => !/<polygon/.test(CAR[k]) && /<ellipse/.test(CAR[k])), true);
  ck('  차 위치 그림 — 업종 아이콘 · 모르면 🚐', /const src = carSrc\(j\.biz\);/.test(VIEW) && /else \{ ci\.textContent = \'🚐\'; _tk\.carSvg = false; \}/.test(VIEW), true);
  ck('  글 줄 두 자리(마지막 위치 · 아직 안 보냄) 모두 carGlyph', VIEW.split('carGlyph(j.biz)').length - 1, 2);
  ck('  남은 글자 🚐 자리 — 모르는 업종 둘(carGlyph · 지도) + 지도 없는 판 표식 제목 하나', VIEW.split("'🚐'").length - 1, 3);
  ck('  회전 — 아이콘은 rotate(deg) 그대로 · 🚐 뒤집기는 🚐 일 때만', /if\(_tk\.carSvg\)\{ _tk\.carEl\.style\.transform = \'rotate\(\' \+ Math\.round\(deg\) \+ \'deg\)\'/.test(VIEW), true);
  ck('  미끄러짐 carGlide 그대로', /function carGlide\(/.test(VIEW), true);
  ck('  CSS — 지도 44px · 글 줄 18px', /\.tk-car-img\{display:block;width:44px;height:44px;\}/.test(VCSS) + ',' + /\.tk-car-mini\{display:inline-block;width:18px;height:18px;/.test(VCSS), 'true,true');
}

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 가짜 firebase-admin — 실서비스 Firestore 0 · 바깥 통신 0 · 발송 0');
process.exit(fail ? 1 : 0);

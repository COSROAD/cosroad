/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '..').replace(/\\/g, '/');
/* 코스로드90-L(v377) — 위치 화면 카카오T 「안심공유」 꼴 (스텁 · 실서버 0 · 티맵 0)
   ① 도로 선 한 벌(polyline 6자리 · 줄이기 · 상한 · 화면 풀기 = 서버 풀기) ② rc-quick LineString → 구간별 geo(가짜 티맵 응답)
   ③ 서버 view — 「차 → 우리 지점」만 · 출발 전 · 구간 위 차 · 300m 벗어남 · 차례 다름 · 멈춤 · 다른 차량 · 끝난 구간 · minLeft · startLabel
   ④ 앱 routeLast.geo(ids 와 같은 차례) · 7일·글자 상한 정리 ⑤ 문서 크기 · 소스 약속 */
import fs from 'fs';
import cp from 'child_process';
import { registerHooks } from 'module';

let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(62) + String(got).slice(0, 80) + (ok ? '' : '   (기대 ' + want + ')')); };
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const U = (p) => pathToFileURL(COS_ROOT + '/' + p).href;
const gshow = (ref, f) => LF(cp.execSync('git -C ' + COS_ROOT + ' show ' + ref + ':' + f, { maxBuffer: 1 << 26 }).toString());
const { thisRef } = await import(U('tests/thisref.js')).then((m) => m.default || m);
const THIS_REF = thisRef(377);
const READ = (f) => (THIS_REF ? gshow(THIS_REF, f) : LF(fs.readFileSync(COS_ROOT + '/' + f, 'utf8')));
const APP = READ('index.html');
const BASE = '5fb81a1';

/* ── 가짜 firebase-admin (route90j 와 같은 틀) ── */
const FB = globalThis.__FB = { db: null, auth: null };
const STUB = {
  'firebase-admin/app': 'export const initializeApp=()=>{}; export const getApps=()=>[1]; export const cert=(x)=>x;',
  'firebase-admin/auth': 'export const getAuth=()=>globalThis.__FB.auth;',
  'firebase-admin/firestore': 'export const getFirestore=()=>globalThis.__FB.db; export const FieldValue={};'
};
registerHooks({ resolve(spec, ctx, next) { if (STUB[spec]) return { url: 'data:text/javascript,' + encodeURIComponent(STUB[spec]), shortCircuit: true }; return next(spec, ctx); } });
process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"x"}';
const NOW = Date.UTC(2026, 11, 2, 6, 0, 0); Date.now = () => NOW;    /* 2026-12-02 15:00 KST · 수 */
const KDATE = '2026-12-02', DAY = '수';
const S = { docs: {}, tokens: {}, seq: 0 };
const snap = (path) => { const has = Object.prototype.hasOwnProperty.call(S.docs, path); return { exists: has, id: path.slice(path.lastIndexOf('/') + 1), data: () => (has ? JSON.parse(JSON.stringify(S.docs[path])) : undefined), ref: ref(path) }; };
function ref(path) {
  return { _p: path, id: path.slice(path.lastIndexOf('/') + 1), get: async () => snap(path),
    set: async (d, opt) => { S.docs[path] = (opt && opt.merge) ? Object.assign({}, S.docs[path] || {}, d) : JSON.parse(JSON.stringify(d)); },
    update: async (d) => { S.docs[path] = Object.assign({}, S.docs[path] || {}, d); }, delete: async () => { delete S.docs[path]; }, collection: (c) => col(path + '/' + c) };
}
function col(prefix) {
  const rowsOf = (pred) => Object.keys(S.docs).filter((p) => p.indexOf(prefix + '/') === 0 && p.slice(prefix.length + 1).indexOf('/') < 0 && pred(S.docs[p]));
  const q = (pred, lim) => ({ where: (f, op, v) => q((d) => pred(d) && d && (op === '<' ? d[f] < v : op === '<=' ? d[f] <= v : d[f] === v), lim), orderBy: () => q(pred, lim), limit: (n) => q(pred, n),
    get: async () => { let rows = rowsOf(pred); if (lim) rows = rows.slice(0, lim); const docs = rows.map(snap); return { forEach: (f) => docs.forEach(f), docs, size: docs.length, empty: !docs.length }; } });
  const base = q(() => true); base.doc = (id) => ref(prefix + '/' + id);
  base.add = async (d) => { const id = 'auto' + (++S.seq); S.docs[prefix + '/' + id] = JSON.parse(JSON.stringify(d)); return ref(prefix + '/' + id); };
  return base;
}
FB.db = { collection: (c) => col(c), runTransaction: async (fn) => { const w = []; const tx = { get: async (r) => snap(r._p), set: (r, d) => { w.push([r._p, d]); }, update: (r, d) => { w.push([r._p, Object.assign({}, S.docs[r._p] || {}, d)]); } }; const out = await fn(tx); w.forEach(([p, d]) => { S.docs[p] = JSON.parse(JSON.stringify(d)); }); return out; } };
FB.auth = { verifyIdToken: async (t) => { if (!S.tokens[t]) throw new Error('bad'); return S.tokens[t]; } };
/* 그 커밋의 lib 를 떠서(커밋 뒤) · 커밋 전엔 작업트리 */
let LCURL = U('lib/live-core.js');
const TMP = COS_ROOT + '/tests/.tmp90k';
const LC_REF = process.env.COS_LC_REF || THIS_REF;   /* 대조: COS_LC_REF=1370c2b 면 옛 서버로 돌려 ④ 가 깨지는지 본다 */
if (LC_REF) {
  fs.mkdirSync(TMP, { recursive: true });
  fs.writeFileSync(TMP + '/lc.mjs', gshow(LC_REF, 'lib/live-core.js').replace(/from '\.\/([a-z0-9-]+\.js)'/g, (m, f) => "from '" + U('lib/' + f) + "'"));
  LCURL = U('tests/.tmp90k/lc.mjs');
}
const LV = await import(LCURL);
const LIVE_API = (await import(U('api/live.js'))).default;
const RLF = (typeof LV.routeLastFor === 'function') ? LV.routeLastFor : (() => 'NA');   /* 대조(옛 서버)에서도 끝까지 돌게 */
async function call(api, body, tok) {
  const r = { code: 200, body: null, headers: {} }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.end = () => r; r.setHeader = (k, v) => { r.headers[k] = v; };
  const req = { method: 'POST', headers: { origin: 'https://cosroad.com', 'x-forwarded-for': '1.2.3.4', 'user-agent': 'Mozilla/5.0 (X11)' }, body };
  if (tok) req.headers.authorization = 'Bearer ' + tok;
  await api(req, r); return r;
}
const ORG = '_test';
const M = [1, 2, 3].map((i) => ({ id: i, name: 'n' + i, carId: 'car1', courseId: 'c1', days: [DAY], phone: '010-1111-000' + i, location: 'L' + i, lat: 37.45 + i / 1000, lon: 126.70 + i / 1000 }));
function seed(cs1, cs2) {
  S.docs = {};
  S.docs['users/OWNER'] = { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false, paidUntil: NOW + 30 * 864e5, plan: 'paid' };
  S.docs['admins/OWNER'] = { role: 'master' };
  S.docs['orgs/' + ORG + '/data/members'] = { value: JSON.stringify(M) };
  S.docs['orgs/' + ORG + '/data/cars'] = { value: JSON.stringify([{ id: 'car1', name: '1호차', phone: '010-9999-0000' }, { id: 'car2', name: '2호차' }]) };
  S.docs['orgs/' + ORG + '/data/orgDriver'] = { value: JSON.stringify({ name: '시험', bizType: 'academy', tel: '032-111-2222' }) };
  S.docs['orgs/' + ORG + '/drivers/drv_' + ORG + '_car1'] = { carId: 'car1', ownerUid: 'OWNER', liveConsentAt: NOW - 1000 };
  S.docs['users/drv_' + ORG + '_car1'] = { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' };
  S.tokens.DRV = { uid: 'drv_' + ORG + '_car1', driver: true, org: ORG, carId: 'car1', firebase: { sign_in_provider: 'custom' } };
  if (cs1) S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify(cs1) };
  if (cs2) S.docs['orgs/' + ORG + '/carState/car2'] = { value: JSON.stringify(cs2) };
}


/* ── 앱 글 떠 오기 ── */
function fnSrc(name) { const re = new RegExp('^(?:async )?function ' + name + '\\(', 'm'); const m = re.exec(APP); if (!m) throw new Error('no ' + name); const a = m.index; return APP.slice(a, APP.indexOf(NL + '}', a) + 2); }
const RL = (o) => ({ ride: {}, rideOff: {}, delivDone: {}, dropDone: {}, carlog: { records: [], plans: {} }, att: {}, routeLast: o });
/* 시험 길 — 출발(업체) → 1 → 2 → 3 · 구간마다 점 21개(동쪽으로 0.0005°씩 · 약 44m) */
const SEG = (lat0, lon0, lat1, lon1, k) => { const o = []; for (let i = 0; i <= (k || 20); i++) o.push([lat0 + (lat1 - lat0) * i / (k || 20), lon0 + (lon1 - lon0) * i / (k || 20)]); return o; };
const P0 = [37.4500, 126.7000], P1 = [37.4500, 126.7100], P2 = [37.4500, 126.7200], P3 = [37.4500, 126.7300];
const G = [SEG(...P0, ...P1), SEG(...P1, ...P2), SEG(...P2, ...P3)].map((g) => LV.lineEncode(g));
const near = (a, b, m) => Math.abs(a[0] - b[0]) * 111320 < m && Math.abs(a[1] - b[1]) * 88000 < m;

console.log('════ ① 도로 선 한 벌 — 인코딩 · 풀기 · 줄이기 · 화면 풀기 = 서버 풀기');
{
  const pts = SEG(37.4, 126.6, 37.5, 126.9, 300);
  const enc = LV.lineEncode(pts), dec = LV.lineDecode(enc);
  ck('★ polyline 6자리 왕복 — 점 수 · 오차 0.000001° 이내', dec.length === pts.length && dec.every((p, i) => Math.abs(p[0] - pts[i][0]) < 1.1e-6 && Math.abs(p[1] - pts[i][1]) < 1.1e-6), true);
  ck('  Google 공식 예시(5자리 꼴 값을 6자리로) — 음수·큰 수 왕복', JSON.stringify(LV.lineDecode(LV.lineEncode([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]))), '[[38.5,-120.2],[40.7,-120.95],[43.252,-126.453]]');
  ck('  직선 위 점은 줄이면 두 끝만', LV.lineSimplify(pts, 15).length, 2);
  const zig = []; for (let i = 0; i < 5000; i++) zig.push([37.45 + i * 0.0001, 126.7 + ((i % 2) ? 0.003 : 0)]);
  const cap = LV.lineCap([zig.slice(0, 2500), zig.slice(2500)], 1500, 15);
  ck('★ 상한 — 지그재그 5,000점(구간 둘) → 합 1,500점 이하', cap[0].length + cap[1].length <= 1500 && cap[0].length >= 2 && cap[1].length >= 2, true);
  const VIEW = LF(READ('share/view.js'));
  const a = VIEW.indexOf('function lineDecode(str){'), cdec = new Function(VIEW.slice(a, VIEW.indexOf(NL + '}', a) + 2) + '; return lineDecode;')();
  ck('★ 화면 share/view.js lineDecode = 서버 lineDecode(같은 글에 같은 답)', [enc, G[0], G[2], LV.lineEncode([[38.5, -120.2], [40.7, -120.95]])].every((s) => JSON.stringify(cdec(s)) === JSON.stringify(LV.lineDecode(s))), true);
}

console.log(NL + '════ ② rc-quick — LineString → 구간별 geo(가짜 티맵 응답 · 진짜 호출 0)');
{
  process.env.RC_TMAP_KEY = 'x';
  const RQ = (await import(U('api/rc-quick.js') + '?v=90l')).default;
  const pt = (idx, id, type) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [126.7, 37.45] }, properties: { index: String(idx), viaPointId: id, viaPointName: '[0] x', arriveTime: '', distance: '100', deliveryTime: '0', waitTime: '0', pointType: type } });
  const ln = (idx, id, type, g) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: g.map((p) => [p[1], p[0]]) }, properties: { index: String(idx), viaPointId: id, viaPointName: '[0] x', distance: '100', time: '60', pointType: type } });
  const big = []; for (let i = 0; i < 2600; i++) big.push([37.45 + i * 0.00002, 126.70 + ((i % 2) ? 0.0008 : 0)]);
  /* 공식 예시 꼴: Point 뒤에 그 지점으로 들어가는 LineString(같은 index·viaPointId·pointType) — 방문 3 → 1 → 2 → 도착 */
  const REPLY = { type: 'FeatureCollection', properties: { totalDistance: '9000', totalTime: '1500', totalFare: '0' }, features: [
    pt(0, '', 'S'), pt(1, '3', 'B1'), ln(1, '3', 'B1', SEG(...P0, ...P1)), pt(2, '1', 'B2'), ln(2, '1', 'B2', big), pt(3, '2', 'B3'), ln(3, '2', 'B3', SEG(...P2, ...P3)),
    pt(4, '', 'E'), ln(4, '', 'E', SEG(...P3, 37.46, 126.74))] };
  const NOLINE = { type: 'FeatureCollection', properties: REPLY.properties, features: REPLY.features.filter((f) => f.geometry.type === 'Point') };
  let hits = 0, reply = REPLY; const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { hits++; return { ok: true, status: 200, text: async () => JSON.stringify(reply), json: async () => reply }; };
  seed();
  const body = (act) => ({ action: act, sx: 126.7, sy: 37.45, sname: 'A', ex: 126.74, ey: 37.46, ename: 'far', vias: [{ name: 'v1', lat: 37.45, lon: 126.71 }, { name: 'v2', lat: 37.45, lon: 126.72 }, { name: 'v3', lat: 37.45, lon: 126.73 }] });
  const r1 = (await call(RQ, body('optimize'))).body, r2 = (await call(RQ, body('sequential'))).body;
  reply = NOLINE; const r3 = (await call(RQ, body('optimize'))).body;
  globalThis.fetch = realFetch;
  ck('  티맵 흉내 세 번 — 진짜 호출 0', hits, 3);
  ck('★ optimize — geo 구간 넷 · 방문 차례(i = 원래 경유지 번호 · 도착 -1)', JSON.stringify((r1.geo || []).map((g) => g.i)), '[2,0,1,-1]');
  ck('★ sequential 도 같은 꼴', JSON.stringify((r2.geo || []).map((g) => g.i)), '[2,0,1,-1]');
  const n1 = (r1.geo || []).reduce((t, g) => t + LV.lineDecode(g.line).length, 0);
  ck('★ 전체 점 1,500 이하(2,600점 지그재그 구간 포함) · 구간마다 두 끝은 남음', n1 <= 1500 && r1.geo.every((g) => LV.lineDecode(g.line).length >= 2), true);
  const d0 = LV.lineDecode(r1.geo[0].line);
  ck('  구간 끝점 그대로(출발→1번째 · 위도·경도 차례 바로잡음)', near(d0[0], P0, 2) && near(d0[d0.length - 1], P1, 2), true);
  ck('★ LineString 없는 응답 → geo 칸 0(종전 응답 그대로)', 'geo' in r3, false);
  ck('  다른 칸(order·timeSec·distanceM·stops·endSec) 선 유무와 같음', JSON.stringify([r1.order, r1.timeSec, r1.distanceM, r1.stops, r1.endSec]) === JSON.stringify([r3.order, r3.timeSec, r3.distanceM, r3.stops, r3.endSec]), true);
}

console.log(NL + '════ ③ 서버 보기 — 「차 → 우리 지점」만');
{
  const H1 = NOW - 3600e3;
  const ENTRY = { ids: ['1', '2', '3'], at: H1, geo: G };
  /* 학원 하원 · 그날(수) · c1 코스 */
  const view = async (cs, mem, carLive, cs2) => {
    seed(cs, cs2);
    S.docs['orgs/' + ORG + '/data/orgDriver'] = { value: JSON.stringify({ name: '시험', bizType: 'academy', tel: '032-111-2222', destName: '가온학원' }) };
    if (carLive) S.docs['carLive/' + ORG + '_car1'] = Object.assign({ org: ORG, carId: 'car1', day: KDATE, leg: 'drop', expiresAt: NOW + 3600e3, at: NOW - 1000 }, carLive);
    const iv = await LV.issueView(FB, ORG, M[mem], 'drop', { now: NOW });
    return (await call(LIVE_API, { action: 'view', t: iv.token })).body;
  };
  let v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2);
  let r = LV.lineDecode(v.route);
  ck('★ 출발 전 — 출발지 → 우리(3번째) 지점 · 세 구간 이어 붙임', near(r[0], P0, 2) && near(r[r.length - 1], P3, 2) && r.length === 61, true);
  ck('★ 출발지 이름(startLabel) = 업체 설정 출발지 · 남은 분 null(예정 없음)', v.startLabel + ' ' + v.minLeft, '가온학원 null');
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 1);
  r = LV.lineDecode(v.route);
  ck('★ 우리 = 2번째 → 3번째 구간은 안 보냄(끝 = P2)', near(r[r.length - 1], P2, 2) && r.length === 41, true);
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2, { lat: 37.4500, lon: 126.7150, eta: { 3: '15:36' }, order: ['1', '2', '3'] });
  r = LV.lineDecode(v.route);
  ck('★ 운행 중 · 차가 2번째 구간 위 → 차 자리부터(지나간 길 0) · 끝 = 우리', v.state + ' ' + (near(r[0], [37.45, 126.715], 3) && near(r[r.length - 1], P3, 2) && r.length < 40), 'live true');
  ck('★ minLeft = 도착 예정 − 지금(서버 KST · 올림)', v.minLeft, 36);
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2, { lat: 37.4500, lon: 126.7050, order: ['1', '2', '3'] });
  r = LV.lineDecode(v.route);
  ck('  차가 1번째 구간 위 → 차 자리 → 1 → 2 → 3', near(r[0], [37.45, 126.705], 3) && near(r[r.length - 1], P3, 2), true);
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2, { lat: 37.4560, lon: 126.7150, order: ['1', '2', '3'] });
  ck('★ 차가 선에서 300m 넘게 벗어남(약 670m) → 선 0(종전 직선)', v.route, '');
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2, { lat: 37.4500, lon: 126.7150, order: ['2', '1', '3'] });
  ck('★ 지금 차례(운행 문서 2·1·3)가 그 칸 차례(1·2·3)와 다름 → 선 0', v.route, '');
  v = await view(RL({ 'c1|수|dropoff': ENTRY }), 2, { lat: 37.4500, lon: 126.7150, order: ['1', '2', '3'], paused: true });
  ck('★ 잠시 멈춤 → 선 0(위치를 감춘다)', v.state + ' "' + v.route + '"', 'paused ""');
  v = await view(RL({ 'c1|수|dropoff': { ids: ['1', '2', '3'], at: H1 } }), 2);
  ck('  geo 없는 칸(90-K 꼴) → 선 0 · 번호 차례는 그대로', v.route + '|' + v.myN, '|3');
  v = await view(RL({}), 2, null, RL({ 'c1|수|dropoff': ENTRY }));
  ck('★ 다른 차량(car2) 문서의 선 섞임 0', v.route, '');
  const cs = RL({ 'c1|수|dropoff': ENTRY }); cs.dropDone = { 1: KDATE };
  v = await view(cs, 2);
  r = LV.lineDecode(v.route);
  ck('  1번째 끝남 · 차 위치 없음 → 1번째 지점부터(지나간 구간 0)', near(r[0], P1, 2) && near(r[r.length - 1], P3, 2), true);
  ck('★ 보기 응답에 아이디·다른 곳 이름 0', /"ids"|"geo"|n1|n2/.test(JSON.stringify(Object.assign({}, v, { route: '' }))), false);
  ck('  minLeftOf — 지남 음수 · 꼴 틀림 null', LV.minLeftOf('14:50', NOW) + ' ' + LV.minLeftOf('9:5', NOW), '-10 null');
}

console.log(NL + '════ ④ 앱 — routeLast.geo(ids 와 같은 차례) · 정리');
const NAMES = ['routeOrderSort', 'routeOrderNow', 'routeOrderSlot', 'routeLegKey', 'loadRouteOrder', 'saveRouteOrderLocal', 'routeOrderKey', 'routeFixKey', 'loadRouteFix', 'saveRouteFixLocal',
  'routeFixNow', 'routeFixApply', 'routeLastKey', 'loadRouteLast', 'saveRouteLastLocal', 'routeLastSet', 'liveOrderIds', 'routeGeoTake'];
const ENV = new Function('LS', NAMES.map(fnSrc).join(NL) + NL +
  "var cars=[{id:'car1'}]; var currentCarId='car1', currentCourseId='c1', currentDay='화', driveLeg='pickup', _biz='academy';" + NL +
  "var members=[1,2,3,4].map(function(i){ return { id:i, days:['화'], courseId:'c1', carId:'car1' }; });" + NL +
  "var optimizedOrder=null; var _routeGeo={}; var ROUTE_GEO_KEEP_MS = 7 * 24 * 3600 * 1000, ROUTE_GEO_MAX_CH = 300000;" + NL +
  "function getFbOrgId(){ return 'org1'; } function isLogiBiz(){ return false; } function dayCourseOf(m){ return m.courseId; } function legCarOf(m){ return m.carId; } function legView(m){ return m; }" + NL +
  "var localStorage={ getItem:function(k){ return k in LS ? LS[k] : null; }, setItem:function(k,v){ LS[k]=String(v); } };" + NL +
  "return { routeLastSet:routeLastSet, loadRouteLast:loadRouteLast, saveRouteLastLocal:saveRouteLastLocal, routeGeoTake:routeGeoTake, setOpt:function(a){ optimizedOrder = a ? a.map(function(i){ return {id:i}; }) : null; }, clearGeo:function(){ _routeGeo={}; }, geo:function(){ return _routeGeo; } };");
{
  const LS = {}; const E = ENV(LS);
  const mids = [{ id: 1 }, { id: 2 }, { id: 3 }], far = { id: 4 };
  E.routeGeoTake({ geo: [{ i: 2, line: 'C3' }, { i: 0, line: 'C1' }, { i: 1, line: 'C2' }, { i: -1, line: 'C4' }] }, mids, far);
  ck('★ routeGeoTake — i(경유지 번호)·-1(도착) → «회원» 아이디', JSON.stringify(E.geo()), '{"1":"C1","2":"C2","3":"C3","4":"C4"}');
  E.setOpt(['3', '1', '2', '4']); E.routeLastSet();
  const v = E.loadRouteLast()['car1|c1|화|pickup'];
  ck('★ routeLast — ids 와 같은 차례로 geo', JSON.stringify(v.ids) + ' ' + JSON.stringify(v.geo), '["3","1","2","4"] ["C3","C1","C2","C4"]');
  E.clearGeo(); E.setOpt(['2', '1']); E.routeLastSet();
  ck('  선이 하나도 없으면 geo 칸 0(90-K 꼴 그대로)', 'geo' in E.loadRouteLast()['car1|c1|화|pickup'], false);
  const old = { ids: ['1'], at: Date.now() - 8 * 864e5, geo: ['X'] };
  E.saveRouteLastLocal({ 'car1|c1|월|pickup': old, 'car2|c1|월|pickup': JSON.parse(JSON.stringify(old)) });
  E.routeGeoTake({ geo: [{ i: 0, line: 'Y' }] }, [{ id: 2 }], null); E.setOpt(['2']); E.routeLastSet();
  const all = E.loadRouteLast();
  ck('★ 7일 넘은 칸 — 그 차량 것만 선을 빼고 차례는 남김', ('geo' in all['car1|c1|월|pickup']) + ' ' + JSON.stringify(all['car1|c1|월|pickup'].ids) + ' 남의 차량 선 ' + ('geo' in all['car2|c1|월|pickup']), 'false ["1"] 남의 차량 선 true');
  const fat = 'a'.repeat(160000); const now = Date.now();
  E.saveRouteLastLocal({ 'car1|c1|월|pickup': { ids: ['1'], at: now - 3000, geo: [fat] }, 'car1|c1|수|pickup': { ids: ['1'], at: now - 2000, geo: [fat] } });
  E.clearGeo(); E.routeGeoTake({ geo: [{ i: 0, line: 'Z'.repeat(100) }] }, [{ id: 2 }], null); E.setOpt(['2']); E.routeLastSet();
  const all2 = E.loadRouteLast();
  ck('★ 차량 하나의 선 글자 30만 넘으면 가장 오래된 칸부터 선만 뺌(지금 칸은 남김)', ['car1|c1|월|pickup', 'car1|c1|수|pickup', 'car1|c1|화|pickup'].map((k) => 'geo' in all2[k]).join(','), 'false,true,true');
  ck('  앱 — 받는 자리 넷(고정 최적화 둘 · 최적화 · 정한 순서 도착 예정) · 비우는 자리 셋', (APP.match(/[^n] routeGeoTake\((optData|sd|data), /g) || []).length + ' ' + (APP.match(/[^r] _routeGeo = \{\};/g) || []).length, '4 6');
}

console.log(NL + '════ ⑤ 문서 크기 · 소스 약속');
{
  const segs = []; for (let s = 0; s < 30; s++) { const g = []; for (let i = 0; i < 50; i++) g.push([37.4 + s * 0.01 + i * 0.0002 + (i % 3) * 0.00007, 126.6 + s * 0.01 + i * 0.0003]); segs.push(LV.lineEncode(g)); }
  const entry = { ids: Array.from({ length: 30 }, (x, i) => 'm' + i), at: NOW, geo: segs };
  const bytes = Buffer.byteLength(JSON.stringify(entry));
  ck('★ 한 칸 최대(30곳 · 1,500점) JSON 바이트 — 15KB 안(보고에 적음)', bytes < 15000 ? 'ok ' + bytes : 'big ' + bytes, 'ok ' + bytes);
  ck('  규칙 ' + BASE + ' 과 같음', READ('firestore.rules') === gshow(BASE, 'firestore.rules'), true);
  ck('  api/live.js 0줄(view 는 이미 읽는 carState·carLive 로)', READ('api/live.js') === gshow(BASE, 'api/live.js'), true);
  const envs = (s) => Array.from(new Set(s.match(/process\.env\.[A-Z_]+/g) || [])).sort().join(',');
  ck('  새 env 0(live-core · rc-quick)', envs(READ('lib/live-core.js') + READ('api/rc-quick.js')) === envs(gshow(BASE, 'lib/live-core.js') + gshow(BASE, 'api/rc-quick.js')), true);
  ck('  api 함수 14', fs.readdirSync(COS_ROOT + '/api').filter((f) => /\.js$/.test(f)).length, 14);
  const nm = {}; const re = /^(?:async )?function ([A-Za-z_$][\w$]*)\(/gm; let m; while ((m = re.exec(APP))) nm[m[1]] = (nm[m[1]] || 0) + 1;
  ck('  맨 위 같은 이름 함수 0', Object.keys(nm).filter((k) => nm[k] > 1).join(','), '');
  ck('  APP_VERSION = version.json = 377', ((/const APP_VERSION = (\d+);/.exec(APP) || [])[1]) + '/' + JSON.parse(READ('version.json')).version, '377/377');
}
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log(NL + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '..').replace(/\\/g, '/');
/* 코스로드90-K(v375) — 법정공휴일 자동(급여) · 출발 전 보호자 화면 번호도 정한 차례 (스텁 · 실서버 0 · T맵 0)
   ① 공휴일 — payIsSpecialDay 가 TAX_HOLIDAYS 한 벌을 본다 · 2026·2027 설·추석·어린이날·대체공휴일 · 표 없는 해(2030) · 평일 · 표 한 벌
   ② 저장 꼴 — carState/{차량}.routeLast["코스|요일|구간"] = {ids, at} · 쪼개기·합치기·차이표·얹기·없는 칸만·기사 몫 · 없으면 칸 0
   ③ 남기기 — 직접 순서 저장 · 앞끝 고정 저장 · 최적화 결과 · ↺ 는 지움 · 빈 차례는 지움
   ④ 서버 — routeLastFor(요일·구간·그 아이·7일·가장 새것) · view 출발 전 = routeLast 차례 · 운행 문서 order 가 먼저 · 빈 order 면 routeLast · 다른 차량 섞임 0
   ⑤ 소스 — 규칙·api/live.js 0줄 · 새 env 0 · api 14 · 지식 사본 = 앱 · 버전 375 */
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
const THIS_REF = thisRef(375);
const READ = (f) => (THIS_REF ? gshow(THIS_REF, f) : LF(fs.readFileSync(COS_ROOT + '/' + f, 'utf8')));
const APP = READ('index.html');
const BASE = '1370c2b';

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
const TAXH = (APP.match(/^var TAX_HOLIDAYS = \{[\s\S]*?\n\};/m) || [''])[0];

console.log('════ ① 법정공휴일 — 급여 특근 판정');
{
  const H = new Function(TAXH + NL + fnSrc('payLegalHoliday') + NL + fnSrc('payIsSpecialDay') + NL + fnSrc('payHolNoteHtml') + NL +
    "var _tmp={}; function payrollHolidays(ym){ return _tmp[ym]||[]; } function escapeMasterHtml(x){ return String(x); }" + NL +
    "return { sp: payIsSpecialDay, legal: payLegalHoliday, note: payHolNoteHtml, setTmp:function(ym,a){ _tmp[ym]=a; } };")();
  const C = [['2026-02-17', '설날(화)'], ['2026-09-25', '추석(금)'], ['2026-05-05', '어린이날(화)'], ['2026-03-02', '대체공휴일 3.1절(월)'], ['2026-10-05', '대체공휴일 개천절(월)'],
    ['2027-02-09', '대체공휴일 설날(화)'], ['2027-09-15', '추석(수)'], ['2027-05-05', '어린이날(수)'], ['2027-05-03', '대체공휴일 노동절(월)'], ['2027-12-27', '대체공휴일 성탄절(월)']];
  C.forEach(([d, n]) => ck('★ ' + d + ' ' + n + ' → 특근', H.sp(d) + '/' + H.legal(d), 'true/true'));
  ck('★ 90-K2: 2026-07-17 제헌절(금) → 특근', H.sp('2026-07-17') + '/' + H.legal('2026-07-17'), 'true/true');
  ck('  평일 2026-12-02(수) → 아님', H.sp('2026-12-02'), false);
  ck('  토·일 그대로 특근', H.sp('2026-12-05') + '/' + H.sp('2026-12-06'), 'true/true');
  ck('★ 표 없는 해 2030-01-01(화) → 아님(종전 · 토·일·임시만)', H.sp('2030-01-01'), false);
  H.setTmp('2030-01', ['2030-01-01']);
  ck('  표 없는 해라도 임시공휴일 지정이면 특근(종전)', H.sp('2030-01-01'), true);
  ck('★ 표 없는 해만 안내 글 · 있는 해는 빈 글', (H.note(2026) === '') + ' ' + /2030년 공휴일 표 없음/.test(H.note(2030)), 'true true');
  ck('  공휴일 표 한 벌(TAX_HOLIDAYS 선언 1 · 급여 쪽 다른 표 0)', (APP.match(/var TAX_HOLIDAYS = /g) || []).length + '/' + (APP.match(/PAY_HOLIDAYS|LEGAL_HOLIDAYS/g) || []).length, '1/0');
  ck('  급여상세 날짜 머리 「공휴」 = 임시 + 법정', /dayHol\.push\(!!holSet\[ds\] \|\| payLegalHoliday\(ds\)\);/.test(APP), true);
  ck('  엑셀 안내 글 — 「자동 판정하지 않으니」 문구 0', /자동 판정하지 않으니/.test(APP), false);
}

console.log(NL + '════ ② 저장 꼴 — routeLast');
const NAMES = ['emptyCarState', '_csJson', '_csMapDiff', '_csMapApply', '_csAttDiff', '_csAttApply', '_csRecDiff', '_csRecApply', 'carStatePatch', 'carStatePatchEmpty', 'carStateApply',
  'mergeCarState', 'splitCarState', 'driverCarStateLocal', '_addsOnlyMap', '_addsOnlyRec', '_addsOnlyCell', '_addsOnlyCs', 'routeOrderSort', 'routeOrderNow', 'routeOrderSlot', 'routeLegKey',
  'loadRouteOrder', 'saveRouteOrderLocal', 'routeOrderKey', 'rideCell', 'routeFixKey', 'loadRouteFix', 'saveRouteFixLocal', 'routeFixNow', 'routeFixApply',
  'routeLastKey', 'loadRouteLast', 'saveRouteLastLocal', 'routeLastSet', 'liveOrderIds'];
const ENV = new Function('LS', NAMES.map(fnSrc).join(NL) + NL +
  "var cars=[{id:'car1'},{id:'car2'}]; var currentCarId='car1', currentCourseId='c1', currentDay='화', driveLeg='pickup', _biz='academy';" + NL +
  "var members=[1,2,3,4].map(function(i){ return { id:i, days:['화'], courseId:'c1', carId:'car1' }; });" + NL +
  "var optimizedOrder=null; function getFbOrgId(){ return 'org1'; } function isLogiBiz(){ return _biz==='logistics'||_biz==='delivery'; } function attKey(c,d){ return c+'_'+d; }" + NL +
  "function dayCourseOf(m){ return m.courseId; } function legCarOf(m){ return m.carId; } function legView(m){ return m; }" + NL +
  "var localStorage={ getItem:function(k){ return k in LS ? LS[k] : null; }, setItem:function(k,v){ LS[k]=String(v); } };" + NL +
  "function loadRideState(){return {};} function loadCarlog(){return {records:[],plans:{}};} function loadDeliveryDone(){return {};} function loadDropoffDone(){return {};}" + NL +
  "function loadDeliveryAt(){return {};} function loadDropoffAt(){return {};} function loadDriverAtt(){return {};} function _pickCarOf(){return '';} function _dropCarOf(){return '';} function _isStaffAttKey(){return false;}" + NL +
  "return { " + NAMES.map((n) => n + ':' + n).join(',') + ", setOpt:function(a){ optimizedOrder = a ? a.map(function(i){ return {id:i}; }) : null; }, setCar:function(c){ currentCarId=c; } };");
{
  const LS = {}; const E = ENV(LS);
  ck('  차례 없으면 차량 문서에 routeLast 칸 0', 'routeLast' in (E.splitCarState().byCar.car1 || {}), false);
  E.saveRouteLastLocal({ 'car1|c1|화|pickup': { ids: ['3', '1'], at: 5 }, 'car2|-|수|go': { ids: ['9'], at: 6 }, 'carX|c1|화|pickup': { ids: ['1'], at: 7 } });
  ck('  폰 칸 = tkd_route_last_<업체>', Object.keys(LS).join(','), 'tkd_route_last_org1');
  const sp = E.splitCarState().byCar;
  ck('★ 쪼개기 — 차량 문서 routeLast 한 칸 · 없는 차량 몫 안 만듦', JSON.stringify(sp.car1.routeLast) + ' ' + JSON.stringify(sp.car2.routeLast) + ' ' + ('carX' in sp), '{"c1|화|pickup":{"ids":["3","1"],"at":5}} {"-|수|go":{"ids":["9"],"at":6}} false');
  ck('★ 합치기 — 그대로', JSON.stringify(E.mergeCarState(sp, {}).routeLast), JSON.stringify({ 'car1|c1|화|pickup': { ids: ['3', '1'], at: 5 }, 'car2|-|수|go': { ids: ['9'], at: 6 } }));
  const base = { routeLast: { 'c1|화|pickup': { ids: ['3', '1'], at: 5 } } }, now = { routeLast: { 'c1|화|pickup': { ids: ['1', '3'], at: 8 }, 'c1|화|dropoff': { ids: ['2'], at: 8 } } };
  const p = E.carStatePatch(base, now, false);
  ck('★ 차이표 — 칸 단위 set', Object.keys(p.routeLast.set).sort().join(',') + ' 빈:' + E.carStatePatchEmpty(p), 'c1|화|dropoff,c1|화|pickup 빈:false');
  const srv = { ride: {}, rideOff: {}, delivDone: {}, dropDone: {}, carlog: { records: [], plans: {} }, att: {}, routeLast: { 'c1|목|pickup': { ids: ['7'], at: 1 } } };
  ck('★ 얹기 — 남의 칸 지키고 내 칸만', JSON.stringify(E.carStateApply(JSON.parse(JSON.stringify(srv)), p).routeLast), JSON.stringify({ 'c1|목|pickup': { ids: ['7'], at: 1 }, 'c1|화|pickup': { ids: ['1', '3'], at: 8 }, 'c1|화|dropoff': { ids: ['2'], at: 8 } }));
  const p0 = E.carStatePatch({}, { ride: {} }, false);
  ck('  바뀐 것 없으면 문서에 칸 안 만듦(옛 꼴 그대로)', 'routeLast' in E.carStateApply(JSON.parse(JSON.stringify(Object.assign({}, srv, { routeLast: undefined }))), p0), false);
  ck('  없는 칸만(남은 기록 올리기) — routeLast 포함', 'routeLast' in E._addsOnlyCs(srv, p), true);
  const mine = E.driverCarStateLocal('car1');
  ck('★ 기사 몫 — 자기 차량 칸만', JSON.stringify(mine.routeLast), '{"c1|화|pickup":{"ids":["3","1"],"at":5}}');
}

console.log(NL + '════ ③ 남기기 — 직접 순서 · 앞끝 고정 · 최적화 · ↺');
{
  const LS = {}; const E = ENV(LS);
  E.saveRouteOrderLocal({ 'car1|c1|화|pickup': ['4', '2', '1', '3'] });
  E.routeLastSet();
  const v = () => E.loadRouteLast()['car1|c1|화|pickup'];
  ck('★ 직접 순서 저장 → 그 차례 그대로', v().ids.join(','), '4,2,1,3');
  ck('  at = 지금', v().at > 0, true);
  E.saveRouteOrderLocal({}); E.saveRouteFixLocal({ 'car1|c1|화|pickup': { first: '3', last: '1' } });
  E.routeLastSet();
  ck('★ 앞끝 고정 저장(최적화 전) → 3 … 1', v().ids.join(','), '3,2,4,1');
  E.setOpt(['3', '4', '2', '1']); E.routeLastSet();
  ck('★ 최적화 결과 → 그 차례', v().ids.join(','), '3,4,2,1');
  E.setOpt(null); E.saveRouteFixLocal({}); E.routeLastSet();
  ck('★ 차례가 없어지면(↺) 그 칸 지움', v() === undefined, true);
  E.setOpt(['2', '1']); E.routeLastSet();
  ck('  고정·순서 없어도 최적화 결과는 남김', v().ids.join(','), '2,1');
  ck('  앱 — 순서 저장·고정 저장·↺·최적화 둘에서 부름', ['routeEditSave', 'routeFixSave', 'routeFixOptimize', 'optimizeRoute'].map((n) => (fnSrc(n).match(/routeLastSet\(\)/g) || []).length).join(',') + ' ↺:' + /delete rl\[routeOrderSlot\(\)\]/.test(fnSrc('routeOrderClearAsk')), '1,1,1,1 ↺:true');
}

console.log(NL + '════ ④ 서버 — 출발 전 보호자 화면 번호');
{
  const H1 = NOW - 3600e3, D8 = NOW - 8 * 864e5;
  const RL = (o) => ({ ride: {}, rideOff: {}, delivDone: {}, dropDone: {}, carlog: { records: [], plans: {} }, att: {}, routeLast: o });
  ck('  routeLastFor — 요일·구간·그 아이 · 가장 새것',
    JSON.stringify(RLF(RL({ 'c1|수|dropoff': { ids: ['3', '1', '2'], at: H1 - 10 }, 'c9|수|dropoff': { ids: ['2', '3', '1'], at: H1 } }), '2', 'drop', DAY, NOW)), '["2","3","1"]');
  ck('  다른 요일 · 다른 구간 · 그 아이 없음 · 7일 넘음 → 없음', [
    RLF(RL({ 'c1|화|dropoff': { ids: ['2'], at: H1 } }), '2', 'drop', DAY, NOW),
    RLF(RL({ 'c1|수|pickup': { ids: ['2'], at: H1 } }), '2', 'drop', DAY, NOW),
    RLF(RL({ 'c1|수|dropoff': { ids: ['1', '3'], at: H1 } }), '2', 'drop', DAY, NOW),
    RLF(RL({ 'c1|수|dropoff': { ids: ['2'], at: D8 } }), '2', 'drop', DAY, NOW)].map(String).join('/'), 'null/null/null/null');
  ck('  구간 이름 — pick→pickup · depart→go · 나쁜 꼴 무시', [RLF(RL({ 'c1|수|pickup': { ids: ['2'], at: H1 } }), '2', 'pick', DAY, NOW), RLF(RL({ '-|수|go': { ids: ['2'], at: H1 } }), '2', 'depart', DAY, NOW),
    RLF(RL({ 'c1|수|dropoff': { ids: 'x', at: H1 } }), '2', 'drop', DAY, NOW), RLF(null, '2', 'drop', DAY, NOW)].map(String).join('/'), '2/2/null/null');
  /* view 끝까지 */
  seed(RL({ 'c1|수|dropoff': { ids: ['3', '1', '2'], at: H1 } }), RL({ 'c1|수|dropoff': { ids: ['2', '1', '3'], at: H1 + 5 } }));
  const iv = await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW });
  let v = (await call(LIVE_API, { action: 'view', t: iv.token })).body;
  ck('★ 출발 전(운행 문서 없음) — routeLast [3,1,2] → 나(2) = 3번째 · 앞에 2곳', v.state + ' ' + v.myN + '/' + v.ahead, 'wait 3/2');
  ck('  다른 차량(car2) routeLast 섞임 0', v.myN, 3);
  ck('  view 글에 아이디·다른 아이 이름 0', /"id"|"ids"|n1|n3/.test(JSON.stringify(v)), false);
  let r = await call(LIVE_API, { action: 'start', leg: 'drop', eta: {}, order: ['2', '3', '1'] }, 'DRV');
  v = (await call(LIVE_API, { action: 'view', t: iv.token })).body;
  ck('★ 운행 시작 뒤 — carLive.order 가 먼저 → 나(2) = 1번째', r.body.ok + ' ' + v.myN, 'true 1');
  await call(LIVE_API, { action: 'eta', org: ORG, carId: 'car1', key: r.body.key, eta: {}, order: [] });
  v = (await call(LIVE_API, { action: 'view', t: iv.token })).body;
  ck('  운행 문서 order 를 비우면 → 다시 routeLast 차례(3번째)', v.myN, 3);
  seed(RL({}));
  const iv2 = await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW });
  v = (await call(LIVE_API, { action: 'view', t: iv2.token })).body;
  ck('★ routeLast 없음 → 종전(명단 차례) 나(2) = 2번째', v.myN, 2);
  seed(RL({ 'c1|수|dropoff': { ids: ['3', '1', '2'], at: D8 } }));
  const iv3 = await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW });
  v = (await call(LIVE_API, { action: 'view', t: iv3.token })).body;
  ck('  7일 넘은 routeLast → 종전 차례(2번째)', v.myN, 2);
  seed(RL({ 'c1|수|dropoff': { ids: ['3', '9', '2'], at: H1 } }));
  const iv4 = await LV.issueView(FB, ORG, M[0], 'drop', { now: NOW });
  v = (await call(LIVE_API, { action: 'view', t: iv4.token })).body;
  ck('  그 아이(1)가 없는 칸은 안 씀 → 종전(1번째)', v.myN, 1);
  const iv5 = await LV.issueView(FB, ORG, M[1], 'drop', { now: NOW });
  v = (await call(LIVE_API, { action: 'view', t: iv5.token })).body;
  ck('  빠진 곳(9) 건너뜀 · 새 곳(1)은 끝 → [3,2,1] 나(2) = 2번째', v.myN + '/' + v.total, '2/3');
}

console.log(NL + '════ ⑤ 소스 약속');
{
  ck('★ 규칙 ' + BASE + ' 과 같음', READ('firestore.rules') === gshow(BASE, 'firestore.rules'), true);
  ck('  api/live.js 0줄(view 가 이미 읽는 carState 문서로 — 읽기 추가 0)', READ('api/live.js') === gshow(BASE, 'api/live.js'), true);
  const envs = (s) => Array.from(new Set(s.match(/process\.env\.[A-Z_]+/g) || [])).sort().join(',');
  ck('  새 env 0', envs(READ('lib/live-core.js')) === envs(gshow(BASE, 'lib/live-core.js')), true);
  ck('  api 함수 14', fs.readdirSync(COS_ROOT + '/api').filter((f) => /\.js$/.test(f)).length, 14);
  ck('  lib 바뀐 파일 = live-core · helper-kb(문답 사본)', cp.execSync('git -C ' + COS_ROOT + ' diff --name-only ' + BASE + ' ' + (THIS_REF || '') + ' -- lib').toString().trim().split(/\s+/).sort().join(','), 'lib/helper-kb.js,lib/live-core.js');
  const nm = {}; const re = /^(?:async )?function ([A-Za-z_$][\w$]*)\(/gm; let m; while ((m = re.exec(APP))) nm[m[1]] = (nm[m[1]] || 0) + 1;
  ck('  맨 위 같은 이름 함수 0', Object.keys(nm).filter((k) => nm[k] > 1).join(','), '');
  ck('  APP_VERSION = version.json = 375', ((/const APP_VERSION = (\d+);/.exec(APP) || [])[1]) + '/' + JSON.parse(READ('version.json')).version, '375/375');
}
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log(NL + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

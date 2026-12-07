/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '../..').replace(/\\/g, '/');
/* 코스로드77-H(v364) 실제 크롬 — 위치 확인자료(받음 1분 묶음·제공 보강) + 마스터 「📍 위치 확인자료」 표·CSV (서버 틀은 live77g2 그대로)
   아래 ①~⑤ 는 77-G 의 머리 쪽지 — 이 묶음이 재는 것은 본문 ①~⑨
   ① 깃발 = 기관 목록 — 서버 `LIVE_ORGS` = 앱 `LIVE_APP_ORGS` = ['_test'] · 목록 밖 기관은 다섯 동작 off(본문 기관은 읽기 0)
   ② 위치 화면 경유 번호 — view 에 stops[{n,lat,lon,done,me}]·myN·total·ahead · 이름·주소·아이디 0 · 최적화(도착 예정) 차례 · 끝나면 ahead 줄어듦
   ③ 이용·제공사실 확인자료(위치정보법 제16조②) — 좌표 0 · 받는 번호 끝 4자리 · 보존 끝(6개월) · 지난 것은 청소 ·
      기사에게 알림(제19조③) `provided` — 기사·도우미만 · 자기 차량 · 오늘
   ④ 로그인·출퇴근 좌표 없앰 — 서버가 좌표를 받지도 적지도 않음(소스) · 관리자 「최근 로그인」에 좌표 0
   ⑤ 옛 좌표 지우기 `purgeLoginLoc` — 마스터만 · 기본 세기만(바뀜 0) · run 이면 lat·lng·acc 칸만 지움 (★ 77-G3 에 동작째 지움 → live77g ⑤)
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


const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const CORE = LF(fs.readFileSync(COS_ROOT + '/lib/live-core.js', 'utf8'));
const LIVESRC = LF(fs.readFileSync(COS_ROOT + '/api/live.js', 'utf8'));
const VIEW = LF(fs.readFileSync(COS_ROOT + '/share/view.js', 'utf8'));
const SVC = LF(fs.readFileSync(COS_ROOT + '/android/app/src/main/java/com/cosroad/app/LiveLocationService.kt', 'utf8'));
const MAIN = LF(fs.readFileSync(COS_ROOT + '/android/app/src/main/java/com/cosroad/app/MainActivity.kt', 'utf8'));
const STR = LF(fs.readFileSync(COS_ROOT + '/android/app/src/main/res/values/strings.xml', 'utf8'));
const PRIV = LF(fs.readFileSync(COS_ROOT + '/privacy.html', 'utf8'));
async function startRun(tok) {
  const r = await call(LIVE_API, { action: 'start', leg: 'drop' }, tok || 'DRV');
  return r.body;
}


/* ══════════ 77-H 크롬 — 서버(진짜 api/live·admin-account · 가짜 Firestore) + 마스터 화면 「📍 위치 확인자료」 ══════════
   _test 업종 넷 × 기사·도우미 × 안드로이드 앱/아이폰 → 운행 시작 → 위치 세 번 → 출발 알림(제공 기록) →
   마스터 화면 조회 표·CSV 에 맞는 줄 · 다른 업체 자료 0 · LIVE_ORGS 밖 업체 기록 0 · 390 넘침 0 · 오류 0 */
import { chromium } from 'playwright';
import http from 'http';
import path from 'path';
const UA = {
  wv: 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
  iph: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
};
async function callUA(body, tok, ua) {
  const res = mkRes();
  const req = { method: 'POST', headers: { origin: 'https://cosroad.com', 'user-agent': ua || '' }, body: body };
  if (tok) req.headers.authorization = 'Bearer ' + tok;
  await LIVE_API(req, res);
  return res;
}
function seedBiz(org, biz) {
  seed(org);
  S.docs['users/OWNER'].bizType = biz;
  S.docs['orgs/' + org + '/data/orgDriver'] = { value: JSON.stringify({ name: '코스로드', bizType: biz, tel: '032-111-2222' }) };
  const huid = 'hlp_' + org + '_st1';
  S.docs['orgs/' + org + '/drivers/' + huid] = { role: 'helper', staffId: 'st1', carId: 'car1', ownerUid: 'OWNER', liveConsentAt: NOW - 1000 };
  S.docs['users/' + huid] = { role: 'helper', driverOrg: org, ownerUid: 'OWNER', staffId: 'st1' };
  S.tokens.HLP = { uid: huid, helper: true, org: org, staffId: 'st1', firebase: { sign_in_provider: 'custom' } };
  S.docs['admins/MASTER'] = { role: 'master' };
  S.tokens.MST = { uid: 'MASTER', firebase: { sign_in_provider: 'password' } };
}
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((req, res) => { let q = String(req.url).split('?')[0]; if (q === '/') q = '/index.html'; const f = path.join(COS_ROOT, decodeURIComponent(q));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const PORT = srv.address().port;
const b = await chromium.launch();
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; if (ok) pass++; else fail++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(60) + (got == null ? '' : String(got).slice(0, 110))); };

async function masterPage() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 820 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.__adm = 0;
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window.alert=function(){}; window.confirm=function(){return true;};');
  await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
  await p.route('**/version.json*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: 1 }) }));
  await p.route('https://cosroad.vercel.app/api/admin-account', async (r) => {
    p.__adm++;
    const body = JSON.parse(r.request().postData() || '{}');
    const tok = String(r.request().headers()['authorization'] || '').replace(/^Bearer /, '');
    const res = await call(ADM_API, body, tok);
    return r.fulfill({ status: res.code, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(res.body) });
  });
  await p.goto('http://127.0.0.1:' + PORT + '/index.html?org=admin', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof masterLiveRecHtml === 'function', {}, { timeout: 25000 });
  await p.evaluate(() => {
    window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'MST' } };
    signupUsers = [{ orgId: '_test', orgName: '시험', approved: true }, { orgId: 'academy_other', orgName: '다른 학원', approved: true }];
    const box = document.createElement('div'); box.id = 'mlr-host'; box.innerHTML = masterLiveRecHtml(); document.body.prepend(box);
  });
  p.__errs = errs;
  return { ctx, p };
}
async function query(p, org, day, sub) {
  await p.evaluate(({ o, d, s }) => { document.getElementById('mlr-org').value = o; document.getElementById('mlr-day').value = d; document.getElementById('mlr-sub').value = s || ''; }, { o: org, d: day, s: sub });
  await p.click('#mlr-card button:has-text("조회")');
  await p.waitForFunction(() => { const o = document.getElementById('mlr-out'); return o && !/불러오는 중/.test(o.textContent); }, {}, { timeout: 8000 });
  return p.evaluate(() => ({
    head: (document.querySelector('#mlr-out > div') || {}).textContent || document.getElementById('mlr-out').textContent,
    recv: Array.from(document.querySelectorAll('#mlr-recv tr')).slice(1).map((tr) => Array.from(tr.cells).map((c) => c.textContent)),
    prov: Array.from(document.querySelectorAll('#mlr-prov tr')).slice(1).map((tr) => Array.from(tr.cells).map((c) => c.textContent)),
    csv: (typeof _mlrLast !== 'undefined' && _mlrLast) ? masterLiveRecCsvText(_mlrLast) : ''
  }));
}

console.log('════ 업종 넷 × 기사·도우미 × 안드로이드 앱·아이폰 → 마스터 표·CSV');
let K = 0;
const hms = (ms) => { const k = new Date(ms + 9 * 3600e3); const p = (x) => String(x).padStart(2, '0'); return p(k.getUTCHours()) + ':' + p(k.getUTCMinutes()) + ':' + p(k.getUTCSeconds()); };
for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
  for (const who of ['DRV', 'HLP']) {
    for (const dev of ['wv', 'iph']) {
      seedBiz(ORG, biz);
      const T0 = Date.UTC(2026, 11, 8, 1, 0, 0) + (K++) * 600000;   /* 10분씩 — 마스터 창구 빈도 제한을 비켜 간다 */
      NOW = T0;
      const leg = (biz === 'academy' || biz === 'public') ? 'drop' : 'depart';
      const st = await callUA({ action: 'start', leg: leg }, who, UA[dev]);
      const okStart = !!(st.body && st.body.ok);
      for (let i = 0; i < 3; i++) { NOW += 5000; await call(LIVE_API, { action: 'push', org: ORG, carId: 'car1', key: st.body.key, lat: 37.45 + i / 1000, lon: 126.7, acc: 8 }, null, ''); }
      NOW += 2000;
      await LV.logProvide(FB, { org: ORG, carId: 'car1', leg: leg, memberId: 2, rcv: ['010-1111-0002'], via: 'depart' }, NOW);
      /* 다른 업체 자료 하나 — 화면에 나오면 안 된다 */
      S.docs['liveRecvLog/other_x'] = { org: OFF, carId: 'car1', subject: 'drv_other', source: 'x', times: [Math.floor(NOW / 1000)], day: '2026-12-08', minute: '202612081000', expireAt: NOW + 1e9 };
      const uid = S.tokens[who].uid, src = dev === 'wv' ? LV.SOURCES.fused : LV.SOURCES.apple;
      const { ctx, p } = await masterPage();
      const q = await query(p, ORG, '2026-12-08');
      const tag = biz.slice(0, 5) + ' ' + (who === 'DRV' ? '기사' : '도우미') + ' ' + (dev === 'wv' ? '안드로이드앱' : '아이폰');
      say(okStart && q.recv.length === 1 && q.recv[0][1] === 'car1' && q.recv[0][2] === uid && q.recv[0][3] === src && q.recv[0][6] === '3' && q.recv[0][4] === hms(T0 + 5000) && q.recv[0][5] === hms(T0 + 15000),
        tag + ' ★ 받음 줄(분·차량·uid·경로·첫·끝·3번)', JSON.stringify(q.recv[0]));
      say(q.prov.length === 1 && q.prov[0][2] === uid && q.prov[0][3] === '…0002' && q.prov[0][0] === hms(T0 + 17000), tag + ' ★ 제공 줄(시각 초·uid·끝 4자리·목적)', JSON.stringify(q.prov[0]));
      say(!/drv_other/.test(JSON.stringify(q)) && !/37\.45|126\.7|위도|경도|010-1111/.test(q.csv) && q.csv.split('\r\n').length === 3 && q.csv.indexOf(src) > 0,
        tag + '   다른 업체 0 · CSV 3줄 · 좌표·전체 번호 0', q.head);
      say(p.__errs.length === 0 && (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, tag + '   390 넘침 0 · 오류 0', p.__errs.join('|'));
      await ctx.close();
    }
  }
}

console.log(NL + '════ 켜는 범위 밖 업체 · 기사 uid 거르기 · 업체 관리자 막힘');
{
  seedBiz(OFF, 'academy');
  NOW = Date.UTC(2026, 11, 8, 1, 0, 0) + (K++) * 600000;
  const r = await call(LIVE_API, { action: 'push', org: OFF, carId: 'car1', key: 'k'.repeat(32), lat: 37.45, lon: 126.7 }, null, '');
  const { ctx, p } = await masterPage();
  const q = await query(p, OFF, '2026-12-08');
  say(r.body.why === 'off' && q.recv.length === 0 && q.prov.length === 0, '★ LIVE_ORGS 밖 업체 → 기록 0 · 표 0줄', q.head);
  seedBiz(ORG, 'academy');
  const st = await callUA({ action: 'start', leg: 'drop' }, 'DRV', UA.wv);
  NOW += 5000; await call(LIVE_API, { action: 'push', org: ORG, carId: 'car1', key: st.body.key, lat: 37.45, lon: 126.7 }, null, '');
  const q2 = await query(p, ORG, '2026-12-08', 'hlp__test_st1');
  say(q2.recv.length === 0, '  기사 uid 로 거르기(다른 사람 0)', q2.head);
  S.tokens.OWN = { uid: 'OWNER', firebase: { sign_in_provider: 'password' } };
  await p.evaluate(() => { window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'OWN' } }; });
  const q3 = await query(p, ORG, '2026-12-08');
  say(/마스터만/.test(q3.head) && q3.recv.length === 0, '★ 업체 관리자 토큰 → 「마스터만」 · 표 0', q3.head);
  await ctx.close();
}

await b.close(); srv.close();
console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
process.exit(bad ? 1 : 0);

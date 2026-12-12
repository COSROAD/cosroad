/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드77-C2(v338) 실제 크롬 — 위치 화면 카카오 지도 · 업종 낱말(B-2 biz) (꺼진 채)
   ① 낱말 표 — 학원 픽업/귀가 · 공공 픽업/귀가 · 물류 납품 · 택배 배송 · biz 없는 옛 토큰은 다리 낱말
   ② 지도(흉내 SDK) — wait·live 에만 · 지도 객체 **하나** · 15초마다 **차량 점만 옮김** · 차량 점은 live 때만 ·
      확대는 둘을 함께 담게 한 번 · done·ended 면 지도 숨김 · SDK 실패 → 글로만
   ③ SDK 는 위치 화면에서만 — 공유 화면 넷(s·notice·invoice·payslip) SDK 요청 0
   ④ 4크기 × 업종 넷 × 상태 다섯 — 가로 넘침 0 · 오류 0
   ★ 바깥 요청 전부 차단 · 가짜 api/live · 가짜 카카오 SDK · 진짜 카카오·티맵·발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');
const http = require('http');
const fs = require('fs');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(338);
const APP = THIS_REF ? path.join(__dirname, 'pin_run77c2.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '6ce3fe2';     /* v337 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index77c2.html');
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];

function seed(biz, extra) {
  const MEM = [1, 2].map((i) => ({ id: i, name: '곳' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111100' + i, on: true, offOn: true }));   /* 앱이 만드는 «회원» 은 on·offOn 을 가진다 */
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사', phone: '01099998888', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  return `(function(){
  var EX=${JSON.stringify(extra || {})};
  var Y=(function(){ var d=new Date(Date.now()-864e5); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();
  var TD=(function(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();
  function fill(o){ return JSON.parse(JSON.stringify(o||{}).split('"@Y"').join('"'+Y+'"').split('"@T"').join('"'+TD+'"')); }
  var CS={ ride: fill(EX.ride), rideOff: fill(EX.rideOff), carlog:{records:[],plans:{}}, delivDone: fill(EX.delivDone), dropDone: fill(EX.dropDone), att:{} };
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'carState/car1': CS,
    'carData/car1': { members: ${JSON.stringify(MEM)}, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
  window._db={}; window._fbReady=true;
  function boxOf(o){ window.__srv[o]=window.__srv[o]||{}; return window.__srv[o]; }
  function pathOf(a){ return Array.prototype.slice.call(a,1); }
  function dec(d){ return (d && d.value!==undefined)? JSON.parse(d.value) : d; }
  function snapOf(b,k){ var h=Object.prototype.hasOwnProperty.call(b,k);
    return { exists:function(){return h;}, id:k.split('/').pop(), data:function(){return {value:JSON.stringify(b[k])};} }; }
  window._firestore={
    doc:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    collection:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/'), col:true}; },
    getDoc:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
    getDocs:async function(ref){ var b=boxOf(ref.org), pre=ref.key+'/';
      var ks=Object.keys(b).filter(function(k){ return k.indexOf(pre)===0; });
      return { forEach:function(cb){ ks.forEach(function(k){ cb(snapOf(b,k)); }); }, docs:[], size:ks.length, empty:!ks.length }; },
    setDoc:async function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); },
    updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({
      get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
      set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;};
  window.prompt=function(){return '';}; window.open=function(){return null;};
})();`;
}

async function boot(b, file, biz, role, extra, vp, now) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  /* ★ 80-E2: 시계를 **배포 기준일(2026-12-01 KST)** 에 못 박는다 — 이 묶음은 v335 의 약속(날짜 없는 학원 꺼짐 = 그대로)을
     재므로, 기준일 다음 날 돌리면 v336 이 그것을 켜서 거짓으로 깨진다. 기준일 뒤의 동작은 run80e2.js 가 잰다. */
  if (now) await p.clock.setFixedTime(new Date(now));
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, extra));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ role, ORG, biz }) => {
    window.showToast = function () {};
    window.sendKakaoAlimtalk = function () {}; window.loadAligoSettings = function () {};
    window.sendDropoffAlimtalk = function () {};
    window.driverAcctApi = async () => ({ ok: true });
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz;
    if (role === 'driver') {
      window._isDriverAcct = true; window._isHelperAcct = false; window._driverOrg = ORG; window._driverCarId = 'car1';
      window._userOrgId = null; window._userUid = 'drv_' + ORG + '_car1';
      try { onDriverLoggedIn(); } catch (e) {}
    } else {
      currentMode = 'admin';
      window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
      window._isDriverAcct = false; window._isHelperAcct = false;
      try { initApp(); } catch (e) {}
    }
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  }, { role, ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
/* 운행 화면 요약 두 칸 — 「수 이름」 */
const summary = (p, leg) => p.evaluate((leg) => {
  if (leg) { driveLeg = leg; }
  optimizedOrder = null; renderDrive();
  const it = Array.from(document.querySelectorAll('#app-content .summary-item')).slice(0, 2);
  return it.map((e) => e.querySelector('.summary-num').textContent.trim() + ' ' + e.querySelector('.summary-label').textContent.trim()).join(' · ');
}, leg || null);

const PIN77C2 = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : '5fb81a1';
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
function serve() {
  const hits = [];
  const srv = http.createServer((req, res) => {
    const u = String(req.url || '/'); hits.push(u);
    let q = u.split('?')[0]; if (q === '/') q = '/index.html';
    /* ★ 90-L(v377): 위치 화면이 카카오T 「안심공유」 꼴(위 큰 지도 + 아래 카드)로 바뀌었다 — 이 묶음은 77-C2 낱말·지도 약속이라
       화면 글(share/view.js·view.css)은 **90-L 직전 판(5fb81a1)** 으로 낸다 · COS_SRC_NEW_REF='' 면 작업트리 */
    if (PIN77C2 && (q === '/share/view.js' || q === '/share/view.css')) { res.writeHead(200, { 'Content-Type': TYPE[path.extname(q)] }); return res.end(cp.execSync('git -C ' + COS_ROOT + ' show ' + PIN77C2 + ':' + q.slice(1), { maxBuffer: 1 << 26 })); }
    let f = path.join(COS_ROOT, q);
    if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, hits, port: srv.address().port })));
}
const TOK = 'AbCdEfGhIjKlMnOpQrStUv';
const KAKAO_FAKE = "(function(){ window.__kk={maps:0,markers:0,moves:0,hide:0,bounds:0,loads:0};function LatLng(a,b){ this.a=a; this.b=b; }function Map(el,o){ window.__kk.maps++; this.el=el; el.setAttribute('data-kk','map'); }Map.prototype.setBounds=function(){ window.__kk.bounds++; };function Marker(o){ window.__kk.markers++; this.pos=o.position; this.title=o.title; this.on=!!o.map; }Marker.prototype.setPosition=function(p){ window.__kk.moves++; this.pos=p; };Marker.prototype.setMap=function(m){ if(!m) window.__kk.hide++; this.on=!!m; };function LatLngBounds(){ } LatLngBounds.prototype.extend=function(){};window.kakao={ maps:{ load:function(cb){ window.__kk.loads++; cb(); }, LatLng:LatLng, Map:Map, Marker:Marker, LatLngBounds:LatLngBounds } };})();";                 /* 22자 */
function viewBody(state, leg, opt) {
  const o = opt || {};
  const b = { ok: true, state: state, biz: (state === 'expired' || o.biz === null) ? undefined : (o.biz || 'academy'), orgName: o.orgName || '가온학원', carName: '1호차', name: state === 'expired' ? '' : '가하은', leg: state === 'expired' ? '' : leg,
    place: state === 'expired' ? null : { label: '행복아파트 정문', lat: 37.45, lon: 126.70 },
    car: state === 'live' ? { lat: 37.46, lon: 126.71, at: Date.now() - 120000 } : null,
    eta: (state === 'wait' || state === 'live') ? '15:42' : '', doneAt: state === 'done' ? '15:44' : '',
    others: ['나도윤', '다가을'] };                            /* ★ 화면이 모르는 칸 — 그려지면 안 된다 */
  if (state === 'wait' || state === 'live') b.driverTel = (o.tel === undefined) ? '010-1234-5678' : o.tel;
  return b;
}
async function openTrack(b, port, size, reply, opt) {
  const o = opt || {};
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1, colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  p.__errs = []; p.__calls = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message)));
  if (o.clock) await p.clock.install();
  await p.route('**', (r) => {
    const u = r.request().url();
    if (u.indexOf('http://127.0.0.1:') === 0) return r.continue();
    return r.abort();
  });
  await p.route('**/firebasejs/**/firebase-app.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'export function initializeApp(){ return {}; }' }));
  await p.route('**/firebasejs/**/firebase-firestore.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: 'export function getFirestore(){ return {}; } export function doc(){ return {}; } export async function getDoc(){ window.__fs=(window.__fs||0)+1; return { exists:()=>false }; }' }));
  p.__kakaoHits = 0;
  await p.route('https://dapi.kakao.com/**', (r) => {
    p.__kakaoHits++;
    if (o.sdkFail) return r.abort();
    return r.fulfill({ status: 200, contentType: 'text/javascript', body: KAKAO_FAKE });
  });
  await p.route('https://cosroad.vercel.app/api/live', (r) => {
    const req = r.request();
    p.__calls.push({ url: req.url(), method: req.method(), body: req.postData() || '' });
    const out = reply(p.__calls.length);
    if (out === 'net') return r.abort();
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
  });
  if (o.big) await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '150%'; }); });
  await p.goto('http://127.0.0.1:' + port + '/track?t=' + (o.token || TOK), { waitUntil: 'load' });
  await p.waitForTimeout(250);
  p.__ctx = ctx;
  return p;
}
const txt = (p) => p.evaluate(() => document.getElementById('root').innerText);
const hasCall = (p) => p.evaluate(() => { const a = document.querySelector('a.tk-call'); return a ? a.getAttribute('href') : ''; });
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (위치 화면은 작업트리의 track.html·share/view.js 를 내준다)');
  const S = await serve();
  const h1 = (p) => p.evaluate(() => { const e = document.querySelector('#root h1'); return e ? e.textContent.trim() : ''; });
  const kk = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__kk || null)));
  const mapShown = (p) => p.evaluate(() => { const e = document.getElementById('tk-map'); return !!e && e.style.display !== 'none' && e.getAttribute('data-kk') === 'map'; });

  /* ═══ ① 낱말 표 ═══ */
  console.log('\n① 업종 낱말 (B-2 biz)');
  const WORDS = [
    ['academy', 'pick', '가하은 님 픽업', '픽업 예정', '', '타는 곳'],
    ['academy', 'drop', '가하은 님 귀가', '귀가 예정', '안전하게 내렸어요', '내리는 곳'],   /* ★ 01:26 「하차」→「귀가」(UO_4332) */
    ['public', 'pick', '가하은 님 픽업', '픽업 예정', '', '타는 곳'],
    ['public', 'drop', '가하은 님 귀가', '귀가 예정', '안전하게 내리셨어요', '내리는 곳'],
    ['logistics', 'depart', '가하은 납품', '납품 예정', '납품을 마쳤어요', '거래처'],
    ['delivery', 'depart', '가하은 님 배송', '배송 예정', '배송을 마쳤어요', '받는 곳']
  ];
  const wordTable = [];
  for (const [biz, leg, wantH1, wantEta, wantDone, wantPlace] of WORDS) {
    let p = await openTrack(b, S.port, [390, 844], () => viewBody('wait', leg, { biz }));
    const t = await txt(p), hh = await h1(p);
    say(hh === wantH1 && t.indexOf(wantEta) >= 0 && t.indexOf(wantPlace + ':') >= 0, ('[' + biz + ' · ' + leg + '] 제목·예정·지점').padEnd(46) + hh + ' · ' + wantEta + ' · ' + wantPlace);
    await p.__ctx.close();
    if (wantDone) {
      p = await openTrack(b, S.port, [390, 844], () => viewBody('done', leg, { biz }));
      const td = await txt(p);
      say(td.indexOf(wantDone) >= 0, ('  done 글').padEnd(46) + wantDone);
      await p.__ctx.close();
    }
    wordTable.push([biz, leg, wantH1, wantEta, wantDone || '—', wantPlace]);
  }
  {
    /* ★ 01:26: 학원 하원 = 공공 귀가와 **같은 낱말**(제목·예정) — 완료 글은 각자 그대로 */
    const wd = (biz) => openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop', { biz }));
    const pa = await wd('academy'), pb = await wd('public');
    const ha = (await h1(pa)).replace('가하은 님 ', ''), hb = (await h1(pb)).replace('가하은 님 ', '');
    const ea = /귀가 예정/.test(await txt(pa)), eb = /귀가 예정/.test(await txt(pb));
    say(ha === '귀가' && hb === '귀가' && ea && eb && !/하차/.test(await txt(pa)), ('학원 하원 = 공공 귀가 같은 낱말(「귀가」 · 「하차」 0)').padEnd(46) + ha + ' = ' + hb);
    await pa.__ctx.close(); await pb.__ctx.close();
    const p2 = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop', { biz: null }));
    say((await h1(p2)) === '가하은 님 귀가', ('biz 없는 옛 토큰 하원 → 「귀가」').padEnd(46) + (await h1(p2)));
    await p2.__ctx.close();
  }
  {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody('wait', 'depart', { biz: null }));
    say((await h1(p)) === '가하은 님 도착', ('biz 없는 옛 토큰 → 다리 낱말(도착)').padEnd(46) + (await h1(p)));
    await p.__ctx.close();
  }

  /* ═══ ② 지도 ═══ */
  console.log('\n② 카카오 지도(흉내 SDK)');
  {
    const p = await openTrack(b, S.port, [390, 844], (k) => (k < 4 ? viewBody('live', 'drop', { biz: 'academy' }) : viewBody('done', 'drop', { biz: 'academy' })), { clock: true });
    await p.waitForTimeout(200);
    let k1 = await kk(p);
    say(k1 && k1.maps === 1 && k1.markers === 2 && k1.bounds === 1 && (await mapShown(p)), ('live — 지도 하나 · 점 둘(차량·지점) · 둘을 함께 담게 한 번').padEnd(46) + JSON.stringify(k1));
    await p.clock.runFor(15500); await p.waitForTimeout(150);
    await p.clock.runFor(15500); await p.waitForTimeout(150);
    const k2 = await kk(p);
    say(k2.maps === 1 && k2.markers === 2 && k2.moves === 2 && k2.bounds === 1, ('15초 두 번 — 지도 다시 만들기 0 · 차량 점만 옮김 2').padEnd(46) + JSON.stringify(k2));
    await p.clock.runFor(15500); await p.waitForTimeout(150);
    const shown = await mapShown(p);
    say(!shown && /안전하게 내렸어요/.test(await txt(p)), ('done → 지도 숨김 · 글만').padEnd(46) + shown);
    say(p.__kakaoHits === 1, ('SDK 는 한 번만 받는다').padEnd(46) + p.__kakaoHits);
    await p.__ctx.close();
  }
  {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody('wait', 'pick', { biz: 'public' }));
    await p.waitForTimeout(150);
    const k = await kk(p);
    say(k && k.maps === 1 && k.markers === 1 && (await mapShown(p)), ('wait — 지점 점 하나만(차량 점 0)').padEnd(46) + JSON.stringify(k));
    await p.__ctx.close();
  }
  {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'depart', { biz: 'logistics' }), { sdkFail: true });
    await p.waitForTimeout(200);
    const shown = await p.evaluate(() => { const e = document.getElementById('tk-map'); return e ? e.style.display : 'none'; });
    const t = await txt(p);
    say(shown === 'none' && /납품 예정 15:42/.test(t) && /거래처:/.test(t) && !!(await hasCall(p)) && p.__errs.length === 0, ('SDK 실패 → 지도 숨김 · 글(예정·지점·전화) 그대로').padEnd(46) + shown);
    await p.__ctx.close();
  }
  for (const st of ['ended', 'expired']) {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody(st, 'drop', { biz: 'academy' }));
    await p.waitForTimeout(100);
    say(!(await mapShown(p)) && p.__kakaoHits === 0, (st + ' — 지도 없음 · SDK 요청 0').padEnd(46) + p.__kakaoHits);
    await p.__ctx.close();
  }

  /* ═══ ③ 공유 화면 넷 — SDK 0 ═══ */
  console.log('\n③ 공유 화면 넷 — 카카오 지도 SDK 요청 0');
  for (const entry of ['/s.html', '/notice', '/invoice', '/payslip']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    let hits = 0;
    await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
    await p.route('https://dapi.kakao.com/**', (r) => { hits++; r.abort(); });
    await p.route('**/firebasejs/**/firebase-app.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'export function initializeApp(){ return {}; }' }));
    await p.route('**/firebasejs/**/firebase-firestore.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript',
      body: 'export function getFirestore(){ return {}; } export function doc(){ return {}; } export async function getDoc(){ return { exists:()=>false }; }' }));
    await p.goto('http://127.0.0.1:' + S.port + entry + '#' + TOK, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => document.getElementById('root').innerText);
    say(hits === 0 && /만료|올바르지/.test(t), (entry + ' — SDK 0 · 종전 화면').padEnd(46) + hits);
    await ctx.close();
  }

  /* ═══ ④ 4크기 × 업종 넷 × 상태 다섯 ═══ */
  console.log('\n④ 4크기 × 업종 넷 × 상태 다섯');
  const BZ = [['academy', 'drop'], ['public', 'drop'], ['logistics', 'depart'], ['delivery', 'depart']];
  let cells = 0, okCells = 0; const badCells = [];
  for (const size of [[360, 640], [390, 844], [768, 1024], [1280, 800]]) {
    for (const [biz, leg] of BZ) {
      for (const st of ['wait', 'live', 'done', 'ended', 'expired']) {
        const p = await openTrack(b, S.port, size, () => viewBody(st, leg, { biz }));
        await p.waitForTimeout(60);
        const ov = await overflow(p);
        cells++;
        if (!ov && p.__errs.length === 0) okCells++; else badCells.push(size[0] + '·' + biz + '·' + st);
        await p.__ctx.close();
      }
    }
  }
  say(okCells === cells, ('80칸 — 가로 넘침 0 · 오류 0').padEnd(46) + okCells + '/' + cells + (badCells.length ? ' ' + badCells.join(' ') : ''));

  S.srv.close();
  await b.close();
  console.log('\n■ 낱말 표');
  wordTable.forEach((r) => console.log('  ' + r.join(' | ')));
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

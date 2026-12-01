/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드77-C(v337) 실제 크롬 — 실시간 위치 화면 + 기사 웹앱 올리기 + 「📞 기사에게 전화」 + 정류장별 도착 예정 (꺼진 채)
   ① 위치 화면 `track.html` — 업종 넷(다리 셋) × 상태 다섯 · 4크기(360·390·768·1280) · 다크 · 글자 크게 ·
      전화 단추 있음/없음 · 다른 아이 0 · `?t=` 바로 지움 · 토큰은 POST 본문 · 15초 · 가려지면 멈춤 · 끝나면 멈춤 ·
      서버 꺼짐(off) → 「준비 중」 · 망 끊김 → 「연결이 끊겼어요 — 다시 시도 중」
   ② 기사 웹앱 — 깃발 꺼짐이면 위치·서버 요청 0 · (묶음 안에서만 깃발을 켜) 동의 → 시작 → 올림 → 끝 여섯 갈래
      (퇴근·모든 지점 완료·단계 바꿈·도우미 차량 바뀜·2시간·로그아웃) · 관리자 운행은 안 올림 · 기사 화면 단추 수 그대로
   ③ 도착 예정 — 지점별(서버 stops) · 고르게 나눔 아님 · 기준 = 출발 알림 누른 때 · 칸 없으면 「도착 예정 정보 없음」
   ★ 바깥 요청 전부 차단 · 가짜 api/live·rc-quick · 진짜 T맵·카카오·발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');
const http = require('http');
const fs = require('fs');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(337);
const APP = THIS_REF ? path.join(__dirname, 'pin_run77c.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || 'd5868d4';     /* v336 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index77c.html');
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

const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
function serve() {
  const hits = [];
  const srv = http.createServer((req, res) => {
    const u = String(req.url || '/'); hits.push(u);
    let q = u.split('?')[0]; if (q === '/') q = '/index.html';
    let f = path.join(COS_ROOT, q);
    if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, hits, port: srv.address().port })));
}
const TOK = 'AbCdEfGhIjKlMnOpQrStUv';                 /* 22자 */
function viewBody(state, leg, opt) {
  const o = opt || {};
  const b = { ok: true, state: state, orgName: o.orgName || '가온학원', carName: '1호차', name: state === 'expired' ? '' : '가하은', leg: state === 'expired' ? '' : leg,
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
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');
  const S = await serve();

  /* ═══ ① 위치 화면 ═══ */
  console.log('\n① 위치 화면 track.html — 업종 넷 × 상태 다섯');
  const BIZ = [['학원 등원', 'pick'], ['학원 하원', 'drop'], ['공공 픽업', 'pick'], ['공공 귀가', 'drop'], ['물류 납품', 'depart'], ['택배 배송', 'depart']];
  const table = [];
  for (const [bz, leg] of BIZ) {
    for (const st of ['wait', 'live', 'done', 'ended', 'expired']) {
      const p = await openTrack(b, S.port, [390, 844], () => viewBody(st, leg));
      const t = await txt(p), call = await hasCall(p);
      const wantCall = (st === 'wait' || st === 'live');
      const others = /나도윤|다가을/.test(t);
      const search = await p.evaluate(() => location.search);
      const ok = (!!call === wantCall) && !others && search === '' && p.__errs.length === 0
        && (st !== 'expired' || /만료/.test(t)) && (st !== 'live' || /마지막 위치/.test(t)) && (st !== 'ended' || /위치 보기가 끝났어요/.test(t))
        && (st !== 'done' || /15:44/.test(t)) && (!wantCall || /15:42/.test(t));
      table.push([bz, st, (call ? '📞' : '—'), t.replace(/\s+/g, ' ').slice(0, 60)]);
      say(ok, (bz + ' · ' + st).padEnd(20) + ' 전화 ' + (call ? '있음' : '없음') + ' · 다른 아이 ' + (others ? '있음' : '0') + ' · ?t ' + (search ? '남음' : '지움') + (p.__errs.length ? ' · 오류 ' + p.__errs[0] : ''));
      await p.__ctx.close();
    }
  }
  /* 전화 — 번호 없으면 단추 없음 · tel: 링크 · 짧게 부탁 글 */
  {
    let p = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop', { tel: '' }));
    say(!(await hasCall(p)), ('번호 없음(차량·업체 둘 다 없음) → 단추 없음').padEnd(46) + (await hasCall(p) || '없음'));
    await p.__ctx.close();
    p = await openTrack(b, S.port, [390, 844], () => viewBody('wait', 'pick'));
    const h = await hasCall(p), t = await txt(p);
    say(h === 'tel:010-1234-5678' && /운행 중 통화는 짧게 부탁드려요/.test(t), ('📞 기사에게 전화 = tel: 기사 휴대폰 · 안내 한 줄').padEnd(46) + h);
    /* 토큰은 POST 본문으로만 — api 주소에 토큰 0 */
    const c = p.__calls[0] || {};
    say(c.method === 'POST' && c.url.indexOf(TOK) < 0 && JSON.parse(c.body).t === TOK && JSON.parse(c.body).action === 'view', ('토큰 = POST 본문 · api 주소에 토큰 0').padEnd(46) + c.method);
    await p.__ctx.close();
  }
  /* 15초 · 가려지면 멈춤 · 끝나면 멈춤 */
  {
    const p = await openTrack(b, S.port, [390, 844], (k) => (k < 3 ? viewBody('live', 'drop') : viewBody('done', 'drop')), { clock: true });
    const c0 = p.__calls.length;
    await p.clock.runFor(14000);
    const c1 = p.__calls.length;
    await p.clock.runFor(2000); await p.waitForTimeout(100);
    const c2 = p.__calls.length;
    say(c0 === 1 && c1 === 1 && c2 === 2, ('15초마다 한 번(14초엔 그대로 · 16초에 두 번째)').padEnd(46) + c0 + '→' + c1 + '→' + c2);
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.clock.runFor(60000); await p.waitForTimeout(100);
    const c3 = p.__calls.length;
    say(c3 === 2, ('화면이 가려지면 멈춤(60초 동안 0번)').padEnd(46) + c3);
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(150);
    const c4 = p.__calls.length;
    say(c4 === 3, ('다시 보이면 곧바로 묻는다 → done').padEnd(46) + c4 + ' · ' + (await txt(p)).replace(/\s+/g, ' ').slice(0, 30));
    await p.clock.runFor(120000); await p.waitForTimeout(100);
    say(p.__calls.length === 3, ('done 을 받으면 스스로 멈춤(2분 동안 0번)').padEnd(46) + p.__calls.length);
    await p.__ctx.close();
  }
  /* 서버 꺼짐 · 망 끊김 · 틀린 토큰 */
  {
    let p = await openTrack(b, S.port, [390, 844], () => ({ ok: false, why: 'off', message: '실시간 위치는 아직 준비 중이에요.' }), { clock: true });
    let t = await txt(p);
    await p.clock.runFor(60000); await p.waitForTimeout(100);
    say(/준비 중/.test(t) && p.__calls.length === 1, ('서버 꺼짐(LIVE_ON=false) → 「준비 중」 · 다시 안 물음').padEnd(46) + p.__calls.length);
    await p.__ctx.close();
    p = await openTrack(b, S.port, [390, 844], (k) => (k === 1 ? viewBody('live', 'drop') : 'net'), { clock: true });
    await p.clock.runFor(16000); await p.waitForTimeout(150);
    t = await txt(p);
    say(/연결이 끊겼어요 — 다시 시도 중/.test(t) && /마지막 위치/.test(t), ('망 끊김 → 「연결이 끊겼어요 — 다시 시도 중」(마지막 화면 유지)').padEnd(46) + 'OK');
    await p.__ctx.close();
    p = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop'), { token: 'short' });
    t = await txt(p);
    say(/만료|올바르지/.test(t) && p.__calls.length === 0, ('틀린 꼴 토큰 → 묻지 않고 안내').padEnd(46) + p.__calls.length);
    await p.__ctx.close();
  }
  /* 4크기 · 다크 · 글자 크게 */
  for (const size of [[360, 640], [390, 844], [768, 1024], [1280, 800]]) {
    for (const st of ['live', 'done', 'expired']) {
      for (const leg of ['pick', 'depart']) {
        const p = await openTrack(b, S.port, size, () => viewBody(st, leg));
        say(!(await overflow(p)) && p.__errs.length === 0, (size[0] + 'px · ' + leg + ' · ' + st + ' — 가로 넘침 0').padEnd(46) + 'OK');
        await p.__ctx.close();
      }
    }
  }
  {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop'), { dark: true });
    const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    say(bg === 'rgb(16, 24, 40)', ('다크 모드 — 바탕 어둡게').padEnd(46) + bg);
    await p.__ctx.close();
    const q = await openTrack(b, S.port, [360, 640], () => viewBody('live', 'depart'), { big: true });
    say(!(await overflow(q)), ('글자 크게(150%) · 360px — 넘침 0').padEnd(46) + 'OK');
    await q.__ctx.close();
  }
  {
    const p = await openTrack(b, S.port, [390, 844], () => viewBody('live', 'drop'));
    const fsn = await p.evaluate(() => window.__fs || 0);
    say(fsn === 0, ('위치 화면은 Firestore 를 읽지 않는다(getDoc 0)').padEnd(46) + fsn);
    await p.__ctx.close();
  }

  /* ═══ ② 기사 웹앱 ═══ */
  console.log('\n② 기사 웹앱 — 위치 올리기');
  const liveMock = async (p, opt) => {
    const o = opt || {};
    await p.evaluate((o) => {
      window.__geo = { watch: 0, clear: 0, cb: null };
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        watchPosition: (cb) => { window.__geo.watch++; window.__geo.cb = cb; return 7; },
        clearWatch: () => { window.__geo.clear++; } } });
      window.__wake = { req: 0, rel: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake.req++; return { release: () => { window.__wake.rel++; } }; } } });
      window._auth = { currentUser: { getIdToken: async () => 'tok' } };
      window.__api = []; window.__consentAsked = 0;
      window.confirm = (m) => { window.__consentAsked++; window.__consentMsg = m; return o.consent !== false; };
      const realFetch = window.fetch;
      window.fetch = async (u, init) => {
        if (String(u).indexOf('/api/live') >= 0) {
          const bd = JSON.parse(init.body); window.__api.push(bd);
          let out = { ok: true };
          if (bd.action === 'start') out = bd.consent ? { ok: true, runId: 'R'.repeat(22), key: 'K'.repeat(32), expiresAt: Date.now() + (o.ttl || 7200000), every: 10000 }
                                                      : { ok: false, why: 'consent' };
          return { status: 200, json: async () => out };
        }
        if (String(u).indexOf('/api/rc-quick') >= 0) { return { status: 200, json: async () => window.__rq }; }
        if (String(u).indexOf('/api/driver-auth') >= 0) { return { status: 200, json: async () => ({ ok: true, kind: 'out', time: '18:00', date: todayStr() }) }; }
        return realFetch(u, init);
      };
    }, o);
  };
  const live = (p) => p.evaluate(() => ({ on: !!_live, api: window.__api.map((x) => x.action).join(','), geo: JSON.stringify(window.__geo && { w: window.__geo.watch, c: window.__geo.clear }), head: /위치 공유 중/.test(document.getElementById('app-content').textContent) }));
  /* 깃발 꺼짐 — 아무것도 안 한다 */
  {
    const p = await boot(b, APP, 'academy', 'driver');
    await liveMock(p);
    await p.evaluate(async () => { document.querySelectorAll('#app-content button').forEach((x) => { if (/하차/.test(x.textContent) && /driveLeg='dropoff'/.test(x.getAttribute('onclick') || '')) x.click(); }); await liveStart('drop'); await liveStart('pick'); });
    await wait(p, 200);
    const r = await live(p);
    say(!r.on && r.api === '' && r.geo === '{"w":0,"c":0}' && !r.head, ('[깃발 꺼짐] 하차 고름·시작 → 위치 요청 0 · 서버 요청 0 · 머리줄 0').padEnd(46) + JSON.stringify(r));
    await p.__ctx.close();
  }
  /* 켜고(묶음 안에서만) — 동의 → 시작 → 올림 */
  const startOn = async (biz, role, opt) => {
    const p = await boot(b, APP, biz || 'academy', role || 'driver');
    await liveMock(p, opt);
    await p.evaluate(() => { window.LIVE_APP_ON = true; LIVE_APP_ON = true; });
    return p;
  };
  {
    const p = await startOn();
    const okd = await p.evaluate(async () => { driveLeg = 'dropoff'; return await liveStart('drop'); });
    const r1 = await live(p);
    const msg = await p.evaluate(() => window.__consentMsg || '');
    say(okd && r1.on && r1.api === 'start,start' && /보호자/.test(msg) && /지워지고 남지 않습니다/.test(msg), ('동의 창 한 번 → start(동의) → 시작').padEnd(46) + r1.api);
    say(r1.head, ('머리줄 「📍 위치 공유 중」 한 줄(단추 아님)').padEnd(46) + r1.head);
    await p.evaluate(() => { window.__geo.cb({ coords: { latitude: 37.45, longitude: 126.70, accuracy: 12 } }); window.__geo.cb({ coords: { latitude: 37.4501, longitude: 126.7001, accuracy: 12 } }); });
    await wait(p, 100);
    const pushes = await p.evaluate(() => window.__api.filter((x) => x.action === 'push'));
    say(pushes.length === 1 && pushes[0].key === 'K'.repeat(32) && pushes[0].carId === 'car1', ('올림 — 첫 점 하나 · 10초 안 두 번째는 건너뜀').padEnd(46) + pushes.length);
    const wk = await p.evaluate(() => window.__wake.req);
    say(wk >= 1, ('화면 꺼짐 막기(Wake Lock) 요청').padEnd(46) + wk);
    await p.__ctx.close();
  }
  /* 동의 안 함 → 위치 안 올림 */
  {
    const p = await startOn('academy', 'driver', { consent: false });
    const okd = await p.evaluate(async () => await liveStart('drop'));
    const r = await live(p);
    say(!okd && !r.on && r.geo === '{"w":0,"c":0}', ('동의 안 함 → 위치 요청 0 · 운행 안 엶').padEnd(46) + r.api);
    await p.__ctx.close();
  }
  /* 끝 여섯 갈래 — 모두 stopLive 한 벌(위치 끔·서버 stop·머리줄 사라짐) */
  const ends = [
    ['퇴근', async (p) => { await p.evaluate(async () => { await driverPunch('out'); }); }],
    ['모든 지점 완료', async (p) => { await p.evaluate(() => { driveLeg = 'dropoff'; members.forEach((m) => markDropoffDone(m.id)); renderDrive(); }); }],
    ['단계 바꿈', async (p) => { await p.evaluate(() => { const bt = Array.from(document.querySelectorAll('#app-content button')).find((x) => /driveLeg='pickup'/.test(x.getAttribute('onclick') || '')); bt.click(); }); }],
    ['도우미 차량 바뀜', async (p) => { await p.evaluate(() => { csQueueReset(); }); }],
    ['2시간', async (p) => { await wait(p, 1600); }],
    ['로그아웃', async (p) => { await p.evaluate(() => { currentMode = ''; csQueueReset(); }); }]
  ];
  for (const [nm, fn] of ends) {
    const p = await startOn('academy', 'driver', nm === '2시간' ? { ttl: 1200 } : {});
    await p.evaluate(async () => { driveLeg = 'dropoff'; renderDrive(); await liveStart('drop'); });
    const before = await live(p);
    await fn(p); await wait(p, 200);
    const r = await live(p);
    const stopped = await p.evaluate(() => window.__api.filter((x) => x.action === 'stop').length);
    say(before.on && !r.on && stopped === 1 && /"c":1/.test(r.geo), ('끝 — ' + nm + ' → 위치 끔 · 서버 stop 1 · 열쇠 비움').padEnd(46) + r.geo + ' stop ' + stopped);
    await p.__ctx.close();
  }
  {
    const src = fs.readFileSync(APP, 'utf8');
    const lo = src.slice(src.indexOf('function logout(){'), src.indexOf('function logout(){') + 2500);
    const hs = src.slice(src.indexOf('function helperSwitchCar('), src.indexOf('function helperSwitchCar(') + 2500);
    say(/csQueueReset\(\)/.test(lo) && /csQueueReset\(\)/.test(hs) && /stopLive\(/.test(src.slice(src.indexOf('function csQueueReset(){'), src.indexOf('function csQueueReset(){') + 300)),
      ('로그아웃·도우미 차량 바뀜 → csQueueReset → stopLive (소스)').padEnd(46) + 'OK');
  }
  /* 관리자 운행은 올리지 않는다(권고) */
  {
    const p = await startOn('academy', 'admin');
    const okd = await p.evaluate(async () => { currentMode = 'driver'; const keep = window._isDriverAcct; window._isDriverAcct = false; currentMode = 'admin'; const r = await liveStart('drop'); window._isDriverAcct = keep; return r; });
    const r = await live(p);
    say(!okd && r.api === '', ('관리자 운행 → 올리지 않음(권고)').padEnd(46) + r.api);
    await p.__ctx.close();
  }
  /* 기사 화면 단추 수 그대로 (깃발 꺼짐 · 업종 넷 · 고치기 전과 같다) */
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    const cnt = [];
    for (const f of [APP, OLD]) {
      const p = await boot(b, f, biz, 'driver');
      cnt.push(await p.evaluate(() => { renderDrive(); return document.querySelectorAll('#app-content button, #drive-tabs button').length; }));
      await p.__ctx.close();
    }
    say(cnt[0] === cnt[1], ('[' + biz + '] 기사 화면 단추 수 그대로').padEnd(46) + cnt.join(' = '));
  }

  /* ═══ ③ 도착 예정 — 지점별 ═══ */
  console.log('\n③ 도착 예정 — 지점별(고르게 나눔 아님)');
  {
    const p = await startOn('academy', 'driver');
    /* 지점 둘(곳1·곳2) — 가장 먼 곳이 도착(far) · 다른 하나가 경유지 */
    const r = await p.evaluate(async () => {
      window.LIVE_APP_ON = false; LIVE_APP_ON = false;
      driveLeg = 'pickup'; optimizedOrder = null; etaMap = {}; renderDrive();
      window.__rq = { ok: true, order: [0], timeSec: 1500, distanceM: 9000, stops: [{ i: 0, sec: 300 }], endSec: 1500 };
      document.body.insertAdjacentHTML('beforeend', '<button id="optimize-btn"></button>');
      await optimizeRoute();
      const eta = JSON.parse(JSON.stringify(etaMap));
      const cards = Array.from(document.querySelectorAll('.card-eta')).map((e) => e.textContent.trim());
      const course = courses.find((c) => c.id === currentCourseId) || courses[0];
      return { eta, cards, depart: course.depart, ids: optimizedOrder.map((s) => s.id) };
    });
    const hmAdd = (hm, sec) => { const [h, m] = hm.split(':').map(Number); const t = h * 60 + m + Math.floor(sec / 60); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    const want1 = hmAdd(r.depart, 300), want2 = hmAdd(r.depart, 1500 + 60);
    const even = [hmAdd(r.depart, 750), hmAdd(r.depart, 1500)];
    const got = [r.eta[r.ids[0]], r.eta[r.ids[1]]];
    say(got[0] === want1 && got[1] === want2, ('지점별 = 기준 + 주행 초 + 앞 지점 승하차 1분').padEnd(46) + got.join(' · ') + ' (기대 ' + want1 + ' · ' + want2 + ')');
    say(got.join() !== even.join(), ('★ 고르게 나눈 값이 아니다').padEnd(46) + '고르게 ' + even.join(' · '));
    say(r.cards.length === 2 && r.cards.every((c) => /도착예정/.test(c)), ('기사 카드 「⏱ HH:MM 도착예정」 = 같은 값').padEnd(46) + r.cards.join(' | '));
    /* 기준 = 출발 알림 누른 때 */
    const r2 = await p.evaluate(() => { _departAt = new Date(new Date().setHours(16, 10, 0, 0)).getTime(); etaRecalc(); return JSON.parse(JSON.stringify(etaMap)); });
    say(r2[r.ids[0]] === '16:15' && r2[r.ids[1]] === '16:36', ('기준 = 「출발 알림」 누른 때(16:10) → 다시 셈').padEnd(46) + r2[r.ids[0]] + ' · ' + r2[r.ids[1]]);
    /* 서버가 칸을 안 주면(옛 서버) → 비움 · 「도착 예정 정보 없음」 */
    const r3 = await p.evaluate(async () => {
      _departAt = 0; optimizedOrder = null; etaMap = {};
      window.__rq = { ok: true, order: [0], timeSec: 1500, distanceM: 9000 };
      await optimizeRoute();
      return { n: Object.keys(etaMap).length, t: /도착 예정 정보 없음/.test(document.getElementById('app-content').textContent) };
    });
    say(r3.n === 0 && r3.t, ('stops 없는 응답 → 비움 · 「도착 예정 정보 없음」').padEnd(46) + JSON.stringify(r3));
    const r4 = await p.evaluate(() => { optimizedOrder = null; etaMap = {}; renderDrive(); return /도착 예정 정보 없음/.test(document.getElementById('app-content').textContent); });
    say(r4, ('최적화 안 한 폰 → 「도착 예정 정보 없음」').padEnd(46) + r4);
    say(p.__errs.length === 0, ('페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  /* 대조 — 고치기 전(d5868d4)은 고르게 나눴다 */
  {
    const p = await boot(b, OLD, 'academy', 'driver');
    const r = await p.evaluate(async () => {
      window.fetch = async () => ({ status: 200, json: async () => ({ ok: true, order: [0], timeSec: 1500, distanceM: 9000, stops: [{ i: 0, sec: 300 }], endSec: 1500 }) });
      driveLeg = 'pickup'; optimizedOrder = null; etaMap = {}; renderDrive();
      document.body.insertAdjacentHTML('beforeend', '<button id="optimize-btn"></button>');
      await optimizeRoute();
      const course = courses.find((c) => c.id === currentCourseId) || courses[0];
      return { eta: optimizedOrder.map((s) => etaMap[s.id]), depart: course.depart };
    });
    const hmAdd = (hm, sec) => { const [h, m] = hm.split(':').map(Number); const t = h * 60 + m + Math.round(sec / 60); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    say(r.eta.join() === [hmAdd(r.depart, 750), hmAdd(r.depart, 1500)].join(), ('  [전] d5868d4 은 총 시간을 고르게 나눴다(재현)').padEnd(46) + r.eta.join(' · '));
    await p.__ctx.close();
  }

  S.srv.close();
  await b.close();
  console.log('\n■ 위치 화면 표(390px)');
  table.forEach((r) => console.log('  ' + r.join(' | ')));
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

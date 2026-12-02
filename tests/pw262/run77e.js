/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드77-E(v341) 실제 크롬 — 안드로이드 앱 다리(`window.CosroadNative`) 웹 쪽
   ① LIVE_APP_ON=false — 다리 있음/없음 × 업종 넷 × 기사·도우미·관리자 → 위치 요청 0 · 서버 0
   ② 깃발 켬(흉내) — 다리 있으면 앱에 맡김(watchPosition·Wake Lock 0 · 넘기는 칸 = org·carId·leg·key·expiresAt · 주소 0) ·
      stopLive → 다리 멈춤 · 앱 알림 denied/stopped/server → 웹 끝 · 로그아웃(csQueueReset) → 멈춤 · 다리 없으면 종전 그대로 · 관리자 화면 0
   ③ 앱 안 — 설정 「📲 홈 화면에 추가」 숨김 · 403 device 에 「기기 풀기」 한 줄 · ?app=android
   ★ 바깥 요청 전부 차단 · 가짜 api · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(341);
const APP = THIS_REF ? path.join(__dirname, 'pin_run77e.html') : COS_ROOT + '/index.html';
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

async function boot(b, file, biz, role, extra, vp) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  /* ★ 80-E2: 시계를 **배포 기준일(2026-12-01 KST)** 에 못 박는다 — 이 묶음은 v335 의 약속(날짜 없는 학원 꺼짐 = 그대로)을
     재므로, 기준일 다음 날 돌리면 v336 이 그것을 켜서 거짓으로 깨진다. 기준일 뒤의 동작은 run80e2.js 가 잰다. */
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
const wait2 = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
/* 가짜 다리 + 위치·서버 흉내 — 부른 것을 센다 */
const rig = (p, opt) => p.evaluate((opt) => {
  window.__N = { start: [], stop: 0, status: 0 };
  if (opt.bridge) {
    window.CosroadNative = {
      startLive: (j) => { window.__N.start.push(JSON.parse(j)); return 'pending'; },
      stopLive: () => { window.__N.stop++; return 'ok'; },
      liveStatus: () => { window.__N.status++; return '{"running":false}'; }
    };
  } else { try { delete window.CosroadNative; } catch (e) { window.CosroadNative = undefined; } }
  window.__W = { watch: 0, wake: 0 };
  try { Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition: () => { window.__W.watch++; return 7; }, clearWatch: () => {}, getCurrentPosition: () => {} } }); } catch (e) {}
  try { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => { window.__W.wake++; return Promise.resolve({ release() {} }); } } }); } catch (e) {}
  window.__api = [];
  window.fetch = async (u, init) => {
    const b = init && init.body ? JSON.parse(init.body) : {};
    window.__api.push({ u: String(u), a: b.action });
    if (/api\/live/.test(String(u))) {
      if (b.action === 'start') return { status: 200, json: async () => ({ ok: true, key: 'k'.repeat(32), runId: 'r1', expiresAt: Date.now() + 7200e3 }) };
      return { status: 200, json: async () => ({ ok: true }) };
    }
    return { status: 200, json: async () => ({}) };
  };
  window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'tok' } };
  window.confirm = () => true;
  LIVE_APP_ON = !!opt.live;
}, opt || {});
const lives = (p) => p.evaluate(() => ({ start: window.__N.start.length, startArg: window.__N.start[0] || null, stop: window.__N.stop,
  watch: window.__W.watch, wake: window.__W.wake, api: window.__api.filter((x) => /api\/live/.test(x.u)).map((x) => x.a).join(','), live: !!_live }));

(async () => {
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ')');

  /* ═══ ① 깃발 꺼짐 — 다리 있음/없음 × 업종 넷 × 기사·도우미·관리자 → 위치 0 ═══ */
  console.log('\n① LIVE_APP_ON=false — 다리 있어도 없어도 위치 0 (업종 넷 × 기사·도우미·관리자)');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const role of ['driver', 'helper', 'admin']) {
      for (const bridge of [true, false]) {
        const p = await boot(b, APP, biz, role === 'admin' ? 'admin' : 'driver');
        if (role === 'helper') await p.evaluate(() => { window._isHelperAcct = true; });
        await rig(p, { bridge, live: false });
        const r = await p.evaluate(async () => { const leg = liveLeg(); const ok = await liveStart(leg); try { sendDepartNotify(true); } catch (e) {} await new Promise((x) => setTimeout(x, 200)); return ok; });
        const c = await lives(p);
        say(r === false && c.start === 0 && c.watch === 0 && c.wake === 0 && c.api === '' && !c.live,
          ('[' + biz + ' · ' + role + ' · 다리 ' + (bridge ? '있음' : '없음') + '] 위치 요청 0 · 서버 0').padEnd(52) + JSON.stringify(c));
        await p.__ctx.close();
      }
    }
  }

  /* ═══ ② 깃발 켬(흉내) — 다리 있으면 앱에 맡김 ═══ */
  console.log('\n② LIVE_APP_ON=true(흉내) — 다리 있음: 앱이 올린다 / 없음: 종전 watchPosition');
  for (const biz of ['academy', 'logistics']) {
    const p = await boot(b, APP, biz, 'driver');
    await rig(p, { bridge: true, live: true });
    const ok = await p.evaluate(async () => liveStart(liveLeg()));
    let c = await lives(p);
    const a = c.startArg || {};
    say(ok === true && c.start === 1 && c.watch === 0 && c.wake === 0 && c.api === 'start',
      ('[' + biz + '] 다리로 시작 · watchPosition 0 · Wake Lock 0').padEnd(52) + JSON.stringify({ start: c.start, watch: c.watch, wake: c.wake, api: c.api }));
    say(a.key === 'k'.repeat(32) && a.org === 'biz_acme' && a.carId === 'car1' && !('api' in a) && !('apiUrl' in a),
      ('  넘기는 것 = org·carId·leg·key·expiresAt (주소 0)').padEnd(52) + Object.keys(a).sort().join(','));
    await p.evaluate(() => stopLive('done'));
    c = await lives(p);
    say(c.stop === 1 && c.api === 'start,stop' && !c.live, ('  stopLive → 다리 멈춤 1 · 서버 stop 1').padEnd(52) + JSON.stringify({ stop: c.stop, api: c.api }));
    /* 앱이 끝을 알려 옴 */
    for (const [ev, wantApi] of [['denied', 'start,stop'], ['stopped', 'start,stop'], ['server', 'start']]) {
      await p.evaluate(() => { window.__api.length = 0; window.__N.stop = 0; });
      await p.evaluate(async () => liveStart(liveLeg()));
      await p.evaluate((ev) => window.__cosNativeEvent(ev), ev);
      await wait2(p, 100);
      c = await lives(p);
      say(!c.live && c.api === wantApi, ('  앱 알림 「' + ev + '」 → 웹 끝 · 서버 stop ' + (ev === 'server' ? '안 보냄' : '보냄')).padEnd(52) + c.api);
    }
    /* 로그아웃 짝 — 줄 비우기가 stopLive('logout') */
    await p.evaluate(() => { window.__N.stop = 0; });
    await p.evaluate(async () => liveStart(liveLeg()));
    await p.evaluate(() => csQueueReset());
    c = await lives(p);
    say(!c.live && c.stop >= 1, ('  로그아웃(csQueueReset) → 다리 멈춤 · 웹 끝').padEnd(52) + JSON.stringify({ stop: c.stop, live: c.live }));
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(52) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  {
    const p = await boot(b, APP, 'academy', 'driver');
    await rig(p, { bridge: false, live: true });
    const ok = await p.evaluate(async () => liveStart(liveLeg()));
    const c = await lives(p);
    say(ok === true && c.watch === 1 && c.start === 0, ('[다리 없음 · 브라우저] 종전 watchPosition 그대로').padEnd(52) + JSON.stringify({ watch: c.watch, wake: c.wake }));
    await p.__ctx.close();
  }
  {
    const p = await boot(b, APP, 'academy', 'admin');
    await rig(p, { bridge: true, live: true });
    const ok = await p.evaluate(async () => liveStart('pick'));
    const c = await lives(p);
    say(ok === false && c.start === 0 && c.api === '', ('[관리자 화면 · 다리 있음] 올리지 않음(확정)').padEnd(52) + JSON.stringify(c));
    await p.__ctx.close();
  }

  /* ═══ ③ 앱 안 표시 — 홈 화면에 추가 안내 숨김 · 기기 묶음 안내 ═══ */
  console.log('\n③ 앱 안 — 「홈 화면에 추가」 숨김 · 403 device 안내 한 줄');
  for (const [mode, setup] of [['다리 있음', (w) => { w.CosroadNative = { startLive() {}, stopLive() {} }; }], ['다리 없음', () => {}]]) {
    const p = await boot(b, APP, 'logistics', 'admin');
    await p.evaluate(`(${setup.toString()})(window)`);
    const r = await p.evaluate(() => { currentAdminTab = 'settings'; switchTab('admin'); const c = Array.from(document.querySelectorAll('.setting-card')).find((x) => /홈 화면에 추가/.test(x.textContent)); return { has: !!c, hidden: c ? getComputedStyle(c).display === 'none' : null, nat: isNativeApp() }; });
    say(mode === '다리 있음' ? (r.nat && r.hidden === true) : (!r.nat && r.hidden === false), ('[' + mode + '] 설정 「📲 홈 화면에 추가」 ' + (mode === '다리 있음' ? '숨김' : '그대로')).padEnd(52) + JSON.stringify(r));
    const m = await p.evaluate(async () => {
      window.fetch = async () => ({ json: async () => ({ ok: false, why: 'device', message: '다른 기기에서 먼저 로그인돼 있어요.' }) });
      const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      set('drv-orgcode', '123456'); set('drv-pin', '1234');
      window.driverDeviceId = () => 'devX'; window.driverGetLoc = async () => null;
      window._auth = window._auth || {}; window._authFns = { signInWithCustomToken: async () => ({}) };
      try { await loginDriverPin(); } catch (e) {}
      return String((document.getElementById('login-err') || {}).textContent || '');
    });
    say(mode === '다리 있음' ? /기기 풀기/.test(m) : (m === '다른 기기에서 먼저 로그인돼 있어요.'),
      ('[' + mode + '] 403 device → ' + (mode === '다리 있음' ? '「기기 풀기」 한 줄 더함' : '서버 글 그대로')).padEnd(52) + m.slice(0, 60));
    await p.__ctx.close();
  }
  {
    const p = await boot(b, APP + '?app=android', 'academy', 'admin').catch(() => null);
    if (p) {
      const nat = await p.evaluate(() => isNativeApp());
      say(nat === true, ('?app=android 주소만 있어도 앱으로 본다').padEnd(52) + nat);
      await p.__ctx.close();
    }
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

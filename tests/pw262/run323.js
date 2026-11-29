/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* v323(코스로드78-C) 실제 크롬 — 확인 창이 **뜰 때만** 뜨고, **취소하면 서버 요청 0**
   ⓐ 출석기기 코드 — 코드 **없을 때**: 창 없이 바로 만든다(요청 1)
   ⓑ 출석기기 코드 — 코드 **있을 때**: 창이 뜨고 **그 사이 요청 0** · 취소 → **요청 0** · 확인 → 1
   ⓒ 기사 PIN — **처음 정할 때**: 창 없이 저장(요청 1) · 토스트는 「정했어요」
   ⓓ 기사 PIN — **바꿀 때**: 창이 뜨고 요청 0 · 취소 → 0 · 확인 → 1 · 토스트는 「바꿨어요 … 다시 로그인」
   ⓔ 직원 PIN — 처음/바꿀 때 같은 규칙 (`saveStaffEdit`)
   ⓕ 「🔍 PIN 겹침 찾기」 단추가 **화면에 0개** (근태 화면을 실제로 그려서 센다)
   ★ 바깥 요청 전부 차단 · 서버 경계(`driverAcctApi`)를 가짜로 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const APP = 'file:///' + COS_ROOT + '/index.html';
const NL = String.fromCharCode(10);
const D7 = ['월', '화', '수', '목', '금', '토', '일'];
let bad = 0;
const say = (ok, m, x) => { if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + m + (x === undefined ? '' : '   ' + x)); };

const MEM = [{ id: 1, name: '가하은', carId: 'car1', courseId: 'c1', days: D7, location: '주소1',
  lat: 37.41, lon: 126.68, phone: '010-1', pin: '' }];
const CARS = [{ id: 'car1', name: '1호차', driver: '김기사', phone: '010-3', plate: '12가3456' }];
const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00' }];
const ORG = { name: 'A학원', icon: '🅰', bizType: 'academy', destName: 'A학원', destLat: 37.44,
  destLon: 126.65, tel: '032-1', bankAccount: 'A은행 111' };

const seed = `(function(){
  var EMPTY={ ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att:{} };
  window.__srv={ t1:{
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORG)},
    'data/orgDriver': ${JSON.stringify(ORG)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [{ id:'st1', name:'이미피엔', hasPin:true, hourlyWage:10000 },
                   { id:'st2', name:'처음직원', hasPin:false, hourlyWage:10000 }],
    'data/staffAtt': {}, 'data/attendance': {}, 'data/attendanceTime': {},
    'carState/car1': JSON.parse(JSON.stringify(EMPTY)) } };
  window.__alerts=[]; window.__toasts=[]; window._db={}; window._fbReady=true;
  function boxOf(o){ window.__srv[o]=window.__srv[o]||{}; return window.__srv[o]; }
  function pathOf(a){ return Array.prototype.slice.call(a,1); }
  function dec(d){ return (d && d.value!==undefined)? JSON.parse(d.value) : d; }
  window._firestore={
    doc:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    collection:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    getDoc:async function(ref){ var b=boxOf(ref.org), has=Object.prototype.hasOwnProperty.call(b,ref.key);
      return { exists:function(){return has;}, data:function(){return {value:JSON.stringify(b[ref.key])};} }; },
    getDocs:async function(ref){ var b=boxOf(ref.org), pre=ref.key+'/';
      var ks=Object.keys(b).filter(function(k){ return k.indexOf(pre)===0; });
      return { forEach:function(cb){ ks.forEach(function(k){
        cb({ id:k.slice(pre.length), data:function(){ return {value:JSON.stringify(b[k])}; } }); }); } }; },
    setDoc:async function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); },
    updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({
      get:async function(ref){ var v=boxOf(ref.org)[ref.key];
        return { exists:function(){return v!==undefined;}, data:function(){return {value:JSON.stringify(v)};} }; },
      set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; },
    orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  window.alert=function(m){ window.__alerts.push(String(m)); };
  window.confirm=function(){ return true; };
  window.open=function(){ return null; };
})();`;

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e && e.message).slice(0, 110)));
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/net::ERR_|Failed to load|Failed to fetch|ERR_FILE|version\.json/.test(t)) return;
    errs.push(t.slice(0, 120));
  });
  await p.addInitScript(seed);
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto(APP, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });

  /* 서버 경계를 가짜로 — **부른 동작을 모두 적어 둔다**(「취소하면 요청 0」을 재려고) */
  await p.evaluate(() => {
    window.__api = [];
    window.__toasts = [];
    const realToast = window.showToast;
    window.showToast = function (t) { window.__toasts.push(String(t)); try { realToast(t); } catch (e) {} };
    window.driverAcctApi = async function (body) {
      window.__api.push(body.action);
      if (body.action === 'checkPinDup') return { ok: true, dup: false };
      if (body.action === 'issueKioskCode') return { ok: true, code: '654321' };
      if (body.action === 'kioskInfo') return { ok: true, hasCode: window.__hasCode, bound: true, updatedAt: 1 };
      if (body.action === 'driverInfo') {
        return { ok: true, info: { car1: { hasPin: window.__hasPin, pinAt: Date.now(),
          deviceBound: true, deviceAt: Date.now(), deviceHash: 'ab12', logins: [] } } };
      }
      return { ok: true };
    };
    window.prompt = function () { return '4321'; };      /* PIN 입력 흉내 */
    currentMode = 'admin';
    window._userBizType = 'academy'; window._userPaidUntil = Date.now() + 30 * 86400000;
    window._userUid = 'ut1'; window._userOrgId = 't1';
    window._isDriverAcct = false; window._isHelperAcct = false;
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
  });
  await p.evaluate(async () => {
    try { initApp(); } catch (e) {}
    for (let i = 0; i < 60 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  });

  const modalOpen = () => p.evaluate(() => {
    const m = document.getElementById('confirm-modal');
    if (!m || m.style.display === 'none') return { on: false, text: '' };
    return { on: true, text: String(m.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 150) };
  });
  const apiCalls = (filter) => p.evaluate((f) => (window.__api || []).filter((x) => x === f).length, filter);
  const resetApi = () => p.evaluate(() => { window.__api = []; window.__toasts = []; });
  const toasts = () => p.evaluate(() => (window.__toasts || []).slice());
  const clickOk = () => p.evaluate(() => confirmOk());
  const clickCancel = () => p.evaluate(() => closeConfirmModal());

  /* ── ⓐ 출석기기 — 코드 없을 때 ────────────────────────────────── */
  console.log(NL + 'ⓐ 출석기기 코드 — **처음 만들 때**');
  await p.evaluate(() => { window.__hasCode = false; _kioskInfo = { hasCode: false, bound: false }; });
  await resetApi();
  await p.evaluate(() => kioskCodeIssue());
  await p.waitForTimeout(500);
  say(!(await modalOpen()).on, '확인 창이 **안 뜬다**');
  say((await apiCalls('issueKioskCode')) === 1, '서버 요청 1건', await apiCalls('issueKioskCode'));

  /* ── ⓑ 출석기기 — 코드 있을 때 ────────────────────────────────── */
  console.log(NL + 'ⓑ 출석기기 코드 — **이미 있을 때**');
  await p.evaluate(() => { window.__hasCode = true; _kioskInfo = { hasCode: true, bound: true }; });
  await resetApi();
  await p.evaluate(() => kioskCodeIssue());
  await p.waitForTimeout(400);
  const m1 = await modalOpen();
  say(m1.on, '확인 창이 **뜬다**');
  say(/바로 끊어져요/.test(m1.text), '  글에 「바로 끊어져요」', m1.text.slice(0, 60));
  say(/새로 만들기/.test(m1.text), '  단추가 「새로 만들기」');
  say((await apiCalls('issueKioskCode')) === 0, '★ 창이 떠 있는 동안 **요청 0건**', await apiCalls('issueKioskCode'));
  await clickCancel();
  await p.waitForTimeout(400);
  say((await apiCalls('issueKioskCode')) === 0, '★★ **취소하면 요청 0건**', await apiCalls('issueKioskCode'));
  say(await p.evaluate(() => _kioskInfo.hasCode === true && _kioskInfo.bound === true),
    '  취소하면 코드·기기 그대로');
  await p.evaluate(() => kioskCodeIssue());
  await p.waitForTimeout(300);
  await clickOk();
  await p.waitForTimeout(600);
  say((await apiCalls('issueKioskCode')) === 1, '확인하면 요청 1건', await apiCalls('issueKioskCode'));

  /* ── ⓒⓓ 기사 PIN ─────────────────────────────────────────────── */
  console.log(NL + 'ⓒ 기사 PIN — **처음 정할 때**');
  await p.evaluate(async () => { window.__hasPin = false; _drvInfo = { car1: { hasPin: false } }; });
  await resetApi();
  await p.evaluate(() => setDriverPinAsk('car1'));
  await p.waitForTimeout(700);
  say(!(await modalOpen()).on, '확인 창이 **안 뜬다**');
  say((await apiCalls('setDriverPin')) === 1, '서버 요청 1건', await apiCalls('setDriverPin'));
  const t1 = await toasts();
  say(t1.some((x) => /PIN 을 정했어요/.test(x)), '  토스트가 「정했어요」', (t1[0] || '').slice(0, 44));

  console.log(NL + 'ⓓ 기사 PIN — **바꿀 때**');
  await p.evaluate(() => { window.__hasPin = true; _drvInfo = { car1: { hasPin: true } }; });
  await resetApi();
  await p.evaluate(() => setDriverPinAsk('car1'));
  await p.waitForTimeout(700);
  const m2 = await modalOpen();
  say(m2.on, '확인 창이 **뜬다**');
  say(/묶인 기기가 풀리고/.test(m2.text), '  글에 「묶인 기기가 풀리고」', m2.text.slice(0, 60));
  say(/김기사님/.test(m2.text), '  누구인지 이름이 들어 있다');
  say((await apiCalls('setDriverPin')) === 0, '★ 창이 떠 있는 동안 요청 0건', await apiCalls('setDriverPin'));
  await clickCancel();
  await p.waitForTimeout(400);
  say((await apiCalls('setDriverPin')) === 0, '★★ **취소하면 요청 0건**', await apiCalls('setDriverPin'));
  await p.evaluate(() => setDriverPinAsk('car1'));
  await p.waitForTimeout(600);
  await clickOk();
  await p.waitForTimeout(700);
  say((await apiCalls('setDriverPin')) === 1, '확인하면 요청 1건', await apiCalls('setDriverPin'));
  const t2 = await toasts();
  say(t2.some((x) => /PIN 을 바꿨어요/.test(x) && /다시 로그인/.test(x)),
    '★ 토스트가 「바꿨어요 … 다시 로그인」', (t2.find((x) => /PIN 을/.test(x)) || '').slice(0, 52));

  /* ── ⓔ 직원 PIN ──────────────────────────────────────────────── */
  console.log(NL + 'ⓔ 직원 PIN — 수정 창에서');
  const openStaff = (id) => p.evaluate(async (sid) => {
    try { openStaffEdit(sid); } catch (e) { return String(e && e.message); }
    await new Promise((r) => setTimeout(r, 200));
    const el = document.getElementById('st-pin'); if (el) el.value = '4321';
    return '';
  }, id);
  {
    const e1 = await openStaff('st2');                  /* PIN 없는 직원 */
    say(e1 === '', '  PIN 없는 직원 수정 창 열림', e1 || 'ok');
    await resetApi();
    await p.evaluate(() => saveStaffEdit('st2'));
    await p.waitForTimeout(700);
    say(!(await modalOpen()).on, '처음 정할 때 — 확인 창 **안 뜬다**');
    say((await apiCalls('setStaffPin')) === 1, '  요청 1건', await apiCalls('setStaffPin'));

    const e2 = await openStaff('st1');                  /* PIN 있는 직원 */
    say(e2 === '', '  PIN 있는 직원 수정 창 열림', e2 || 'ok');
    await resetApi();
    await p.evaluate(() => saveStaffEdit('st1'));
    await p.waitForTimeout(700);
    const m3 = await modalOpen();
    say(m3.on, '바꿀 때 — 확인 창 **뜬다**');
    say(/묶인 기기가 풀리고/.test(m3.text) && /이미피엔님/.test(m3.text),
      '  글에 「묶인 기기가 풀리고」 + 이름', m3.text.slice(0, 60));
    say((await apiCalls('setStaffPin')) === 0, '★ 창이 떠 있는 동안 요청 0건', await apiCalls('setStaffPin'));
    await clickCancel();
    await p.waitForTimeout(400);
    say((await apiCalls('setStaffPin')) === 0, '★★ **취소하면 요청 0건**', await apiCalls('setStaffPin'));
    await p.evaluate(() => saveStaffEdit('st1'));
    await p.waitForTimeout(500);
    await clickOk();
    await p.waitForTimeout(700);
    say((await apiCalls('setStaffPin')) === 1, '확인하면 요청 1건', await apiCalls('setStaffPin'));
    const t3 = await toasts();
    say(t3.some((x) => /PIN 을 바꿨어요/.test(x)), '★ 토스트가 「바꿨어요」',
      (t3.find((x) => /PIN/.test(x)) || '').slice(0, 52));
  }

  /* ── ⓕ 「겹침 찾기」 단추가 화면에 0개 ─────────────────────────── */
  console.log(NL + 'ⓕ 「🔍 PIN 겹침 찾기」 단추 — 화면에 0개');
  {
    /* ★★ **마크업**(innerHTML)으로 센다 — `innerText` 는 **접혀 있는(숨은) 글을 빼므로**
       근태 블록이 접힌 학원·공공 차량 탭에서는 **옆 단추까지 0** 으로 보인다
       (처음에 innerText 로 재어 대조가 0 이 되었다 — 「0건은 대조 뒤에만」 규칙이 잡았다).
       ★ 학원·공공은 근태 블록이 **차량 탭** 안이고, `attendance` 탭은 «출결» 화면이다. */
    const r = await p.evaluate(async () => {
      const out = {};
      for (const tab of ['cars', 'attendance']) {
        currentAdminTab = tab;
        try { renderAdminTab(tab); } catch (e) {}
        await new Promise((x) => setTimeout(x, 300));
        const c = document.getElementById('admin-content');
        const html = c ? c.innerHTML : '';
        out[tab] = {
          btn: (html.match(/pinDupScanRun/g) || []).length,
          txt: (html.match(/PIN 겹침 찾기/g) || []).length,
          box: document.getElementById('pin-dup-result') ? 1 : 0,
          host: html.indexOf('driver-att-host') >= 0 ? 1 : 0,
          pad: (html.match(/openPinCheckin\(&#039;work&#039;\)|openPinCheckin\('work'\)/g) || []).length
        };
      }
      return out;
    });
    for (const tab of ['cars', 'attendance']) {
      say(r[tab].btn === 0 && r[tab].txt === 0 && r[tab].box === 0,
        '[' + tab + '] 단추·글·결과 칸 0', JSON.stringify(r[tab]));
    }
    /* ★ 대조 — 그 블록이 **정말 그려진** 화면에서 센 것인가(학원은 차량 탭) ·
       옆에 있던 「🔢 PIN 출퇴근 체크」 단추는 **그대로** 있다 */
    say(r.cars.host === 1, '대조: 근태 블록이 차량 탭에 **그려졌다**(빈 화면을 센 것이 아니다)',
      'host=' + r.cars.host);
    say(r.cars.pad === 1, '대조: 「🔢 PIN 출퇴근 체크」 단추는 그대로 있다', 'pad=' + r.cars.pad);
  }

  say(errs.length === 0, '콘솔 오류 0', errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(NL + (bad ? 'X 실패 ' + bad + '건' : 'o 전부 통과 — 실제 크롬'));
  console.log('※ 바깥 요청 차단 · 서버 경계 가짜 — 실제 쓰기 0 · 발송 0');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

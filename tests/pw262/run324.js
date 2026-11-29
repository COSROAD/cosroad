/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* v324(코스로드78-D) 실제 크롬 — 만료 업체 화면 · 출석기기 창 순서
   ⓐ 기간 끝 + 번호 **있음** → 차량관리에 **번호가 보인다**(「복사」 단추까지) · 「다시 시도」 0
   ⓑ 기간 끝 + 번호 **없음** → 「이용 기간이 끝나 번호를 새로 만들 수 없어요 — 연장하면…」
      · 「다시 시도」가 **없다**(눌러도 영원히 안 되는 길을 주지 않는다)
   ⓒ 그 밖의 실패(망 끊김 등) → **종전 문구**(「불러오지 못했어요 · 다시 시도」) 그대로
   ⓓ 기간 안 + 번호 있음 → 종전 그대로
   ⓔ 출석기기 「🔄 코드 새로 만들기」 — 기간 끝이면 **확인 창 없이** 바로 안내(요청 0) ·
      기간 안 + 코드 있으면 **창**(78-C 그대로)
   ★ 바깥 요청 전부 차단 · 서버 경계(`driverAcctApi`) 가짜 — 실제 쓰기 0 · 발송 0 */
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
    'data/staff': [], 'data/staffAtt': {}, 'data/attendance': {}, 'data/attendanceTime': {},
    'carState/car1': JSON.parse(JSON.stringify(EMPTY)) } };
  window.__alerts=[]; window._db={}; window._fbReady=true;
  function boxOf(o){ window.__srv[o]=window.__srv[o]||{}; return window.__srv[o]; }
  function pathOf(a){ return Array.prototype.slice.call(a,1); }
  function dec(d){ return (d && d.value!==undefined)? JSON.parse(d.value) : d; }
  window._firestore={
    doc:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    collection:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    getDoc:async function(ref){ var b=boxOf(ref.org), h=Object.prototype.hasOwnProperty.call(b,ref.key);
      return { exists:function(){return h;}, data:function(){return {value:JSON.stringify(b[ref.key])};} }; },
    getDocs:async function(ref){ var b=boxOf(ref.org), pre=ref.key+'/';
      var ks=Object.keys(b).filter(function(k){ return k.indexOf(pre)===0; });
      return { forEach:function(cb){ ks.forEach(function(k){ cb({ id:k.slice(pre.length),
        data:function(){ return {value:JSON.stringify(b[k])}; } }); }); } }; },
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
  window.confirm=function(){ return true; }; window.prompt=function(){ return '4321'; };
  window.open=function(){ return null; };
})();`;

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });

  async function open(mode) {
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
    /* 서버 경계를 **v324 서버와 같은 규칙**으로 흉내 낸다 */
    await p.evaluate((m) => {
      window.__api = [];
      window.__mode = m;                 /* 'has' | 'none' | 'neterr' | 'alive' */
      window.driverAcctApi = async function (bd) {
        window.__api.push(bd.action);
        if (bd.action === 'issueOrgCode') {
          /* v324: 있으면 기간 안 보고 돌려준다 · 없을 때만 기간을 본다 */
          if (window.__mode === 'has' || window.__mode === 'alive') {
            return { ok: true, code: '123456', made: false };
          }
          if (window.__mode === 'none') {
            return { ok: false, why: 'expired',
                     message: '업체 이용 기간이 끝났어요. 연장 후 다시 시도해 주세요.' };
          }
          return { ok: false, message: '서버에 연결하지 못했어요. 인터넷을 확인해 주세요.' };
        }
        if (bd.action === 'driverInfo') {
          return { ok: true, info: { car1: { hasPin: true, pinAt: Date.now(), deviceBound: true,
            deviceAt: Date.now(), deviceHash: 'ab12', logins: [] } } };
        }
        if (bd.action === 'kioskInfo') return { ok: true, hasCode: true, bound: true, updatedAt: 1 };
        if (bd.action === 'issueKioskCode') return { ok: true, code: '654321' };
        return { ok: true };
      };
      currentMode = 'admin'; window._userBizType = 'academy';
      window._userUid = 'ut1'; window._userOrgId = 't1';
      window._isDriverAcct = false; window._isHelperAcct = false;
      window._userPaidUntil = (m === 'alive') ? (Date.now() + 30 * 86400000) : (Date.now() - 86400000);
      if (m !== 'alive') window._readOnlyMode = true;
      const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
      const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    }, mode);
    await p.evaluate(async () => {
      try { initApp(); } catch (e) {}
      for (let i = 0; i < 60 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 400));
    });
    p.__errs = errs;
    return p;
  }

  const card = (p) => p.evaluate(async () => {
    currentAdminTab = 'cars';
    try { renderAdminTab('cars'); } catch (e) {}
    await new Promise((x) => setTimeout(x, 900));
    const c = document.getElementById('admin-content');
    const html = c ? c.innerHTML : '';
    const i = html.indexOf('기사 로그인용 업체 번호');
    const box = i >= 0 ? html.slice(i, i + 700) : '';
    const tmp = document.createElement('div'); tmp.innerHTML = box;
    return { txt: String(tmp.innerText || tmp.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150),
             retry: box.indexOf('다시 시도') >= 0, copy: box.indexOf('orgCodeCopy()') >= 0,
             ro: !!window._readOnlyMode };
  });

  /* ── ⓐ 기간 끝 + 번호 있음 ──────────────────────────────────── */
  {
    console.log(NL + 'ⓐ 기간 끝(읽기 전용) + 번호 **있음**');
    const p = await open('has');
    const r = await card(p);
    say(r.ro, '읽기 전용으로 들어왔다');
    say(/123456/.test(r.txt), '★★ **번호가 보인다**', r.txt.slice(0, 60));
    say(!r.retry, '  「다시 시도」가 없다');
    say(r.copy, '  「📋 복사」 단추도 있다');
    say(p.__errs.length === 0, '  콘솔 오류 0', p.__errs[0] || '');
    await p.context().close();
  }

  /* ── ⓑ 기간 끝 + 번호 없음 ──────────────────────────────────── */
  {
    console.log(NL + 'ⓑ 기간 끝 + 번호 **없음**');
    const p = await open('none');
    const r = await card(p);
    say(/새로 만들 수 없어요/.test(r.txt), '★ 새 문구가 뜬다', r.txt.slice(0, 70));
    say(/연장하면 바로 만들어져요/.test(r.txt), '  할 일도 적혀 있다');
    say(!r.retry, '★★ 「다시 시도」를 주지 않는다(눌러도 안 되는 길)');
    say(p.__errs.length === 0, '  콘솔 오류 0', p.__errs[0] || '');
    await p.context().close();
  }

  /* ── ⓒ 그 밖의 실패는 종전 문구 ─────────────────────────────── */
  {
    console.log(NL + 'ⓒ 망 끊김 같은 그 밖의 실패 — **종전 문구**');
    const p = await open('neterr');
    const r = await card(p);
    say(/불러오지 못했어요/.test(r.txt), '종전 문구 그대로', r.txt.slice(0, 50));
    say(r.retry, '★ 「다시 시도」는 **있다**(다시 하면 될 수 있는 길)');
    say(!/새로 만들 수 없어요/.test(r.txt), '  기간 문구는 안 뜬다');
    await p.context().close();
  }

  /* ── ⓓ 기간 안 ──────────────────────────────────────────────── */
  {
    console.log(NL + 'ⓓ 기간 안 + 번호 있음 — 종전 그대로');
    const p = await open('alive');
    const r = await card(p);
    say(/123456/.test(r.txt), '번호가 보인다', r.txt.slice(0, 40));
    say(!r.retry && r.copy, '  「다시 시도」 0 · 「복사」 있음');
    await p.context().close();
  }

  /* ── ⓔ 출석기기 창 순서 ─────────────────────────────────────── */
  {
    console.log(NL + 'ⓔ 출석기기 「🔄 코드 새로 만들기」 — 창 순서');
    /* 기간 끝 → 창 없이 바로 안내 · 요청 0 */
    const p1 = await open('has');
    const r1 = await p1.evaluate(async () => {
      _kioskInfo = { hasCode: true, bound: true };
      window.__api = [];
      /* 카드가 있는 화면을 먼저 그려 `#ksk-msg` 가 있게 한다(학원은 «출결»관리 탭) */
      currentAdminTab = 'attendance';
      try { renderAdminTab('attendance'); } catch (e) {}
      await new Promise((x) => setTimeout(x, 500));
      kioskCodeIssue();
      await new Promise((x) => setTimeout(x, 400));
      const cm = document.getElementById('confirm-modal');
      return { modal: !!(cm && cm.style.display !== 'none'),
               api: (window.__api || []).filter((a) => a === 'issueKioskCode').length,
               msg: String((document.getElementById('ksk-msg') || {}).textContent || '') };
    });
    say(!r1.modal, '★ 기간 끝 — 확인 창이 **안 뜬다**');
    say(r1.api === 0, '★ 서버 요청 0건', r1.api);
    say(/이용 기간이 끝나 만들 수 없어요/.test(r1.msg), '  그 자리에서 까닭을 알려 준다', r1.msg.slice(0, 40));
    await p1.context().close();

    /* 기간 안 + 코드 있음 → 창(78-C 그대로) */
    const p2 = await open('alive');
    const r2 = await p2.evaluate(async () => {
      _kioskInfo = { hasCode: true, bound: true };
      window.__api = [];
      kioskCodeIssue();
      await new Promise((x) => setTimeout(x, 400));
      const cm = document.getElementById('confirm-modal');
      return { modal: !!(cm && cm.style.display !== 'none'),
               api: (window.__api || []).filter((a) => a === 'issueKioskCode').length,
               txt: cm ? String(cm.innerText || '').replace(/\s+/g, ' ').slice(0, 90) : '' };
    });
    say(r2.modal, '대조: 기간 안 — 확인 창이 **뜬다**(78-C 그대로)', r2.txt.slice(0, 50));
    say(r2.api === 0, '  창이 떠 있는 동안 요청 0건', r2.api);
    await p2.context().close();
  }

  await b.close();
  console.log(NL + (bad ? 'X 실패 ' + bad + '건' : 'o 전부 통과 — 실제 크롬'));
  console.log('※ 바깥 요청 차단 · 서버 경계 가짜 — 실제 쓰기 0 · 발송 0');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

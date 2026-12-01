/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-E2(v336) 실제 크롬 — 학원·공공 「날짜 없는 옛 꺼짐」은 배포 기준일(ROLLOVER_SINCE) 다음 날부터 켠다
   시계를 못 박아 잰다: 기준일(2026-12-01) · 다음 날(2026-12-02).
   학원·공공 × (기준일 = 그대로 꺼짐 · 다음 날 = 켜짐 · 날짜 있는 꺼짐 = 종전) · 등원·하원 둘 ·
   물류·택배 종전(날짜 없는 꺼짐은 기준일에도 켬) · 대시보드도 같은 판정 한 벌 · 고치기 전(35a5eaa) 대조.
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(336);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80e2.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '35a5eaa';     /* v335 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80e2.html');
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
  await p.clock.setFixedTime(new Date(now || '2026-12-01T10:00:00+09:00'));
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

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');
  const D0 = '2026-12-01T10:00:00+09:00', D1 = '2026-12-02T10:00:00+09:00';
  const table = [];

  /* 상수 한 칸 — 글 맨 위(로그인 전 loadMembers 보다 앞) */
  {
    const src = require('fs').readFileSync(APP, 'utf8').replace(/\r\n/g, '\n');
    const iC = src.indexOf("const ROLLOVER_SINCE = '2026-12-01';"), iM = src.indexOf('let members=loadMembers();');
    say(iC > 0 && iC < iM, ('ROLLOVER_SINCE 고정 날짜 한 칸 · loadMembers 보다 앞').padEnd(46) + iC + ' < ' + iM);
    say((src.match(/ROLLOVER_SINCE/g) || []).length >= 2 && !/localStorage[^\n]*ROLLOVER/.test(src), ('  기기 칸에 적지 않는다(코드 상수만)').padEnd(46) + 'OK');
  }

  for (const biz of ['academy', 'public']) {
    console.log('\n① ' + biz);
    const ND = { ride: { 1: { on: false } }, rideOff: { 2: { offOn: false } } };            /* 날짜 없는 옛 꺼짐 */
    const DD = { ride: { 1: { on: false, offDay: '2026-12-01' } }, rideOff: { 2: { offOn: false, offOnDay: '2026-12-01' } } };   /* 날짜 있는 꺼짐 */
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      for (const [now, dn] of [[D0, '기준일'], [D1, '다음 날']]) {
        const p = await boot(b, file, biz, 'driver', ND, null, now);
        const sp = await summary(p, 'pickup'); const sd = await summary(p, 'dropoff');
        table.push([biz, '날짜 없음 · ' + dn, tag, sp + ' / ' + sd]);
        if (tag === '후') {
          if (dn === '기준일') say(sp === '1 탑승 예정 · 1 태움·뺌' && sd === '1 하차 예정 · 0 하차 완료', ('[후] 날짜 없는 꺼짐 · 기준일 = 그대로').padEnd(46) + sp + ' / ' + sd);
          else say(sp === '2 탑승 예정 · 0 태움·뺌' && sd === '2 하차 예정 · 0 하차 완료', ('[후] 날짜 없는 꺼짐 · 다음 날 = 켜짐').padEnd(46) + sp + ' / ' + sd);
        } else if (dn === '다음 날') say(sp === '1 탑승 예정 · 1 태움·뺌', ('  [전] 다음 날에도 꺼진 채(재현)').padEnd(46) + sp + ' / ' + sd);
        say(p.__errs.length === 0, ('  [' + tag + '·' + dn + '] 페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
        await p.__ctx.close();
      }
    }
    /* 날짜 있는 꺼짐 = 종전(그날은 그대로 · 다음 날 켬) */
    for (const [now, dn, want] of [[D0, '기준일', ['1 탑승 예정 · 1 태움·뺌', '1 하차 예정 · 0 하차 완료']], [D1, '다음 날', ['2 탑승 예정 · 0 태움·뺌', '2 하차 예정 · 0 하차 완료']]]) {
      const p = await boot(b, APP, biz, 'driver', DD, null, now);
      const sp = await summary(p, 'pickup'); const sd = await summary(p, 'dropoff');
      table.push([biz, '날짜 있음 · ' + dn, '후', sp + ' / ' + sd]);
      say(sp === want[0] && sd === want[1], ('  날짜 있는 꺼짐 · ' + dn + ' = 종전').padEnd(46) + sp + ' / ' + sd);
      await p.__ctx.close();
    }
    /* 대시보드도 같은 판정(한 벌 — applyRideState → rideRollover) */
    for (const [now, dn, want] of [[D0, '기준일', '1'], [D1, '다음 날', '2']]) {
      const p = await boot(b, APP, biz, 'admin', { ride: { 1: { on: false } } }, null, now);
      const t = await p.evaluate(() => { currentAdminTab = 'dashboard'; renderAdminTab('dashboard'); const c = document.querySelector('#admin-content .stat-grid .stat-card:nth-child(2)'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : ''; });
      say((t.match(/^(\d+)/) || [])[1] === want, ('  대시보드 오늘 탑승 · ' + dn + ' = ' + want).padEnd(46) + t.slice(0, 40));
      await p.__ctx.close();
    }
  }

  for (const biz of ['logistics', 'delivery']) {
    console.log('\n② ' + biz + ' — 종전');
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'driver', { ride: { 2: { on: false } } }, null, D0);
      const s0 = await summary(p);
      say(s0 === '0 완료 · 2 미완료', ('  [' + tag + '] 날짜 없는 꺼짐 · 기준일에도 켬').padEnd(46) + s0);
      await p.__ctx.close();
    }
  }

  await b.close();
  console.log('\n■ 표');
  table.forEach((r) => console.log('  ' + r.join(' | ')));
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

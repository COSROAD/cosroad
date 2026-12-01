/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-E(v335) 실제 크롬 — 기사 운행 화면 「완료」 셈 · 업종별
   증상(사장님 12-01): 물류 기사가 로그인·출근만 했는데 요약 「2 완료 · 0 미완료」.
   업종 넷 × (로그인 직후 · 일부 완료 · 전부 완료 · 다음 날) 요약 두 칸을 재고 고치기 전(104f01a · v334)과 맞댄다.
   + 물류 「오늘 뺌」이 다시 그려도 남나 · 학원 등원 어제 끈 것이 오늘 풀리나 · 날짜 없는 옛 꺼짐 ·
     관리자 대시보드 「납품완료」 수 · 저장되는 토글 칸(offDay) · 폰 크기 · `_test` 아닌 기관.
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(335);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80e.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '104f01a';     /* v334 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80e.html');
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
  await p.clock.setFixedTime(new Date(process.env.COS_80E_NOW || '2026-12-01T10:00:00+09:00'));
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
  const table = [];

  /* ═══ ① 물류·택배 ═══ */
  for (const biz of ['logistics', 'delivery']) {
    console.log('\n① ' + biz + ' — 기사 운행 화면');
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'driver');
      const s0 = await summary(p);
      if (tag === '전') { say(s0 === '2 완료 · 0 미완료', ('  [전] 로그인 직후 — 사장님 증상 재현').padEnd(46) + s0); table.push([biz, '로그인 직후', '전', s0]); await p.__ctx.close(); continue; }
      table.push([biz, '로그인 직후', '후', s0]);
      say(s0 === '0 완료 · 2 미완료', ('[후] 로그인 직후').padEnd(46) + s0);
      await p.evaluate(() => sendDeliveryDone(1)); await wait(p, 150);
      const s1 = await summary(p); table.push([biz, '일부 완료', '후', s1]);
      say(s1 === '1 완료 · 1 미완료', ('  한 곳 완료').padEnd(46) + s1);
      const tog1 = await p.evaluate(() => (loadMembers().find((m) => m.id === 1) || {}).on);
      say(tog1 === true, ('  완료가 토글을 끄지 않는다(오늘 넣음 그대로)').padEnd(46) + tog1);
      await p.evaluate(() => sendDeliveryDone(2)); await wait(p, 150);
      const s2 = await summary(p); table.push([biz, '전부 완료', '후', s2]);
      const allDone = await p.evaluate(() => /모든 지점 완료/.test(document.getElementById('app-content').textContent));
      say(s2 === '2 완료 · 0 미완료' && allDone, ('  전부 완료 · 「모든 지점 완료」').padEnd(46) + s2 + ' · ' + allDone);
      await p.__ctx.close();
    }
    /* 오늘 뺌 — 다시 그려도 남는다 (고치기 전에는 그릴 때마다 켜졌다) */
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'driver');
      const r = await p.evaluate(() => { const i = members.findIndex((m) => m.id === 2); toggleStudent(i); renderDrive(); renderDrive(); return (loadMembers().find((m) => m.id === 2) || {}).on; });
      const s = await summary(p);
      if (tag === '후') {
        say(r === false && s === '0 완료 · 1 미완료', ('  「오늘 뺌」이 다시 그려도 남는다').padEnd(46) + r + ' · ' + s);
        const cell = await p.evaluate(() => JSON.stringify((window.__srv['biz_acme']['carState/car1'].ride || {})['2'] || null));
        say(/"on":false/.test(cell) && /"offDay":"\d{4}-\d{2}-\d{2}"/.test(cell), ('  저장: carState.ride[2] = {on:false, offDay:오늘}').padEnd(46) + cell);
      } else say(r === true, ('  [전] 뺀 토글이 그릴 때 다시 켜졌다(재현)').padEnd(46) + r);
      say(p.__errs.length === 0, ('  [' + tag + '] 페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
      await p.__ctx.close();
    }
    /* 다음 날 — 어제 완료·어제 뺌은 오늘로 안 넘어온다 */
    {
      const p = await boot(b, APP, biz, 'driver', { delivDone: { 1: '@Y' }, ride: { 1: { on: true }, 2: { on: false, offDay: '@Y' } } });
      const s = await summary(p); table.push([biz, '다음 날', '후', s]);
      say(s === '0 완료 · 2 미완료', ('  다음 날 — 어제 완료·어제 뺌 모두 풀림').padEnd(46) + s);
      await p.__ctx.close();
      const q = await boot(b, APP, biz, 'driver', { ride: { 2: { on: false } } });
      const s2 = await summary(q);
      say(s2 === '0 완료 · 2 미완료', ('  날짜 없는 옛 꺼짐(옛 앱 납품완료) → 켬 (종전 동작)').padEnd(46) + s2);
      await q.__ctx.close();
    }
    /* 관리자 대시보드 — 「오늘 납품완료」 수 */
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'admin', { delivDone: { 1: '@T' } });
      const t = await p.evaluate(() => { currentAdminTab = 'dashboard'; renderAdminTab('dashboard'); const c = document.querySelector('#admin-content .stat-grid .stat-card:nth-child(2)'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : ''; });
      const num = (t.match(/^(\d+)/) || [])[1];
      if (tag === '후') say(num === '1' && /미완료 1/.test(t), ('  [후] 대시보드 오늘 완료 = 기록 수').padEnd(46) + t.slice(0, 50));
      else say(num === '2' && /미완료 0/.test(t), ('  [전] 대시보드 「납품완료 2 · 미완료 0」(완료 1건인데 · 재현)').padEnd(46) + t.slice(0, 50));
      await p.__ctx.close();
    }
  }

  /* ═══ ② 학원·공공 ═══ */
  for (const biz of ['academy', 'public']) {
    console.log('\n② ' + biz + ' — 기사 운행 화면');
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'driver');
      const sp = await summary(p, 'pickup'); const sd = await summary(p, 'dropoff');
      table.push([biz, '로그인 직후 등원', tag, sp]); table.push([biz, '로그인 직후 하원', tag, sd]);
      if (tag === '전') { say(sd === '2 하차 · 0 제외', ('  [전] 하원 로그인 직후 「2 하차」(재현)').padEnd(46) + sd); await p.__ctx.close(); continue; }
      say(sp === '2 탑승 예정 · 0 태움·뺌', ('[후] 등원 로그인 직후').padEnd(46) + sp);
      say(sd === '2 하차 예정 · 0 하차 완료', ('[후] 하원 로그인 직후').padEnd(46) + sd);
      await p.evaluate(() => { driveLeg = 'pickup'; toggleStudent(members.findIndex((m) => m.id === 1)); });
      const sp1 = await summary(p, 'pickup'); table.push([biz, '등원 한 명 태움', '후', sp1]);
      say(sp1 === '1 탑승 예정 · 1 태움·뺌', ('  등원 한 명 태움(끔)').padEnd(46) + sp1);
      await p.evaluate(() => { driveLeg = 'dropoff'; markDropoffDone(1); });
      const sd1 = await summary(p, 'dropoff'); table.push([biz, '하원 한 명 하차', '후', sd1]);
      say(sd1 === '1 하차 예정 · 1 하차 완료', ('  하원 한 명 하차 완료').padEnd(46) + sd1);
      await p.evaluate(() => { markDropoffDone(2); });
      const sd2 = await summary(p, 'dropoff'); table.push([biz, '하원 전부', '후', sd2]);
      say(sd2 === '0 하차 예정 · 2 하차 완료', ('  하원 전부 완료').padEnd(46) + sd2);
      say(p.__errs.length === 0, ('  [후] 페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
      await p.__ctx.close();
    }
    /* 다음 날 — 어제 태우며 끈 «회원» 이 오늘 ✓ 로 그어져 나오지 않는다 */
    for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, file, biz, 'driver', { ride: { 1: { on: false, offDay: '@Y' } }, dropDone: { 2: '@Y' }, rideOff: { 1: { offOn: false, offOnDay: '@Y' } } });
      const sp = await summary(p, 'pickup');
      const struck = await p.evaluate(() => /✓ 곳1/.test(document.getElementById('app-content').textContent));
      const sd = await summary(p, 'dropoff');
      table.push([biz, '다음 날 등원', tag, sp]); table.push([biz, '다음 날 하원', tag, sd]);
      if (tag === '후') {
        say(sp === '2 탑승 예정 · 0 태움·뺌' && !struck, ('  다음 날 등원 — 어제 끈 것 풀림 · ✓ 없음').padEnd(46) + sp + ' · ✓' + struck);
        say(sd === '2 하차 예정 · 0 하차 완료', ('  다음 날 하원 — 어제 하차·어제 뺌 풀림').padEnd(46) + sd);
      } else say(struck === true, ('  [전] 어제 태운 «회원» 이 오늘 ✓ 로 그어짐(재현)').padEnd(46) + sp);
      await p.__ctx.close();
    }
    {
      const p = await boot(b, APP, biz, 'driver', { ride: { 1: { on: false } } });
      const sp = await summary(p, 'pickup');
      say(sp === '1 탑승 예정 · 1 태움·뺌', ('  날짜 없는 옛 꺼짐은 그대로(배포 날 아침 태운 것 보호)').padEnd(46) + sp);
      await p.__ctx.close();
    }
    /* 관리자 대시보드 — 학원은 종전대로 탑승 토글(오늘 탈 «회원») */
    {
      const p = await boot(b, APP, biz, 'admin', { ride: { 1: { on: false, offDay: '@T' } } });
      const t = await p.evaluate(() => { currentAdminTab = 'dashboard'; renderAdminTab('dashboard'); const c = document.querySelector('#admin-content .stat-grid .stat-card:nth-child(2)'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : ''; });
      say(/^1\D/.test(t) && /미탑승 1/.test(t), ('  대시보드 「오늘 탑승」 = 켜진 토글 (종전)').padEnd(46) + t.slice(0, 50));
      await p.__ctx.close();
    }
  }

  /* ═══ ③ 폰 크기 — 요약 칸 글자가 넘치지 않는다 ═══ */
  console.log('\n③ 폰 크기');
  for (const vp of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    for (const biz of ['academy', 'logistics']) {
      const p = await boot(b, APP, biz, 'driver', {}, vp);
      await summary(p, biz === 'academy' ? 'dropoff' : null);
      const over = await p.evaluate(() => Array.from(document.querySelectorAll('#app-content .summary-label')).some((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > window.innerWidth));
      const hs = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      say(!over && !hs, ('  ' + vp.width + 'px · ' + biz + ' 요약 칸 넘침 0 · 가로 스크롤 0').padEnd(46) + over + ' · ' + hs);
      await p.__ctx.close();
    }
  }

  await b.close();
  console.log('\n■ 표');
  table.forEach((r) => console.log('  ' + r.join(' | ')));
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

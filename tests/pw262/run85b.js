/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드85-B(v348) 실제 크롬 390 — 하차완료 잊음 막기 (학원·공공 하원)
   A 끝낼 때 확인 창 — 퇴근 · 하원→픽업 · 나가기 × (0명 = 창 없음 · N명 = 창) · 「돌아가기」 · 「그래도 끝내기」 · 오늘 아닌 요일 = 창 없음 · 요청 0
   B 빨간 띠 — 출발 알림 뒤 29분(없음) / 31분(있음 · 진동 한 번) · 새로 열어도 유지 · 날 바뀜(없음) · 첫 하차완료 기준 · 누르면 카드로
   C 관리자 대시보드 — 하원 시작된 «회원» 만 · 물류 0 · 「🏠 하차완료」 → 확인 창 → 발송 1 · 그날 하원차 문서(다른 차)에 기록
   ★ 바깥 요청 전부 차단 · 가짜 api · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(348);
const APP = THIS_REF ? path.join(__dirname, 'pin_run85b.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';

/* 씨앗 — 오늘 요일을 페이지 안에서 정한다: 1·2 매일 1호차 · 3 오늘만 2호차(하원) · 4 연락처 없음 */
function seed(biz, extra) {
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사', phone: '01099998888', plate: '' }, { id: 'car2', name: '2호차', driver: '두기사' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  return `(function(){
  var EX=${JSON.stringify(extra || {})};
  var D7=['월','화','수','목','금','토','일'];
  var DN=['일','월','화','수','목','금','토'][new Date().getDay()];
  var TD=(function(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();
  var bd={}; bd[DN]={ carIdDrop:'car2' };
  var MEM=[
    { id:1, name:'가하은', carId:'car1', courseId:'c1', days:D7, location:'인천 1', lat:37.41, lon:126.6, phone:'01011110001', on:true, offOn:true },
    { id:2, name:'나도윤', carId:'car1', courseId:'c1', days:D7, location:'인천 2', lat:37.42, lon:126.6, phone:'01011110002', on:true, offOn:true },
    { id:3, name:'다가을', carId:'car1', courseId:'c1', days:D7, location:'인천 3', lat:37.43, lon:126.6, phone:'01011110003', on:true, offOn:true, byDay: bd },
    { id:4, name:'라온', carId:'car1', courseId:'c1', days:D7, location:'인천 4', lat:37.44, lon:126.6, phone:'', on:true, offOn:true }
  ];
  var CS={ ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att:{} };
  var at={}; at[TD]={}; (EX.outIds||[]).forEach(function(i){ at[TD][i]={ t:'08:10', by:'pin', out:'17:00' }; });
  window.__TD=TD; window.__DN=DN;
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': MEM, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {}, 'data/attendanceTime': at,
    'carState/car1': CS, 'carState/car2': JSON.parse(JSON.stringify(CS)),
    'carData/car1': { members: MEM, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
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
  window.__vib=0; try{ Object.defineProperty(navigator,'vibrate',{ value:function(){ window.__vib++; return true; }, configurable:true }); }catch(e){}
})();`;
}

async function boot(ctxOrB, biz, role, extra, keepCtx) {
  const ctx = keepCtx || await ctxOrB.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, extra));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ role, ORG, biz }) => {
    window.showToast = function () {};
    window.sendKakaoAlimtalk = function () {}; window.loadAligoSettings = function () {};
    window.driverAcctApi = async () => ({ ok: true });
    window.__sent = []; window.sendMsgApi = async (pth, body) => { window.__sent.push(body); return { code: 0 }; };
    window.__fetch = 0; window.fetch = async () => { window.__fetch++; return { json: async () => ({ ok: true, kind: 'out', time: '18:00', date: window.__TD }) }; };
    window._auth = { currentUser: { isAnonymous: false, uid: 'drv_' + ORG + '_car1', getIdToken: async () => 'tok' } };
    window.__logout = 0; window.logout = function () { window.__logout++; };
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
const modal = (p) => p.evaluate(() => { const m = document.getElementById('drop-pend-modal'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : ''; });
const markDone = (p, ids) => p.evaluate((ids) => { ids.forEach((i) => markDropoffDone(i)); }, ids);

(async () => {
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ')');

  /* ═══ A ═══ */
  console.log('\nA 끝낼 때 확인 창');
  for (const biz of ['academy', 'public']) {
    const p = await boot(b, biz, 'driver');
    await p.evaluate(() => { driveLeg = 'dropoff'; optimizedOrder = null; renderDrive(); });
    /* 퇴근 — 1호차 잊은 «회원» 둘(가하은·나도윤 · 다가을은 오늘 2호차 · 라온은 연락처 없음) */
    await p.evaluate(() => { driverPunch('checkout'); });
    const m1 = await modal(p);
    say(/하차완료 안 한 .* 2명/.test(m1) && /가하은·나도윤/.test(m1) && !/다가을|라온/.test(m1) && (await p.evaluate(() => window.__fetch)) === 0,
      ('★ [' + biz + '] 퇴근 → 창 「2명 · 가하은·나도윤」 · 요청 0').padEnd(50) + m1.slice(0, 60));
    /* 돌아가기 → 창 닫힘 · 하원 화면 · 요청 0 */
    await p.evaluate(() => { document.querySelector('#drop-pend-modal button').click(); });
    await wait(p, 200);
    say((await modal(p)) === '' && (await p.evaluate(() => driveLeg)) === 'dropoff' && (await p.evaluate(() => window.__fetch)) === 0, ('  「돌아가기」 → 창 닫힘 · 하원 화면 · 퇴근 요청 0').padEnd(50));
    /* 그래도 끝내기 → 퇴근 요청 1 */
    await p.evaluate(() => { driverPunch('checkout'); });
    await p.evaluate(() => { document.querySelectorAll('#drop-pend-modal button')[1].click(); });
    await wait(p, 300);
    say((await p.evaluate(() => window.__fetch)) === 1, ('  「그래도 끝내기」 → 퇴근 요청 1').padEnd(50) + (await p.evaluate(() => window.__fetch)));
    /* 하원 → 픽업 단추 */
    await p.evaluate(() => { driveLeg = 'dropoff'; renderDrive(); driveLegPick(); });
    say(/2명/.test(await modal(p)) && (await p.evaluate(() => driveLeg)) === 'dropoff', ('  하원→픽업 → 창 · 단계 그대로').padEnd(50));
    await p.evaluate(() => { document.querySelectorAll('#drop-pend-modal button')[1].click(); });
    say((await p.evaluate(() => driveLeg)) === 'pickup', ('  「그래도 끝내기」 → 픽업으로').padEnd(50));
    /* 나가기 */
    await p.evaluate(() => { logoutAsk(); });
    say(/2명/.test(await modal(p)) && (await p.evaluate(() => window.__logout)) === 0, ('  「나가기」 → 창 · 로그아웃 0').padEnd(50));
    await p.evaluate(() => { closeDropPend(false); });
    /* 오늘 아닌 요일 보기 → 창 없음 */
    await p.evaluate(() => { const k = currentDay; currentDay = (todayDay() === '월') ? '화' : '월'; logoutAsk(); currentDay = k; });
    say((await modal(p)) === '' && (await p.evaluate(() => window.__logout)) === 1, ('  오늘 아닌 요일 보기 → 창 없이 나감').padEnd(50));
    /* 0명 → 창 없음 */
    await markDone(p, [1, 2]);
    await p.evaluate(() => { logoutAsk(); });
    say((await modal(p)) === '' && (await p.evaluate(() => window.__logout)) === 2, ('  모두 하차완료 → 창 없이 나감').padEnd(50));
    say((await p.evaluate(() => window.__sent.length)) === 0, ('  A 동안 발송 0').padEnd(50) + (await p.evaluate(() => window.__sent.length)));
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(50) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  {
    const p = await boot(b, 'logistics', 'driver');
    await p.evaluate(() => { driverPunch('checkout'); });
    await wait(p, 200);
    say((await modal(p)) === '' && (await p.evaluate(() => window.__fetch)) === 1, ('[물류] 퇴근 → 창 없음(이번 대상 아님)').padEnd(50));
    await p.__ctx.close();
  }

  /* ═══ B ═══ */
  console.log('\nB 빨간 띠');
  for (const biz of ['academy', 'public']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await boot(b, biz, 'driver', {}, ctx);
    const band = (min, kind) => p.evaluate(({ min, kind }) => {
      const o = { date: todayStr(), cars: { car1: {} } }; o.cars.car1[kind] = Date.now() - min * 60000;
      localStorage.setItem(dropWatchKey(), JSON.stringify(o));
      driveLeg = 'dropoff'; optimizedOrder = null; renderDrive();
      const e = document.getElementById('drop-pend-band');
      return e ? e.textContent.trim() : '';
    }, { min, kind });
    const b29 = await band(29, 'depart');
    say(b29 === '', ('★ [' + biz + '] 출발 알림 뒤 29분 → 띠 없음').padEnd(50) + b29);
    const b31 = await band(31, 'depart');
    const v1 = await p.evaluate(() => window.__vib);
    say(/⚠ 하차완료 안 한 .* 2명 ›/.test(b31) && v1 === 1, ('★ [' + biz + '] 31분 → 띠 「2명」 · 진동 1').padEnd(50) + b31);
    await p.evaluate(() => { renderDrive(); });
    say((await p.evaluate(() => window.__vib)) === 1, ('  다시 그려도 진동은 한 번').padEnd(50));
    const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    say(over === false, ('  390 가로 넘침 0').padEnd(50) + over);
    /* 누르면 첫 카드로 */
    const tgt = await p.evaluate(async () => { let hit = ''; const o = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function () { hit = this.getAttribute('data-mid') || ''; }; document.getElementById('drop-pend-band').click(); Element.prototype.scrollIntoView = o; return hit; });
    say(tgt === '1', ('  띠를 누르면 첫 카드(가하은)로').padEnd(50) + tgt);
    /* 새로 열기 — 같은 기기(저장 칸 유지) */
    const p2 = await p.__ctx.newPage();
    p2.__errs = [];
    await p2.addInitScript(seed(biz, {}));
    await p2.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
    await p2.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
    const again = await p2.evaluate(async (ORG) => {
      window.showToast = function () {};
      const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
      const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
      window._isDriverAcct = true; window._driverOrg = ORG; window._driverCarId = 'car1'; window._userOrgId = null;
      try { onDriverLoggedIn(); } catch (e) {}
      for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
      driveLeg = 'dropoff'; optimizedOrder = null; renderDrive();
      const e = document.getElementById('drop-pend-band'); return { band: e ? e.textContent.trim() : '', vib: window.__vib };
    }, ORG);
    say(/2명/.test(again.band) && again.vib === 0, ('  새로 열어도 띠 유지 · 진동은 다시 안 함').padEnd(50) + JSON.stringify(again));
    await p2.close();
    /* 날 바뀜 — 저장된 날짜가 어제면 버린다 */
    const yb = await p.evaluate(() => {
      localStorage.setItem(dropWatchKey(), JSON.stringify({ date: '2000-01-01', cars: { car1: { depart: Date.now() - 99 * 60000 } } }));
      renderDrive(); return !!document.getElementById('drop-pend-band');
    });
    say(yb === false, ('  날 바뀜(저장 날짜가 어제) → 띠 없음').padEnd(50) + yb);
    /* 출발 알림 없음 · 첫 하차완료 31분 전 → 띠 · 모두 완료 → 띠 없음 */
    const f31 = await band(31, 'first');
    say(/1명|2명/.test(f31), ('  출발 알림 없음 · 첫 하차완료 31분 뒤 → 띠').padEnd(50) + f31);
    await markDone(p, [1, 2]);
    const none = await p.evaluate(() => { renderDrive(); return !!document.getElementById('drop-pend-band'); });
    say(none === false, ('  모두 하차완료 → 띠 없음').padEnd(50) + none);
    /* 하차완료를 누르면 첫 시각이 적힌다 */
    const first = await p.evaluate(() => { localStorage.removeItem(dropWatchKey()); localStorage.setItem(dropoffDoneKey(), '{}'); sendDropoffDone(1); const o = JSON.parse(localStorage.getItem(dropWatchKey()) || '{}'); return !!(o.cars && o.cars.car1 && o.cars.car1.first); });
    say(first, ('  하차완료 → 그 차 첫 시각 기록').padEnd(50) + first);
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(50) + p.__errs.join(' | '));
    await ctx.close();
  }

  /* ═══ C ═══ */
  console.log('\nC 관리자 대시보드');
  for (const biz of ['academy', 'public']) {
    /* 1번만 하원 PIN(시작) · 2번 시작 안 함 · 3번(오늘 2호차) 하원 PIN */
    const p = await boot(b, biz, 'admin', { outIds: [1, 3] });
    const d = await p.evaluate(() => { renderAdminTab('dashboard'); const e = document.getElementById('drop-pend-dash'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
    say(/오늘 하차완료 안 된 .* 2명/.test(d) && /가하은/.test(d) && /다가을/.test(d) && !/나도윤/.test(d) && /1호차/.test(d) && /2호차/.test(d),
      ('★ [' + biz + '] 카드 「2명」 · 하원 시작된 «회원» 만 · 차별').padEnd(50) + d.slice(0, 70));
    const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    say(over === false, ('  390 가로 넘침 0').padEnd(50) + over);
    /* 다가을(오늘 2호차) 대신 하차완료 — 관리자가 보던 차는 1호차 */
    await p.evaluate(() => { currentCarId = 'car1'; window.__sent = []; dashDropDone('3'); });
    const ttl = await p.evaluate(() => document.querySelector('#confirm-modal div div:nth-child(2)').textContent);
    say(/다가을 하차완료로 기록하고/.test(ttl) && (await p.evaluate(() => window.__sent.length)) === 0, ('  확인 창 · 누르기 전 발송 0').padEnd(50) + ttl);
    await p.evaluate(() => { confirmOk(); });
    await wait(p, 900);
    const r = await p.evaluate(() => {
      const c2 = (window.__srv['biz_acme'] || {})['carState/car2'] || {}, c1 = (window.__srv['biz_acme'] || {})['carState/car1'] || {};
      return { sent: window.__sent.length, tpl: window.__sent[0] && window.__sent[0].tpl_code, mid: window.__sent[0] && String(window.__sent[0].memberId), c2: JSON.stringify(c2.dropDone || {}), c1: JSON.stringify(c1.dropDone || {}) };
    });
    const wantTpl = biz === 'public' ? 'UJ_4932' : 'UO_4686';
    say(r.sent === 1 && r.tpl === wantTpl && r.mid === '3', ('★ 발송 1 · ' + wantTpl + ' · 다가을').padEnd(50) + JSON.stringify(r));
    say(/"3":"\d{4}-\d\d-\d\d"/.test(r.c2) && !/"3"/.test(r.c1), ('★ 기록 = 그 «회원» 오늘 하원차(2호차) 문서').padEnd(50) + r.c2 + ' / car1 ' + r.c1);
    const d2 = await p.evaluate(() => { renderAdminTab('dashboard'); const e = document.getElementById('drop-pend-dash'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
    say(/1명/.test(d2) && !/다가을/.test(d2), ('  다시 그리면 1명(다가을 빠짐)').padEnd(50) + d2.slice(0, 50));
    await p.evaluate(() => { window.__sent = []; dashDropDone('3'); confirmOk(); });
    await wait(p, 300);
    say((await p.evaluate(() => window.__sent.length)) === 0, ('  같은 날 두 번 → 발송 0(종전 막힘)').padEnd(50));
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(50) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  {
    const p = await boot(b, 'academy', 'admin', {});
    const d = await p.evaluate(() => { renderAdminTab('dashboard'); return !!document.getElementById('drop-pend-dash'); });
    say(d === false, ('[학원] 하원 시작 전(PIN·하차완료 0) → 카드 없음').padEnd(50) + d);
    await p.__ctx.close();
    const q = await boot(b, 'logistics', 'admin', { outIds: [1] });
    const dq = await q.evaluate(() => { renderAdminTab('dashboard'); return !!document.getElementById('drop-pend-dash'); });
    say(dq === false, ('[물류] 카드 없음(이번 대상 아님)').padEnd(50) + dq);
    await q.__ctx.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

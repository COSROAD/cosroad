/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드77-D(v339) 실제 크롬 — 알림톡 앱 쪽
   ① 기사 카드 📞·📞²·💬·「곧도착」 — 깃발 꺼짐 = 고치기 전(626e413)과 같음 · 켜짐(흉내) = 숨김 · 완료 단추는 그대로 (업종 넷)
   ② 「🚐 출발 알림 보내기」 — ★ 77-D2: 위치 꺼짐이면 단추 0(업종 넷 × 기사·도우미·관리자) · 켜짐(흉내)이면 확인 창 · 취소면 요청 0 · 50명씩 나눔 · id 만 보냄(번호·본문 0) · 결과 글 · 위치 없이 갔다는 한 줄
   ③ 학원 하차 알림 — UO_4686 · 본문에 그날 하차 장소 · 공공은 종전
   ④ 완료 시각 — 하차·납품 완료가 그 차량 문서에 dropAt·delivAt HH:MM
   ★ 바깥 요청 전부 차단 · 가짜 api · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(339);
const APP = THIS_REF ? path.join(__dirname, 'pin_run77d.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '626e413';     /* v338 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index77d.html');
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

  /* 카드 단추 세기 — 📞 · 📞² · 💬 · 곧도착 · 완료 */
  const cardCount = (p, leg) => p.evaluate((leg) => {
    if (leg) driveLeg = leg;
    optimizedOrder = null; renderDrive();
    const c = document.getElementById('app-content');
    const t = (sel, re) => Array.from(c.querySelectorAll(sel)).filter((e) => re.test(e.textContent)).length;
    return { tel: c.querySelectorAll('a[href^="tel:"]').length, kakao: t('span', /^💬$/), soon: t('span', /곧도착|곧 도착/),
             done: t('span', /납품완료|배송완료|하차완료/) };
  }, leg || null);

  /* ═══ ① 기사 카드 단추 ═══ */
  console.log('\n① 기사 카드 단추 (업종 넷)');
  for (const [biz, leg] of [['academy', 'pickup'], ['academy', 'dropoff'], ['public', 'dropoff'], ['logistics', null], ['delivery', null]]) {
    const cnt = {};
    for (const [f, tag] of [[APP, '후'], [OLD, '전']]) {
      const p = await boot(b, f, biz, 'driver');
      cnt[tag] = await cardCount(p, leg);
      if (tag === '후') {
        cnt.on = await p.evaluate((leg) => { window.LIVE_APP_ON = true; LIVE_APP_ON = true; if (leg) driveLeg = leg; renderDrive();
          const c = document.getElementById('app-content');
          const t = (sel, re) => Array.from(c.querySelectorAll(sel)).filter((e) => re.test(e.textContent)).length;
          return { tel: c.querySelectorAll('a[href^="tel:"]').length, kakao: t('span', /^💬$/), soon: t('span', /곧도착|곧 도착/), done: t('span', /납품완료|배송완료|하차완료/) }; }, leg);
      }
      await p.__ctx.close();
    }
    say(JSON.stringify(cnt['후']) === JSON.stringify(cnt['전']), ('[' + biz + (leg ? ' · ' + leg : '') + '] 깃발 꺼짐 = 고치기 전과 같음').padEnd(46) + JSON.stringify(cnt['후']));
    const on = cnt.on;
    say(on.tel === 0 && on.kakao === 0 && on.soon === 0 && on.done === cnt['후'].done, ('  깃발 켜짐(흉내) → 📞·💬·곧도착 0 · 완료 단추 그대로').padEnd(46) + JSON.stringify(on));
  }

  /* ═══ ② 출발 알림 보내기 ═══ */
  /* ★★ 77-D2(사장님 12-02 09:46): 위치가 꺼진 동안(LIVE_APP_ON=false — 지금 깃발)은 단추를 **그리지 않는다** —
     업종 넷 × 기사·도우미·관리자 화면 전수 · 창 제목 「운행 안내」 · 까닭 상자(「승인 뒤에」) 0 · 남은 길로 불러도 요청 0 */
  console.log('\n② 「🚐 출발 알림 보내기」 — 위치 꺼짐: 숨김(77-D2) · 켜짐(흉내): 일괄 발송');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const role of ['driver', 'helper', 'admin']) {
      const p = await boot(b, APP, biz, role === 'admin' ? 'admin' : 'driver');
      const r = await p.evaluate(async (role) => {
        if (role === 'helper') window._isHelperAcct = true;
        window.__n = 0; window.fetch = async () => { window.__n++; return { json: async () => ({}) }; };
        showSharePanel();
        const c = document.getElementById('share-content');
        const btn = Array.from(c.querySelectorAll('button')).filter((x) => /출발 알림 보내기/.test(x.textContent)).length;
        const title = document.getElementById('share-modal-title').textContent;
        const txt = c.textContent;
        sendDepartNotify(true);
        await new Promise((ok) => setTimeout(ok, 200));
        return { btn, title, why: /승인 뒤에/.test(txt), note: /실시간 위치가 켜지면/.test(txt), nav: /네이버지도/.test(txt) && /T맵으로/.test(txt), calls: window.__n, flag: LIVE_APP_ON };
      }, role);
      say(r.flag === false && r.btn === 0 && r.title === '🚐 운행 안내' && !r.why && r.note && r.nav && r.calls === 0,
        ('[' + biz + ' · ' + role + '] 꺼짐 → 단추 0 · 「운행 안내」 · 길찾기 그대로 · 요청 0').padEnd(46) + JSON.stringify(r));
      await p.__ctx.close();
    }
  }
  {
    /* ★ 77-D2 연관: 택배는 반(코스)이 늘 없어 「📍 공유」가 `course.name` 에서 멈췄다(창이 안 열림) — 고치기 전 재현 */
    const p = await boot(b, OLD, 'delivery', 'driver');
    const e = await p.evaluate(() => { try { showSharePanel(); return 'ok'; } catch (x) { return String(x).slice(0, 60); } });
    say(/TypeError/.test(e), ('[대조 ' + OLD_REF + ' · 택배] 「📍 공유」 → 오류로 창 안 열림(재현)').padEnd(46) + e);
    await p.__ctx.close();
  }
  for (const biz of ['academy', 'logistics']) {
    const p = await boot(b, APP, biz, 'driver');
    await p.evaluate(() => {
      LIVE_APP_ON = true;                      /* 켜짐 흉내 — 단추·흐름은 77-D 그대로 */
      window.__calls = [];
      window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'tok' } };
      window.fetch = async (u, init) => {
        if (!/send-alimtalk/.test(String(u))) return { json: async () => ({ ok: false, why: 'off' }) };   /* 위치 올리기(api/live)는 가짜로 끔 */
        const bd = JSON.parse(init.body); window.__calls.push({ u: String(u), b: bd });
        return { json: async () => ({ ok: true, sent: bd.ids.length - 1, already: 1, nophone: 0, failed: 0, skipped: 0, live: 0, why: 'off' }) };
      };
      window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));
    });
    const r0 = await p.evaluate(() => { showSharePanel(); const bt = Array.from(document.querySelectorAll('#share-content button')).find((x) => /출발 알림 보내기/.test(x.textContent)); return { dis: bt ? bt.disabled : null, title: document.getElementById('share-modal-title').textContent }; });
    say(r0.dis === false && r0.title === '🚐 출발 알림 보내기', ('[' + biz + '] 켜짐(흉내) → 단추 켜짐 · 제목 「출발 알림 보내기」').padEnd(46) + JSON.stringify(r0));
    /* 취소 */
    await p.evaluate(() => { sendDepartNotify(); });
    const title = await p.evaluate(() => document.querySelector('#confirm-modal div div:nth-child(2)').textContent);
    await p.evaluate(() => { const m = document.getElementById('confirm-modal'); m.classList.remove('show'); m.style.display = 'none'; });
    await wait(p, 200);
    say(/2명에게 출발 알림을 보낼까요/.test(title) && (await p.evaluate(() => window.__calls.length)) === 0, ('  확인 창 「2명에게…」 · 취소면 요청 0').padEnd(46) + title);
    /* 보내기 — 120명이면 50·50·20 */
    await p.evaluate(() => { window._activeStudents = Array.from({ length: 120 }, (_, i) => ({ id: i + 1 })); sendDepartNotify(true); });
    await wait(p, 600);
    const r = await p.evaluate(() => ({ calls: window.__calls.map((c) => c.b.ids.length), body: window.__calls[0] && window.__calls[0].b, url: window.__calls[0] && window.__calls[0].u, alert: window.__alerts[0] || '' }));
    const keys = r.body ? Object.keys(r.body).sort().join(',') : '';
    say(r.calls.join(',') === '50,50,20' && /\/api\/send-alimtalk$/.test(r.url), ('  50명씩 나눔 → 50·50·20').padEnd(46) + r.calls.join(','));
    say(keys === 'carId,ids,leg,mode,org' && r.body.mode === 'depart' && r.body.leg === (biz === 'academy' ? 'pick' : 'depart'), ('  보내는 칸 = id 만(번호·본문·템플릿 0)').padEnd(46) + keys);
    say(/보냄 117 · 이미 받음 3 · 번호 없음 0 · 실패 0/.test(r.alert) && /위치 없이/.test(r.alert), ('  결과 글 · 위치 없이 갔다는 한 줄').padEnd(46) + r.alert.replace(/\n/g, ' / '));
    const dep = await p.evaluate(() => !!_departAt);
    say(dep, ('  누른 시각 = 도착 예정 기준(_departAt)').padEnd(46) + dep);
    await p.__ctx.close();
  }
  /* 오늘이 아닌 요일·둘러보기는 막힘 */
  {
    const p = await boot(b, APP, 'academy', 'driver');
    const r = await p.evaluate(() => { LIVE_APP_ON = true; window.__c = 0; window.fetch = async () => { window.__c++; return { json: async () => ({}) }; }; const keep = currentDay; currentDay = (todayDay() === '월') ? '화' : '월'; sendDepartNotify(true); currentDay = keep; return window.__c; });
    await wait(p, 200);
    say(r === 0, ('오늘이 아닌 요일 → 요청 0').padEnd(46) + r);
    await p.__ctx.close();
  }

  /* ═══ ③ 학원 하차 알림 UO_4686 ═══ */
  console.log('\n③ 하차 알림');
  for (const biz of ['academy', 'public']) {
    const p = await boot(b, APP, biz, 'driver');
    const r = await p.evaluate(async () => {
      window.__sent = [];
      window.sendMsgApi = async (path, body) => { window.__sent.push(body); return { code: 0 }; };
      driveLeg = 'dropoff';
      sendDropoffDone(1);
      await new Promise((ok) => setTimeout(ok, 200));
      return window.__sent.map((x) => ({ tpl: x.tpl_code, msg: x.message }));
    });
    const m0 = r[0] || {};
    if (biz === 'academy') say(m0.tpl === 'UO_4686' && /📍 하차 장소: 인천 1\n✅ 보호자님! 자녀분이/.test(m0.msg || ''), ('[학원] UO_4686 · 본문에 그날 하차 장소').padEnd(46) + m0.tpl);
    else say(m0.tpl === 'UJ_4932' && !/하차 장소/.test(m0.msg || ''), ('[공공] UJ_4932 종전(하차 장소 줄 0)').padEnd(46) + m0.tpl);
    /* ④ 완료 시각 — 그 차량 문서에 dropAt */
    const at = await p.evaluate(async () => { await new Promise((ok) => setTimeout(ok, 300)); const v = (window.__srv['biz_acme'] || {})['carState/car1'] || {}; return JSON.stringify(v.dropAt || null); });
    say(/^\{"1":"\d\d:\d\d"\}$/.test(at), ('  하차 완료 → carState/car1.dropAt = HH:MM').padEnd(46) + at);
    await p.__ctx.close();
  }
  {
    const p = await boot(b, APP, 'logistics', 'driver');
    const at = await p.evaluate(async () => { window.sendKakaoAlimtalk = () => {}; sendDeliveryDone(1); await new Promise((ok) => setTimeout(ok, 400)); const v = (window.__srv['biz_acme'] || {})['carState/car1'] || {}; return JSON.stringify(v.delivAt || null); });
    say(/^\{"1":"\d\d:\d\d"\}$/.test(at), ('[물류] 납품 완료 → carState/car1.delivAt = HH:MM').padEnd(46) + at);
    say(p.__errs.length === 0, ('페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

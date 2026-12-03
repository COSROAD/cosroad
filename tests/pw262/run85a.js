/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드85-A(v347) 실제 크롬 — 하원 알림 흐름 · 기사 카드 단추 정리
   ① 기사 카드 단추 — 업종 넷 × 단계 × 위치 꺼짐/켬(흉내) · 390 폭
      학원·공공 = 📞·📞²·완료만(곧도착 0 · 위치와 상관없이) · 물류·택배 = 77-D 그대로
      대조: 고치기 전(83-B 4dd7641) 학원·공공은 곧도착이 있었다
   ② 「🏠 귀가 출발 알림」 — 학원·공공 하원 단계는 위치 꺼짐에도 열림(카톡 노랑) · 등원·물류·택배는 「운행 안내」 그대로
   ③ 보내기 — 하원 단계는 그날 타는 «회원» id 만(오늘 뺀 «회원» 빠짐) · 요청 칸 = id 만 · 위치 꺼짐 결과 글에 「위치 없이」 줄 0
   ④ 좁은 폭에서 아래 줄 넘침 0 · 페이지 오류 0
   ★ 바깥 요청 전부 차단 · 가짜 api · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(347);
const APP = THIS_REF ? path.join(__dirname, 'pin_run85a.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || T.thisRef(346) || '4dd7641';     /* v346 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index85a.html');
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];

function seed(biz, extra) {
  const MEM = [1, 2].map((i) => ({ id: i, name: '곳' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111100' + i, phone2: '0102222200' + i, on: true, offOn: true }));
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사', phone: '01099998888', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  return `(function(){
  var EX=${JSON.stringify(extra || {})};
  var TD=(function(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();
  function fill(o){ return JSON.parse(JSON.stringify(o||{}).split('"@T"').join('"'+TD+'"')); }
  var CS={ ride: {}, rideOff: fill(EX.rideOff), carlog:{records:[],plans:{}}, delivDone: {}, dropDone: {}, att:{} };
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

async function boot(b, file, biz, extra, vp) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, extra));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ ORG, biz }) => {
    window.showToast = function () {};
    window.sendKakaoAlimtalk = function () {}; window.loadAligoSettings = function () {};
    window.driverAcctApi = async () => ({ ok: true });
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz;
    window._isDriverAcct = true; window._isHelperAcct = false; window._driverOrg = ORG; window._driverCarId = 'car1';
    window._userOrgId = null; window._userUid = 'drv_' + ORG + '_car1';
    try { onDriverLoggedIn(); } catch (e) {}
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const cardCount = (p, leg, on) => p.evaluate(({ leg, on }) => {
  if (on) { window.LIVE_APP_ON = true; LIVE_APP_ON = true; }
  if (leg) driveLeg = leg;
  optimizedOrder = null; renderDrive();
  const c = document.getElementById('app-content');
  const t = (sel, re) => Array.from(c.querySelectorAll(sel)).filter((e) => re.test(e.textContent)).length;
  return { tel: c.querySelectorAll('a[href^="tel:"]').length, kakao: t('span', /^💬$/), soon: t('span', /곧도착|곧 도착/),
           done: t('span', /납품완료|배송완료|하차완료/) };
}, { leg: leg || null, on: !!on });

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 카드 단추 ═══ */
  console.log('\n① 기사 카드 단추 — 업종 넷 × 단계 × 위치 꺼짐/켬(흉내) · 390');
  const WANT = {
    'academy·pickup':  { tel: 4, kakao: 0, soon: 0, done: 0 },
    'academy·dropoff': { tel: 4, kakao: 0, soon: 0, done: 2 },   /* ★ 85-A 보완: 하원 💬 뺌 */
    'public·pickup':   { tel: 4, kakao: 0, soon: 0, done: 0 },
    'public·dropoff':  { tel: 4, kakao: 0, soon: 0, done: 2 }
  };
  const table = [];
  for (const [biz, leg] of [['academy', 'pickup'], ['academy', 'dropoff'], ['public', 'pickup'], ['public', 'dropoff'], ['logistics', null], ['delivery', null]]) {
    const key = biz + '·' + (leg || '운행');
    const p = await boot(b, APP, biz);
    const off = await cardCount(p, leg, false);
    const on = await cardCount(p, leg, true);
    say(p.__errs.length === 0, ('[' + key + '] 페이지 오류 0').padEnd(48) + p.__errs.join(' | '));
    await p.__ctx.close();
    const po = await boot(b, OLD, biz);
    const old = await cardCount(po, leg, false);
    await po.__ctx.close();
    table.push([key, JSON.stringify(old), JSON.stringify(off), JSON.stringify(on)]);
    if (WANT[key]) {
      say(JSON.stringify(off) === JSON.stringify(WANT[key]), ('★ [' + key + '] 꺼짐 → 📞·📞²·완료만 · 곧도착·💬 0').padEnd(48) + JSON.stringify(off));
      say(JSON.stringify(on) === JSON.stringify(WANT[key]), ('  [' + key + '] 켬(흉내)도 같다(위치와 상관없음)').padEnd(48) + JSON.stringify(on));
      say(old.soon === 2, ('  대조 ' + OLD_REF + ' — 곧도착 2(재현)').padEnd(48) + JSON.stringify(old));
    } else {
      say(JSON.stringify(off) === JSON.stringify(old), ('[' + key + '] 꺼짐 = 고치기 전(안 바꿈)').padEnd(48) + JSON.stringify(off));
      say(on.tel === 0 && on.kakao === 0 && on.soon === 0 && on.done === off.done, ('  [' + key + '] 켬(흉내) → 77-D 그대로(📞·💬·곧도착 0)').padEnd(48) + JSON.stringify(on));
    }
  }
  console.log('    표 — 업종·단계 │ 고치기 전 │ 꺼짐 │ 켬(흉내)');
  table.forEach((r) => console.log('      ' + r.join(' │ ')));

  /* ═══ ② 출발 알림 단추·창 ═══ */
  console.log('\n② 「🏠 귀가 출발 알림」 — 하원 단계는 위치 꺼짐에도 열림');
  for (const [biz, leg] of [['academy', 'dropoff'], ['public', 'dropoff'], ['academy', 'pickup'], ['public', 'pickup'], ['logistics', null], ['delivery', null]]) {
    const p = await boot(b, APP, biz);
    const r = await p.evaluate((leg) => {
      if (leg) driveLeg = leg;
      optimizedOrder = null; renderDrive();
      const sb = document.getElementById('share-btn');
      const bar = document.getElementById('bottom-action');
      const over = bar ? (bar.scrollWidth > bar.clientWidth + 1) : null;
      showSharePanel();
      const bt = Array.from(document.querySelectorAll('#share-content button')).find((x) => /출발 알림 보내기/.test(x.textContent));
      const bg = bt ? getComputedStyle(bt).backgroundColor : '';
      return { kko: sb ? sb.classList.contains('kko-on') : null, label: sb ? sb.textContent : '', title: document.getElementById('share-modal-title').textContent,
               send: bt ? bt.textContent.replace(/\s+/g, ' ').trim() : '', bg, over };
    }, leg);
    const drop = leg === 'dropoff';
    if (drop) {
      say(r.kko === true && /귀가 출발/.test(r.label) && r.title === '🏠 귀가 출발 알림 보내기' && /📩 귀가 출발 알림 보내기 \(2명\)/.test(r.send) && r.bg === 'rgb(254, 229, 0)',
        ('★ [' + biz + ' · 하원] 꺼짐 → 카톡 노랑 · 창 「귀가 출발 알림 보내기」 · 2명').padEnd(48) + JSON.stringify(r));
    } else {
      say(r.kko === false && r.title === '🚐 운행 안내' && r.send === '', ('[' + biz + (leg ? ' · ' + leg : '') + '] 꺼짐 → 「운행 안내」 그대로 · 보내기 0').padEnd(48) + JSON.stringify(r));
    }
    say(r.over === false, ('  390 폭 아래 줄 넘침 0').padEnd(48) + r.over);
    await p.__ctx.close();
  }

  /* ═══ ③ 보내기 — 하원 단계는 타는 «회원» 만 ═══ */
  console.log('\n③ 하원 귀가 출발 알림 보내기 — 위치 꺼짐 · 오늘 뺀 «회원» 은 빠진다');
  for (const biz of ['academy', 'public']) {
    const p = await boot(b, APP, biz, { rideOff: { 2: { offOn: false, offOnDay: '@T' } } });
    await p.evaluate(() => {
      driveLeg = 'dropoff'; optimizedOrder = null; renderDrive();
      window.__calls = [];
      window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'tok' } };
      window.fetch = async (u, init) => {
        if (!/send-alimtalk/.test(String(u))) return { json: async () => ({ ok: false, why: 'off' }) };
        const bd = JSON.parse(init.body); window.__calls.push({ u: String(u), b: bd });
        return { json: async () => ({ ok: true, sent: bd.ids.length, already: 0, nophone: 0, failed: 0, skipped: 0, live: 0, why: 'off' }) };
      };
      window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));
    });
    const r0 = await p.evaluate(() => { showSharePanel(); const bt = Array.from(document.querySelectorAll('#share-content button')).find((x) => /출발 알림 보내기/.test(x.textContent)); return bt ? bt.textContent.replace(/\s+/g, ' ').trim() : ''; });
    say(/\(1명\)/.test(r0), ('[' + biz + '] 오늘 뺀 «회원» 은 창 인원에서 빠짐').padEnd(48) + r0);
    /* 취소면 요청 0 */
    await p.evaluate(() => { sendDepartNotify(); });
    const cTitle = await p.evaluate(() => document.querySelector('#confirm-modal div div:nth-child(2)').textContent);
    await p.evaluate(() => { const m = document.getElementById('confirm-modal'); m.classList.remove('show'); m.style.display = 'none'; });
    await wait(p, 200);
    say(/1명에게 출발 알림을 보낼까요/.test(cTitle) && (await p.evaluate(() => window.__calls.length)) === 0, ('  확인 창 · 취소면 요청 0').padEnd(48) + cTitle);
    /* 남은 길로 둘 다 넣어 불러도 — 타는 «회원» 만 */
    await p.evaluate(() => { window._activeStudents = [{ id: 1 }, { id: 2 }]; sendDepartNotify(true); });
    await wait(p, 600);
    const r = await p.evaluate(() => ({ ids: (window.__calls[0] && window.__calls[0].b.ids) || [], keys: window.__calls[0] ? Object.keys(window.__calls[0].b).sort().join(',') : '', leg: window.__calls[0] && window.__calls[0].b.leg, alert: window.__alerts[0] || '' }));
    say(r.ids.join(',') === '1' && r.leg === 'drop', ('★ [' + biz + '] 보내는 id = 타는 «회원» 만(1) · leg drop').padEnd(48) + JSON.stringify(r.ids));
    say(r.keys === 'carId,ids,leg,mode,org', ('  보내는 칸 = id 만(번호·본문·템플릿 0)').padEnd(48) + r.keys);
    say(/보냄 1/.test(r.alert) && !/위치 없이/.test(r.alert), ('  결과 글 · 위치 꺼짐이면 「위치 없이」 줄 0').padEnd(48) + r.alert.replace(/\n/g, ' / '));
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(48) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  {
    /* 등원 단계는 위치 꺼짐이면 그대로 요청 0 */
    const p = await boot(b, APP, 'academy');
    const c = await p.evaluate(async () => { driveLeg = 'pickup'; window.__c = 0; window.fetch = async () => { window.__c++; return { json: async () => ({}) }; }; sendDepartNotify(true); await new Promise((ok) => setTimeout(ok, 200)); return window.__c; });
    say(c === 0, ('[학원 · 등원] 위치 꺼짐 → 요청 0(종전)').padEnd(48) + c);
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

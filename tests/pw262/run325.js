/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* v325(코스로드79-B) 실제 크롬 — 요일별 설정(장소·차량·코스) + 「혼자 하차」 + 「📍 공유」
   ① 공용 함수 「비면 기본」(보완 A) ② 회원 창 **왕복**(적고 저장하고 다시 열기)
   ③ 좌표 없으면 **저장을 막는다**(v156 함정) ④ 물류·택배에는 **안 보인다**
   ⑤ 「📍 공유」 — 이름·주소 0 · 꺼진 단추 ⑥ 네 크기에서 안 깨진다
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const APP = 'file:///' + COS_ROOT + '/index.html';
const NL = String.fromCharCode(10);
const D7 = ['월', '화', '수', '목', '금'];
let bad = 0;
const say = (ok, m, x) => { if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + m + (x === undefined ? '' : '   ' + x)); };

const MEM = [{ id: 1, name: '가하은', carId: 'car1', carIdDrop: '', courseId: 'c1', days: D7,
  location: '기본픽업', addrDetail: '', lat: 37.41, lon: 126.68, phone: '010-1',
  dropLocation: '기본하차', dropLat: 37.42, dropLon: 126.69 }];
const CARS = [{ id: 'car1', name: '1호차' }, { id: 'car2', name: '2호차' }, { id: 'car3', name: '3호차' }];
const COURSES = [{ id: 'c1', name: '3시반', depart: '15:00', arrive: '15:40' },
                 { id: 'c2', name: '5시반', depart: '17:00', arrive: '17:40' }];
const ORG = { name: 'A학원', bizType: 'academy', destName: 'A학원', destLat: 37.44, destLon: 126.65 };

const seed = `(function(){
  var EMPTY={ ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att:{} };
  window.__srv={ t1:{
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORG)},
    'data/orgDriver': ${JSON.stringify(ORG)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'carState/car1': EMPTY } };
  window.__writes=[]; window.__toasts=[]; window._db={}; window._fbReady=true;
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
    setDoc:async function(ref,d){ window.__writes.push(ref.key); boxOf(ref.org)[ref.key]=dec(d); },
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
  window.alert=function(){}; window.confirm=function(){return true;}; window.prompt=function(){return '';};
  window.open=function(){return null;};
})();`;

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  /* ★ 80-C: 시계를 **월요일(2026-11-30 12:00 KST)** 로 고정한다 — 이 묶음은 「오늘 요일」에 따라
     결과가 갈려(화요일 요일별 자료) 화요일에 거짓으로 깨졌다(80-A·80-B 보고). 타이머는 그대로 돈다. */
  await p.clock.setFixedTime(new Date('2026-11-30T03:00:00Z'));
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e && e.message).slice(0, 140)));
  p.on('console', (m) => { if (m.type() === 'error') { const t = m.text();
    if (!/net::ERR_|Failed to load|version\.json|ERR_FILE/.test(t)) errs.push(t.slice(0, 130)); } });
  await p.addInitScript(seed);
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto(APP, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async () => {
    window.driverAcctApi = async () => ({ ok: true });
    window.showToast = (t) => { window.__toasts.push(String(t)); };
    currentMode = 'admin'; window._userBizType = 'academy';
    window._userPaidUntil = Date.now() + 9e9; window._userUid = 'u'; window._userOrgId = 't1';
    window._isDriverAcct = false; window._isHelperAcct = false;
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    try { initApp(); } catch (e) {}
    for (let i = 0; i < 60 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  });

  console.log(NL + '① 공용 함수 — 「비면 기본」(보완 A)');
  {
    const r = await p.evaluate(() => {
      const m = { carId: 'car1', carIdDrop: 'car2', courseId: 'c1',
        location: '기본픽업', lat: 1, lon: 2, dropLocation: '기본하차', dropLat: 3, dropLon: 4,
        byDay: { '화': { carId: 'car3' }, '목': { dropLoc: '할머니집', dropLat: 9, dropLon: 9 } } };
      return {
        월pick: dayCarOf(m, '월', 'pick'), 월drop: dayCarOf(m, '월', 'drop'),
        화pick: dayCarOf(m, '화', 'pick'), 화drop: dayCarOf(m, '화', 'drop'),
        월장소: dayPlace(m, '월', 'drop').loc, 목장소: dayPlace(m, '목', 'drop').loc,
        월픽업: dayPlace(m, '월', 'pick').loc,
        코스: dayCourseOf(m, '화'), 합집합: dayCarsAll(m).sort().join(','),
        다름목: isDayDiffDrop(m, '목'), 다름월: isDayDiffDrop(m, '월'),
        개수: byDayCount(m), 목록: byDayList(m).join('·')
      };
    });
    say(r.월pick === 'car1' && r.월drop === 'car2', '빈 요일 = 기본(등원 car1 · 하원 car2)', r.월pick + '/' + r.월drop);
    say(r.화pick === 'car3', '그날 등원차가 바뀐다', r.화pick);
    say(r.화drop === 'car2', '★ 하원차를 안 적으면 **기본 하원차**(car2) — 보완 A', r.화drop);
    say(r.월장소 === '기본하차' && r.목장소 === '할머니집', '장소도 「비면 기본」', r.월장소 + '/' + r.목장소);
    say(r.월픽업 === '기본픽업', '픽업도 기본으로 떨어진다', r.월픽업);
    say(r.코스 === 'c1', '코스 안 적으면 기본', r.코스);
    say(r.합집합 === 'car1,car2,car3', '★ 합집합(모든 요일 차량)', r.합집합);
    say(r.다름목 === true && r.다름월 === false, '그날 하차가 기본과 다른가', r.다름목 + '/' + r.다름월);
    say(r.개수 === 2 && r.목록 === '화·목', '배지용 개수·목록', r.개수 + ' ' + r.목록);
  }

  console.log(NL + '② 회원 창 왕복 — 적고 저장하고 다시 열기');
  {
    const r = await p.evaluate(async () => {
      openEditModal(1);
      await new Promise((x) => setTimeout(x, 300));
      const seen = { toggleShown: document.getElementById('wrap-byday').style.display !== 'none',
                     aloneShown: document.getElementById('wrap-alonedrop').style.display !== 'none' };
      bydayToggle();                                   /* 펼친다 */
      await new Promise((x) => setTimeout(x, 200));
      seen.rows = document.querySelectorAll('[id^="bd-"][id$="-pick"]').length;
      /* 화요일: 코스 c2 · 등원차 car2 · 하차 「할머니집」(좌표 있음) */
      document.getElementById('bd-tue-course').value = 'c2';
      document.getElementById('bd-tue-car').value = 'car2';
      const dl = document.getElementById('bd-tue-drop');
      dl.value = '할머니집'; dl.setAttribute('data-lat', '37.5'); dl.setAttribute('data-lon', '126.7');
      document.getElementById('m-alonedrop').checked = true;
      window.__toasts = [];
      await saveMember();
      await new Promise((x) => setTimeout(x, 500));
      const m = (loadMembers() || []).find((x) => x.id === 1) || {};
      return { seen: seen, toasts: window.__toasts.slice(),
               byDay: m.byDay || null, alone: m.aloneDrop,
               keep: { loc: m.location, drop: m.dropLocation, car: m.carId } };
    });
    say(r.seen.toggleShown && r.seen.aloneShown, '학원에서 접힘 줄·혼자하차가 보인다');
    say(r.seen.rows === 5, '다니는 요일(월~금) 5줄만 그려진다', r.seen.rows + '줄');
    say(!!(r.byDay && r.byDay['화']), '저장됐다', JSON.stringify(r.byDay));
    say(r.byDay && r.byDay['화'] && r.byDay['화'].courseId === 'c2'
      && r.byDay['화'].carId === 'car2' && r.byDay['화'].dropLoc === '할머니집'
      && r.byDay['화'].dropLat === 37.5, '코스·차량·하차+좌표가 그대로');
    say(!(r.byDay && r.byDay['화'] && 'carIdDrop' in r.byDay['화']),
      '★ 빈 칸(하원차)은 **담지 않았다**(「비면 기본」)');
    say(r.alone === true, '「혼자 하차」 저장됨', r.alone);
    say(r.keep.loc === '기본픽업' && r.keep.drop === '기본하차' && r.keep.car === 'car1',
      '기본 칸은 한 글자도 안 바뀌었다');

    /* 다시 열어 되돌려 넣는지 */
    const r2 = await p.evaluate(async () => {
      closeModal('member-modal');
      await new Promise((x) => setTimeout(x, 150));
      openEditModal(1);
      await new Promise((x) => setTimeout(x, 300));
      const tog = document.getElementById('byday-toggle').textContent;
      bydayToggle();
      await new Promise((x) => setTimeout(x, 200));
      return { tog: tog.replace(/\s+/g, ' ').trim(),
               course: document.getElementById('bd-tue-course').value,
               car: document.getElementById('bd-tue-car').value,
               dropcar: document.getElementById('bd-tue-dropcar').value,
               drop: document.getElementById('bd-tue-drop').value,
               lat: document.getElementById('bd-tue-drop').getAttribute('data-lat'),
               alone: document.getElementById('m-alonedrop').checked,
               closed: document.getElementById('byday-box').style.display };
    });
    say(/지금: 화 1개/.test(r2.tog), '★ 접힘 줄이 「지금: 화 1개」', r2.tog);
    say(r2.course === 'c2' && r2.car === 'car2' && r2.drop === '할머니집' && r2.lat === '37.5',
      '다시 열어도 값이 그대로(왕복)', r2.course + '/' + r2.car + '/' + r2.drop);
    say(r2.dropcar === '', '안 적은 하원차는 「기본과 같음」(빈 값)', '"' + r2.dropcar + '"');
    say(r2.alone === true, '「혼자 하차」도 되돌아온다');
  }

  console.log(NL + '③ 좌표 없으면 저장을 막는다 (v156 함정)');
  {
    const r = await p.evaluate(async () => {
      openEditModal(1);
      await new Promise((x) => setTimeout(x, 250));
      bydayToggle();
      await new Promise((x) => setTimeout(x, 200));
      const el = document.getElementById('bd-wed-pick');
      el.value = '좌표없는곳';                       /* 「검색」을 안 눌렀다 */
      el.removeAttribute('data-lat'); el.removeAttribute('data-lon');
      window.__toasts = [];
      const before = JSON.stringify((loadMembers() || []).find((x) => x.id === 1).byDay || {});
      await saveMember();
      await new Promise((x) => setTimeout(x, 400));
      const after = JSON.stringify((loadMembers() || []).find((x) => x.id === 1).byDay || {});
      return { toasts: window.__toasts.slice(), same: before === after,
               open: document.getElementById('byday-box').style.display !== 'none' };
    });
    say(r.toasts.some((t) => /수요일 픽업 장소 위치가 확인되지 않았어요/.test(t)),
      '★ 「수요일 픽업 …」으로 막는다', (r.toasts[0] || '').slice(0, 46));
    say(r.same, '★★ 저장이 **안 됐다**(자료 그대로)');
    say(r.open, '  막힌 자리를 보여 주려고 펼쳐 둔다');
  }

  console.log(NL + '④ 물류·택배에는 안 보인다 · 옛 «회원» 그대로');
  {
    const r = await p.evaluate(async () => {
      window._userBizType = 'logistics';
      const o = loadOrgSettings() || {}; o.bizType = 'logistics'; saveOrgSettings(o);
      openEditModal(1);
      await new Promise((x) => setTimeout(x, 300));
      const shown = document.getElementById('wrap-byday').style.display !== 'none';
      const alone = document.getElementById('wrap-alonedrop').style.display !== 'none';
      /* 물류에서 저장해도 byDay 를 건드리지 않는다 */
      const before = JSON.stringify((loadMembers() || []).find((x) => x.id === 1).byDay || {});
      return { shown: shown, alone: alone, before: before,
               usable: byDayUsable(), place: dayPlace({ location: 'x', byDay: { '월': { pickLoc: 'y' } } }, '월', 'pick').loc };
    });
    say(!r.shown && !r.alone, '물류에서 요일별·혼자하차가 **안 보인다**');
    say(r.usable === false, '`byDayUsable()` 이 거짓');
    say(r.place === 'x', '★ 물류에서는 byDay 를 **읽지도 않는다**(기본으로)', r.place);
  }

  console.log(NL + '⑤ 「📍 공유」 — 이름·주소 0 · 꺼진 단추');
  {
    const r = await p.evaluate(async () => {
      /* 학원으로 되돌리고 운행 화면을 세운다 */
      window._userBizType = 'academy';
      const o = loadOrgSettings() || {}; o.bizType = 'academy'; saveOrgSettings(o);
      currentMode = 'driver'; currentCarId = 'car1'; currentCourseId = 'c1';
      currentDay = '월'; window._driverCarId = 'car1'; window._isDriverAcct = true;
      /* 그 «회원» 을 오늘 타게 해 둔다 */
      const ms = loadMembers() || [];
      ms.forEach((m) => { m.on = true; });
      saveMembers();
      LIVE_APP_ON = true;     /* ★ 77-D2: 위치가 꺼진 동안은 단추를 안 그린다 — 여기는 「켜진 모양」을 잰다(꺼진 모양은 run77d ②) */
      showSharePanel();
      await new Promise((x) => setTimeout(x, 400));
      const box = document.getElementById('share-content');
      const txt = String(box.innerText || '');
      const html = box.innerHTML;
      const btns = Array.from(box.querySelectorAll('button'));
      return {
        txt: txt.replace(/\s+/g, ' ').slice(0, 220),
        name: /가하은/.test(txt), addr: /기본픽업/.test(txt),
        copy: /복사/.test(txt), sms: /문자 보내기/.test(txt), gps: /실시간 GPS/.test(txt),
        title: String((document.getElementById('share-modal-title') || {}).textContent || ''),
        btnTexts: btns.map((x) => String(x.textContent || '').trim().slice(0, 24)),
        disabled: btns.filter((x) => x.disabled).map((x) => String(x.textContent || '').trim().slice(0, 16)),
        note: /승인 뒤에 켜집니다/.test(txt)
      };
    });
    say(!r.name, '★★ 글에 «회원» **이름이 없다**', r.txt.slice(0, 70));
    say(!r.addr, '★★ 글에 **주소가 없다**');
    say(!r.copy && !r.sms, '★ 「복사」·「문자 보내기」 단추가 없다', r.btnTexts.join(' / '));
    say(!r.gps, '★ 옛 GPS 문구가 없다');
    say(/출발 알림 보내기/.test(r.title), '제목이 「🚐 출발 알림 보내기」', r.title);
    /* ★ 77-D: 승인 코드를 채워 **켜졌다** — 「꺼져 있다」는 v325 의 상태였다(이제 켜진 모양을 본다) */
    say(!r.disabled.some((x) => /출발 알림 보내기/.test(x)), '★ (77-D) 보내기 단추가 **켜져 있다**', r.disabled.join(',') || '꺼진 것 0');
    say(!r.note, '  (77-D) 「승인 뒤에 켜집니다」 글 없음');
    say(r.btnTexts.length === 3, '단추는 셋뿐(꺼진 보내기 + 지도 둘)', r.btnTexts.length + '개');
    /* 코드를 채우면 켜지는지 — 그 한 줄만으로 켜져야 한다 */
    const r2 = await p.evaluate(async () => {
      BIZ_DEPART_TEMPLATE_CODES.academy = 'UO_TEST';
      showSharePanel();
      await new Promise((x) => setTimeout(x, 300));
      const btns = Array.from(document.getElementById('share-content').querySelectorAll('button'));
      const on = btns.filter((x) => !x.disabled).map((x) => String(x.textContent || '').trim().slice(0, 16));
      BIZ_DEPART_TEMPLATE_CODES.academy = '';
      LIVE_APP_ON = false;
      return on;
    });
    say(r2.some((x) => /출발 알림 보내기/.test(x)), '★★ 코드 **한 줄만 채우면 켜진다**', r2.join(','));
  }

  console.log(NL + '⑥ 네 크기 — 요일별 칸이 안 깨진다');
  for (const [w, h] of [[1920, 969], [1366, 768], [390, 844], [360, 640]]) {
    const r = await p.evaluate(async (size) => {
      window._userBizType = 'academy'; currentMode = 'admin';
      closeModal('share-modal');
      openEditModal(1);
      await new Promise((x) => setTimeout(x, 250));
      if (document.getElementById('byday-box').style.display === 'none') bydayToggle();
      await new Promise((x) => setTimeout(x, 250));
      const el = document.getElementById('byday-box');
      const cs = getComputedStyle(document.body);
      return { shown: !!(el && el.offsetParent !== null),
               rows: document.querySelectorAll('[id^="bd-"][id$="-pick"]').length,
               wb: cs.wordBreak,
               scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }, [w, h]);
    say(r.shown && r.rows === 5, '[' + w + 'x' + h + '] 요일별 칸 5줄이 보인다', r.rows + '줄');
    say(r.wb === 'keep-all', '[' + w + 'x' + h + '] keep-all', r.wb);
    say(r.scroll <= 0, '[' + w + 'x' + h + '] 가로 넘침 0', r.scroll + 'px');
  }

  say(errs.length === 0, '콘솔 오류 0', errs.slice(0, 3).join(' | '));
  await b.close();
  /* ★★ 끝줄은 **돌림판이 찾는 문구**로 적는다 — 「어긋남 0」으로 두었더니 돌림판이
     「⚠ 안 돌았다(출력 없음)」로 적었다(실제로 그랬다 · CLAUDE.md 「돌지 않는 묶음은 통과도
     실패도 아니다」 쪽지의 그 함정). 통과는 **「전부 통과」**, 실패는 **「실패 N건」**이다. */
  console.log(NL + (bad ? 'X 실패 ' + bad + '건' : 'o 전부 통과 — 실제 크롬 4크기'));
  console.log('※ 바깥 요청 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

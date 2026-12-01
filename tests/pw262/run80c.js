/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-C(v332) 실제 크롬 — **입력 중 리스너 다시 그리기로 칸·글자·편집값이 지워지는 꼴** 전수
   ★ 리스너를 **실제로 붙게** 한다(가짜 onSnapshot 이 콜백을 모아 두고, 시험이 「서버가 바뀐 값」을 넣어 부른다).
   전수 표의 줄마다: 칸에 넣는 중 → 리스너 다시 그리기 **두 번** → 칸·글자·포커스·커서(·메모리 편집값) 남음 /
   포커스를 빼고(또는 저장·탭 이동) 나면 **새 자료가 반영**된다. 대조: eabcac0(v331) 에서 같은 장면.
   주소: `?org=` 없는 설치 앱 꼴(관리자 업체는 `_userOrgId`) · 폰 크기(390×844).
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(332);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80c.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || 'eabcac0';     /* v331 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80c.html');
const ORG = 'academy_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];
const MEM = [{ id: 1, name: '가하은', carId: 'car1', courseId: 'c1', days: D7, location: '인천 1', lat: 37.41, lon: 126.68, phone: '010-1111-1111' }];
const CARS = [{ id: 'car1', name: '1호차', driver: '', phone: '', plate: '' }, { id: 'car2', name: '2호차', driver: '', phone: '', plate: '' }];
const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
const ORGSET = { name: 'A학원', bizType: 'academy', destName: 'A학원', destLat: 37.44, destLon: 126.65, tel: '032-111-1111' };
const EMPTY = { ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {} };

function seed(role) {
  return `(function(){
  var EMPTY=${JSON.stringify(EMPTY)};
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'carState/car1': EMPTY,
    'carData/car1': { members: ${JSON.stringify(MEM)}, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
  window.__snaps=[]; window.__writes=[]; window.__toasts=[]; window._db={}; window._fbReady=true;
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
    setDoc:async function(ref,d){ window.__writes.push(ref.key); boxOf(ref.org)[ref.key]=dec(d); },
    updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({
      get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
      set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); window.__writes.push(ref.key); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(ref, cb){ window.__snaps.push({ org:ref.org, key:ref.key, col:!!ref.col, cb:cb }); return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; },
    orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  /* 「서버가 바뀌었다」 — 그 자리를 듣는 리스너를 부른다 */
  window.__fire=function(key, val){
    var b=boxOf('${ORG}'); b[key]=val; var n=0;
    window.__snaps.forEach(function(s){
      if(s.org!=='${ORG}') return;
      if(!s.col && s.key===key){ s.cb(snapOf(b,key)); n++; }
      if(s.col && key.indexOf(s.key+'/')===0){
        var pre=s.key+'/', ks=Object.keys(b).filter(function(k){ return k.indexOf(pre)===0; });
        s.cb({ forEach:function(f){ ks.forEach(function(k){ f(snapOf(b,k)); }); } }); n++;
      }
    });
    return n;
  };
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;};
  window.prompt=function(){return '';}; window.open=function(){return null;};
})();`;
}

async function boot(b, file, role) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(role));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ role, ORG }) => {
    window.showToast = (t) => { window.__toasts.push(String(t)); };
    window.driverAcctApi = async () => ({ ok: true });
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    if (role === 'driver') {
      window._isDriverAcct = true; window._isHelperAcct = false; window._driverOrg = ORG; window._driverCarId = 'car1';
      window._userOrgId = null; window._userUid = 'drv_' + ORG + '_car1';
      try { onDriverLoggedIn(); } catch (e) {}
    } else {
      currentMode = 'admin'; window._userBizType = 'academy';
      window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
      window._isDriverAcct = false; window._isHelperAcct = false;
      try { initApp(); } catch (e) {}
    }
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    for (let i = 0; i < 40 && !window.__snaps.length; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  }, { role, ORG });
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const fire2 = async (p, key, val) => {
  const n = await p.evaluate(({ key, val }) => window.__fire(key, val), { key, val });
  await wait(p, 150);
  await p.evaluate(({ key, val }) => window.__fire(key, val), { key, val });
  await wait(p, 150);
  return n;
};
const st = (p, sel) => p.evaluate((sel) => {
  const e = document.querySelector(sel);
  return { 칸: !!e, 값: e ? e.value : '', 포커스: !!e && document.activeElement === e,
           커서: (e && typeof e.selectionStart === 'number') ? e.selectionStart : -1 };
}, sel);
async function typeIn(p, sel, text) {
  await p.click(sel);
  await p.keyboard.press('End');
  await p.keyboard.type(text);
}
async function blurAndSettle(p) {
  await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); document.body.click(); });
  await wait(p, 900);
}

/* ── 장면들 (역할 · 탭 · 칸 · 리스너 자리 · 새 값 · 반영 확인) ─────────────────────── */
const MEM2 = MEM.concat([{ id: 2, name: '나도윤', carId: 'car1', courseId: 'c1', days: D7, location: '인천 2', lat: 37.42, lon: 126.69, phone: '010-2222-2222' }]);
const SCENES = [
  { role: 'admin', name: '회원관리 · 검색 칸', open: "currentAdminTab='members';switchTab('admin')", sel: '#admin-search', text: '가',
    key: 'data/members', val: MEM2, applied: "loadMembers().length===2", keepAfter: true },
  { role: 'admin', name: '설정 · 업체명(저장 전)', open: "currentAdminTab='settings';switchTab('admin')", sel: '#org-name', text: ' 본점',
    key: 'data/org', val: Object.assign({}, ORGSET, { tel: '032-999-9999' }), applied: "(orgSettings.tel==='032-999-9999')",
    leave: "currentAdminTab='members';switchTab('admin')" },
  { role: 'admin', name: '차량관리 · 기사명(메모리 편집)', open: "currentAdminTab='cars';switchTab('admin')", sel: 'input[placeholder="기사명"]', text: '김기사',
    key: 'data/cars', val: CARS.concat([{ id: 'car3', name: '3호차' }]), mem: "(cars[0]&&cars[0].driver)||''",
    memWant: '김기사', applied: "loadCars().some(function(c){return c.id==='car3';})", save: 'saveCarsAndMembers()', saved: "(window.__srv['academy_acme']['data/cars']||[]).some(function(c){return c.driver==='김기사';})" },
  { role: 'admin', name: '알림장 · 내용 칸', open: "currentAdminTab='notice';switchTab('admin')", sel: '#notice-content', text: '내일 소풍',
    key: 'data/members', val: MEM2, applied: "loadMembers().length===2",
    leave: "currentAdminTab='members';switchTab('admin')" },
  { role: 'admin', name: '스케줄 · 새 코스 이름', open: "currentAdminTab='schedule';switchTab('admin')", sel: '#new-course-name', text: '오후반',
    key: 'data/courses', val: COURSES.concat([{ id: 'c2', name: 'B반', depart: '17:00', arrive: '17:40' }]), applied: "loadCourses().length===2",
    leave: "currentAdminTab='members';switchTab('admin')" },
  { role: 'admin', name: '거래명세서 · 품명(메모리 편집)', open: "currentAdminTab='invoice';switchTab('admin')", sel: 'input[placeholder="품명"]', text: '사과',
    key: 'data/members', val: MEM2, mem: "(invoiceItems[0]&&invoiceItems[0].name)||''", memWant: '사과', applied: "loadMembers().length===2",
    leave: "currentAdminTab='members';switchTab('admin')" },
  { role: 'admin', name: '세무 · 항목 이름', open: "taxTab='records';currentAdminTab='tax';switchTab('admin');if(!document.getElementById('tax-name'))taxToggleInput()", sel: '#tax-name', text: '주유',
    key: 'data/members', val: MEM2, applied: "loadMembers().length===2",
    leave: "currentAdminTab='members';switchTab('admin')" },
  { role: 'admin', name: '수납 · «회원» 검색', open: "currentAdminTab='payment';switchTab('admin')", sel: '#pay-member-search', text: '가',
    key: 'data/payments', val: { '1_2026_12': { paid: true } }, applied: "!!loadPayments()['1_2026_12']", keepAfter: true },
  { role: 'admin', name: '차량 기록 리스너 · 회원관리 검색', open: "currentAdminTab='members';switchTab('admin')", sel: '#admin-search', text: '하',
    key: 'carState/car1', val: Object.assign({}, EMPTY, { ride: { 1: { on: false } } }), applied: "JSON.stringify(loadRideState()).indexOf('false')>=0", keepAfter: true },
  { role: 'driver', name: '기사 «회원» 탭 · 검색 칸', open: "switchTab('member')", sel: '#search-input', text: '가',
    key: 'carData/car1', val: { members: MEM2, car: CARS[0], courses: COURSES }, applied: "loadMembers().length===2", keepAfter: true },
  { role: 'driver', name: '기사 차계부 창 · 금액 칸', open: "openDriverCarlog()", sel: '#dcl-amount', text: '50000',
    key: 'carState/car1', val: Object.assign({}, EMPTY, { ride: { 1: { on: false } } }),
    applied: "JSON.stringify(loadRideState()).indexOf('false')>=0",
    leave: "document.getElementById('dcarlog-modal').remove()" }
];

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');
  const table = [];

  for (const sc of SCENES) {
    console.log('\n■ [' + sc.role + '] ' + sc.name + ' — ' + sc.key);
    const row = { 자리: sc.role + ' · ' + sc.name, 리스너: sc.key };
    for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
      const p = await boot(b, file, sc.role);
      const nsn = await p.evaluate(() => window.__snaps.length);
      await p.evaluate(sc.open);
      await wait(p, 400);
      await typeIn(p, sc.sel, sc.text);
      const before = await st(p, sc.sel);
      const fired = await fire2(p, sc.key, sc.val);
      const after = await st(p, sc.sel);
      const mem = sc.mem ? await p.evaluate(sc.mem) : null;
      const kept = after.칸 && after.값 === before.값 && after.포커스 && after.커서 === before.커서;
      row[tag] = kept ? '남음' : ('지워짐(' + (after.칸 ? (after.값 === before.값 ? '' : '글자 ') + (after.포커스 ? '' : '포커스 ') + (after.커서 === before.커서 ? '' : '커서') : '칸 없음') + ')');
      if (sc.mem) row[tag] += ' · 메모리 ' + (mem === sc.memWant ? '남음' : '덮임');
      if (tag === '후') {
        say(nsn > 0 && fired > 0, ('리스너가 붙었고 불렸다(' + nsn + '개 · 이번 ' + fired + ')').padEnd(46));
        say(kept, ('★ 두 번 다시 그려도 칸·글자·포커스·커서 그대로').padEnd(46) + JSON.stringify(after));
        if (sc.mem) say(mem === sc.memWant, ('★ 저장 전 메모리 편집값 그대로').padEnd(46) + mem);
        /* 끝나면 반영 */
        if (sc.save) {
          await p.evaluate(sc.save);
          await wait(p, 1200);
          say(await p.evaluate(sc.saved), ('「저장」 → 편집값이 서버로').padEnd(46));
          say(await p.evaluate(sc.applied), ('  그 뒤 밀린 새 자료도 반영(3호차)').padEnd(46));
        } else if (sc.leave) {
          await blurAndSettle(p);
          const still = await st(p, sc.sel);
          say(still.값 === before.값, ('포커스만 빼면 저장 전 글자는 지킨다').padEnd(46) + still.값);
          await p.evaluate(sc.leave);
          await blurAndSettle(p);                 /* 실제로는 탭·닫기 단추를 누른다(누름이 반영을 부른다) */
          say(await p.evaluate(sc.applied), ('탭을 옮기면 밀린 새 자료가 반영된다').padEnd(46));
        } else {
          await blurAndSettle(p);
          say(await p.evaluate(sc.applied), ('포커스를 빼면 밀린 새 자료가 반영된다').padEnd(46));
          if (sc.keepAfter) {
            const s2 = await st(p, sc.sel);
            say(s2.값 === before.값, ('  반영 뒤에도 검색 글자 그대로').padEnd(46) + s2.값);
          }
        }
        say(p.__errs.length === 0, ('오류 0').padEnd(46) + (p.__errs[0] || ''));
      }
      await p.close();
    }
    table.push(row);
  }

  console.log('\n■ 스크롤 — 리스너가 다시 그려도 제자리(입력 중 아님)');
  for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
    const p = await boot(b, file, 'admin');
    const many = [];
    for (let i = 1; i <= 60; i++) many.push({ id: i, name: '회원' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천', lat: 37.4, lon: 126.6, phone: '010-0000-' + String(1000 + i) });
    await p.evaluate((many) => { localStorage.setItem('tkd_members', JSON.stringify(many)); members = many; currentAdminTab = 'members'; switchTab('admin'); }, many);
    await wait(p, 400);
    const sc0 = await p.evaluate(() => {
      const cands = ['admin-screen', 'admin-content', 'member-screen', 'app-content'];
      for (const id of cands) { const e = document.getElementById(id); if (e && e.scrollHeight > e.clientHeight + 50) { e.scrollTop = 600; return { id, top: e.scrollTop }; } }
      window.scrollTo(0, 600); return { id: 'window', top: window.scrollY };
    });
    await p.evaluate((many) => window.__fire('data/members', many.concat([{ id: 99, name: '새회원', carId: 'car1', days: ['월'] }])), many);
    await wait(p, 500);
    const sc1 = await p.evaluate((id) => id === 'window' ? window.scrollY : document.getElementById(id).scrollTop, sc0.id);
    console.log('    [' + tag + '] ' + sc0.id + ' ' + sc0.top + ' → ' + sc1);
    if (tag === '후') say(Math.abs(sc1 - sc0.top) <= 2, ('★ 스크롤 제자리 (' + sc0.id + ')').padEnd(46) + sc0.top + '→' + sc1);
    table.push({ 자리: 'admin · 회원관리 목록 스크롤', 리스너: 'data/members', [tag]: Math.abs(sc1 - sc0.top) <= 2 ? '제자리' : (sc0.top + '→' + sc1) });
    await p.close();
  }

  await b.close();
  console.log('\n■ 전수 표(재현)');
  table.forEach((r) => console.log('    ' + JSON.stringify(r)));
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

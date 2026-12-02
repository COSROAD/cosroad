/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드81-A(v340) 실제 크롬 — 시연 검수 결함 둘
   ① 코스 단추 틀 — **새 잣대**(틀 전체 · `elementFromPoint`):
      「눌리지 않음」 = 화면의 누를 것(단추·칸·링크·onclick)을 눌렀는데 코스 틀이 받는 자리 ·
      「글자 가림」 = 글자 조각 상자가 단추·(보이는)이름표와 겹치고 그 자리에서 실제로 보이는 글자
      업종 넷 × 관리자·기사 × 모든 탭 × 390·360 × 스크롤 맨 위·맨 아래 — 고치기 전(892de11) 재현 → 고친 뒤 0
      + 짧게 누름 = 챗 · 길게 끌기 저장 · 입력 중 빼꼼 · 이름표 세 번·6초
   ② 빈 칸 「undefined」 — 업종 넷 × 탭·«회원» 추가·수정·직원·각 창: 빈 자료 · 옛 "undefined" 글자 저장값 →
      칸·글자에 undefined/null/NaN 0 · 저장 값 빈 값(«회원» 메모 · 업체 설정) · 고치기 전 재현
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(340);
const APP = THIS_REF ? path.join(__dirname, 'pin_run81a.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '892de11';     /* v339 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index81a.html');
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];
const QUICK = !!process.env.COS_QUICK;

function seed(biz, over) {
  const MEM = [];
  for (let i = 1; i <= 14; i++) MEM.push({ id: i, name: '회원' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111' + String(1000 + i) });
  const CARS = [{ id: 'car1', name: '1호차', driver: '', phone: '01099998888', plate: '' }, { id: 'car2', name: '2호차', driver: '', phone: '', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  /* ★ 81-A: 빈 자료·옛 글자 — «회원»·차량을 갈아 끼우고 업체 설정은 이름·업종만 남긴 뒤 덮는다 */
  if (over) { MEM.length = 0; MEM.push(over.member); CARS.length = 0; CARS.push(over.car);
    Object.keys(ORGSET).forEach((k) => { if (k !== 'bizType' && k !== 'name') delete ORGSET[k]; }); Object.assign(ORGSET, over.org); }
  const EMPTY = { ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {} };
  return `(function(){
  var EMPTY=${JSON.stringify(EMPTY)};
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [{ id:'st1', name:'직원1', phone:'01055556666' }], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'carState/car1': EMPTY,
    'carData/car1': { members: ${JSON.stringify(MEM)}, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
  window.__snaps=[]; window._db={}; window._fbReady=true;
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
    onSnapshot:function(ref, cb){ window.__snaps.push({ org:ref.org, key:ref.key, col:!!ref.col, cb:cb }); return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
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

async function boot(b, file, biz, role, vp, keepStore, over) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, over));
  if (keepStore) await p.addInitScript((st) => { Object.keys(st).forEach((k) => { try { localStorage.setItem(k, st[k]); } catch (e) {} }); }, keepStore);
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ role, ORG, biz }) => {
    window.showToast = function () {};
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
    await new Promise((r) => setTimeout(r, 500));
  }, { role, ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
/* ★ 새 잣대 — 틀 전체 · elementFromPoint */
const measure = (p) => p.evaluate(() => {
  const w = document.getElementById('helper-fab-wrap');
  if (!w || w.style.display === 'none') return { fab: false };
  const btn = document.getElementById('helper-fab');
  const lb = document.getElementById('helper-fab-label');
  const VW = window.innerWidth, VH = window.innerHeight;
  const clip = (r) => ({ l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(VW, r.right), b: Math.min(VH, r.bottom) });
  const parts = [clip(btn.getBoundingClientRect())];
  if (lb && lb.style.display !== 'none' && getComputedStyle(lb).visibility !== 'hidden' && lb.offsetWidth) parts.push(clip(lb.getBoundingClientRect()));
  const live = parts.filter((r) => r.r - r.l >= 1 && r.b - r.t >= 1);
  const ov = (a, b) => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
  const big = (o) => o.r - o.l >= 2 && o.b - o.t >= 2;
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + ':' + String(e.textContent || e.placeholder || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  /* 1) 눌리지 않음 — 틀 사각형(둘레 포함 · 고치기 전 틀은 그 전체가 눌림을 먹었다)과 겹치는 누를 것을 실제로 눌러 본다 */
  const wr = clip(w.getBoundingClientRect());
  const blocked = [];
  document.querySelectorAll('button,a[href],input,select,textarea,label,[onclick],[role="button"]').forEach((el) => {
    if (w.contains(el) || blocked.length > 6) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const o = ov(clip(r), wr);
    if (!big(o)) return;
    let got = false;
    [0.15, 0.5, 0.85].forEach((fx) => [0.15, 0.5, 0.85].forEach((fy) => {
      if (got) return;
      const x = o.l + (o.r - o.l) * fx, y = o.t + (o.b - o.t) * fy;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !w.contains(hit)) return;
      /* 그 자리에 정말 그 요소가 있나(다른 덮개 밑이 아니라) — 코스를 빼고 다시 본다 */
      const pe0 = w.style.pointerEvents, pb = btn.style.pointerEvents;
      w.style.pointerEvents = 'none'; btn.style.pointerEvents = 'none';
      const under = document.elementFromPoint(x, y);
      w.style.pointerEvents = pe0; btn.style.pointerEvents = pb;
      if (under && (under === el || el.contains(under))) got = true;
    }));
    if (got) blocked.push(name(el));
  });
  /* 2) 글자 가림 — 단추·(보이는)이름표와 겹치는 글자 조각 · 그 자리에서 실제로 보이는 글자만 */
  const covered = [];
  const pe0 = w.style.pointerEvents, pb = btn.style.pointerEvents;
  w.style.pointerEvents = 'none'; btn.style.pointerEvents = 'none';
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let tn;
  while ((tn = tw.nextNode()) && covered.length < 6) {
    if (!String(tn.nodeValue || '').trim()) continue;
    const pe = tn.parentElement;
    if (!pe || w.contains(pe) || pe.closest('script,style,#helper-fab-quip')) continue;
    const rg = document.createRange(); rg.selectNodeContents(tn);
    const rs = rg.getClientRects();
    let hitT = false;
    for (let i = 0; i < rs.length && !hitT; i++) {
      const tr = { l: rs[i].left, t: rs[i].top, r: rs[i].right, b: rs[i].bottom };
      live.forEach((P) => {
        if (hitT) return;
        const o = ov(tr, P);
        if (!big(o)) return;
        const el = document.elementFromPoint((o.l + o.r) / 2, (o.t + o.b) / 2);
        if (el && (el === pe || pe.contains(el) || el.contains(pe))) hitT = true;
      });
    }
    if (hitT) covered.push((pe.id ? '#' + pe.id : pe.tagName.toLowerCase()) + ':' + String(tn.nodeValue).trim().slice(0, 14));
  }
  w.style.pointerEvents = pe0; btn.style.pointerEvents = pb;
  return { fab: true, blocked, covered };
});
const scrollAll = (p, where) => p.evaluate((where) => {
  ['admin-screen', 'admin-content', 'member-screen', 'drive-screen', 'app-content'].forEach((id) => {
    const e = document.getElementById(id); if (!e) return;
    e.scrollTop = where === 'bottom' ? e.scrollHeight : 0;
  });
  window.scrollTo(0, where === 'bottom' ? document.body.scrollHeight : 0);
}, where);

/* ② 빈 칸 — 칸 값·보이는 글자에 undefined/null/NaN */
const SCAN = () => {
  const bad = [];
  const RE = /(^|[^A-Za-z])(undefined|null|NaN)([^A-Za-z]|$)/;
  document.querySelectorAll('input,textarea,select').forEach((e) => {
    if (e.type === 'hidden' || e.type === 'file') return;
    const v = String(e.value || '');
    if (RE.test(v)) bad.push('[칸] #' + (e.id || e.placeholder || e.tagName) + ' = ' + v.slice(0, 30));
  });
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = w.nextNode())) {
    const s = t.nodeValue || '';
    if (!RE.test(s)) continue;
    const pe = t.parentElement;
    if (!pe || pe.closest('script,style') || !(pe.offsetWidth || pe.offsetHeight)) continue;
    bad.push('[글] ' + (pe.id ? '#' + pe.id : pe.tagName) + ' : ' + s.trim().slice(0, 40));
  }
  return bad;
};

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 코스 단추 틀 — 전수 ═══ */
  console.log('\n① 코스 단추 틀 전수 (업종 넷 × 역할 둘 × 탭 × 폰 둘 × 스크롤 위·아래 · 새 잣대)');
  const VPS = QUICK ? [{ width: 390, height: 844 }] : [{ width: 390, height: 844 }, { width: 360, height: 640 }];
  const BIZ = ['academy', 'public', 'logistics', 'delivery'];
  const census = { 전: { rows: 0, blk: 0, txt: 0, list: [] }, 후: { rows: 0, blk: 0, txt: 0, list: [] } };
  for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
    for (const biz of BIZ) {
      for (const vp of VPS) {
        for (const role of ['admin', 'driver']) {
          const p = await boot(b, file, biz, role, vp);
          const tabs = role === 'driver' ? [['drive', null], ['member', null]]
            : [['drive', null], ['member', null]].concat((await p.evaluate(() => getOrderedAdminTabs().map((t) => t.id || t))).map((t) => ['admin', t]));
          for (const [tab, at] of tabs) {
            await p.evaluate(({ tab, at }) => { if (at) currentAdminTab = at; switchTab(tab); }, { tab, at });
            await wait(p, 450);
            for (const where of ['top', 'bottom']) {
              await scrollAll(p, where);
              await wait(p, 450);
              const c = await measure(p);
              if (!c.fab) continue;
              census[tag].rows++;
              if (c.blocked.length) census[tag].blk++;
              if (c.covered.length) census[tag].txt++;
              if (c.blocked.length || c.covered.length) census[tag].list.push(biz + '·' + role + '·' + (at || tab) + '·' + vp.width + '·' + where + ' → ' + (c.blocked.length ? '안 눌림 ' + c.blocked.join(' / ') : '') + (c.covered.length ? ' 글자 ' + c.covered.join(' / ') : ''));
            }
          }
          await p.__ctx.close();
        }
      }
    }
    console.log('    [' + tag + '] 잰 자리 ' + census[tag].rows + ' · 눌리지 않음 ' + census[tag].blk + ' · 글자 가림 ' + census[tag].txt);
    census[tag].list.slice(0, tag === '전' ? 40 : 20).forEach((x) => console.log('       ' + x));
  }
  say(census['전'].blk > 0, ('(대조) 892de11 은 눌리지 않는 자리가 있다').padEnd(46) + census['전'].blk);
  say(census['후'].rows > 0 && census['후'].blk === 0, ('★ 고친 뒤 「눌리지 않음」 0 (' + census['후'].rows + '자리)').padEnd(46) + census['후'].blk);
  say(census['후'].rows > 0 && census['후'].txt === 0, ('★ 고친 뒤 「글자 가림」 0 (' + census['후'].rows + '자리)').padEnd(46) + census['후'].txt);

  /* 틀·단추·이름표 */
  {
    const p = await boot(b, APP, 'academy', 'admin');
    const r = await p.evaluate(() => {
      const w = document.getElementById('helper-fab-wrap'), bt = document.getElementById('helper-fab');
      return { wrap: getComputedStyle(w).pointerEvents, btn: getComputedStyle(bt).pointerEvents, label: !!document.getElementById('helper-fab-label'), n: localStorage.getItem('cosroad_helper_label_n') };
    });
    say(r.wrap === 'none' && r.btn === 'auto', ('틀은 눌림 통과 · 단추만 받는다').padEnd(46) + JSON.stringify(r));
    say(r.label && r.n === '1', ('이름표 — 첫 번째로 보임 · 센 수 1').padEnd(46));
    await wait(p, 6300);
    const gone = await p.evaluate(() => { const l = document.getElementById('helper-fab-label'); return !l || l.style.display === 'none'; });
    say(gone, ('  6초 뒤 접힌다').padEnd(46) + gone);
    const store = await p.evaluate(() => ({ cosroad_helper_label_n: '3' }));
    await p.__ctx.close();
    const p2 = await boot(b, APP, 'academy', 'admin', null, store);
    say(await p2.evaluate(() => !document.getElementById('helper-fab-label')), ('  세 번 보인 기기에서는 더 안 나온다').padEnd(46));
    await p2.__ctx.close();
  }
  /* 입력 중 빼꼼 · 짧게 누름 = 챗 · 길게 끌기 저장 */
  {
    const p = await boot(b, APP, 'academy', 'admin');
    await p.evaluate(() => { currentAdminTab = 'members'; switchTab('admin'); });
    await wait(p, 500);
    await p.click('#admin-search');
    await wait(p, 500);
    say(await p.evaluate(() => _fab.peek === true), ('입력 칸에 포커스 → 빼꼼').padEnd(46));
    await p.evaluate(() => document.activeElement.blur());
    await wait(p, 600);
    await p.click('#helper-fab');
    await wait(p, 300);
    say(await p.evaluate(() => !!document.getElementById('helper-modal')), ('짧게 누르면 챗이 열린다').padEnd(46));
    await p.evaluate(() => { const m = document.getElementById('helper-modal'); if (m) m.remove(); });
    await wait(p, 600);   /* 챗을 열면 이름표가 사라져 틀이 줄고 단추가 제자리를 다시 잡는다 — 자리가 선 뒤에 잡는다 */
    const r = await p.evaluate(() => { const e = document.getElementById('helper-fab').getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 }; });
    await p.mouse.move(r.x, r.y); await p.mouse.down();
    await wait(p, 600);
    await p.mouse.move(r.x - 120, r.y - 100, { steps: 5 }); await p.mouse.move(40, 300, { steps: 5 });
    await p.mouse.up();
    await wait(p, 600);
    const pos = await p.evaluate(() => localStorage.getItem('tkd_fab_pos'));
    say(/"side":"left"/.test(pos || ''), ('길게 눌러 끌면 왼쪽에 붙고 기기에 저장').padEnd(46) + pos);
    say(await p.evaluate(() => !document.getElementById('helper-modal')), ('  끈 뒤에는 챗이 안 열린다').padEnd(46));
    await p.__ctx.close();
  }

  /* ═══ ② 빈 칸 「undefined」 ═══ */
  console.log('\n② 빈 칸 「undefined」 — 업종 넷 × 탭·창 · 빈 자료 / 옛 "undefined" 글자');
  const OPEN = async (p) => p.evaluate(async (SCANs) => {
    const scan = eval('(' + SCANs + ')');
    const res = [];
    const go = async (nm, fn) => { try { await fn(); } catch (e) { res.push(nm + ' ERR ' + String(e).slice(0, 60)); return; } await new Promise((r) => setTimeout(r, 200)); scan().forEach((x) => res.push(nm + ' ' + x)); };
    for (const t of getOrderedAdminTabs().map((x) => x.id || x)) await go('탭:' + t, () => { currentAdminTab = t; switchTab('admin'); });
    await go('운행', () => switchTab('drive'));
    await go('회원', () => switchTab('member'));
    switchTab('admin');
    await go('추가 창', () => openAddModal());
    document.querySelectorAll('.modal-overlay.show').forEach((m) => m.classList.remove('show'));
    await go('수정 창', () => openEditModal(1));
    document.querySelectorAll('.modal-overlay.show').forEach((m) => m.classList.remove('show'));
    await go('직원 수정', () => openStaffEdit('st1')); try { closeStaffEdit(); } catch (e) {}
    await go('직원 추가', () => openStaffEdit()); try { closeStaffEdit(); } catch (e) {}
    return res;
  }, SCAN.toString());
  const sparse = { member: { id: 1, name: '가', carId: 'car1', courseId: 'c1', days: ['월'] }, org: {}, car: { id: 'car1', name: '1호차' }, staff: { id: 'st1', name: '직원1' } };
  /* 저장 시험용 — 위치가 있어야 «회원» 저장이 끝까지 간다(위치 없으면 「📍 검색」 안내로 멈춘다) · 메모만 없다 */
  const saveD = { member: { id: 1, name: '가', carId: 'car1', courseId: 'c1', days: ['월'], location: '인천 1', lat: 37.4, lon: 126.6 }, org: {}, car: { id: 'car1', name: '1호차' }, staff: { id: 'st1', name: '직원1' } };
  const oldStr = { member: { id: 1, name: '가', carId: 'car1', courseId: 'c1', days: ['월'], note: 'undefined', location: 'null' }, org: { icon: 'undefined', destName: 'undefined' }, car: { id: 'car1', name: '1호차' }, staff: { id: 'st1', name: '직원1' } };
  for (const [label, D] of [['빈 자료', sparse], ['옛 "undefined" 글자', oldStr]]) {
    const cnt = { 전: 0, 후: 0 }, ex = { 전: [], 후: [] };
    for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
      for (const biz of BIZ) {
        const p = await boot(b, file, biz, 'admin', null, null, D);
        const r = await OPEN(p);
        cnt[tag] += r.length; ex[tag] = ex[tag].concat(r.map((x) => biz + ' ' + x));
        await p.__ctx.close();
      }
    }
    console.log('    [' + label + '] 전 ' + cnt['전'] + '건 · 후 ' + cnt['후'] + '건');
    [...new Set(ex['전'].map((x) => x.replace(/^\w+ /, '')))].slice(0, 8).forEach((x) => console.log('       전: ' + x));
    ex['후'].slice(0, 8).forEach((x) => console.log('       후: ' + x));
    say(cnt['전'] > 0, ('(대조) 892de11 — ' + label + ' 에서 「undefined」 보임').padEnd(46) + cnt['전']);
    say(cnt['후'] === 0, ('★ ' + label + ' — 칸·글자 0 (업종 넷 · 탭·창 전부)').padEnd(46) + cnt['후']);
  }
  /* 저장 값 — 메모 없는 «회원» 을 열고 그대로 저장 · 업체 설정 그대로 저장 */
  for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
    const out = [];
    for (const biz of BIZ) {
      const p = await boot(b, file, biz, 'admin', null, null, saveD);
      const r = await p.evaluate(async () => {
        window.driverAcctApi = async () => ({ ok: true });
        openEditModal(1);
        await saveMember();
        await new Promise((x) => setTimeout(x, 300));
        const m = loadMembers().find((x) => x.id === 1) || {};
        currentAdminTab = 'settings'; switchTab('admin');
        await new Promise((x) => setTimeout(x, 300));
        saveOrgInfo();
        const o = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^tkd_org__/.test(k)) || 'tkd_org') || '{}');
        return { saved: !!m.updatedAt || m.note !== undefined, note: m.note, loc: m.location, icon: o.icon, dest: o.destName, head: document.getElementById('org-icon').textContent };
      });
      out.push(biz + ':' + JSON.stringify(r));
    }
    const any = out.some((x) => /undefined|null/.test(x.replace(/^[a-z]+:/, '')));
    if (tag === '전') say(any && out.every((x) => /"note":"undefined"/.test(x)), ('(대조) 892de11 — 그대로 저장하면 메모에 "undefined" 글자가 저장된다').padEnd(46) + out[0]);
    else {
      say(!any && out.every((x) => /"note":""/.test(x)), ('★ 그대로 저장 → 메모 빈 값 · 아이콘 기본 🚐 · 도착지 빈 값 (업종 넷)').padEnd(46) + out.join(' | ').slice(0, 160));
      say(out.every((x) => /"icon":"🚐"/.test(x) && /"head":"🚐"/.test(x)), ('  머리줄 아이콘도 🚐').padEnd(46));
    }
  }
  /* 한 벌 — vs() */
  {
    const p = await boot(b, APP, 'academy', 'admin');
    const r = await p.evaluate(() => [vs(undefined), vs(null), vs(NaN), vs('undefined'), vs('null'), vs('NaN'), vs(0), vs('0'), vs('메모'), vs(false), escapeMasterHtml(undefined), fmtPhone('undefined'), fullLoc({ location: 'null' })].map((x) => JSON.stringify(x)).join(','));
    say(r === '"","","","","","","0","0","메모","false","","",""', ('vs() 한 벌 — 없는 값·옛 글자만 비운다(0·false 는 그대로)').padEnd(46) + r);
    say(p.__errs.length === 0, ('페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n■ 틀 전수 요약: 전 눌리지 않음 ' + census['전'].blk + ' · 글자 ' + census['전'].txt + ' / ' + census['전'].rows + ' · 후 ' + census['후'].blk + ' · ' + census['후'].txt + ' / ' + census['후'].rows);
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

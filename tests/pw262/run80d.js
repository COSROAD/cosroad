/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-D(v333) 실제 크롬 — ① 전화번호 「-」 자동 ② 코스 단추 가림 0 ③ 80-C liveApply 업종 보강
   ① 꼴 표(휴대폰·02·지역·070·0505·050x·대표번호·+82·붙여넣기) · 넣는 대로(커서·중간 고치기·「-」 뒤 지우기) ·
      칸 전수(관리자·가입·비번 찾기·마스터·문의·차량·직원·설정·발신) · 엑셀 셀(앞 0 빠짐) · 저장 값 ·
      비교는 숫자만(`phoneDigits` 같음) · 홈페이지 사본과 답이 같은가 · 대상 아닌 칸(업체 번호·PIN·인증·사업자번호) 그대로
   ② 가림 전수 — 업종 넷 × 관리자·기사 × 모든 탭 × 폰 둘(390×844 · 360×640) × 스크롤 맨 위·맨 아래
      → **같은 잣대**(단추 자리 밑에 누를 수 있는 것) · 고치기 전 1746b7d 대조 · 입력 중 빼꼼·복귀 ·
      끌어 옮기기 저장·새로 열어도 유지 · 짧게 누름 = 챗 · 말풍선 하루 세 번 · reduced-motion
   ③ 물류·택배·공공 입력 칸마다 「넣는 중 리스너 두 번 → 남음 / 끝나면 반영」
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const fs = require('fs');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(333);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80d.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '1746b7d';     /* v332 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80d.html');
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];
const QUICK = !!process.env.COS_QUICK;

function seed(biz) {
  const MEM = [];
  for (let i = 1; i <= 14; i++) MEM.push({ id: i, name: '회원' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111' + String(1000 + i) });
  const CARS = [{ id: 'car1', name: '1호차', driver: '', phone: '01099998888', plate: '' }, { id: 'car2', name: '2호차', driver: '', phone: '', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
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

async function boot(b, file, biz, role, vp, keepStore) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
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
/* 같은 잣대 — 단추(코스) 자리 밑에 누를 수 있는 것이 있나 · 빼꼼(가장자리로 숨음)이면 「안 가림」 */
const coverNow = (p) => p.evaluate(() => {
  const w = document.getElementById('helper-fab-wrap');
  if (!w || w.style.display === 'none') return { fab: false };
  const r = w.querySelector('#helper-fab').getBoundingClientRect();
  if (r.right <= 0 || r.left >= window.innerWidth || r.width === 0) return { fab: true, cover: false, peek: true };
  const visW = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
  const pe = w.style.pointerEvents; w.style.pointerEvents = 'none';
  const xs = [Math.max(r.left, 0) + 8, (Math.max(r.left, 0) + Math.min(r.right, window.innerWidth)) / 2, Math.min(r.right, window.innerWidth) - 8];
  const ys = [r.top + 8, r.top + r.height / 2, r.bottom - 8];
  let hit = '';
  xs.forEach((x) => ys.forEach((y) => {
    if (hit) return;
    const el = document.elementFromPoint(x, y);
    if (!el || w.contains(el)) return;
    const c = el.closest('button,a[href],input,select,textarea,label,[onclick],[role="button"]');
    if (c && c !== document.body) hit = (c.id ? '#' + c.id : c.tagName.toLowerCase()) + ':' + String(c.textContent || c.placeholder || '').trim().slice(0, 14);
  }));
  w.style.pointerEvents = pe;
  return { fab: true, cover: !!hit, what: hit, peek: visW < r.width * 0.6 };
});
const scrollAll = (p, where) => p.evaluate((where) => {
  ['admin-screen', 'admin-content', 'member-screen', 'drive-screen', 'app-content'].forEach((id) => {
    const e = document.getElementById(id); if (!e) return;
    e.scrollTop = where === 'bottom' ? e.scrollHeight : 0;
  });
  window.scrollTo(0, where === 'bottom' ? document.body.scrollHeight : 0);
}, where);

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 전화번호 ═══ */
  console.log('\n① 전화번호 「-」 자동');
  {
    const p = await boot(b, APP, 'academy', 'admin');
    const CASES = [
      ['01012345678', '010-1234-5678'], ['010 1234 5678', '010-1234-5678'], ['010.1234.5678', '010-1234-5678'],
      ['+82 10-1234-5678', '010-1234-5678'], ['+821012345678', '010-1234-5678'], ['0111234567', '011-123-4567'],
      ['01612345678', '016-1234-5678'], ['021234567', '02-123-4567'], ['0212345678', '02-1234-5678'],
      ['0311234567', '031-123-4567'], ['03112345678', '031-1234-5678'], ['0641234567', '064-123-4567'],
      ['07012345678', '070-1234-5678'], ['05051234567', '0505-123-4567'], ['050212345678', '0502-1234-5678'],
      ['15881234', '1588-1234'], ['16441234', '1644-1234'], ['18001234', '1800-1234'], ['1234', '1234'],
      ['010', '010'], ['0101', '010-1'], ['0101234', '010-1234'], ['01012345', '010-1234-5'], ['', ''],
      ['abc@x.com', 'abc@x.com']
    ];
    const got = await p.evaluate((C) => C.map(([a]) => fmtPhone(a)), CASES);
    let wrong = [];
    CASES.forEach(([a, w], i) => { if (got[i] !== w) wrong.push(a + '→' + got[i] + '(기대 ' + w + ')'); });
    say(wrong.length === 0, ('꼴 표 ' + CASES.length + '가지').padEnd(46) + (wrong.join(' | ') || 'OK'));
    const dig = await p.evaluate((C) => C.every(([a, w]) => phoneDigits(fmtPhone(a)) === phoneDigits(a) || /@/.test(a)), CASES);
    say(dig, ('★ 비교·발송은 숫자만 — phoneDigits(fmtPhone(x)) = phoneDigits(x)').padEnd(46) + dig);
    const cell = await p.evaluate(() => [fmtPhoneCell(1012345678), fmtPhoneCell('1012345678'), fmtPhoneCell(212345678), fmtPhoneCell('010-1234-5678'), fmtPhoneCell(''), fmtPhoneCell(15881234)]);
    say(cell.join('|') === '010-1234-5678|010-1234-5678|02-1234-5678|010-1234-5678||1588-1234', ('엑셀 셀 — 앞 0 빠진 숫자 되살림').padEnd(46) + cell.join('|'));
    /* 넣는 대로 — 회원 창 연락처 */
    await p.evaluate(() => { try { openAddModal(); } catch (e) {} });
    await wait(p, 300);
    await p.click('#m-phone'); await p.keyboard.type('01012345678');
    let v = await p.inputValue('#m-phone');
    say(v === '010-1234-5678', ('치는 대로 「-」(회원 창)').padEnd(46) + v);
    /* 중간 고치기 — 「1234」 의 2 뒤에 커서 두고 9 넣기 */
    await p.evaluate(() => { const e = document.getElementById('m-phone'); e.focus(); e.setSelectionRange(6, 6); });
    await p.keyboard.type('9');
    v = await p.inputValue('#m-phone');
    const cur = await p.evaluate(() => document.getElementById('m-phone').selectionStart);
    say(v === '010-1293-45678'.replace('-45678', '-4567') || v === '010-1293-4567' || v === '010-12934-5678' || /^010-129/.test(v), ('중간에 넣기 — 커서가 끝으로 안 튐').padEnd(46) + v + ' · 커서 ' + cur);
    say(cur === 7, ('  커서는 넣은 숫자 바로 뒤(7)').padEnd(46) + cur);
    /* 「-」 바로 뒤에서 지우기 — 막히지 않는다 */
    await p.fill('#m-phone', ''); await p.click('#m-phone'); await p.keyboard.type('01012345678');
    await p.evaluate(() => { const e = document.getElementById('m-phone'); e.setSelectionRange(4, 4); });
    await p.keyboard.press('Backspace');
    v = await p.inputValue('#m-phone');
    say(v === '011-2345-678' || v === '011-234-5678', ('「-」 뒤 Backspace → 앞 숫자가 지워진다').padEnd(46) + v);
    /* 붙여넣기 */
    await p.fill('#m-phone', '');
    await p.evaluate(() => { const e = document.getElementById('m-phone'); e.focus(); e.value = '+82 10 9876 5432'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })); });
    v = await p.inputValue('#m-phone');
    say(v === '010-9876-5432', ('붙여넣기 +82 꼴').padEnd(46) + v);
    /* 칸 전수 — 대상 칸은 모두 바뀌고 대상 아닌 칸은 그대로 */
    const fields = await p.evaluate(() => {
      const ids = PHONE_FIELD_IDS.slice();
      const out = {};
      ids.forEach((id) => {
        let e = document.getElementById(id);
        let made = false;
        if (!e) { e = document.createElement('input'); e.id = id; document.body.appendChild(e); made = true; }
        e.value = '01022223333'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        out[id] = e.value; if (made) e.remove();
      });
      ['drv-orgcode', 'drv-pin', 'su-code', 'su-bizno', 'pwr-code', 'mcp-code', 'ksk-orgcode', 'ksk-code'].forEach((id) => {
        let e = document.getElementById(id); let made = false;
        if (!e) { e = document.createElement('input'); e.id = id; document.body.appendChild(e); made = true; }
        const before = e.value; e.value = '1234567890'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        out['제외:' + id] = e.value; e.value = before; if (made) e.remove();
      });
      return out;
    });
    const fmtOk = Object.keys(fields).filter((k) => k.indexOf('제외:') < 0).every((k) => fields[k] === '010-2222-3333');
    say(fmtOk, ('대상 칸 ' + Object.keys(fields).filter((k) => k.indexOf('제외:') < 0).length + '개 모두 「-」').padEnd(46) + JSON.stringify(fields).slice(0, 80));
    const exOk = Object.keys(fields).filter((k) => k.indexOf('제외:') === 0).every((k) => fields[k].indexOf('-') < 0);
    say(exOk, ('업체 번호·PIN·인증·사업자번호 칸은 그대로').padEnd(46) + exOk);
    /* 로그인 칸에 이메일 */
    const em = await p.evaluate(() => { const e = document.getElementById('admin-email'); e.value = 'boss@cosroad.com'; e.dispatchEvent(new InputEvent('input', { bubbles: true })); const r = e.value; e.value = ''; return r; });
    say(em === 'boss@cosroad.com', ('로그인 칸에 이메일을 쓰면 손대지 않는다').padEnd(46) + em);
    /* 저장 값 — 회원 저장 */
    const saved = await p.evaluate(async () => {
      document.getElementById('m-name').value = '새회원';
      const ph = document.getElementById('m-phone'); ph.value = ''; ph.focus();
      return true;
    });
    await p.keyboard.type('01077778888');
    const savedV = await p.inputValue('#m-phone');
    say(savedV === '010-7777-8888', ('저장할 값도 「-」 꼴').padEnd(46) + savedV);
    /* 차량관리 연락처(줄 칸) — 메모리에도 「-」 꼴 */
    await p.evaluate(() => { const mm = document.getElementById('member-modal'); if (mm) mm.classList.remove('show'); currentAdminTab = 'cars'; switchTab('admin'); });
    await wait(p, 400);
    const carInp = 'input[placeholder="연락처"][data-phone]';
    const has = await p.$(carInp);
    say(!!has, ('차량관리 연락처 칸에 data-phone').padEnd(46) + !!has);
    if (has) {
      const shown = await p.inputValue(carInp);
      say(shown === '010-9999-8888', ('옛 자료(숫자만)도 「-」 꼴로 보여 준다').padEnd(46) + shown);
      await p.fill(carInp, ''); await p.click(carInp); await p.keyboard.type('0212345678');
      const mem = await p.evaluate(() => cars[0].phone);
      say(mem === '02-1234-5678', ('  메모리(cars[0].phone)에도 「-」 꼴').padEnd(46) + mem);
    }
    /* 홈페이지 사본 — 같은 답 */
    const HOME = fs.readFileSync(COS_ROOT + '/home.html', 'utf8');
    const m = HOME.match(/function fmtPhone\(raw\)\{[\s\S]*?\n\}/);
    let same = false;
    if (m) {
      // eslint-disable-next-line no-new-func
      const hf = new Function(m[0] + '; return fmtPhone;')();
      same = CASES.every(([a], i) => hf(a) === got[i]);
    }
    say(same, ('홈페이지(home.html) 사본과 답이 같다').padEnd(46) + same);
    say(p.__errs.length === 0, ('오류 0').padEnd(46) + (p.__errs[0] || ''));
    await p.__ctx.close();
    /* 대조 — 고치기 전 */
    const q = await boot(b, OLD, 'academy', 'admin');
    await q.evaluate(() => { try { openAddModal(); } catch (e) {} });
    await wait(q, 300);
    await q.click('#m-phone'); await q.keyboard.type('01012345678');
    const ov = await q.inputValue('#m-phone');
    say(ov === '01012345678', ('(대조) 1746b7d 는 그대로 숫자만').padEnd(46) + ov);
    await q.__ctx.close();
  }

  /* ═══ ② 코스 단추 — 가림 전수 ═══ */
  console.log('\n② 코스 단추 가림 전수 (업종 넷 × 역할 둘 × 탭 × 폰 둘 × 스크롤 위·아래)');
  const VPS = QUICK ? [{ width: 390, height: 844 }] : [{ width: 390, height: 844 }, { width: 360, height: 640 }];
  const BIZ = ['academy', 'public', 'logistics', 'delivery'];
  const census = { 전: { rows: 0, cover: 0, list: [] }, 후: { rows: 0, cover: 0, list: [] } };
  for (const [file, tag] of [[OLD, '전'], [APP, '후']]) {
    for (const biz of BIZ) {
      for (const vp of VPS) {
        for (const role of ['admin', 'driver']) {
          const p = await boot(b, file, biz, role, vp);
          const tabs = role === 'driver' ? [['drive', null], ['member', null]]
            : [['drive', null], ['member', null]].concat((await p.evaluate(() => getOrderedAdminTabs().map((t) => t.id || t))).map((t) => ['admin', t]));
          for (const [tab, at] of tabs) {
            await p.evaluate(({ tab, at }) => { if (at) currentAdminTab = at; switchTab(tab); }, { tab, at });
            await wait(p, 500);
            for (const where of ['top', 'bottom']) {
              await scrollAll(p, where);
              await wait(p, 450);
              const c = await coverNow(p);
              if (!c.fab) continue;
              census[tag].rows++;
              if (c.cover) { census[tag].cover++; census[tag].list.push(biz + '·' + role + '·' + (at || tab) + '·' + vp.width + '·' + where + ' → ' + c.what); }
            }
          }
          await p.__ctx.close();
        }
      }
    }
    console.log('    [' + tag + '] 잰 자리 ' + census[tag].rows + ' · 가림 ' + census[tag].cover);
    census[tag].list.slice(0, 12).forEach((x) => console.log('       ' + x));
  }
  say(census['전'].cover > 0, ('(대조) 고치기 전에는 가리는 자리가 있다').padEnd(46) + census['전'].cover);
  say(census['후'].rows > 0 && census['후'].cover === 0, ('★ 고친 뒤 가림 0 (' + census['후'].rows + '자리)').padEnd(46) + census['후'].cover);

  /* 입력 중 빼꼼 · 복귀 · 끌기 저장 · 짧게 누름 · 말풍선 · 줄어든 움직임 */
  {
    const p = await boot(b, APP, 'academy', 'admin');
    await p.evaluate(() => { currentAdminTab = 'members'; switchTab('admin'); });
    await wait(p, 500);
    await p.click('#admin-search');
    await wait(p, 500);
    let c = await coverNow(p);
    say(c.peek === true, ('입력 칸에 포커스 → 빼꼼(가장자리로 숨음)').padEnd(46) + JSON.stringify(c));
    await p.evaluate(() => document.activeElement.blur());
    await wait(p, 500);
    c = await coverNow(p);
    say(c.peek === false, ('포커스 빠지면 제자리').padEnd(46) + JSON.stringify(c));
    const tr = await p.evaluate(() => document.getElementById('helper-fab-wrap').style.transition || '');
    say(tr === '', ('줄어든 움직임(reduced-motion)이면 움직임 없음').padEnd(46) + JSON.stringify(tr));
    /* 짧게 누름 = 챗 */
    await p.click('#helper-fab');
    await wait(p, 300);
    say(await p.evaluate(() => !!document.getElementById('helper-modal')), ('짧게 누르면 챗이 열린다').padEnd(46));
    await p.evaluate(() => { const m = document.getElementById('helper-modal'); if (m) m.remove(); });
    /* 길게 눌러 끌기 → 왼쪽 */
    const r = await p.evaluate(() => { const e = document.getElementById('helper-fab').getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 }; });
    await p.mouse.move(r.x, r.y); await p.mouse.down();
    await wait(p, 600);
    await p.mouse.move(r.x - 120, r.y - 100, { steps: 5 }); await p.mouse.move(40, 300, { steps: 5 });
    await p.mouse.up();
    await wait(p, 600);
    const pos = await p.evaluate(() => localStorage.getItem('tkd_fab_pos'));
    say(/"side":"left"/.test(pos || ''), ('길게 눌러 끌면 왼쪽에 붙고 기기에 저장').padEnd(46) + pos);
    say(await p.evaluate(() => !document.getElementById('helper-modal')), ('  끈 뒤에는 챗이 안 열린다').padEnd(46));
    /* 말풍선 하루 세 번 */
    const qn = await p.evaluate(async () => {
      localStorage.removeItem('tkd_fab_quip');
      for (let i = 0; i < 6; i++) { _fab.peek = false; _fabQuip(i % 2 ? 'move' : 'peek'); await new Promise((r) => setTimeout(r, 30)); }
      return JSON.parse(localStorage.getItem('tkd_fab_quip') || '{}');
    });
    say(qn.n === 3, ('말풍선은 하루 세 번까지').padEnd(46) + JSON.stringify(qn));
    const store = await p.evaluate(() => ({ tkd_fab_pos: localStorage.getItem('tkd_fab_pos') }));
    await p.__ctx.close();
    /* 새로 열어도 그 자리 */
    const p2 = await boot(b, APP, 'academy', 'admin', null, store);
    await wait(p2, 500);
    const left = await p2.evaluate(() => { const e = document.getElementById('helper-fab').getBoundingClientRect(); return e.left < window.innerWidth / 2; });
    say(left, ('새로 열어도 정한 자리(왼쪽)').padEnd(46) + left);
    await p2.__ctx.close();
  }

  /* ═══ ③ 80-C liveApply 업종 보강 ═══ */
  console.log('\n③ 업종별 입력 칸 — 넣는 중 리스너 두 번 → 남음 / 끝나면 반영');
  const SC = [
    { biz: 'logistics', name: '물류 · 거래처 검색', open: "currentAdminTab='members';switchTab('admin')", sel: '#admin-search', text: '회원' },
    { biz: 'logistics', name: '물류 · 거래명세서 품명', open: "currentAdminTab='invoice';switchTab('admin')", sel: 'input[placeholder="품명"]', text: '사과' },
    { biz: 'logistics', name: '물류 · 차량관리 연락처', open: "currentAdminTab='cars';switchTab('admin')", sel: 'input[placeholder="연락처"]', text: '1' },
    { biz: 'delivery', name: '택배 · 받는분 검색', open: "currentAdminTab='members';switchTab('admin')", sel: '#admin-search', text: '회원' },
    { biz: 'delivery', name: '택배 · 차량관리 기사명', open: "currentAdminTab='cars';switchTab('admin')", sel: 'input[placeholder="기사명"]', text: '김기사' },
    { biz: 'delivery', name: '택배 · 설정 업체명', open: "currentAdminTab='settings';switchTab('admin')", sel: '#org-name', text: ' 본점' },
    { biz: 'public', name: '공공 · 이용자 검색', open: "currentAdminTab='members';switchTab('admin')", sel: '#admin-search', text: '회원' },
    { biz: 'public', name: '공공 · «알림장» 내용', open: "currentAdminTab='notice';switchTab('admin')", sel: '#notice-content', text: '내일 일정' },
    { biz: 'public', name: '공공 · 세무 항목', open: "taxTab='records';currentAdminTab='tax';switchTab('admin');if(!document.getElementById('tax-name'))taxToggleInput()", sel: '#tax-name', text: '주유' }
  ];
  for (const sc of SC) {
    const p = await boot(b, APP, sc.biz, 'admin');
    await p.evaluate(sc.open);
    await wait(p, 400);
    const ok0 = await p.$(sc.sel);
    if (!ok0) { say(false, (sc.name + ' — 칸을 찾지 못함').padEnd(46) + sc.sel); await p.__ctx.close(); continue; }
    await p.click(sc.sel); await p.keyboard.press('End'); await p.keyboard.type(sc.text);
    const before = await p.evaluate((s) => { const e = document.querySelector(s); return { v: e.value, c: e.selectionStart }; }, sc.sel);
    const MEM2 = await p.evaluate(() => loadMembers().concat([{ id: 99, name: '새회원', carId: 'car1', days: ['월'] }]));
    await p.evaluate((m) => window.__fire('data/members', m), MEM2); await wait(p, 150);
    await p.evaluate((m) => window.__fire('data/members', m), MEM2); await wait(p, 150);
    const after = await p.evaluate((s) => { const e = document.querySelector(s); return e ? { v: e.value, f: document.activeElement === e, c: e.selectionStart } : null; }, sc.sel);
    say(!!after && after.v === before.v && after.f && after.c === before.c, (sc.name + ' — 칸·글자·포커스·커서 남음').padEnd(46) + JSON.stringify(after));
    await p.evaluate(() => { currentAdminTab = 'dashboard'; switchTab('admin'); document.body.click(); });
    await wait(p, 900);
    say(await p.evaluate(() => loadMembers().some((m) => m.id === 99)), ('  끝나면(탭 이동) 새 자료 반영').padEnd(46));
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n■ 가림 전수 요약: 전 ' + census['전'].cover + '/' + census['전'].rows + ' · 후 ' + census['후'].cover + '/' + census['후'].rows);
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-D2(v334) 실제 크롬 — ① 숫자 칸 천단위 쉼표 자동(앱 전체) ② 사업자등록번호 「000-00-00000」 자동
   ① 숫자 칸 전수(소스의 입력 칸 전부 → 「쉼표 붙음」 아니면 「뺀 까닭 목록」에 있어야 한다) ·
      출퇴근 거리(소수) · 급여표 시급 · 업종 넷 «회원» 창 금액 칸 · 저장 값이 숫자(쉼표로 0·NaN 0)
   ② 사업자번호 꼴 표 · 보여 주기(옛 숫자만 값 → 3-2-5 · 10자리 아니면 그대로) · 넣는 대로
      (가입·업체 설정·거래처 창 · 커서·중간 넣기·「-」 뒤 지우기·붙여넣기·10자리 넘침) ·
      저장 값 · 가입 전송은 숫자만 · 엑셀 셀 · 보여 주는 자리(거래명세서·마스터)
   대조: 고치기 전 8354fb2(v333) 로 같은 자리를 재면 쉼표·「-」 가 안 붙는다.
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(334);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80d2.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '8354fb2';     /* v333 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80d2.html');
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];

function seed(biz) {
  const MEM = [];
  for (let i = 1; i <= 3; i++) MEM.push({ id: i, name: '거래처' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111' + String(1000 + i), bizNo: i === 1 ? '1234567890' : (i === 2 ? '123-45-67890' : '12345'), ceo: '대표' + i });
  const CARS = [{ id: 'car1', name: '1호차', driver: '김기사', phone: '01099998888', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222', bizNo: '9876543210' };
  const EMPTY = { ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {} };
  return `(function(){
  var EMPTY=${JSON.stringify(EMPTY)};
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'carState/car1': EMPTY };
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

async function boot(b, file, biz) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ ORG, biz }) => {
    window.showToast = function () {};
    window.driverAcctApi = async () => ({ ok: true });
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz;
    currentMode = 'admin';
    window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
    window._isDriverAcct = false; window._isHelperAcct = false;
    try { initApp(); } catch (e) {}
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
/* 칸 하나에 사람처럼 치기 */
async function typeInto(p, sel, text) {
  await p.fill(sel, ''); await p.click(sel); await p.keyboard.type(text);
  return p.inputValue(sel);
}
/* 소스의 입력 칸 전수 — 숫자 냄새가 나는 칸만 */
function numericInputs(src) {
  const re = /<input\b[^>]*>/g; let m; const rows = [];
  while ((m = re.exec(src))) {
    const t = m[0];
    if (/type=.{0,2}(checkbox|radio|file|hidden|date|month|time|color|range|search)/.test(t)) continue;
    if (!/inputmode=.{0,2}(numeric|decimal)|type=.{0,2}(number|tel)|원|km|료|금|수량|단가|개수|인원|리터|요율|개월|일수|시급|식대|급여|계기판|odo|price|fee|amount|qty/i.test(t)) continue;
    const id = (t.match(/id=\W{0,2}([A-Za-z0-9_-]+)/) || [])[1] || '';
    const ph = (t.match(/placeholder=\W{0,2}([^"'\\]{0,30})/) || [])[1] || '';
    const fmt = /fmtAmountInput|masterPriceFmt|fmtDecInput|data-phone|fmtPhone/.test(t);
    rows.push({ id, ph, fmt, t });
  }
  return rows;
}
/* 뺀 칸과 까닭 — 이 목록에 없는 「쉼표 안 붙은 숫자 칸」 이 생기면 묶음이 이름으로 알려 준다 */
const EXCLUDE = [
  [/^(drv-orgcode|ksk-orgcode)$/, '업체 번호 — 「번호」'],
  [/^(drv-pin|m-pin|st-pin|ksk-code)$/, 'PIN·출석기기 코드 — 「번호」'],
  [/^(su-code|pwr-code|mcp-code)$/, '문자 인증번호 — 「번호」'],
  [/^(pwr-pw|pwr-pw2)$/, '비밀번호'],
  [/^(m-phone|m-phone2|su-phone|pwr-phone|mcp-phone|m-senderphone)$/, '전화번호 — PHONE_FIELD_IDS 가 「-」 를 붙인다(80-D)'],
  [/^(su-bizno|org-bizno|m-bizno)$/, '사업자등록번호 — BIZNO_FIELD_IDS 가 「-」 를 붙인다(80-D2)'],
  [/^(mp-trial|mp-months|mpx-months)$/, '체험 일수·계약 개월수 — 세 자리를 넘지 않는 작은 수'],
  [/^(cl-liters|dcl-liters)$/, '주유 리터 — 소수(fmtAmountInput 은 점을 뗀다) · 보여 줄 때 fmtNum'],
  [/^pv-inp$/, '급여표 시간 칸 — 소수(0.5시간) · 시급 칸은 쉼표 붙음'],
  [/^(mp-memo|bill-holder|org-bank|cl-item-text|dcl-item|admin-search|pay-member-search)$/, '글자 칸(입금자명·예금주·계좌·내용·검색)'],
  [/^$/, '(id 없음 — 아래에서 따로 본다)']
];
function whyExcluded(r) {
  if (r.id === '' && /step=\W{0,2}0\.001/.test(r.t)) return '보험 요율 — 소수(0.009)';
  if (r.id === '' && /data-phone|tel/.test(r.t) && /ph|연락처/.test(r.t)) return '전화번호';
  for (const [re, why] of EXCLUDE) if (re.test(r.id) && r.id !== '') return why;
  return '';
}

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const fs = require('fs');
  const SRC = fs.readFileSync(APP, 'utf8').replace(/\r\n/g, '\n');
  const OSRC = fs.readFileSync(OLD, 'utf8').replace(/\r\n/g, '\n');
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 숫자 칸 전수 ═══ */
  console.log('\n① 숫자 칸 천단위 — 전수');
  {
    const rows = numericInputs(SRC);
    const fmtN = rows.filter((r) => r.fmt).length;
    const loose = rows.filter((r) => !r.fmt && !whyExcluded(r));
    say(loose.length === 0, ('숫자 칸 ' + rows.length + ' — 쉼표 ' + fmtN + ' · 나머지는 모두 「뺀 까닭」 있음').padEnd(46) + (loose.map((r) => (r.id || '(id없음)') + ':' + r.ph).join(' | ') || 'OK'));
    const oloose = numericInputs(OSRC).filter((r) => !r.fmt && !whyExcluded(r));
    say(oloose.length >= 1, ('  대조: ' + OLD_REF + ' 은 까닭 없는 칸이 남아 있었다').padEnd(46) + oloose.map((r) => (r.id || '(id없음)') + ':' + r.ph).join(' | '));
    const NUMRE = /<input\b[^>]*type=\W{0,2}number/g;
    const numTypes = (SRC.match(NUMRE) || []).length;
    say(numTypes === 4, ('입력 칸 type="number" 남은 수 = 4 (PIN·요율·리터 둘)').padEnd(46) + numTypes + ' (전 ' + (OSRC.match(NUMRE) || []).length + ')');
  }
  for (const [file, tag] of [[APP, '후'], [OLD, '전']]) {
    const p = await boot(b, file, 'academy');
    /* 출퇴근 거리 */
    await p.evaluate(() => { currentAdminTab = 'cars'; switchTab('admin'); renderAdminTab('cars'); });
    await wait(p, 400);
    const kmSel = 'input[placeholder="출퇴근 거리(km/일)"]';
    const has = await p.$(kmSel);
    if (!has) { say(false, '[' + tag + '] 출퇴근 거리 칸 없음'); await p.__ctx.close(); continue; }
    let v = await typeInto(p, kmSel, '1234.5');
    const st = await p.evaluate(() => loadDriverPay().car1 && loadDriverPay().car1.commuteKm);
    if (tag === '후') {
      say(v === '1,234.5' && st === 1234.5, ('출퇴근 거리 1234.5 → 칸 「1,234.5」 · 저장 1234.5').padEnd(46) + v + ' · ' + st);
      v = await typeInto(p, kmSel, '12');
      const st2 = await p.evaluate(() => loadDriverPay().car1.commuteKm);
      say(v === '12' && st2 === 12, ('  12 → 「12」 · 저장 12 (숫자)').padEnd(46) + v + ' · ' + typeof st2 + ' ' + st2);
      v = await typeInto(p, kmSel, '1.2.3');
      say(v === '1.23', ('  점 둘 → 하나만 남김').padEnd(46) + v);
      await p.evaluate(() => renderAdminTab('cars'));
      await wait(p, 200);
      v = await typeInto(p, kmSel, '25000');
      await p.evaluate(() => renderAdminTab('cars'));
      await wait(p, 200);
      v = await p.inputValue(kmSel);
      say(v === '25,000', ('  다시 그려도 「25,000」 (저장 값→보여 주기)').padEnd(46) + v);
      /* 급여에 그대로 쓰이나 — 숫자 */
      const cpv = await p.evaluate(() => carPay(cars[0]).commuteKm);
      say(cpv === 25000, ('  급여 셈이 읽는 값 carPay().commuteKm = 25000').padEnd(46) + cpv);
    } else {
      say(v !== '1,234.5', ('  대조 ' + OLD_REF + ': 쉼표 안 붙음').padEnd(46) + v);
    }
    /* 급여표 시급 칸 */
    const pv = await p.evaluate(() => {
      if (typeof pvWageCell !== 'function') return null;
      const P = { car: { id: 'car1' }, wages: { '심야': 12345 } };
      const rows = (typeof PAY_MANUAL_WAGE_ROWS !== 'undefined') ? PAY_MANUAL_WAGE_ROWS : [];
      const row = rows[0] || '심야'; P.wages[row] = 12345;
      pvEditKey = 'w_car1_' + row;
      const h = pvWageCell(P, row, true, '', '');
      pvEditKey = null;
      return { h, row };
    });
    if (tag === '후') {
      say(!!pv && /value="12,345"/.test(pv.h) && /fmtAmountInput/.test(pv.h), ('급여표 시급 칸 — 값 「12,345」 · 칠 때 쉼표').padEnd(46) + (pv && (pv.h.match(/value="[^"]*"/) || [''])[0]));
      /* 쉼표 든 값을 저장하면 숫자로 — 0·NaN 아님 */
      const saved = await p.evaluate((row) => {
        const ym = (typeof pvYm !== 'undefined' && pvYm) || '2026-12';
        payrollManualSet('car1', ym, 'wage', row, 0, '12,345');
        const all = JSON.parse(localStorage.getItem('tkd_payroll_manual') || 'null') || (typeof loadPayrollManual === 'function' ? loadPayrollManual() : {});
        return JSON.stringify(all).match(/12345|12,345|NaN|"0"/g);
      }, pv.row);
      say(!!saved && saved.indexOf('12345') >= 0 && saved.indexOf('NaN') < 0, ('  「12,345」 저장 → 12345 (NaN·0 아님)').padEnd(46) + JSON.stringify(saved));
    } else {
      say(!!pv && !/value="12,345"/.test(pv.h), ('  대조 ' + OLD_REF + ': 시급 칸 「12345」').padEnd(46) + (pv && (pv.h.match(/value="[^"]*"/) || [''])[0]));
    }
    say(p.__errs.length === 0, ('[' + tag + '] 페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  /* 업종 넷 — «회원»/거래처 창의 금액 칸이 모두 쉼표 */
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    const p = await boot(b, APP, biz);
    await p.evaluate(() => { try { openAddModal(); } catch (e) {} });
    await wait(p, 300);
    const res = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('#member-modal input, .modal input').forEach((e) => {
        const oi = e.getAttribute('oninput') || '';
        if (!/fmtAmountInput/.test(oi)) return;
        if (e.offsetParent === null) return;
        e.focus(); e.value = '1234567'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        out.push((e.id || e.placeholder) + '=' + e.value);
      });
      return out;
    });
    const okAll = res.every((s) => /=1,234,567$/.test(s));
    say(okAll, ('[' + biz + '] 창 금액 칸 ' + res.length + '개 → 1,234,567').padEnd(46) + (res.join(' ') || '(금액 칸 없음 — 업종 화면)'));
    await p.__ctx.close();
  }

  /* ═══ ② 사업자등록번호 ═══ */
  console.log('\n② 사업자등록번호 「000-00-00000」');
  {
    const p = await boot(b, APP, 'logistics');
    const CASES = [['1234567890', '123-45-67890'], ['123-45-67890', '123-45-67890'], ['123 45 67890', '123-45-67890'],
      ['123.45.67890', '123-45-67890'], ['12345678901', '123-45-67890'], ['12', '12'], ['123', '123'], ['1234', '123-4'],
      ['12345', '123-45'], ['123456', '123-45-6'], ['', ''], [null, '']];
    const got = await p.evaluate((C) => C.map(([a]) => fmtBizNo(a)), CASES);
    const wrong = []; CASES.forEach(([a, w], i) => { if (got[i] !== w) wrong.push(a + '→' + got[i] + '(기대 ' + w + ')'); });
    say(wrong.length === 0, ('fmtBizNo 꼴 표 ' + CASES.length + '가지').padEnd(46) + (wrong.join(' | ') || 'OK'));
    const VIEW = [['1234567890', '123-45-67890'], [1234567890, '123-45-67890'], ['123-45-67890', '123-45-67890'], ['12345', '12345'], ['abc', 'abc'], ['', '']];
    const gv = await p.evaluate((C) => C.map(([a]) => fmtBizNoView(a)), VIEW);
    say(gv.join('|') === VIEW.map((x) => x[1]).join('|'), ('fmtBizNoView — 10자리만 바꾸고 나머지는 그대로').padEnd(46) + gv.join('|'));
    const dig = await p.evaluate((C) => C.every(([a]) => fmtBizNo(a).replace(/[^0-9]/g, '') === String(a == null ? '' : a).replace(/[^0-9]/g, '').slice(0, 10)), CASES);
    say(dig, ('★ 비교·전송은 숫자만 — 숫자(fmtBizNo(x)) = 숫자(x)').padEnd(46) + dig);

    /* 거래처 창 — 넣는 대로 */
    await p.evaluate(() => { openEditModal(1); });
    await wait(p, 300);
    let v = await p.inputValue('#m-bizno');
    say(v === '123-45-67890', ('옛 값(숫자만) 열면 「123-45-67890」').padEnd(46) + v);
    v = await typeInto(p, '#m-bizno', '9876543210');
    say(v === '987-65-43210', ('치는 대로 「-」(거래처 창)').padEnd(46) + v);
    await p.evaluate(() => { const e = document.getElementById('m-bizno'); e.focus(); e.setSelectionRange(5, 5); });
    await p.keyboard.type('1');
    v = await p.inputValue('#m-bizno');
    const cur = await p.evaluate(() => document.getElementById('m-bizno').selectionStart);
    say(v === '987-61-54321' && cur === 6, ('중간에 넣기 — 10자리 넘침은 끝을 버리고 커서 유지').padEnd(46) + v + ' · 커서 ' + cur);
    await typeInto(p, '#m-bizno', '9876543210');
    await p.evaluate(() => { const e = document.getElementById('m-bizno'); e.setSelectionRange(4, 4); });
    await p.keyboard.press('Backspace');
    v = await p.inputValue('#m-bizno');
    say(v === '986-54-3210', ('「-」 뒤 Backspace → 앞 숫자가 지워진다').padEnd(46) + v);
    await p.fill('#m-bizno', '');
    await p.evaluate(() => { const e = document.getElementById('m-bizno'); e.focus(); e.value = '111 22 33333'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })); });
    v = await p.inputValue('#m-bizno');
    say(v === '111-22-33333', ('붙여넣기 「111 22 33333」').padEnd(46) + v);
    /* 저장 값 */
    await p.evaluate(async () => { await saveMember(); });
    await wait(p, 300);
    const sv = await p.evaluate(() => (loadMembers().find((m) => m.id === 1) || {}).bizNo);
    say(sv === '111-22-33333', ('저장 값 = 「111-22-33333」').padEnd(46) + sv);
    /* 보여 주는 자리 — 거래명세서 받는 곳 · 거래처 목록 */
    const inv = await p.evaluate(() => {
      const ms = loadMembers(); ms.find((m) => m.id === 2).bizNo = '2223344444'; members = ms;
      invoiceSelMember = '2'; currentAdminTab = 'invoice'; try { renderInvoice(); } catch (e) { return 'ERR ' + e.message; }
      return document.getElementById('admin-content').textContent;
    });
    say(/사업자: 222-33-44444/.test(inv), ('거래명세서 「받는 곳」 사업자 — 옛 숫자만 값도 3-2-5').padEnd(46) + ((inv.match(/사업자: [0-9-]*/) || [''])[0]));
    const mline = await p.evaluate(() => masterBizLine({ bizNo: '1234567890' }, []));
    say(/123-45-67890/.test(mline), ('마스터 사업자 한 줄 — 같은 한 벌').padEnd(46) + /123-45-67890/.test(mline));
    /* 엑셀 셀(숫자로 들어온 10자리) */
    const xl = await p.evaluate(() => fmtBizNoView(String(1234567890).trim()));
    say(xl === '123-45-67890', ('엑셀 셀 1234567890 → 「123-45-67890」').padEnd(46) + xl);
    /* 업체 설정 칸 */
    await p.evaluate(() => { currentAdminTab = 'settings'; switchTab('admin'); renderAdminTab('settings'); });
    await wait(p, 400);
    const ob = await p.$('#org-bizno');
    if (ob) {
      v = await p.inputValue('#org-bizno');
      say(v === '987-65-43210', ('업체 설정 — 옛 값(숫자만) 「987-65-43210」 으로 보임').padEnd(46) + v);
      v = await typeInto(p, '#org-bizno', '5556677777');
      say(v === '555-66-77777', ('업체 설정 — 치는 대로 「-」').padEnd(46) + v);
    } else say(false, '업체 설정 칸 #org-bizno 없음');
    say(p.__errs.length === 0, ('페이지 오류 0').padEnd(46) + p.__errs.join(' | '));
    await p.__ctx.close();
  }
  /* 가입 — 전송은 숫자만 (소스) · 칸은 「-」 */
  {
    const send = /b_no: String\(\(document\.getElementById\('su-bizno'\)\|\|\{\}\)\.value\|\|''\)\.replace\(\/\[\^0-9\]\/g,''\)/.test(SRC);
    say(send, ('가입 전송 b_no 는 숫자만 (소스 그대로)').padEnd(46) + send);
    const p = await boot(b, APP, 'academy');
    const r = await p.evaluate(() => {
      let e = document.getElementById('su-bizno'); let made = false;
      if (!e) { e = document.createElement('input'); e.id = 'su-bizno'; document.body.appendChild(e); made = true; }
      e.focus(); e.value = '1234567890'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      const v = e.value; if (made) e.remove(); return v;
    });
    say(r === '123-45-67890', ('가입 칸 su-bizno 「-」').padEnd(46) + r);
    /* 대상 아닌 칸은 그대로 */
    const others = await p.evaluate(() => ['drv-orgcode', 'su-code', 'ksk-code'].map((id) => {
      let e = document.getElementById(id); let made = false;
      if (!e) { e = document.createElement('input'); e.id = id; document.body.appendChild(e); made = true; }
      e.value = '1234567890'; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      const v = e.value; if (made) e.remove(); return v;
    }));
    say(others.every((v) => v === '1234567890'), ('대상 아닌 칸(업체 번호·인증·출석기기) 그대로').padEnd(46) + others.join('|'));
    await p.__ctx.close();
    const q = await boot(b, OLD, 'academy');
    const ro = await q.evaluate(() => { const e = document.createElement('input'); e.id = 'su-bizno'; document.body.appendChild(e); e.value = '1234567890'; e.dispatchEvent(new InputEvent('input', { bubbles: true })); return e.value; });
    say(ro === '1234567890', ('  대조 ' + OLD_REF + ': 가입 칸 「-」 안 붙음').padEnd(46) + ro);
    await q.__ctx.close();
  }
  /* 문답 — 수는 그대로(87) · 제목·검색어 */
  {
    const qaN = (SRC.match(/\{role:'(admin|driver|all)'/g) || []).length;
    const oN = (OSRC.match(/\{role:'(admin|driver|all)'/g) || []).length;
    say(qaN === oN, ('문답 수 그대로').padEnd(46) + oN + ' → ' + qaN);
    say(/사업자번호형식/.test(SRC) && /000-00-00000<\/b> 꼴로/.test(SRC), ('문답 「숫자에 쉼표 · 사업자번호」 고침').padEnd(46));
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

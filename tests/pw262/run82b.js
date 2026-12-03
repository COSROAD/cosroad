/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드82-B(v343) 실제 크롬 — 거래명세서 저장 목록 「11-07 뒤 안 보임」
   원인: v318 뒤 서버 얹기(`idApply`)가 새 명세서를 배열 **맨 뒤**에 붙이고 목록은 저장 차례 그대로 그렸다.
   ⓐ 재현 꼴: 60건(거래처 셋 · 9~12월 · 저장 차례 뒤섞음 · 11-14 뒤 것은 맨 뒤 — 실제 서버 차례) + 수정 1건
   ⓑ 목록 = 날짜 최신순(같은 날 만든 시각 최신순) · 작성 칸 거래처 골라도 거름 안 걸림 · 저장 뒤에도
   ⓒ 아래 거래처를 고르면 목록·달력 같은 거름 · 머리 한 줄 「… · N건 만 보는 중 · 전체 보기 ↺」 · 탭 다시 열면 풀림
   ⓓ 실제 저장 길: 화면에서 새 명세서 저장 → (가짜 트랜잭션) 메아리 뒤에도 맨 위
   ⓔ 자격증 발급 이력도 최신순(같은 꼴)
   업종 물류·택배 × 390·1280 · 고치기 전(fa4b7c9) 대조 · ★ 바깥 요청 전부 차단 · 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(343);
const APP = THIS_REF ? path.join(__dirname, 'pin_run82b.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];

function mkInvoices() {
  const L = [];
  const dates = [];
  for (let k = 0; k < 60; k++) {
    const mo = 9 + Math.floor(k / 20);                 /* 9·10·11월 앞쪽 */
    const day = 1 + (k % 20);
    dates.push(`2026-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  /* 앞쪽: 11-07 까지 (예전 차례 = 최신이 앞 · 저장 차례 일부 뒤섞음) */
  const old = dates.filter((d) => d <= '2026-11-07').sort().reverse();
  [3, 11, 20].forEach((i) => { const t = old[i]; old[i] = old[i + 1]; old[i + 1] = t; });
  old.forEach((d, i) => L.push({ id: 'inv_o' + i, kind: i % 5 === 0 ? 'purchase' : 'sale', memberId: (i % 3) + 1, memberName: '거래처' + ((i % 3) + 1),
    date: d, items: [{ name: '품목', qty: 1, price: 1000 }], total: 1100, createdAt: Date.parse(d) + 3600e3 }));
  /* 11-14 뒤 만든 6건 — 서버 얹기가 **맨 뒤**에 붙인 차례 그대로 */
  ['2026-11-15', '2026-11-20', '2026-11-28', '2026-12-01', '2026-12-03', '2026-12-03'].forEach((d, i) =>
    L.push({ id: 'inv_n' + i, kind: 'sale', memberId: (i % 3) + 1, memberName: '거래처' + ((i % 3) + 1), date: d,
      items: [{ name: '새품목', qty: 1, price: 2000 }], total: 2200, createdAt: Date.parse(d) + 3600e3 + i }));
  return L;
}

function seed(biz) {
  const MEM = [1, 2, 3].map((i) => ({ id: i, name: '거래처' + i, carId: 'car1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111' + (1000 + i) }));
  const CARS = [{ id: 'car1', name: '1호차', driver: '', phone: '01099998888', plate: '' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  const INV = mkInvoices();
  const CERTS = [{ id: '2026-1-00001', memberId: '1', memberName: '거래처1', year: 2026, total: 1000, count: 1, issuedAt: '2026-11-01' },
    { id: '2026-2-00002', memberId: '2', memberName: '거래처2', year: 2026, total: 2000, count: 1, issuedAt: '2026-10-01' },
    { id: '2026-3-00003', memberId: '3', memberName: '거래처3', year: 2026, total: 3000, count: 1, issuedAt: '2026-12-02' }];
  const EMPTY = { ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {} };
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': [], 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'data/invoices': ${JSON.stringify(INV)}, 'data/products': [{ id:'p1', name:'사과', price:10000, inPrice:8000 }],
    'data/certificates': ${JSON.stringify(CERTS)},
    'carState/car1': ${JSON.stringify(EMPTY)} };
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

async function boot(b, biz, vp) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ ORG, biz }) => {
    window.showToast = function () {};
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz; currentMode = 'admin';
    window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
    window._isDriverAcct = false; window._isHelperAcct = false;
    try { initApp(); } catch (e) {}
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
    switchTab('admin'); switchAdminTab('invoice');
    invListYear = 2026; invListMonth = 12; renderInvoice();
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const listState = (p) => p.evaluate(() => {
  const cards = [...document.querySelectorAll('#admin-content button')].filter((x) => /startEditInvoice/.test(x.getAttribute('onclick') || ''));
  const ids = cards.map((x) => (x.getAttribute('onclick').match(/'([^']+)'/) || [])[1]);
  const all = loadInvoices();
  const dates = ids.map((id) => (all.find((v) => v.id === id) || {}).date);
  const head = document.getElementById('inv-filter-head');
  const ttl = [...document.querySelectorAll('#admin-content span')].find((s) => /저장된 거래명세서/.test(s.textContent));
  const calDays = [...document.querySelectorAll('#admin-content [onclick^="invListSelectDate"]')].filter((d) => d.children.length > 1).map((d) => d.getAttribute('onclick').match(/'([^']+)'/)[1]);
  return { ids, dates, n: ids.length, head: head ? head.textContent : '', ttl: ttl ? ttl.textContent : '', calDays, crm: clientRangeMemberId,
    over: document.documentElement.scrollWidth > window.innerWidth + 1 };
});
const sortedDesc = (a) => a.every((d, i) => i === 0 || a[i - 1] >= d);

let pass = 0, fail = 0;
const fails = [];
function ck(name, ok, info) { if (ok) pass++; else { fail++; fails.push(name + (info !== undefined ? ' — ' + JSON.stringify(info).slice(0, 260) : '')); } }

(async () => {
  if (THIS_REF) {
    const src = cp.execSync('git show ' + THIS_REF + ':index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    fs.writeFileSync(APP, src);
  }
  const b = await chromium.launch();
  try {
    for (const biz of ['logistics', 'delivery']) {
      for (const vw of [390, 1280]) {
        const tag = `${biz}·${vw}`;
        const p = await boot(b, biz, { width: vw, height: 900 });
        /* ⓐ·ⓑ 처음 목록 */
        let s = await listState(p);
        const N0 = await p.evaluate(() => loadInvoices().length);
        ck(`ⓑ 처음 전부 보임 ${tag}`, s.n === N0 && N0 >= 50, [s.n, N0]);
        ck(`ⓑ 맨 위 = 가장 늦은 날(12-03) ${tag}`, s.dates[0] === '2026-12-03', s.dates.slice(0, 5));
        ck(`ⓑ 날짜 최신순 ${tag}`, sortedDesc(s.dates), s.dates.slice(0, 12));
        ck(`ⓑ 같은 날은 만든 시각 최신순(inv_n5 → inv_n4) ${tag}`, s.ids[0] === 'inv_n5' && s.ids[1] === 'inv_n4', s.ids.slice(0, 3));
        ck(`ⓑ 11-07 뒤 6건이 위 6칸 ${tag}`, s.dates.slice(0, 6).every((d) => d > '2026-11-07'), s.dates.slice(0, 7));
        ck(`ⓑ 처음엔 거름 머리 없음 ${tag}`, !s.head && s.ttl.indexOf('(' + N0 + ')') >= 0, s);
        /* 작성 칸 거래처 고름 → 거름 안 걸림 */
        await p.evaluate(() => { selectInvoiceMember('2'); });
        s = await listState(p);
        ck(`ⓑ 작성 칸 거래처 골라도 목록 거름 0 ${tag}`, s.n === N0 && !s.crm && !s.head, { n: s.n, crm: s.crm, head: s.head });
        /* 수정 1건(날짜를 12-02 로) → 저장 뒤에도 차례 맞음 */
        await p.evaluate(() => { startEditInvoice('inv_o0'); setInvoiceDate('2026-12-02'); saveInvoice(); });
        await wait(p, 300);
        s = await listState(p);
        ck(`ⓑ 수정 뒤 날짜순(12-02 가 12-03 바로 아래) ${tag}`, sortedDesc(s.dates) && s.ids.indexOf('inv_o0') === 2, { i: s.ids.indexOf('inv_o0'), top: s.dates.slice(0, 4) });
        ck(`ⓑ 수정 뒤에도 거름 0 ${tag}`, s.n === N0 && !s.crm, { n: s.n, crm: s.crm });
        /* ⓓ 새 명세서 저장(실제 길 · 가짜 트랜잭션 · 메아리 뒤) */
        await p.evaluate(() => { cancelEditInvoice(); setInvoiceDate('2026-12-03'); selectInvoiceMember('3'); invoiceItems = [{ name: '오늘품목', spec: '', unit: '', qty: 1, price: 5000, taxType: 'add' }]; saveInvoice(); });
        await wait(p, 600);
        const where = await p.evaluate(() => { const L = loadInvoices(); const nw = L.filter((v) => !/^inv_[on]/.test(v.id)); return { n: L.length, at: nw.length ? L.indexOf(nw[0]) : -1, id: nw.length ? nw[0].id : '' }; });
        s = await listState(p);
        ck(`ⓓ 새 명세서 저장됨 ${tag}`, where.n === N0 + 1 && !!where.id, where);
        ck(`ⓓ 새 명세서가 화면 맨 위 ${tag}`, s.ids[0] === where.id && s.n === N0 + 1, { top: s.ids.slice(0, 3), new: where });
        /* ⓒ 아래 거래처 거름 → 목록·달력 같은 거름 + 머리 */
        await p.evaluate(() => { invListCalOpen = true; setClientRangeMember('1'); });
        s = await listState(p);
        const want = await p.evaluate(() => loadInvoices().filter((v) => String(v.memberId) === '1'));
        const wantDec = want.filter((v) => v.date.slice(0, 7) === '2026-12').map((v) => v.date);
        ck(`ⓒ 거름 목록 = 거래처1 것만 ${tag}`, s.n === want.length && s.n > 0, { n: s.n, want: want.length });
        ck(`ⓒ 거름 머리 「거래처1 · N건 만 보는 중」 ${tag}`, /거래처1/.test(s.head) && new RegExp(want.length + '건').test(s.head) && /전체 보기/.test(s.head), s.head);
        ck(`ⓒ 달력도 같은 거름(12월 점 날짜 = 거래처1 12월 날짜) ${tag}`,
          JSON.stringify([...new Set(s.calDays)].sort()) === JSON.stringify([...new Set(wantDec)].sort()), { cal: s.calDays, want: wantDec });
        /* 날짜까지 겹침 */
        const d1 = wantDec[0];
        if (d1) {
          await p.evaluate((d) => invListSelectDate(d), d1);
          s = await listState(p);
          const md = parseInt(d1.slice(5, 7), 10) + '월 ' + parseInt(d1.slice(8, 10), 10) + '일';
          ck(`ⓒ 날짜+거래처 머리 한 줄 ${tag}`, s.head.indexOf(md) >= 0 && /거래처1/.test(s.head) && s.dates.every((x) => x === d1), { head: s.head, md });
        }
        await p.evaluate(() => { const x = document.querySelector('#inv-filter-head button'); if (x) x.click(); });
        s = await listState(p);
        ck(`ⓒ 전체 보기 ↺ → 전부 · 머리 없음 ${tag}`, s.n === N0 + 1 && !s.head && !s.crm, { n: s.n, head: s.head });
        /* 탭 다시 열면 풀림 */
        await p.evaluate(() => { setClientRangeMember('2'); switchAdminTab('dashboard'); switchAdminTab('invoice'); });
        s = await listState(p);
        ck(`ⓒ 탭 다시 열면 전체 ${tag}`, s.n === N0 + 1 && !s.crm, { n: s.n, crm: s.crm });
        ck(`가로 넘침 0 ${tag}`, !s.over);
        /* ⓔ 자격증 발급 이력 */
        const ce = await p.evaluate(() => { let box = document.getElementById('cert-history-box'); if (!box) { box = document.createElement('div'); box.id = 'cert-history-box'; document.body.appendChild(box); }
          renderCertHistory(); return [...box.querySelectorAll('div')].filter((d) => d.children.length === 0 && /^합계 .* 발급 /.test(d.textContent)).map((d) => d.textContent.match(/발급 ([0-9-]+)/)[1]); });
        ck(`ⓔ 자격증 발급 이력 최신순 ${tag}`, ce.length === 3 && sortedDesc(ce), ce);
        ck(`오류 0 ${tag}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
    }
  } finally {
    await b.close();
    if (THIS_REF) try { fs.unlinkSync(APP); } catch (e) {}
  }
  fails.slice(0, 30).forEach((f) => console.log('  ✗ ' + f));
  console.log(`run82b: 통과 ${pass} · 실패 ${fail}건`);
  if (fail) process.exitCode = 1;
  else console.log('run82b.js 전부 통과 (' + pass + '칸)');
})();

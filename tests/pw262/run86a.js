/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드86-A(v349) · 86-A2(v351) 실제 크롬 — 거래명세서 고르기 검색 · 기사 카드 한 줄
   ★ 86-A2: 학원·공공 **등원** 카드는 한 줄(키 ≤ 100px · 86-A 전 85 수준) · 회원 고르기 셋(납입증명서·재원증명·영수증)도 검색 고르기
   ① 기사 카드 — 업종 넷 × 단계 × 390·360: 📞·완료·토글 세로 가운데 차 ≤ 2px · 넘침 0 · 긴 이름·🚶·⚠·완료된 카드 · 단추 수 = 고치기 전
   ② 거래처 검색(거래명세서·기간 거래내역) — 전체 · 이름 · 전화 숫자 · 사업자번호 · 초성 · 없음 · 지우면 전체 · 고르면 종전 함수 · 칸에 이름
   ③ 품목 검색 — 이름·규격·바코드 · 고른 뒤 명세서 줄·합계 = 종전(직접 addInvoiceItemFromProduct) · 매입/매출 단가 · 칸 비움
   ④ 390·360 — 목록이 화면 안 · 눌리는 자리 · 넘침 0 · 오류 0
   ★ 바깥 요청 차단 · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');
const SHOT = require('./shot86a.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(351);   /* ★ 86-A2: 이 묶음은 v351 약속까지 잰다 */
const APP = THIS_REF ? path.join(__dirname, 'pin_run86a.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || T.thisRef(348) || '6b27bba';   /* 86-A 전 */
const OLD = path.join(__dirname, 'old_index86a.html');
const ORG = 'biz_acme';

function seedAdmin(biz) {
  const MEM = [
    { id: 1, name: '행복마트', carId: 'car1', days: ['월', '화', '수', '목', '금', '토', '일'], phone: '010-1234-5678', bizNo: '123-45-67890', location: '인천 1', lat: 37.4, lon: 126.6 },
    { id: 2, name: '가나상회', carId: 'car1', days: ['월'], phone: '010-9999-0000', bizNo: '', location: '인천 2', lat: 37.4, lon: 126.6 },
    { id: 3, name: '다온식품', carId: 'car1', days: ['월'], phone: '', phone2: '032-555-7777', location: '인천 3', lat: 37.4, lon: 126.6 }
  ];
  const PRODS = [
    { id: 'p1', name: '생수', spec: '2L', unit: '병', price: 1200, inPrice: 800, code: '8801234567890' },
    { id: 'p2', name: '라면', spec: '5입', unit: '봉', price: 4500, inPrice: 3300, code: '8809999000011' },
    { id: 'p3', name: '우유', spec: '1L', unit: '팩', price: 2800, inPrice: 2000, code: '' }
  ];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65 };
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': ${JSON.stringify(MEM)}, 'data/cars': [{id:'car1',name:'1호차'}],
    'data/courses': [], 'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {}, 'data/products': ${JSON.stringify(PRODS)}, 'data/invoices': [] };
  window._db={}; window._fbReady=true;
  function boxOf(o){ window.__srv[o]=window.__srv[o]||{}; return window.__srv[o]; }
  function pathOf(a){ return Array.prototype.slice.call(a,1); }
  function dec(d){ return (d && d.value!==undefined)? JSON.parse(d.value) : d; }
  function snapOf(b,k){ var h=Object.prototype.hasOwnProperty.call(b,k); return { exists:function(){return h;}, id:k.split('/').pop(), data:function(){return {value:JSON.stringify(b[k])};} }; }
  window._firestore={ doc:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    collection:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/'), col:true}; },
    getDoc:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
    getDocs:async function(ref){ var b=boxOf(ref.org), pre=ref.key+'/'; var ks=Object.keys(b).filter(function(k){ return k.indexOf(pre)===0; });
      return { forEach:function(cb){ ks.forEach(function(k){ cb(snapOf(b,k)); }); }, docs:[], size:ks.length, empty:!ks.length }; },
    setDoc:async function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({ get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); }, set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; }, query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; } };
  window.alert=function(){}; window.confirm=function(){return true;}; window.open=function(){return null;};
})();`;
}
async function bootAdmin(b, biz, w) {
  const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seedAdmin(biz));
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
    switchTab('admin'); currentAdminTab = 'invoice'; try { renderAdminTab('invoice'); } catch (e) { renderInvoice(); }
    invHeadCollapsed = false; renderInvoice();
    await new Promise((r) => setTimeout(r, 300));
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const typeIn = (p, id, txt) => p.evaluate(({ id, txt }) => {
  const q = document.getElementById(id + '-q'); q.focus(); q.value = txt; q.dispatchEvent(new Event('input', { bubbles: true }));
  const L = document.getElementById(id + '-list');
  return { show: L.style.display, rows: Array.from(L.children).map((x) => x.textContent.trim()) };
}, { id, txt });

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 카드 ═══ */
  console.log('\n① 기사 카드 한 줄 — 📞·완료·토글 세로 가운데');
  const cnt = (p, leg) => p.evaluate((leg) => { if (leg) driveLeg = leg; optimizedOrder = null; renderDrive(); const c = document.getElementById('app-content');
    const t = (re) => Array.from(c.querySelectorAll('span')).filter((e) => re.test(e.textContent.trim())).length;
    return [c.querySelectorAll('a[href^="tel:"]').length, t(/^💬$/), t(/곧도착/), t(/하차완료|납품완료|배송완료|완료됨/), c.querySelectorAll('.toggle-btn').length].join('/'); }, leg);
  for (const [biz, leg] of [['academy', 'pickup'], ['academy', 'dropoff'], ['public', 'pickup'], ['public', 'dropoff'], ['logistics', null], ['delivery', null]]) {
    for (const w of [390, 360]) {
      const p = await SHOT.boot(b, biz, w, APP);
      const m = await SHOT.measure(p, leg);
      const c1 = await cnt(p, leg);
      const worst = Math.max(...m.map((x) => x.spread)), over = m.some((x) => x.over);
      /* ★ 86-A2: 등원(학원·공공)은 한 줄 — 카드 키(긴 이름 줄바꿈 카드 빼고) ≤ 100px */
      if (leg === 'pickup') { const hs = m.filter((x) => x.id !== '2').map((x) => x.h); say(Math.max(...hs) <= 100, ('  [' + biz + '·등원 · ' + w + '] 한 줄 — 카드 키 ≤ 100px(86-A 전 85 · 86-A 124)').padEnd(56) + hs.join(',')); }
      say(worst <= 2 && !over && m.length === 4 && p.__errs.length === 0,
        ('[' + biz + (leg ? '·' + leg : '') + ' · ' + w + '] 세로 가운데 차 최대 ' + worst + 'px · 넘침 0 · 카드 넷').padEnd(56) + m.map((x) => x.spread + (x.over ? '!' : '')).join(','));
      await p.__ctx.close();
      if (w === 390) {
        const po = await SHOT.boot(b, biz, w, OLD);
        const c0 = await cnt(po, leg);
        const m0 = await SHOT.measure(po, leg);
        await po.__ctx.close();
        say(c0 === c1, ('  단추 수 = 고치기 전(📞/💬/곧도착/완료/토글)').padEnd(56) + c1 + ' (전 ' + c0 + ')');
        say(Math.max(...m0.map((x) => x.spread)) > 2, ('  대조 — 고치기 전은 어긋났다(최대 ' + Math.max(...m0.map((x) => x.spread)) + 'px)').padEnd(56));
      }
    }
  }

  /* ═══ ② ③ ④ 거래명세서 ═══ */
  console.log('\n②③④ 거래명세서 거래처·품목 검색');
  for (const biz of ['logistics', 'delivery', 'academy', 'public']) {
    for (const w of [390, 360]) {
      const p = await bootAdmin(b, biz, w);
      const all = await typeIn(p, 'inv-member', '');
      say(all.show === 'block' && all.rows.join(',') === '행복마트,가나상회,다온식품', ('[' + biz + '·' + w + '] 거래처 빈 칸 → 전체 셋').padEnd(56) + all.rows.join(','));
      if (w === 390) {
        say((await typeIn(p, 'inv-member', '상회')).rows.join(',') === '가나상회', ('  이름 「상회」 → 가나상회').padEnd(56));
        say((await typeIn(p, 'inv-member', '1234')).rows.join(',') === '행복마트', ('  전화 숫자 「1234」 → 행복마트').padEnd(56));
        say((await typeIn(p, 'inv-member', '010-9999')).rows.join(',') === '가나상회', ('  전화 「010-9999」(하이픈) → 가나상회').padEnd(56));
        say((await typeIn(p, 'inv-member', '4567890')).rows.join(',') === '행복마트', ('  사업자번호 숫자 → 행복마트').padEnd(56));
        say((await typeIn(p, 'inv-member', 'ㄷㅇ')).rows.join(',') === '다온식품', ('  초성 「ㄷㅇ」 → 다온식품').padEnd(56));
        say((await typeIn(p, 'inv-member', '없는곳')).rows.join(',') === '찾는 항목이 없어요', ('  없음 → 「찾는 항목이 없어요」').padEnd(56));
        say((await typeIn(p, 'inv-member', '')).rows.length === 3, ('  지우면 전체').padEnd(56));
      }
      /* 고르기 → 종전 함수 · 칸에 이름 */
      await typeIn(p, 'inv-member', '가나');
      await p.evaluate(() => { document.querySelector('#inv-member-list div').click(); });
      await p.evaluate(() => new Promise((r) => setTimeout(r, 200)));
      const pk = await p.evaluate(() => ({ sel: String(invoiceSelMember), val: (document.getElementById('inv-member-q') || {}).value, box: /받는 곳: 가나상회/.test(document.getElementById('admin-content').textContent) }));
      say(pk.sel === '2' && pk.val === '가나상회' && pk.box, ('  고르면 selectInvoiceMember(2) · 칸에 이름 · 받는 곳').padEnd(56) + JSON.stringify(pk));
      /* 다시 누르면 전체가 펼쳐진다 */
      const reopen = await p.evaluate(() => { const q = document.getElementById('inv-member-q'); q.blur(); spkOpen('inv-member'); return Array.from(document.getElementById('inv-member-list').children).length; });
      say(reopen === 3, ('  고른 뒤 다시 누르면 전체 셋').padEnd(56) + reopen);
      await p.evaluate(() => { document.getElementById('inv-member-q').blur(); });
      /* ③ 품목 */
      const pr = await typeIn(p, 'inv-pick', '2L');
      say(pr.rows.length === 1 && /생수 \(2L\) · 출고 1,200원/.test(pr.rows[0]), ('  품목 규격 「2L」 → 생수 · 출고 단가 표시').padEnd(56) + pr.rows.join('|'));
      say((await typeIn(p, 'inv-pick', '8809999')).rows.length === 1, ('  바코드 숫자 → 라면').padEnd(56));
      say((await typeIn(p, 'inv-pick', 'ㅇㅇ')).rows.map((x) => x.split(' ')[0]).join(',') === '우유', ('  초성 「ㅇㅇ」 → 우유').padEnd(56));
      await typeIn(p, 'inv-pick', '라면');
      await p.evaluate(() => { document.querySelector('#inv-pick-list div').click(); });
      await p.evaluate(() => new Promise((r) => setTimeout(r, 200)));
      const got = await p.evaluate(() => ({ items: JSON.stringify(invoiceItems.filter((x) => (x.name || '').trim())), q: document.getElementById('inv-pick-q').value }));
      const want = await p.evaluate(() => { const keep = JSON.parse(JSON.stringify(invoiceItems)); invoiceItems = []; addInvoiceItemFromProduct(1); const r = JSON.stringify(invoiceItems.filter((x) => (x.name || '').trim())); invoiceItems = keep; renderInvoice(); return r; });
      say(got.items === want && got.q === '', ('  고른 줄 = 종전 addInvoiceItemFromProduct · 칸 비움').padEnd(56) + got.items.slice(0, 60));
      /* 매입이면 입고가 */
      const pur = await p.evaluate(() => { invoiceKind = 'purchase'; renderInvoice(); const q = document.getElementById('inv-pick-q'); q.focus(); q.value = '라면'; q.dispatchEvent(new Event('input')); return document.getElementById('inv-pick-list').textContent; });
      say(/입고 3,300원/.test(pur), ('  매입 → 입고 단가로 보인다').padEnd(56) + pur);
      await p.evaluate(() => { invoiceKind = 'sale'; document.getElementById('inv-pick-q').blur(); renderInvoice(); });
      /* ④ 목록이 화면 안 · 눌리는 자리 — 자판이 올라온 폰처럼 화면 높이를 470 으로 줄여서 잰다 */
      await p.setViewportSize({ width: w, height: 470 });
      const vis = await p.evaluate(async () => {
        const q = document.getElementById('inv-pick-q'); q.focus(); spkOpen('inv-pick');
        await new Promise((r) => setTimeout(r, 700));
        const L = document.getElementById('inv-pick-list'); const r0 = L.firstElementChild.getBoundingClientRect();
        const hit = document.elementFromPoint(r0.left + r0.width / 2, r0.top + r0.height / 2);
        return { inView: L.style.display === 'block' && r0.height > 0 && r0.top >= 0 && r0.bottom <= window.innerHeight && L.getBoundingClientRect().bottom <= window.innerHeight + 1, sy: window.scrollY, box: (function(){ let e=q.parentElement; while(e&&e!==document.body){ const oy=getComputedStyle(e).overflowY; if((oy==='auto'||oy==='scroll')&&e.scrollHeight>e.clientHeight) return e.id||e.className; e=e.parentElement;} return 'body'; })(), at: hit ? (hit.id || hit.className || hit.tagName) + ':' + (hit.textContent || '').slice(0, 20) : '', top: Math.round(r0.top), hit: !!(hit && L.contains(hit)), over: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
      });
      say(vis.inView && vis.hit && !vis.over, ('  펼친 목록 첫 줄이 화면 안 · 눌린다 · 넘침 0').padEnd(56) + JSON.stringify(vis));
      /* 기간 거래내역 거래처(같은 꼴) */
      const cr = await p.evaluate(async () => {
        const q = document.getElementById('cr-member-q'); if (!q) return 'no';
        q.focus(); q.value = '행복'; q.dispatchEvent(new Event('input'));
        document.querySelector('#cr-member-list div').click();
        await new Promise((r) => setTimeout(r, 200));
        return String(clientRangeMemberId) + '/' + ((document.getElementById('cr-member-q') || {}).value || '');
      });
      say(cr === '1/행복마트', ('  기간 거래내역 거래처도 같은 고르기 → setClientRangeMember(1)').padEnd(56) + cr);
      say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(56) + p.__errs.join(' | '));
      await p.__ctx.close();
    }
  }
  /* ═══ ⑤ 86-A2 회원 고르기 셋 ═══ */
  console.log('\n⑤ 회원 고르기 셋 — 납입증명서·재원증명·영수증');
  for (const biz of ['academy', 'public']) {
    for (const w of [390, 360]) {
      const p = await bootAdmin(b, biz, w);
      for (const [open, id] of [['openCertIssueModal', 'cert-member'], ['openEnrollModal', 'enr-member'], ['openReceiptModal', 'rcp-member']]) {
        const r = await p.evaluate(async ({ open, id }) => {
          window[open]();
          await new Promise((r) => setTimeout(r, 150));
          const sel = document.querySelectorAll('select#' + id).length;
          const v0 = (document.getElementById(id) || {}).value;
          const q = document.getElementById(id + '-pk-q'); if (!q) return { err: 'no input' };
          q.focus(); q.value = 'ㄷㅇ'; q.dispatchEvent(new Event('input'));
          const rows = Array.from(document.getElementById(id + '-pk-list').children).map((x) => x.textContent.trim());
          q.value = '5678'; q.dispatchEvent(new Event('input'));
          const rows2 = Array.from(document.getElementById(id + '-pk-list').children).map((x) => x.textContent.trim());
          q.value = '다온'; q.dispatchEvent(new Event('input'));
          const first = document.getElementById(id + '-pk-list').firstElementChild; const r0 = first.getBoundingClientRect();
          const hit = document.elementFromPoint(r0.left + r0.width / 2, r0.top + r0.height / 2);
          const hitOk = !!(hit && first.contains(hit));
          first.click();
          await new Promise((r) => setTimeout(r, 100));
          const v1 = document.getElementById(id).value, shown = q.value;
          const over = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          ['cert-modal', 'enroll-modal', 'receipt-modal'].forEach((x) => { const e = document.getElementById(x); if (e) e.remove(); });
          return { sel, v0, rows: rows.join(','), rows2: rows2.join(','), v1, shown, hitOk, over };
        }, { open, id });
        say(!r.err && r.sel === 0 && r.v0 === '1' && r.rows === '다온식품' && r.rows2 === '행복마트' && r.v1 === '3' && r.shown === '다온식품' && r.hitOk && !r.over,
          ('★ [' + biz + '·' + w + '] ' + id + ' — 처음 값 첫 «회원» · 초성 · 전화 숫자 · 고르면 숨은 칸 값').padEnd(56) + JSON.stringify(r));
      }
      say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(56) + p.__errs.join(' | '));
      await p.__ctx.close();
    }
  }
  /* 저장 길 — 고른 값이 발급 데이터로 그대로 간다 */
  {
    const p = await bootAdmin(b, 'academy', 390);
    const r = await p.evaluate(async () => {
      openCertIssueModal(); await new Promise((r) => setTimeout(r, 150));
      const q = document.getElementById('cert-member-pk-q'); q.focus(); q.value = '가나'; q.dispatchEvent(new Event('input'));
      document.getElementById('cert-member-pk-list').firstElementChild.click();
      let d = null; try { d = _collectCertData(); } catch (e) { d = { e: String(e).slice(0, 60) }; }
      return String(d && d.m ? d.m.id : JSON.stringify(d));
    });
    say(r === '2', ('  납입증명서 발급 데이터 = 고른 «회원»(가나상회 id 2)').padEnd(56) + r);
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

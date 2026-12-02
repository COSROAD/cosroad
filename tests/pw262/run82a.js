/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드82-A(v342) 실제 크롬
   ① 운행 아래 줄 공유 단추 — 업종 넷 × 단계(픽업·하원) × 기사·관리자 × 390·360:
      이름(업종·단계별) · 아래 줄 넘침 0 · T맵 글 안 접힘 · 위치 꺼짐 = 옛 초록 그대로 · 켬 흉내 = 카톡 노란색 · 창 제목
   ② 「수정 중」 띠 — 거래명세서 · «알림장» · 차계부: 수정 누름 → 띠(화면 안) · 값 바꿔 저장 · 취소 → 띠 없음 · 390
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(342);
const APP = THIS_REF ? path.join(__dirname, 'pin_run82a.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';
const D7 = ['월', '화', '수', '목', '금', '토', '일'];

function seed(biz) {
  const MEM = [];
  for (let i = 1; i <= 8; i++) MEM.push({ id: i, name: '회원' + i, carId: 'car1', courseId: 'c1', days: D7, location: '인천 ' + i, lat: 37.4 + i / 1000, lon: 126.6, phone: '0101111' + String(1000 + i) });
  const CARS = [{ id: 'car1', name: '1호차', driver: '', phone: '01099998888', plate: '' }];
  const COURSES = biz === 'delivery' ? [] : [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  const INV = [{ id: 'inv1', kind: 'sale', memberId: 1, date: '2026-11-20', items: [{ name: '사과', spec: '', unit: '박스', qty: 2, price: 10000, taxType: 'add' }], createdAt: 1 }];
  const NOTI = [{ id: 1, content: '첫 공지 글', target: 'all', date: '2026-11-20', images: [] }];
  const LOG = { records: [{ id: 'r1', carId: 'car1', type: 'fuel', date: '2026-11-20', amount: 50000, liters: 30, odo: 1000 }], plans: {} };
  const EMPTY = { ride: {}, rideOff: {}, carlog: LOG, delivDone: {}, dropDone: {}, att: {} };
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': ${JSON.stringify(MEM)}, 'data/cars': ${JSON.stringify(CARS)},
    'data/courses': ${JSON.stringify(COURSES)}, 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': ${JSON.stringify(NOTI)}, 'data/payments': {},
    'data/invoices': ${JSON.stringify(INV)}, 'data/products': [{ id:'p1', name:'사과', price:10000, inPrice:8000 }],
    'carState/car1': ${JSON.stringify(EMPTY)},
    'carData/car1': { members: ${JSON.stringify(MEM)}, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
  window.__writes=0; window._db={}; window._fbReady=true;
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
    setDoc:async function(ref,d){ window.__writes++; boxOf(ref.org)[ref.key]=dec(d); },
    updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({
      get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
      set:function(ref,d){ window.__writes++; boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;};
  window.prompt=function(){return '';}; window.open=function(){return null;};
})();`;
}

async function boot(b, biz, role, vp) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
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
    await new Promise((r) => setTimeout(r, 400));
  }, { role, ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);

let pass = 0, fail = 0;
const fails = [];
function ck(name, ok, info) { if (ok) pass++; else { fail++; fails.push(name + (info !== undefined ? ' — ' + JSON.stringify(info).slice(0, 220) : '')); } }

const EXPECT = {
  academy: { pickup: '🚐 픽업 출발 알림', dropoff: '🏠 귀가 출발 알림' },
  public: { pickup: '🚐 픽업 출발 알림', dropoff: '🏠 귀가 출발 알림' },
  logistics: { pickup: '📦 납품 출발 알림' },
  delivery: { pickup: '🚚 배송 출발 알림' },
};

const shareState = (p) => p.evaluate(() => {
  const b = document.querySelector('#bottom-action .btn-share'), bar = document.getElementById('bottom-action');
  const tm = bar.querySelector('.btn-tmap'), op = bar.querySelector('.btn-optimize');
  const cs = getComputedStyle(b);
  const r = (e) => e.getBoundingClientRect();
  const lineH = (e) => { const rg = document.createRange(); rg.selectNodeContents(e); return rg.getClientRects().length; };
  return {
    text: b.textContent, bg: cs.backgroundColor, fg: cs.color, bd: cs.borderTopColor,
    barOver: bar.scrollWidth > bar.clientWidth + 1, right: Math.max(r(b).right, r(tm).right, r(op).right), vw: window.innerWidth,
    btnOver: b.scrollWidth > b.clientWidth + 1, tmLines: lineH(tm), opLines: lineH(op), shLines: lineH(b),
  };
});

(async () => {
  if (THIS_REF) {
    const src = cp.execSync('git show ' + THIS_REF + ':index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    fs.writeFileSync(APP, src);
  }
  const b = await chromium.launch();
  try {
    /* ━━━━ ① 공유 단추 ━━━━ */
    for (const biz of Object.keys(EXPECT)) {
      for (const role of ['driver', 'admin']) {
        for (const vw of [390, 360]) {
          const p = await boot(b, biz, role, { width: vw, height: 800 });
          await p.evaluate(() => { switchTab('drive'); });
          await wait(p, 150);
          for (const leg of Object.keys(EXPECT[biz])) {
            const tag = `${biz}·${role}·${vw}·${leg}`;
            await p.evaluate((leg) => { driveLeg = leg; renderDrive(); }, leg);
            await wait(p, 80);
            const s = await shareState(p);
            const full = EXPECT[biz][leg], short = full.replace(/ 알림$/, '');
            ck(`①이름 ${tag}`, s.text === full || s.text === short, s.text);
            ck(`①넘침0 ${tag}`, !s.barOver && s.right <= s.vw + 0.5 && !s.btnOver, s);
            ck(`①한줄 ${tag}`, s.tmLines === 1 && s.opLines === 1 && s.shLines === 1, s);
            ck(`①꺼짐=옛 초록 ${tag}`, s.bg === 'rgb(255, 255, 255)' && s.bd === 'rgb(18, 183, 106)', s);
            /* 켬 흉내 → 노란색 · 창 제목 */
            await p.evaluate(() => { window.LIVE_APP_ON = true; renderDrive(); });
            await wait(p, 60);
            const s2 = await shareState(p);
            ck(`①켬=노랑 ${tag}`, s2.bg === 'rgb(254, 229, 0)' && /rgba?\(0, 0, 0/.test(s2.fg), s2);
            ck(`①켬 이름 같음 ${tag}`, s2.text === s.text, [s.text, s2.text]);
            ck(`①켬 넘침0 ${tag}`, !s2.barOver && s2.right <= s2.vw + 0.5, s2);
            const t1 = await p.evaluate(() => { showSharePanel(); const t = document.getElementById('share-modal-title').textContent;
              const bt = [...document.querySelectorAll('#share-content button')].map((x) => x.textContent.trim()); closeModal('share-modal'); return { t, bt }; });
            ck(`①켬 창제목 ${tag}`, t1.t === full + ' 보내기', t1);
            ck(`①켬 보내기 글 ${tag}`, t1.bt.some((x) => x.indexOf('📩 ' + full.slice(full.indexOf(' ') + 1) + ' 보내기') === 0), t1.bt);
            /* ★ 82-A 보정(12-03): 창 안 보내기 — 보낼 수 있으면(오늘) 카톡 노랑 · 못 보내면(다른 요일) 종전 회색 */
            const sb = await p.evaluate(() => { const st = (d) => { currentDay = d; showSharePanel(); const x = [...document.querySelectorAll('#share-content button')].find((e) => /보내기/.test(e.textContent));
              const r = x ? { bg: getComputedStyle(x).backgroundColor, fg: getComputedStyle(x).color, dis: x.disabled } : null; closeModal('share-modal'); return r; };
              const d0 = currentDay, other = todayDay() === '월' ? '화' : '월'; const on = st(todayDay()), off = st(other); currentDay = d0; return { on, off }; });
            ck(`①켬 보내기 노랑(오늘) ${tag}`, sb.on && !sb.on.dis && sb.on.bg === 'rgb(254, 229, 0)' && /rgba?\(0, 0, 0/.test(sb.on.fg), sb);
            ck(`①켬 보내기 회색(다른 요일) ${tag}`, sb.off && sb.off.dis && sb.off.bg === 'rgb(242, 244, 247)', sb);
            await p.evaluate(() => { window.LIVE_APP_ON = false; renderDrive(); });
            await wait(p, 60);
            const t0 = await p.evaluate(() => { showSharePanel(); const t = document.getElementById('share-modal-title').textContent;
              const hasSend = [...document.querySelectorAll('#share-content button')].some((x) => /보내기/.test(x.textContent)); closeModal('share-modal'); return { t, hasSend }; });
            ck(`①꺼짐 창=운행 안내 ${tag}`, t0.t === '🚐 운행 안내' && !t0.hasSend, t0);
            const s3 = await shareState(p);
            ck(`①되꺼짐 초록 ${tag}`, s3.bg === 'rgb(255, 255, 255)', s3);
          }
          ck(`①오류0 ${biz}·${role}·${vw}`, p.__errs.length === 0, p.__errs);
          await p.__ctx.close();
        }
      }
    }

    /* ━━━━ ② 수정 중 띠 ━━━━ */
    const bandVis = (p, sel) => p.evaluate((sel) => {
      const e = document.querySelector(sel || '.edit-band'); if (!e) return { has: false };
      const r = e.getBoundingClientRect();
      return { has: true, inView: r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0, txt: e.textContent };
    }, sel);
    for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
      /* ②-1 «알림장» */
      {
        const p = await boot(b, biz, 'admin');
        await p.evaluate(() => { switchTab('admin'); renderAdminTab('notice'); });
        await wait(p, 150);
        await p.evaluate(() => { const ac = document.getElementById('admin-content'); ac.scrollTop = ac.scrollHeight; });
        const before = await bandVis(p);
        ck(`②알림장 처음 띠 없음 ${biz}`, !before.has, before);
        await p.evaluate(() => startNoticeEdit(1));
        await wait(p, 150);
        const v = await bandVis(p);
        ck(`②알림장 띠 화면 안 ${biz}`, v.has && v.inView && /받는 대상·내용·사진 모두 고칠 수 있어요/.test(v.txt), v);
        await p.evaluate(() => { document.getElementById('notice-content').value = '고친 공지 글'; saveNoticeOnly(); });
        await wait(p, 200);
        const sv = await p.evaluate(() => ({ c: (notices.find((n) => n.id === 1) || {}).content, band: !!document.querySelector('.edit-band') }));
        ck(`②알림장 저장 값 ${biz}`, sv.c === '고친 공지 글' && !sv.band, sv);
        await p.evaluate(() => startNoticeEdit(1));
        await wait(p, 100);
        await p.evaluate(() => (document.querySelector('.edit-band button')||{click(){}}).click());
        await wait(p, 100);
        ck(`②알림장 취소 띠 없음 ${biz}`, !(await bandVis(p)).has);
        ck(`②알림장 오류0 ${biz}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
      /* ②-2 거래명세서 (물류·택배 탭 — 학원·공공은 함수로 직접) */
      {
        const p = await boot(b, biz, 'admin');
        await p.evaluate(() => { switchTab('admin'); currentAdminTab = 'invoice'; try { renderAdminTab('invoice'); } catch (e) { renderInvoice(); } });
        await wait(p, 200);
        await p.evaluate(() => { invHeadCollapsed = true; renderInvoice(); const ac = document.getElementById('admin-content'); ac.scrollTop = ac.scrollHeight; });
        const listBtn = await p.evaluate(() => [...document.querySelectorAll('#admin-content button')].some((x) => x.textContent === '✏ 날짜·품목 수정'));
        ck(`②명세서 목록 단추 이름 ${biz}`, listBtn);
        await p.evaluate(() => startEditInvoice('inv1'));
        await wait(p, 200);
        const v = await bandVis(p);
        ck(`②명세서 띠 화면 안 ${biz}`, v.has && v.inView && /거래일자·거래처·구분·품목 모두 고칠 수 있어요/.test(v.txt), v);
        const opened = await p.evaluate(() => ({ col: invHeadCollapsed, date: !!document.getElementById('inv-date'), mem: !!document.getElementById('inv-member'),
          top: document.getElementById('admin-content').scrollTop, bandAboveDate: (() => { const a = document.querySelector('.edit-band'), d = document.getElementById('inv-date'); return a && d && a.getBoundingClientRect().top < d.getBoundingClientRect().top; })(),
          ls: localStorage.getItem('inv_head_collapsed') }));
        ck(`②명세서 펼침·맨 위·거래일자 위 ${biz}`, !opened.col && opened.date && opened.mem && opened.top === 0 && opened.bandAboveDate, opened);
        const bottomSame = await p.evaluate(() => [...document.querySelectorAll('#admin-content div')].some((d) => d.children.length === 0 && d.textContent === '✏ 수정 중 — 거래일자·거래처·구분·품목 모두 고칠 수 있어요 · 다 고친 뒤 아래 「저장」'));
        ck(`②명세서 아래 띠 같은 글 ${biz}`, bottomSame);
        await p.evaluate(() => { setInvoiceDate('2026-11-25'); invoiceItems[0].name = '배'; invoiceItems[0].qty = 3; saveInvoice(); });
        await wait(p, 300);
        const sv = await p.evaluate(() => { const i = loadInvoices().find((x) => x.id === 'inv1') || {}; return { date: i.date, name: (i.items || [{}])[0].name, qty: (i.items || [{}])[0].qty, n: loadInvoices().length, band: !!document.querySelector('.edit-band') }; });
        ck(`②명세서 날짜·품목 저장 ${biz}`, sv.date === '2026-11-25' && sv.name === '배' && sv.qty === 3 && sv.n === 1 && !sv.band, sv);
        await p.evaluate(() => startEditInvoice('inv1'));
        await wait(p, 100);
        await p.evaluate(() => (document.querySelector('.edit-band button')||{click(){}}).click());
        await wait(p, 100);
        const cx = await p.evaluate(() => ({ band: !!document.querySelector('.edit-band'), id: invEditId }));
        ck(`②명세서 취소 띠 없음 ${biz}`, !cx.band && cx.id === null, cx);
        ck(`②명세서 오류0 ${biz}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
      /* ②-3 차계부 */
      {
        const p = await boot(b, biz, 'admin', { width: 390, height: 640 });
        await p.evaluate(() => { switchTab('admin'); carlogSelCar = 'car1'; renderCarlogModal(); });
        await wait(p, 150);
        await p.evaluate(() => { const bx = document.querySelector('#carlog-modal > div'); bx.scrollTop = bx.scrollHeight; });
        await p.evaluate(() => editCarlogEntry('r1'));
        await wait(p, 150);
        const v = await bandVis(p, '#carlog-modal .edit-band');
        ck(`②차계부 띠 화면 안 ${biz}`, v.has && v.inView && /날짜·종류·금액·km 모두 고칠 수 있어요/.test(v.txt), v);
        await p.evaluate(() => { document.getElementById('cl-date').value = '2026-11-21'; document.getElementById('cl-amount').value = '60,000'; saveCarlogEntry(); });
        await wait(p, 300);
        const sv = await p.evaluate(() => { const rs = loadCarlog().records.filter((r) => r.carId === 'car1'); return { n: rs.length, date: rs[0] && rs[0].date, amt: rs[0] && rs[0].amount, band: !!document.querySelector('#carlog-modal .edit-band') }; });
        ck(`②차계부 날짜·금액 저장 ${biz}`, sv.n === 1 && sv.date === '2026-11-21' && Number(sv.amt) === 60000 && !sv.band, sv);
        const rid = await p.evaluate(() => loadCarlog().records[0].id);
        await p.evaluate((id) => editCarlogEntry(id), rid);
        await wait(p, 100);
        await p.evaluate(() => (document.querySelector('#carlog-modal .edit-band button')||{click(){}}).click());
        await wait(p, 100);
        ck(`②차계부 취소 띠 없음 ${biz}`, !(await bandVis(p, '#carlog-modal .edit-band')).has);
        ck(`②차계부 오류0 ${biz}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
    }
  } finally {
    await b.close();
    if (THIS_REF) try { fs.unlinkSync(APP); } catch (e) {}
  }
  fails.slice(0, 30).forEach((f) => console.log('  ✗ ' + f));
  console.log(`run82a: 통과 ${pass} · 실패 ${fail}건`);
  if (fail) process.exitCode = 1;
  else console.log('run82a.js 전부 통과 (' + pass + '칸)');
})();

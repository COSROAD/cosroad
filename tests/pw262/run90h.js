/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-H(v369) 실제 크롬 — 관리자가 기사·직원 PIN 보기
   ① 업종 넷 × 390·PC: 차량관리 기사 카드 — 새 PIN 「👁 PIN 보기」 → 4자리 → 10초 뒤 가림 · 다시 누르면 또 보임
      · 옛 PIN(암호문 없음)은 단추 없이 「예전에 정한 PIN …」 · 「PIN 바꾸기」 뒤에는 보임
   ② 직원 수정 창 — 「👁 PIN 보기」 → 4자리 · 옛 PIN 은 누르면 안내 · 새 직원·둘러보기에는 단추 없음
   ③ 서버가 403 이면 그 글만(4자리 0) · 기사 화면(운행·«회원») 에 「PIN 보기」 0 · 복사 단추 0 · 넘침·오류 0
   ★ 바깥 요청 차단 · admin-account 는 가짜(실서버 0) */
const { chromium } = require('playwright');
const NL = String.fromCharCode(10);
let bad = 0, n = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(64) + (got == null ? '' : String(got).slice(0, 110))); };

function seed(org, biz) {
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사', phone: '010-9999-0000' }, { id: 'car2', name: '2호차', driver: '김기사', phone: '010-9999-0001' }];
  const STAFF = [{ id: 'st1', name: '최직원', hasPin: true }, { id: 'st2', name: '박직원', hasPin: true }];
  const ORGSET = { name: '시험업체', bizType: biz, destName: '시험업체', destLat: 37.44, destLon: 126.65 };
  return `(function(){
  window.__srv={}; window.__srv['${org}']={ 'data/members': [], 'data/cars': ${JSON.stringify(CARS)}, 'data/courses': [],
    'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': ${JSON.stringify(STAFF)}, 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {}, 'data/driverPay': {}, 'data/payrollManual': {},
    'carState/car1': { ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att:{} } };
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
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;}; window.open=function(){return null;};
})();`;
}
/* 가짜 admin-account — car1·st1 = 새 PIN(암호문 있음) · car2·st2 = 옛 PIN · deny 면 전부 403 */
function api(state) {
  return async (r) => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    state.calls.push(b.action + (b.carId ? ':' + b.carId : '') + (b.staffId ? ':' + b.staffId : ''));
    const H = { 'Access-Control-Allow-Origin': '*' };
    const J = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', headers: H, body: JSON.stringify(o) });
    if (state.deny && b.action === 'viewPin') return J({ ok: false, message: '이 업체의 PIN 을 볼 권한이 없어요.' }, 403);
    if (b.action === 'driverInfo') return J({ ok: true, info: { car1: { hasPin: true, canView: true }, car2: { hasPin: true, canView: state.car2New } } });
    if (b.action === 'viewPin') {
      if (b.carId === 'car1') return J({ ok: true, pin: '2468' });
      if (b.carId === 'car2') return state.car2New ? J({ ok: true, pin: '8642' }) : J({ ok: false, why: 'old', message: '예전에 정한 PIN 이라 보이지 않아요 — 한 번 다시 정하면 그다음부터 보여요' });
      if (b.staffId === 'st1') return J({ ok: true, pin: '1357' });
      return J({ ok: false, why: 'old', message: '예전에 정한 PIN 이라 보이지 않아요 — 한 번 다시 정하면 그다음부터 보여요' });
    }
    if (b.action === 'setDriverPin') { state.car2New = true; return J({ ok: true }); }
    if (b.action === 'issueOrgCode') return J({ ok: true, code: '752975', made: false });
    return J({ ok: true });
  };
}
async function boot(b, opt) {
  const ctx = await b.newContext({ viewport: { width: opt.w || 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage(); p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(opt.org, opt.biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  p.__st = { calls: [], car2New: false, deny: !!opt.deny };
  await p.route('https://cosroad.vercel.app/api/admin-account', api(p.__st));
  await p.goto('file:///' + COS_ROOT + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function' && typeof viewPinShow === 'function', {}, { timeout: 25000 });
  p.__ctx = ctx;
  return p;
}
async function asAdmin(p, org, biz) {
  await p.evaluate(async ({ org, biz }) => {
    window.showToast = function () {};
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz; currentMode = 'admin';
    window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = org;
    try { initApp(); } catch (e) {}
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    window._auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'TOK' } };
    await new Promise((r) => setTimeout(r, 200));
  }, { org, biz });
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const carCard = (p, carId) => p.evaluate(async (c) => {
  currentCarTab = cars.findIndex(function (x) { return x.id === c; }); currentAdminTab = 'cars';
  await driverInfoRefresh();
  const t = Array.from(document.querySelectorAll('.status-card')).find((x) => /기사 로그인 \(PIN\)/.test(x.innerText));
  return t ? t.innerText : '';
}, carId);
const clickView = async (p, kind, id) => {
  await p.evaluate(({ kind, id }) => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => /👁 PIN 보기/.test(x.textContent) && (x.getAttribute('onclick') || '').indexOf('"' + id + '"') >= 0);
    if (b) b.click();
  }, { kind, id });
  await p.waitForTimeout(250);
  return p.evaluate(({ kind, id }) => { const e = document.getElementById(pinViewElId(kind, id)); return e ? e.textContent : null; }, { kind, id });
};

(async () => {
  const b = await chromium.launch();

  console.log('════ ① 기사 카드 · ② 직원 창 — 업종 넷 × 390·PC');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const w of [390, 1280]) {
      const org = biz + '_acme';
      const tag = (w === 390 ? '390' : 'PC ') + ' ' + biz.slice(0, 5);
      const p = await boot(b, { org, biz, w });
      await asAdmin(p, org, biz);
      const c1 = await carCard(p, 'car1');
      say(/PIN 설정됨 ✓/.test(c1) && /👁 PIN 보기/.test(c1) && !/PIN 값은 서버에만/.test(c1), tag + ' ★ 새 PIN 차량 — 「PIN 설정됨 ✓」 옆 「👁 PIN 보기」', c1.split('\n').slice(1, 3).join(' / '));
      const v1 = await clickView(p, 'car', 'car1');
      say(/^2468 10초 뒤 가려져요$/.test(String(v1).trim()), tag + ' ★ 누르면 4자리', v1);
      const v1b = await clickView(p, 'car', 'car1');
      say(/2468/.test(String(v1b)), tag + '   다시 눌러도 또 보임', v1b);
      if (biz === 'academy' && w === 390) {
        await p.waitForTimeout(10300);
        const gone = await p.evaluate(() => document.getElementById(pinViewElId('car', 'car1')).textContent);
        say(gone === '', tag + ' ★ 10초 뒤 가려짐(칸 비움)', JSON.stringify(gone));
      }
      const c2 = await carCard(p, 'car2');
      say(/PIN 설정됨 ✓/.test(c2) && !/👁 PIN 보기/.test(c2) && /예전에 정한 PIN 이라 보이지 않아요 — 한 번 다시 정하면 그다음부터 보여요/.test(c2) && /PIN 바꾸기/.test(c2),
          tag + ' ★ 옛 PIN 차량 — 단추 없이 안내 + 「PIN 바꾸기」', c2.split('\n').slice(1, 3).join(' / '));
      /* PIN 바꾸기 → 다시 그리면 보임 */
      p.__st.car2New = true;
      const c2b = await carCard(p, 'car2');
      const v2 = await clickView(p, 'car', 'car2');
      say(/👁 PIN 보기/.test(c2b) && /8642/.test(String(v2)), tag + ' ★ 다시 정한 뒤 — 보기 단추 · 4자리', v2);
      say(!/복사/.test(c1 + c2b) && (await p.evaluate(() => !document.querySelector('[onclick*="clipboard"]'))), tag + '   복사 단추 0', '');
      say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', p.__errs.join('|'));

      /* ② 직원 수정 창 */
      await p.evaluate(() => { currentAdminTab = 'attendance'; openStaffEdit('st1'); });
      const s1 = await p.evaluate(() => document.getElementById('staffEditSheet').innerText);
      say(/PIN 설정됨/.test(s1) && /👁 PIN 보기/.test(s1), tag + ' ★ 직원 창 — 「👁 PIN 보기」', '');
      const sv = await clickView(p, 'staff', 'st1');
      say(/^1357 10초 뒤 가려져요$/.test(String(sv).trim()), tag + ' ★ 직원 4자리', sv);
      await p.evaluate(() => { closeStaffEdit(); openStaffEdit('st2'); });
      const so = await clickView(p, 'staff', 'st2');
      say(/예전에 정한 PIN 이라 보이지 않아요 — 한 번 다시 정하면 그다음부터 보여요 \(위 칸에 새 4자리를 적고 저장\)/.test(String(so)), tag + ' ★ 옛 직원 PIN — 누르면 안내', so);
      await p.evaluate(() => { closeStaffEdit(); openStaffEdit(''); });
      const sn = await p.evaluate(() => document.getElementById('staffEditSheet').innerText);
      say(!/PIN 보기/.test(sn), tag + '   새 직원 창 — 단추 없음', '');
      await p.evaluate(() => closeStaffEdit());
      say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0(직원 창 뒤)', p.__errs.join('|'));
      const calls = p.__st.calls.filter((c) => /^viewPin/.test(c));
      say(calls.every((c) => /^viewPin:(car1|car2|st1|st2)$/.test(c)), tag + '   서버로 간 viewPin 은 누른 것만', calls.join(','));
      await p.__ctx.close();
    }
  }

  console.log(NL + '════ ③ 서버가 막으면(403) · 기사 화면 변화 0 · 둘러보기');
  {
    const p = await boot(b, { org: 'academy_acme', biz: 'academy', deny: true });
    await asAdmin(p, 'academy_acme', 'academy');
    await carCard(p, 'car1');
    const v = await clickView(p, 'car', 'car1');
    say(v === '이 업체의 PIN 을 볼 권한이 없어요.' && !/\d{4}/.test(v), '★ 403 → 그 글만 · 4자리 0', v);
    await p.__ctx.close();
  }
  for (const biz of ['academy', 'logistics']) {
    const p = await boot(b, { org: biz + '_acme', biz });
    const r = await p.evaluate(async () => {
      const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
      const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
      currentMode = 'driver'; window._isDriverAcct = true; window._driverCarId = 'car1';
      try { initApp(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 800));
      const out = [];
      for (const t of ['drive', 'members']) { try { currentTab = t; renderByTab && renderByTab(); } catch (e) {} out.push(document.body.innerText); }
      return out.join('\n');
    });
    say(!/PIN 보기|예전에 정한 PIN/.test(r), '★ 기사 화면(' + biz + ') — 「PIN 보기」·안내 글 0', '');
    await p.__ctx.close();
  }
  {
    const p = await boot(b, { org: '_demo', biz: 'academy' });
    const r = await p.evaluate(() => {
      const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
      const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
      window.isDemoMode = function () { return true; };
      currentMode = 'admin'; try { initApp(); } catch (e) {}
      const st = (loadStaff() || [])[0] || { id: 'd1', name: '데모직원', hasPin: true };
      window.findStaff = function () { return st; };   /* 둘러보기 샘플에 직원이 없을 때도 창을 연다 */
      if (st) openStaffEdit(st.id);
      const sh = document.getElementById('staffEditSheet');
      return (st ? 'S:' : 'NOSTAFF:') + (sh ? sh.innerText : '') + '\n' + driverPinCardHtml({ id: 'car1' });
    });
    say(!/PIN 보기/.test(r) && /둘러보기에서는 PIN 을 정할 수 없어요/.test(r), '  둘러보기 — 직원 창·기사 카드에 단추 없음', r.slice(0, 40));
    await p.__ctx.close();
  }

  await b.close();
  console.log(NL + (bad ? 'X 실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('X 터짐', e && e.stack); process.exit(1); });

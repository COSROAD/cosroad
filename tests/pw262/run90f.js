/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-F(v367) 실제 크롬 — 초과 인정(출근 쪽·퇴근 쪽 따로 · 1시간 문턱) · 주말 찍은 그대로
   업종 넷 × 390·PC · 관리자: ① 대기 목록(60분 넘은 쪽만 5줄 — 같은 날 두 쪽은 두 줄) · 탭 머리 숫자 · 현황 한 줄
   ② [인정] → 그 쪽 급여가 찍은 시각대로 늘고 줄 하나 줄어듦 · [불인정] → 금액 그대로·줄 줄어듦 · 저장 꼴 {in,out}
   ③ 「✏ 시각」 창 — 60분 안 넘은 날 고르는 칸 0 · 출근 쪽만 넘은 날 출근 칸 하나 · 두 쪽 넘은 날 둘 · 옛 true 날 둘(「인정」) · 창에서 바꾸면 저장
   ④ 급여상세 창 금액 = buildPayrollData(명세서 공유·엑셀이 같은 함수를 부른다 — 소스 확인) · 넘침·오류 0
   ⑤ 기사 화면·직원(도우미) 화면에 초과 인정 글·단추 0
   ★ 바깥 요청 차단 · 실서버 0 */
const { chromium } = require('playwright');
const fs = require('fs');
const ORG = 'biz_acme';
const YM = '2026-11';
const NL = String.fromCharCode(10);
let bad = 0, n = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(64) + (got == null ? '' : String(got).slice(0, 100))); };

function seed(biz) {
  const STAFF = [{ id: 'st1', name: '김직원', phone: '', hourlyWage: 10000, mealAllow: 0, taxMode: 'free33', breakAuto: false, baseIn: '09:00', baseOut: '18:00' }];
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사' }];
  const PAY = { car1: { hourlyWage: 12000, mealAllow: 0, taxMode: 'free33', baseIn: '09:00', baseOut: '18:00' } };
  const ATT1 = { '2026-11-12': { in: '19:00', out: '21:00' }, '2026-11-13': { in: '08:41', out: '18:22' } };
  const SATT = { 'st1_2026-11-03': { in: '07:40', out: '18:20' }, 'st1_2026-11-04': { in: '09:10', out: '19:30' }, 'st1_2026-11-05': { in: '08:20', out: '18:40' },
                 'st1_2026-11-06': { in: '08:41', out: '18:22' }, 'st1_2026-11-07': { in: '07:00', out: '12:00' }, 'st1_2026-11-10': { in: '07:00', out: '20:00' }, 'st1_2026-11-11': { in: '07:40', out: '19:30' } };
  const PM = { holidays: {}, cars: {}, otOk: { 'st1_2026-11-11': true } };
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65 };
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': [], 'data/cars': ${JSON.stringify(CARS)}, 'data/courses': [],
    'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': ${JSON.stringify(STAFF)}, 'data/staffAtt': ${JSON.stringify(SATT)}, 'data/notices': [], 'data/payments': {},
    'data/driverPay': ${JSON.stringify(PAY)}, 'data/payrollManual': ${JSON.stringify(PM)},
    'carState/car1': { ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att: ${JSON.stringify(ATT1)} } };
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
async function boot(b, biz, w) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + COS_ROOT + '/index.html', { waitUntil: 'domcontentloaded' });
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
    await new Promise((r) => setTimeout(r, 300));
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const pay = (p) => p.evaluate((ym) => { const D = buildPayrollData(ym); const o = {}; D.cars.forEach((P) => { o[P.car._staff ? 'st1' : 'car1'] = { total: P.total, h: P.hsum }; }); return o; }, YM);
const rows = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#ot-pend .ot-row')).map((r) => r.innerText.replace(/\s+/g, '')));
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

(async () => {
  const b = await chromium.launch();
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const w of [390, 1280]) {
      const tag = (w === 390 ? '390' : 'PC ') + ' ' + biz.slice(0, 5);
      const p = await boot(b, biz, w);
      const host = (biz === 'academy' || biz === 'public') ? 'cars' : 'attendance';
      /* ① 현황 · 탭 숫자 · 대기 목록 */
      await p.evaluate(() => switchAdminTab('dashboard'));
      const dash = await p.evaluate(() => (document.getElementById('admin-content').innerText.match(/⏱ 초과 인정 대기 [\d,]+건[^\n]*/) || [''])[0]);
      const badge = await p.evaluate((h) => { const bt = document.querySelector('#admin-nav [data-tab="' + h + '"] .ot-badge'); return bt ? bt.textContent : ''; }, host);
      say(/대기 5건/.test(dash) && badge === '⏱5', tag + ' ★ 현황 한 줄 「대기 5건」 · ' + (host === 'cars' ? '차량/근태' : '근태') + ' 탭 머리 ⏱5', dash.slice(0, 40) + ' | ' + badge);
      await p.evaluate((h) => switchAdminTab(h), host);
      const R0 = await rows(p);
      const want = ['11/12 · 문기사 퇴근 쪽 · 기본 18:00 · 찍은 21:00 · 늦게 2시간', '11/10 · 김직원 출근 쪽 · 기본 09:00 · 찍은 07:00 · 일찍 2시간', '11/10 · 김직원 퇴근 쪽 · 기본 18:00 · 찍은 20:00 · 늦게 2시간',
                    '11/04 · 김직원 퇴근 쪽 · 기본 18:00 · 찍은 19:30 · 늦게 1시간 30분', '11/03 · 김직원 출근 쪽 · 기본 09:00 · 찍은 07:40 · 일찍 1시간 20분'];
      say(R0.length === 5 && want.every((x, i) => R0[i].indexOf(x.replace(/\s+/g, '')) === 0), tag + ' ★ 대기 5줄(60분 넘은 쪽만 · 같은 날 두 쪽은 두 줄 · 40+40·주말·옛 true 날 0)', R0.length + ' ' + (R0[0] || ''));
      /* ② 인정 · 불인정 */
      const p0 = await pay(p);
      await p.evaluate(() => document.querySelectorAll('#ot-pend .ot-row')[0].querySelectorAll('button')[0].click());
      const R1 = await rows(p); const p1 = await pay(p);
      const st1 = await p.evaluate(() => JSON.stringify(loadPayrollManual().otOk['car1_2026-11-12']));
      say(R1.length === 4 && p1.car1.total - p0.car1.total === 24000 && st1 === '{"out":true}', tag + ' ★ [인정] 퇴근 쪽 → 기사 급여 +24,000(2시간×12,000) · 줄 4 · {out:true}', p0.car1.total + '→' + p1.car1.total + ' ' + st1);
      await p.evaluate(() => document.querySelectorAll('#ot-pend .ot-row')[0].querySelectorAll('button')[1].click());
      const R2 = await rows(p); const p2 = await pay(p);
      const st2 = await p.evaluate(() => JSON.stringify(loadPayrollManual().otOk['st1_2026-11-10']));
      say(R2.length === 3 && p2.st1.total === p1.st1.total && st2 === '{"in":false}', tag + ' ★ [불인정] 출근 쪽 → 금액 그대로 · 줄 3 · {in:false}', st2);
      const badge2 = await p.evaluate((h) => { const bt = document.querySelector('#admin-nav [data-tab="' + h + '"] .ot-badge'); return bt ? bt.textContent : ''; }, host);
      say(badge2 === '⏱3', tag + '   탭 머리 숫자 따라 줄어듦', badge2);
      /* ③ 시각 창 */
      const sel = (ds) => p.evaluate((d) => { openAttTimeEdit('st1', d); const r = ['in', 'out'].filter((s) => !!document.getElementById('att-t-ot-' + s)).map((s) => s + '=' + document.getElementById('att-t-ot-' + s).value).join(','); closeAttTimeEdit(); return r; }, ds);
      const s06 = await sel('2026-11-06'), s05 = await sel('2026-11-05'), s07 = await sel('2026-11-07'), s03 = await sel('2026-11-03'), s10 = await sel('2026-11-10'), s11 = await sel('2026-11-11');
      say(s06 === '' && s05 === '' && s07 === '', tag + ' ★ 60분 안 넘은 날(19·22분 · 40+40) · 토요일 → 고르는 칸 0', JSON.stringify([s06, s05, s07]));
      say(s03 === 'in=' && s10 === 'in=n,out=' && s11 === 'in=y,out=y', tag + ' ★ 출근 쪽만 → 칸 하나 · 두 쪽 → 둘(정한 쪽 값) · 옛 true → 둘 「인정」', JSON.stringify([s03, s10, s11]));
      await p.evaluate(() => { openAttTimeEdit('st1', '2026-11-03'); document.getElementById('att-t-ot-in').value = 'y'; saveAttTimeEdit('st1', '2026-11-03'); });
      const R3 = await rows(p);
      const st3 = await p.evaluate(() => JSON.stringify(loadPayrollManual().otOk['st1_2026-11-03']));
      say(R3.length === 2 && st3 === '{"in":true}', tag + ' ★ 시각 창에서 「인정」 저장 → {in:true} · 대기 2', st3);
      /* ④ 급여상세 창 = buildPayrollData */
      const pv = await p.evaluate((ym) => { openPayrollView(ym); const t = (document.getElementById('pv-modal') || document.body).innerText; const D = buildPayrollData(ym); const ok = D.cars.every((P) => t.indexOf(fmtNum(P.total)) >= 0); try { closePayrollView(); } catch (e) {} return ok; }, YM);
      say(pv, tag + '   급여상세 창 금액 = buildPayrollData', pv);
      say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', p.__errs.join('|'));
      await p.__ctx.close();
    }
  }
  /* ⑤ 기사·도우미·직원(PIN) 화면 */
  for (const role of ['driver', 'helper']) {
    const p = await boot(b, 'academy', 390);
    await p.evaluate((rl) => { currentMode = 'driver'; window._isDriverAcct = true; if (rl === 'helper') { window._isHelperAcct = true; window._driverStaffId = 'st1'; } window._driverCarId = 'car1'; try { initApp(); } catch (e) {} }, role);
    await p.waitForTimeout(500);
    const t = await p.evaluate(() => document.body.innerText);
    say(!/초과 인정|⏱ 초과/.test(t), role + ' 화면 — 초과 인정 글·단추 0', /초과 인정/.test(t));
    await p.__ctx.close();
  }
  /* 명세서(공유)·엑셀이 같은 계산 함수를 부르는지(소스) */
  const APP = fs.readFileSync(COS_ROOT + '/index.html', 'utf8');
  const body = (name) => { const a = APP.indexOf('function ' + name + '('); return APP.slice(a, APP.indexOf('\nfunction ', a + 10)); };
  say(/buildPayrollData\(ym\)/.test(body('exportPayrollDetail')) && /buildPayrollData\(ym\)/.test(APP.slice(APP.indexOf('async function shareIssuePayslip(') - 4000, APP.indexOf('async function shareIssuePayslip(') + 3000)), '★ 엑셀·명세서(공유)도 buildPayrollData 한 벌', true);
  await b.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('Error: ' + (e && e.stack || e)); process.exit(1); });

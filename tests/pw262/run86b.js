/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드86-B(v350) 실제 크롬 390 — 기본 근무시간 · 수정 나누기
   ① 기본 칸이 빈 사람 — buildPayrollData 가 v349 와 **원 단위까지 같다**(업종 넷 · 기사·직원 · 한 달)
   ② 기본 칸을 넣으면 — 기대한 만큼 바뀐다(일찍·늦게만 줄고 지각·조퇴는 그대로) · 초과 인정 그날만 되돌림
   ③ 등록 창 두 칸 · 저장 · 기사 차량관리 두 칸
   ④ 근태 「✏ 시각」 창 — 칸 셋뿐(정보 칸 0) · 저장하면 그날 기록만 · 「👤 직원 정보 고치기 ›」 → 등록 창
   ⑤ 급여상세 — ↺ · 「기본 근무시간으로 계산한 날」 줄 · 칸 누르면 시각 창 · 넘침·오류 0
   ★ 바깥 요청 차단 · 진짜 발송·실서버 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(350);
const APP = THIS_REF ? path.join(__dirname, 'pin_run86b.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || T.thisRef(349) || '699b7f9';
const OLD = path.join(__dirname, 'old_index86b.html');
const ORG = 'biz_acme';
const YM = '2026-11';

function seed(biz, ex) {
  ex = ex || {};
  const STAFF = [{ id: 'st1', name: '김직원', phone: '', hourlyWage: 10000, mealAllow: 50000, taxMode: 'free33', breakAuto: true, baseIn: ex.sIn || '', baseOut: ex.sOut || '' },
                 { id: 'st2', name: '박직원', phone: '', hourlyWage: 11000, mealAllow: 0, taxMode: 'insure4', breakAuto: false }];
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사' }, { id: 'car2', name: '2호차', driver: '두기사' }];
  const PAY = { car1: { hourlyWage: 12000, mealAllow: 100000, taxMode: 'free33', baseIn: ex.dIn || '', baseOut: ex.dOut || '' }, car2: { hourlyWage: 13000, taxMode: 'insure4' } };
  const ATT1 = { '2026-11-02': { in: '08:41', out: '18:22' }, '2026-11-03': { in: '09:10', out: '17:30' }, '2026-11-07': { in: '07:55', out: '19:05' }, '2026-11-10': { in: '22:00', out: '02:30' }, '2026-11-11': { in: '09:00' } };
  const ATT2 = { '2026-11-02': { in: '08:00', out: '20:00' } };
  const SATT = { 'st1_2026-11-02': { in: '08:30', out: '18:40' }, 'st1_2026-11-04': { in: '09:00', out: '13:00' }, 'st1_2026-11-05': { in: '09:05', out: '12:58' }, 'st2_2026-11-06': { in: '06:00', out: '23:00' } };
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65 };
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': [], 'data/cars': ${JSON.stringify(CARS)}, 'data/courses': [],
    'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': ${JSON.stringify(STAFF)}, 'data/staffAtt': ${JSON.stringify(SATT)}, 'data/notices': [], 'data/payments': {},
    'data/driverPay': ${JSON.stringify(PAY)}, 'data/payrollManual': ${JSON.stringify(ex.pm || {})},
    'carState/car1': { ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att: ${JSON.stringify(ATT1)} },
    'carState/car2': { ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att: ${JSON.stringify(ATT2)} } };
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
async function boot(b, file, biz, ex) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, ex));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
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
const payOf = (p) => p.evaluate((ym) => {
  const D = buildPayrollData(ym);
  return D.cars.map((P) => ({ who: P.car.driver, total: P.total, ded: P.ded, after: P.after, net: P.net, h: P.hsum, hours: P.hours }));
}, YM);

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  /* ═══ ① 빈칸 = v349 원 단위 ═══ */
  console.log('\n① 기본 칸이 빈 사람 — 급여가 v349 와 원 단위까지 같다');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    const pn = await boot(b, APP, biz); const now = await payOf(pn); await pn.__ctx.close();
    const po = await boot(b, OLD, biz); const old = await payOf(po); await po.__ctx.close();
    const a = JSON.stringify(now), o = JSON.stringify(old);
    say(a === o && now.length === 4, ('★ [' + biz + '] 기사 둘·직원 둘 — 시간·급여·공제·실급여 모두 같음').padEnd(54) + now.map((x) => x.who + ' ' + x.net.toLocaleString()).join(' · '));
  }

  /* ═══ ② 기본 칸을 넣으면 ═══ */
  console.log('\n② 기본 09:00~18:00 을 넣으면');
  {
    const p0 = await boot(b, APP, 'logistics'); const base = await payOf(p0); await p0.__ctx.close();
    const p = await boot(b, APP, 'logistics', { dIn: '09:00', dOut: '18:00', sIn: '09:00', sOut: '18:00' });
    const got = await payOf(p);
    const d0 = base[0], d1 = got[0];    /* 문기사 */
    /* 11/2 08:41~18:22 → 9시간(기본 8 + 잔업 1) · 11/3 지각·조퇴 그대로 8.33 · 11/7 07:55~19:05(토) → 9시간 특근 · 11/10 22:00~02:30 → 기본 밖 0 */
    say(d1.hours['기본'][1] === 8 && d1.hours['잔업'][1] === 1 && d0.hours['잔업'][1] === 1.68, ('★ 11/2 08:41~18:22 → 잔업 1.68h → 1h(기본 시간까지만)').padEnd(54) + d0.hours['잔업'][1] + '→' + d1.hours['잔업'][1]);
    say(d1.hours['기본'][2] === d0.hours['기본'][2] && d1.hours['기본'][2] === 8, ('  11/3 지각 09:10·조퇴 17:30 → 실제 그대로(8.33h 중 기본 8)').padEnd(54) + d0.hours['기본'][2] + '=' + d1.hours['기본'][2]);
    say(d1.hours['특근'][6] === 9 && d0.hours['특근'][6] === 11.17, ('  11/7(토) 07:55~19:05 → 특근 11.17h → 9h').padEnd(54) + d0.hours['특근'][6] + '→' + d1.hours['특근'][6]);
    say(d1.hours['기본'][9] === '' || d1.hours['기본'][9] === 0, ('  11/10 22:00~02:30(기본 밖) → 0(초과 인정으로만)').padEnd(54) + JSON.stringify(d1.hours['기본'][9]));
    say(d1.net < d0.net, ('  실급여 줄어듦').padEnd(54) + d0.net.toLocaleString() + '→' + d1.net.toLocaleString());
    say(JSON.stringify(got[1]) === JSON.stringify(base[1]), ('  기본 칸 없는 두기사는 그대로').padEnd(54));
    /* 초과 인정 — 11/2 만 */
    await p.evaluate(() => { payOtSet('car1', '2026-11-02', true); });
    const ot = await payOf(p);
    say(ot[0].hours['잔업'][1] === 1.68 && ot[0].hours['특근'][6] === 9, ('★ 11/2 「초과 인정」 → 그날만 1.68h · 11/7 은 그대로 9h').padEnd(54) + ot[0].hours['잔업'][1] + ' · ' + ot[0].hours['특근'][6]);
    const pm = await p.evaluate(() => JSON.stringify(loadPayrollManual().otOk || {}));
    say(pm === '{"car1_2026-11-02":true}', ('  기록 = payrollManual.otOk[car1_2026-11-02]').padEnd(54) + pm);
    const sv = await p.evaluate(() => JSON.stringify(((window.__srv['biz_acme'] || {})['data/payrollManual'] || {}).otOk || {}));
    say(/car1_2026-11-02/.test(sv), ('  서버(가짜)에도 그 칸만 얹힘(saveMapKey)').padEnd(54) + sv);
    /* 직원 휴게 — 11/2 08:30~18:40 → 09:00~18:00 = 540 − 60 = 8h */
    say(got[2].hours['기본'][1] === 8 && got[2].hours['잔업'][1] === '' , ('  직원 11/2 08:30~18:40 → 9h − 휴게 1h = 기본 8 · 잔업 0').padEnd(54) + got[2].hours['기본'][1] + '/' + JSON.stringify(got[2].hours['잔업'][1]));
    await p.__ctx.close();
  }

  /* ═══ ③ ④ ⑤ 화면 ═══ */
  console.log('\n③④⑤ 화면 — 등록 창 · 시각 창 · 급여상세');
  for (const biz of ['academy', 'logistics']) {
    const p = await boot(b, APP, biz, { dIn: '09:00', dOut: '18:00' });
    /* ③ 등록 창 두 칸 · 저장 */
    const r3 = await p.evaluate(async () => {
      openStaffEdit('st1');
      const has = !!document.getElementById('st-bin') && !!document.getElementById('st-bout');
      document.getElementById('st-bin').value = '09:00'; document.getElementById('st-bout').value = '18:00';
      await saveStaffEdit('st1');
      await new Promise((r) => setTimeout(r, 200));
      const s = findStaff('st1'); return { has, bin: s.baseIn, bout: s.baseOut, name: s.name, wage: s.hourlyWage };
    });
    say(r3.has && r3.bin === '09:00' && r3.bout === '18:00' && r3.name === '김직원' && r3.wage === 10000, ('★ [' + biz + '] 등록 창 「기본 출근·퇴근」 두 칸 · 저장 · 다른 칸 그대로').padEnd(54) + JSON.stringify(r3));
    /* ④ 근태 화면 「✏ 시각」 */
    const r4 = await p.evaluate(async () => {
      switchTab('admin'); currentAdminTab = (getBizType() === 'logistics' || getBizType() === 'delivery') ? 'attendance' : 'cars';
      renderAdminTab(currentAdminTab);
      driverAttViewDate = '2026-11-02'; try { refreshDriverAttHost(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 200));
      const btns = Array.from(document.querySelectorAll('#admin-content button')).filter((x) => x.textContent.trim() === '✏ 시각');
      const status = document.getElementById('admin-content').textContent.replace(/\s+/g, ' ');
      const k = Array.from(document.querySelectorAll('#admin-content button')).filter((x) => x.textContent.trim() === '수정').length;
      btns[btns.length - 2].click();      /* 김직원(직원 첫 줄) — 기사 둘 다음 */
      const m = document.getElementById('att-time-modal');
      const inputs = m ? Array.from(m.querySelectorAll('input')).map((x) => x.id) : [];
      const link = m ? m.textContent.indexOf('👤 직원 정보 고치기 ›') >= 0 : false;
      return { n: btns.length, k, inputs: inputs.join(','), link, calc: /계산: 출근 08:41 → 09:00 · 퇴근 18:22 → 18:00/.test(status), sCalc: /계산: 출근 08:30 → 09:00 · 퇴근 18:40 → 18:00/.test(status) };
    });
    say(r4.n === 4 && r4.k === 0, ('★ 근태 줄마다 「✏ 시각」(기사 둘·직원 둘) · 「수정」 단추 0').padEnd(54) + r4.n + '/' + r4.k);
    say(r4.inputs === 'att-t-in,att-t-out,att-t-ot' && r4.link, ('★ 시각 창 칸 = 출근·퇴근·초과 인정뿐 · 정보 줄 하나').padEnd(54) + r4.inputs);
    say(r4.calc && r4.sCalc, ('  근태 줄에 「(계산: 출근 08:41 → 09:00 …)」 바뀐 날만').padEnd(54) + r4.calc + '/' + r4.sCalc);
    const r4b = await p.evaluate(async () => {
      document.getElementById('att-t-out').value = '17:45'; document.getElementById('att-t-ot').checked = true;
      saveAttTimeEdit('st1', '2026-11-02');
      await new Promise((r) => setTimeout(r, 300));
      const a = loadDriverAtt()['st1_2026-11-02'];
      const other = loadDriverAtt()['st1_2026-11-04'];
      return { a: JSON.stringify(a), ot: payOtOk('st1', '2026-11-02'), other: JSON.stringify(other), modal: !!document.getElementById('att-time-modal'), name: findStaff('st1').name, wage: findStaff('st1').hourlyWage };
    });
    say(r4b.a === '{"in":"08:30","out":"17:45"}' && r4b.ot && r4b.other === '{"in":"09:00","out":"13:00"}' && !r4b.modal && r4b.name === '김직원' && r4b.wage === 10000,
      ('★ 저장 → 그날 기록만 · 초과 인정 켜짐 · 정보 그대로').padEnd(54) + JSON.stringify(r4b));
    const r4c = await p.evaluate(() => { openAttTimeEdit('st1', '2026-11-02'); attTimeToInfo('st1'); const ok = !!document.getElementById('staffEditSheet') && !document.getElementById('att-time-modal'); closeStaffEdit(); return ok; });
    say(r4c, ('  「👤 직원 정보 고치기 ›」 → 등록 창(시각 창은 닫힘)').padEnd(54));
    /* ⑤ 급여상세 */
    const r5 = await p.evaluate(async () => {
      payOtSet('st1', '2026-11-02', false);
      openPayrollView('2026-11'); await new Promise((r) => setTimeout(r, 300));
      const m = document.getElementById('pv-modal'); const t = m.textContent;
      const marks = m.querySelectorAll('sup').length;
      const cell = Array.from(m.querySelectorAll('td[onclick^="openAttTimeEdit"]'))[0];
      if (cell) cell.click();
      const opened = !!document.getElementById('att-time-modal');
      closeAttTimeEdit();
      const over = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      return { note: /↺ 기본 근무시간으로 계산한 날 — 11\/2 출근 08:41 → 09:00 · 퇴근 18:22 → 18:00/.test(t), marks, opened, over };
    });
    say(r5.note && r5.marks >= 2 && r5.opened && !r5.over, ('★ 급여상세 ↺ · 「계산한 날」 줄 · 칸 누르면 시각 창 · 넘침 0').padEnd(54) + JSON.stringify(r5));
    /* 기사 차량관리 두 칸 */
    const r6 = await p.evaluate(async () => { switchTab('admin'); currentAdminTab = 'cars'; renderAdminTab('cars'); await new Promise((r) => setTimeout(r, 200));
      const ins = Array.from(document.querySelectorAll('#admin-content input[type="time"]'));
      return { n: ins.length, v: ins.slice(0, 2).map((x) => x.value).join('~') }; });
    say(r6.n >= 2 && r6.v === '09:00~18:00', ('  차량관리 기사 「기본 근무」 두 칸(driverPay)').padEnd(54) + JSON.stringify(r6));
    say(p.__errs.length === 0, ('  페이지 오류 0').padEnd(54) + p.__errs.join(' | '));
    await p.__ctx.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

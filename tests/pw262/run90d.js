/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-D(v365) 실제 크롬 — 오래 열어 둔 탭이 자정을 넘으면 「오늘」을 다시 정한다
   시계(서울) 2026-12-08 23:59 화 → 2분 당김 → 12-09 00:01 수 · 업종 넷 × 관리자·기사·도우미·출석 기기 × 390·PC:
   ① 머리줄 날짜·요일 탭·날짜 칸(출결·명세서 작성일)·연월 · 직접 고른 날짜(지난 날 조회)는 그대로
   ② 입력 중이면 안 바꿈 → 칸에서 나오면 바뀜(관리자) · 기사·도우미 **운행 중**이면 안 바꿈 → 퇴근 뒤 바뀜 · 기록 칸(기기 저장) 날짜 그대로
   ③ 출석 기기 — 다시 그리지 않음(누르던 PIN 그대로) · 오늘 값은 바뀜
   ④ 넘침 0 · 오류 0 · 자정 전(23:59:30)에는 아무것도 안 바뀜(대조)
   ★ 바깥 요청 전부 차단 · 실서버 0 */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(60) + (got == null ? '' : String(got).slice(0, 110))); };
const APPV = Number((/const APP_VERSION = (\d+);/.exec(fs.readFileSync(COS_ROOT + '/index.html', 'utf8')) || [])[1]);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
function serve() {
  const srv = http.createServer((req, res) => { let q = String(req.url).split('?')[0]; if (q === '/') q = '/index.html'; const f = path.join(COS_ROOT, decodeURIComponent(q));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const state = (p) => p.evaluate(() => ({
  head: (document.getElementById('today-date') || {}).textContent || '', day: currentDay, now: _dayNow, pend: _dayPend,
  att: attViewDate, inv: invoiceDate, drvAtt: driverAttViewDate, deliv: deliverySelDate, pay: payViewYear + '-' + payViewMonth
}));
async function open(b, S, w) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  await p.clock.install({ time: new Date('2026-12-08T23:59:00+09:00') });
  await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window._demoTourSeen=true; window.alert=function(){}; window.confirm=function(){return true;};');
  await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
  await p.route('**/version.json*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: APPV }) }));
  await p.goto('http://127.0.0.1:' + S.port + '/index.html?org=_demo', { waitUntil: 'domcontentloaded' });
  await p.clock.runFor(3000);
  await p.waitForFunction(() => typeof dayRollCheck === 'function' && typeof verFound === 'function', {}, { timeout: 25000 });
  p.__errs = errs;
  return { ctx, p };
}
async function asRole(p, biz, role) {
  await p.evaluate(({ bz, rl }) => {
    window._userBizType = bz;
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    if (rl === 'kiosk') { window._kioskOrg = '_demo'; onKioskLoggedIn(); return; }
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    currentMode = (rl === 'admin') ? 'admin' : 'driver';
    if (rl === 'driver') window._isDriverAcct = true;
    if (rl === 'helper') window._isHelperAcct = true;
    try { initApp(); } catch (e) {}
  }, { bz: biz, rl: role });
  await p.clock.runFor(1500);
}
const fire = (p) => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
const pastMidnight = async (p) => { await p.clock.runFor(2 * 60 * 1000); };

(async () => {
  const b = await chromium.launch();
  const S = await serve();

  console.log('════ ① 업종 × 역할 × 폭 — 23:59 화 → 00:01 수');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const role of ['admin', 'driver', 'helper', 'kiosk']) {
      for (const w of [390, 1280]) {
        const { ctx, p } = await open(b, S, w);
        await asRole(p, biz, role);
        const tag = (w === 390 ? '390' : 'PC ') + ' ' + biz.slice(0, 5) + ' ' + role;
        /* 지난 날짜를 「직접 골라 둔」 칸 하나 — 바뀌면 안 된다 */
        await p.evaluate(() => { deliverySelDate = '2026-12-01'; });
        const s0 = await state(p);
        await fire(p);
        const s1 = await state(p);
        say(s1.now === '2026-12-08' && s1.day === s0.day && s1.att === s0.att, tag + '   (대조) 자정 전 확인 → 그대로', s1.now + ' ' + s1.day);
        const ls0 = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => /driver_att|dropoff|delivery_done|ride/.test(k)).sort().map((k) => [k, localStorage.getItem(k)])));
        if (role === 'kiosk') {
          await p.evaluate(() => { pinInput = '12'; renderPinDisplay(); window.__ks = document.getElementById('kiosk-screen'); });
          await pastMidnight(p); await fire(p);
          const k = await p.evaluate(() => ({ same: window.__ks === document.getElementById('kiosk-screen'), pin: pinInput, now: _dayNow }));
          say(k.same && k.pin === '12' && k.now === '2026-12-09', tag + ' ★ 출석 기기 — 다시 안 그림 · 누르던 PIN 그대로 · 오늘 값 바뀜', JSON.stringify(k));
        } else if (role === 'driver' || role === 'helper') {
          await p.evaluate(() => { _demoPunch.in = '22:00'; _demoPunch.out = ''; });
          await pastMidnight(p); await fire(p);
          const sd = await state(p);
          say(sd.now === '2026-12-08' && sd.pend === true && sd.day === s0.day && sd.head === s0.head, tag + ' ★ 운행 중 → 안 바꿈(미룸) · 운행 시작한 날 화면 그대로', sd.now + ' pend=' + sd.pend + ' ' + sd.day);
          await p.evaluate(() => { _demoPunch.out = '00:03'; });
          await fire(p);
          const se = await state(p);
          say(se.now === '2026-12-09' && se.day === '수' && /12월 9일 \(수\)/.test(se.head) && se.att === '2026-12-09' && se.drvAtt === '2026-12-09', tag + ' ★ 퇴근 뒤 → 오늘·요일·머리줄·날짜 칸 바뀜', se.head + ' ' + se.day);
          say(se.deliv === '2026-12-01', tag + '   직접 고른 날짜 그대로', se.deliv);
        } else {
          await p.evaluate(() => { const i = document.createElement('input'); i.id = 'x90d'; document.body.appendChild(i); i.focus(); });
          await pastMidnight(p); await fire(p);
          const st = await state(p);
          say(st.now === '2026-12-08' && st.pend === true && st.day === s0.day, tag + ' ★ 입력 중 → 안 바꿈(미룸)', st.now + ' pend=' + st.pend);
          await p.evaluate(() => { const i = document.getElementById('x90d'); i.blur(); i.remove(); });
          await fire(p);
          const se = await state(p);
          say(se.now === '2026-12-09' && se.day === '수' && /12월 9일 \(수\)/.test(se.head) && se.att === '2026-12-09' && se.inv === '2026-12-09' && se.pay === '2026-12', tag + ' ★ 칸에서 나온 뒤 → 오늘·요일·머리줄·날짜 칸 바뀜', se.head + ' ' + se.day + ' ' + se.inv);
          say(se.deliv === '2026-12-01', tag + '   직접 고른 날짜 그대로', se.deliv);
        }
        const ls1 = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => /driver_att|dropoff|delivery_done|ride/.test(k)).sort().map((k) => [k, localStorage.getItem(k)])));
        say(ls0 === ls1, tag + '   기록 칸(출퇴근·하차·납품·탑승) 날짜 옮김 0', ls0.length + 'B');
        say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', p.__errs.join('|'));
        await ctx.close();
      }
    }
  }

  console.log(NL + '════ ② 요일을 직접 고른 탭은 그대로 · 탑승 토글은 넘어감');
  {
    const { ctx, p } = await open(b, S, 390);
    await asRole(p, 'academy', 'admin');
    await p.evaluate(() => { currentDay = '금'; members.forEach((m) => { m.on = false; m.offDay = '2026-12-08'; }); });
    await pastMidnight(p); await fire(p);
    const r = await p.evaluate(() => ({ day: currentDay, now: _dayNow, on: members.filter((m) => m.on === false).length, all: members.length }));
    say(r.day === '금' && r.now === '2026-12-09', '★ 금요일 탭을 골라 두었으면 그대로', JSON.stringify(r));
    say(r.on === 0 && r.all > 0, '★ 어제 끈 탑승 토글은 오늘 켜짐(rideRollover)', r.on + '/' + r.all);
    await ctx.close();
  }

  await b.close(); S.srv.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('Error: ' + (e && e.stack || e)); process.exit(1); });

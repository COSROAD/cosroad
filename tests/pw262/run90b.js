/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-B(v363) 실제 크롬 — 새 판 띠 · 캐시 피하는 새로고침 · 앱 오류 모으기
   ① 업종 넷 × 역할 여섯(관리자·기사·도우미·출석 기기·둘러보기·마스터) × 390·PC:
      가짜 version.json = APP_VERSION+1 → 열 때 `_v` 붙인 새로고침 한 번 → 뜬 뒤 `_v` 지워짐 · `org` 그대로 →
      (그래도 옛 판) 띠 보임 · 머리줄·둘러보기 띠와 겹침 0 · 넘침 0 · 오류 0 · 단추 누르면 `_v` 새로고침
   ② 저절로 안 함(띠만) — 입력 중 · 창 열림 · 저장 중 · 기사 운행 중 / 아무것도 없으면 저절로(대조)
   ③ 출석 기기 — 1분 가만히 → 저절로 · 누르고 있으면 안 함 · 기기 칸(로그인 유지)은 그대로
   ④ 다시 확인 — 보일 때(visibilitychange) · 30분(시계 당김)
   ⑤ 오류 — 일부러 던짐 → client-log 한 건(칸 일곱 · 업체·주소 0 · 번호 가림) · 같은 오류 두 번째 0 · 확장 오류 0
   ★ 바깥 요청 전부 차단 · version.json·client-log 는 가짜 · 실서버 0 */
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
const wait = (p, ms) => p.waitForTimeout(ms || 300);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function open(b, S, opt) {
  const ctx = await b.newContext({ viewport: { width: opt.w || 390, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.__ver = 0; p.__nav = []; p.__logs = [];
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  p.on('framenavigated', (fr) => { if (fr === p.mainFrame()) p.__nav.push(fr.url()); });
  if (opt.clock) await p.clock.install({ time: new Date('2026-12-08T10:00:00+09:00') });
  await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window._demoTourSeen=true; window.alert=function(){}; window.confirm=function(){return true;};');
  await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
  await p.route('**/version.json*', (r) => { p.__ver++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: opt.ver == null ? APPV + 1 : opt.ver }) }); });
  await p.route('https://cosroad.vercel.app/api/client-log', (r) => { p.__logs.push(r.request().postData() || ''); return r.fulfill({ status: 204, body: '' }); });
  p.__errs = errs;
  await p.goto('http://127.0.0.1:' + S.port + '/index.html?org=' + (opt.org || '_demo'), { waitUntil: 'domcontentloaded' });
  return { ctx, p };
}
async function settle(p) { await p.waitForFunction(() => typeof verFound === 'function' && document.readyState !== 'loading' && _verLastAt > 0 && !_verBusy && !/[?&]_v=/.test(location.search), {}, { timeout: 25000 }); await wait(p, 600); }
async function asRole(p, biz, role) {
  await p.evaluate(({ bz, rl }) => {
    window._userBizType = bz;
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    if (rl === 'driver') { currentMode = 'driver'; window._isDriverAcct = true; }
    else if (rl === 'helper') { currentMode = 'driver'; window._isHelperAcct = true; }
    else if (rl === 'kiosk') { window._kioskOrg = '_test'; }
    else if (rl === 'demo') { currentMode = 'admin'; try { ensureDemoBuyBar(); } catch (e) {} }
    else { currentMode = 'admin'; }
    try { verBandPad(); } catch (e) {}
  }, { bz: biz, rl: role });
  await wait(p, 200);
}

(async () => {
  const b = await chromium.launch();
  const S = await serve();

  console.log('════ ① 업종 × 역할 × 폭 — 열 때 새로고침 한 번 → 띠');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const role of ['admin', 'driver', 'helper', 'kiosk', 'demo', 'master']) {
      for (const w of [390, 1280]) {
        const org = role === 'master' ? 'admin' : '_demo';
        const { ctx, p } = await open(b, S, { w, org });
        await settle(p);
        for (let t = 0; t < 60; t++) { const ok = await p.evaluate(() => !!document.getElementById('ver-band') && !/[?&]_v=/.test(location.search)).catch(() => false); if (ok && p.__nav.some((u) => /_v=/.test(u))) break; await wait(p, 250); }
        const tag = (w === 390 ? '390' : 'PC ') + ' ' + biz.slice(0, 5) + ' ' + role;
        const navV = p.__nav.filter((u) => /[?&]_v=\d+/.test(u)).length;
        const url = p.url();
        await asRole(p, biz, role);
        const g = await p.evaluate(() => {
          const band = document.getElementById('ver-band'); if (!band) return null;
          const r = band.getBoundingClientRect(); const cs = getComputedStyle(band);
          const demo = document.getElementById('demo-buy-bar'); const dr = demo ? demo.getBoundingClientRect() : null;
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { txt: band.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), vis: cs.display !== 'none' && cs.visibility !== 'hidden',
            pad: parseFloat(getComputedStyle(document.body).paddingTop), demoTop: dr ? Math.round(dr.top) : null, onTop: !!(hit && band.contains(hit)),
            x: /✕|×/.test(band.innerText), fs: getComputedStyle(band).fontSize === getComputedStyle(document.body).fontSize, bg: cs.backgroundColor };
        });
        say(navV === 1 && !/_v=/.test(url) && /[?&]org=/.test(url) && url.indexOf('org=' + org) >= 0, tag + ' ★ _v 새로고침 한 번 · _v 지워짐 · org 그대로', 'nav_v=' + navV + ' ' + url.replace(/^http:\/\/127\.0\.0\.1:\d+/, ''));
        const want = '새 판(v' + (APPV + 1) + ')이 나왔어요 지금 새로고침';
        say(!!g && g.txt === want && g.vis && g.top === 0 && g.onTop && !g.x && g.fs, tag + ' ★ 띠(맨 위 · ✕ 없음 · 앱 글자 크기)', g ? g.txt : ('NULL ' + p.__nav.map((u) => u.replace(/^http:\/\/127\.0\.0\.1:\d+/, '')).join(' > ') + ' errs=' + p.__errs.join('|') + ' ver=' + p.__ver + ' st=' + (await p.evaluate(() => JSON.stringify({ nv: _verNew, busy: _verBusy, la: _verLastAt, ss: sessionStorage.length, kids: document.body.children.length })).catch((e) => 'E'))));
        say(!!g && g.pad >= g.h && (g.demoTop == null || g.demoTop >= g.h) && !/254, 229/.test(g.bg), tag + '   본문·둘러보기 띠 밀림(겹침 0) · 카톡 노랑 아님', g && ('pad ' + g.pad + ' h ' + g.h + ' demo ' + g.demoTop));
        say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', p.__errs.join('|'));
        if (biz === 'academy' && w === 390) {
          const before = p.__nav.length;
          await p.click('#ver-band button'); await wait(p, 800);
          const nv = p.__nav.slice(before);
          say(nv.some((u) => /[?&]_v=\d+/.test(u)) && /[?&]org=/.test(p.url()) && !/_v=/.test(p.url()), tag + ' ★ 단추 → _v 새로고침 · 뜬 뒤 _v 지움', p.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, ''));
        }
        await ctx.close();
      }
    }
  }

  console.log(NL + '════ ② 저절로 안 하는 때(띠만) · 대조');
  const cases = [
    ['입력 중', () => { const i = document.createElement('input'); i.id = 'x90b'; document.body.appendChild(i); i.focus(); }],
    ['창 열림', () => { openHelperChat(); document.activeElement && document.activeElement.blur && document.activeElement.blur(); }],
    ['저장 중', () => { _csSaveRun = Promise.resolve(); }],
    ['기사 운행 중', () => { currentMode = 'driver'; window._isDriverAcct = true; _demoPunch.in = '08:00'; _demoPunch.out = ''; }],
    ['(대조) 아무것도 없음', () => {}]
  ];
  for (const [name, setup] of cases) {
    const { ctx, p } = await open(b, S, { ver: APPV });
    await settle(p);
    await p.evaluate(() => { const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide'); const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block'; try { sessionStorage.clear(); } catch (e) {} });
    await p.evaluate('(' + setup.toString() + ')()');
    const auto = await p.evaluate(() => verAutoOk());
    const before = p.__nav.length;
    await p.evaluate((v) => verFound(v, 'open'), APPV + 1); await wait(p, 900);
    const navd = p.__nav.slice(before).some((u) => /_v=/.test(u));
    const band = await p.evaluate(() => !!document.getElementById('ver-band'));
    if (name.indexOf('대조') >= 0) say(auto && navd, '★ ' + name + ' → 저절로 새로고침(_v)', 'auto=' + auto + ' nav=' + navd);
    else say(!auto && !navd && band, '★ ' + name + ' → 저절로 안 함 · 띠만', 'auto=' + auto + ' nav=' + navd + ' band=' + band);
    await ctx.close();
  }

  console.log(NL + '════ ③ 출석 기기 — 1분 가만히');
  {
    const { ctx, p } = await open(b, S, { ver: APPV });
    await settle(p);
    await p.evaluate((v) => { window._kioskOrg = '_test'; localStorage.setItem('cos_kiosk_keep90b', '1'); _verTouchAt = Date.now(); verFound(v, 'timer'); }, APPV + 1);
    const b0 = p.__nav.length;
    await wait(p, 11000);
    say(!p.__nav.slice(b0).some((u) => /_v=/.test(u)), '  1분 안(방금 누름) → 저절로 안 함 · 띠만', 'nav ' + (p.__nav.length - b0));
    await p.evaluate(() => { _verTouchAt = Date.now() - 61000; });
    await wait(p, 11000);
    const navd = p.__nav.slice(b0).some((u) => /_v=/.test(u));
    await p.waitForFunction(() => typeof verFound === 'function', {}, { timeout: 25000 }).catch(() => {});
    const keep = await p.evaluate(() => localStorage.getItem('cos_kiosk_keep90b'));
    say(navd && keep === '1' && /org=_demo/.test(p.url()), '★ 1분 가만히 → 저절로 _v 새로고침 · 기기 칸 그대로 · org 그대로', 'nav=' + navd + ' keep=' + keep);
    await ctx.close();
  }
  {
    const { ctx, p } = await open(b, S, { ver: APPV });
    await settle(p);
    await p.evaluate((v) => { _verTouchAt = Date.now() - 61000; verFound(v, 'timer'); }, APPV + 1);
    const b0 = p.__nav.length; await wait(p, 11000);
    say(!p.__nav.slice(b0).some((u) => /_v=/.test(u)), '  (대조) 출석 기기가 아니면 가만히 있어도 띠만', 'nav ' + (p.__nav.length - b0));
    await ctx.close();
  }

  console.log(NL + '════ ④ 다시 확인 — 보일 때 · 30분');
  {
    const { ctx, p } = await open(b, S, { ver: APPV });
    await settle(p);
    const v0 = p.__ver;
    await p.evaluate(() => { _verLastAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); await wait(p, 500);
    const v1 = p.__ver;
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await wait(p, 500);
    say(v1 === v0 + 1 && p.__ver === v1, '★ 보일 때 확인 한 번 · 1분 안에 또 보이면 안 함', v0 + '→' + v1 + '→' + p.__ver);
    await p.route('**/version.json*', (r) => { p.__ver++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: APPV + 1 }) }); });
    await p.evaluate(() => { _verLastAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); await wait(p, 600);
    const band = await p.evaluate(() => !!document.getElementById('ver-band'));
    say(band && !p.__nav.some((u) => /_v=/.test(u)), '★ 보일 때 새 판 알아챔 → 띠(저절로 새로고침 안 함)', 'band=' + band);
    await ctx.close();
  }
  {
    const { ctx, p } = await open(b, S, { ver: APPV, clock: true });
    await p.clock.runFor(5000);
    await p.waitForFunction(() => typeof verFound === 'function', {}, { timeout: 25000 });
    const v0 = p.__ver;
    await p.clock.runFor(29 * 60 * 1000); await wait(p, 200);
    const v1 = p.__ver;
    await p.clock.runFor(60 * 1000 + 1000); await wait(p, 500);
    say(v1 === v0 && p.__ver === v0 + 1, '★ 30분 타이머 — 29분엔 0 · 30분에 한 번', v0 + '→' + v1 + '→' + p.__ver);
    await ctx.close();
  }

  console.log(NL + '════ ⑤ 앱 오류 모으기');
  {
    const { ctx, p } = await open(b, S, { ver: APPV });
    await settle(p);
    await asRole(p, 'logistics', 'admin');
    await p.evaluate(() => { setTimeout(() => { throw new Error('boom90b 010-1111-2222 x@y.com'); }, 0); }); await wait(p, 500);
    await p.evaluate(() => { setTimeout(() => { throw new Error('boom90b 010-1111-2222 x@y.com'); }, 0); }); await wait(p, 500);
    say(p.__logs.length === 1, '★ 일부러 오류 → client-log 한 건 · 같은 오류 두 번째 0', p.__logs.length);
    let j = {}; try { j = JSON.parse(p.__logs[0] || '{}'); } catch (e) {}
    say(Object.keys(j).sort().join(',') === 'at,kind,msg,role,tab,ua,v' && j.v === APPV && j.kind === 'logistics' && j.role === 'demo', '★ 칸 일곱 · 판·업종·역할', JSON.stringify(j).slice(0, 110));
    say(!/010-1111|x@y\.com|_demo|127\.0\.0\.1|org=/.test(p.__logs[0] || '') && /\[번호\]/.test(j.msg || '') && /^[\w.\-]*:\d+:\d+$/.test(j.at || ''), '★ 번호·메일 가림 · 업체·주소창 0 · 파일 이름만', (j.msg || '') + ' @' + j.at);
    await p.evaluate(() => { window.dispatchEvent(new ErrorEvent('error', { message: 'ext boom', filename: 'chrome-extension://abc/inpage.js', lineno: 1, colno: 1 })); }); await wait(p, 300);
    await p.evaluate(() => { window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.', filename: '', lineno: 0, colno: 0 })); }); await wait(p, 300);
    say(p.__logs.length === 1, '★ 확장 프로그램 오류·파일 없는 Script error. 안 감', p.__logs.length);
    await p.evaluate(() => { Promise.reject(new Error('rej90b')); }); await wait(p, 500);
    say(p.__logs.length === 2 && /\(promise\) rej90b/.test(p.__logs[1] || ''), '  unhandledrejection 도 한 건', (p.__logs[1] || '').slice(0, 80));
    const seen = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('cos_clog_seen')).k.length; } catch (e) { return -1; } });
    say(seen === 2, '  기기 칸 cos_clog_seen = 보낸 두 건', seen);
    await p.evaluate(() => { for (let i = 0; i < 15; i++) setTimeout(() => { throw new Error('many90b ' + i); }, 0); }); await wait(p, 800);
    say(p.__logs.length === 10, '★ 한 페이지 최대 10건', p.__logs.length);
    await ctx.close();
  }

  await b.close(); S.srv.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('Error: ' + (e && e.stack || e)); process.exit(1); });

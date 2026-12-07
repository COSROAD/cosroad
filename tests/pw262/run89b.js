/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드89-B(v359) 실제 크롬 390·360 — 코스 지식 서버 고정 · 사용법 단추 가림
   ① 앱(둘러보기 · 업종 넷): AI 요청은 q·role·kb 만(kb = 그 업종 · 지식 글 0) · 페이지의 helperKnowledge() = 서버 사본 KB[업종](바이트)
   ② 홈: AI 요청 kb:'home' 만 · homeKnowledge() = KB.home
   ③ 사용법 단추(둘러보기 · 업종 넷 × 390·360): 코스 챗 창이 열리면 숨김 → 챗 아래 단추(🤖·문의)를 실제로 누를 수 있음(elementFromPoint)
      · 닫으면 다시 보임 · 다른 창(PIN 판)이 열려도 숨김
   ④ 코스 단추 「창 열림 → 빼꼼」(80-D) — 지금은 PIN 판이 열리면 빼꼼 · 대조: v358(fad56d2) 글로는 빼꼼 안 됨(전역 목록이 비어서)
   ★ 바깥 요청 전부 차단 · helper-chat 은 가짜 창구(진짜 Anthropic 0) */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const { execSync } = require('child_process');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(58) + (got == null ? '' : String(got).slice(0, 100))); };
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const KB = new Function(LF(fs.readFileSync(COS_ROOT + '/lib/helper-kb.js', 'utf8')).replace('export const KB =', 'return'))();
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
function serve() {
  const srv = http.createServer((req, res) => {
    let q = String(req.url || '/').split('?')[0]; if (q === '/') q = '/home.html';
    const f = path.join(COS_ROOT, decodeURIComponent(q));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
async function aiRoute(p) {
  p.__ai = [];
  await p.route('https://cosroad.vercel.app/api/helper-chat', (r) => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    p.__ai.push(b);
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, answer: '가짜 AI 답' }) });
  });
}
const wait = (p, ms) => p.waitForTimeout(ms || 300);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function openApp(b, file, biz, w) {
  const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e.message).slice(0, 120)));
  await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window._demoTourSeen=true; window.alert=function(){}; window.confirm=function(){return true;};');   /* 자동 투어는 안 띄운다(투어 덮개도 창이라 그동안 사용법 단추가 숨는다 — 그건 맞는 동작) */
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await aiRoute(p);
  await p.goto('file:///' + file + '?org=_demo', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof openHelperChat === 'function', {}, { timeout: 25000 });
  await p.evaluate((bz) => {
    try { localStorage.removeItem('cosroad_ai_used'); } catch (e) {}
    window._userBizType = bz;
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    currentMode = 'admin';
    try { ensureHelperBtn(); } catch (e) {} try { ensureTourButton(); } catch (e) {}
  }, biz);
  await wait(p, 900);
  /* 둘러보기 투어(자동 시작)는 **정식으로 끝낸다**(endDemoTour) — 투어 덮개도 BACK_PANEL_IDS 창이라 떠 있는 동안 사용법 단추는 숨는 게 맞다.
     요소만 지우면 투어가 다음 단계에서 다시 만들어 「창 열림」으로 남는다(처음에 그렇게 재서 잘못 읽었다) · 단추(demo-tour-btn)는 남긴다 */
  p.__noTour = () => p.evaluate(() => { try { endDemoTour(); } catch (e) {} });
  await p.__noTour(); await wait(p, 400);
  p.__ctx = ctx; return p;
}
const tourVis = (p) => p.evaluate(() => { const t = document.getElementById('demo-tour-btn'); return t ? (getComputedStyle(t).visibility) : 'none'; });

(async () => {
  const b = await chromium.launch();
  const S0 = await serve();
  const APPF = COS_ROOT + '/index.html';

  console.log('════ ① 앱 — kb 만 보냄 · 페이지 지식 = 서버 사본');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    const w = biz === 'academy' || biz === 'logistics' ? 390 : 360;
    const p = await openApp(b, APPF, biz, w);
    const same = await p.evaluate((kb) => { _helperKnowCache = null; return helperKnowledge() === kb; }, KB[biz]);
    say(same, w + ' ' + biz + ' ★ 페이지 helperKnowledge() = 서버 사본 KB.' + biz, '');
    await p.evaluate(() => openHelperChat()); await wait(p);
    await p.__noTour();
    await p.fill('#helper-input', '눈길 운전 팁'); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 400);
    const body = p.__ai[0] || {};
    say(Object.keys(body).sort().join(',') === 'kb,q,role' && body.kb === biz && body.knowledge === undefined, w + ' ' + biz + ' ★ AI 요청 = q·role·kb 만(kb=' + biz + ' · 지식 글 0)', Object.keys(body).join(','));
    say(p.__errs.length === 0 && (await overflow(p)) <= 0, w + ' ' + biz + '   넘침 0 · 오류 0', p.__errs.join('|'));
    await p.__ctx.close();
  }

  console.log(NL + '════ ② 홈 — kb:home · 페이지 지식 = KB.home');
  for (const w of [390, 360]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
    await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
    await aiRoute(p);
    await p.goto('http://127.0.0.1:' + S0.port + '/home.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof homeKnowledge === 'function');
    say(await p.evaluate((kb) => { _homeKnow = ''; return homeKnowledge() === kb; }, KB.home), w + ' ★ 페이지 homeKnowledge() = 서버 사본 KB.home', '');
    await p.evaluate(() => { try { localStorage.removeItem('cosroad_home_ai_used'); } catch (e) {} openHelperChat(); });
    await p.fill('#helper-input', '눈길 운전 팁'); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 350);
    await p.click('#helper-msgs button:has-text("코스에게 물어보기")'); await wait(p, 400);
    const body = p.__ai[0] || {};
    say(Object.keys(body).sort().join(',') === 'kb,q,src' && body.kb === 'home' && body.src === 'home', w + ' ★ 홈 AI 요청 = q·src·kb 만(kb=home · 지식 글 0)', Object.keys(body).join(','));
    say(errs.length === 0 && (await overflow(p)) <= 0, w + '   넘침 0 · 오류 0', errs.join('|'));
    await ctx.close();
  }

  console.log(NL + '════ ③ 사용법 단추 — 창이 열리면 숨김');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const w of [390, 360]) {
      const p = await openApp(b, APPF, biz, w);
      const tag = w + ' ' + biz;
      const v0 = await tourVis(p);
      await p.evaluate(() => openHelperChat()); await wait(p, 500); await p.__noTour();
      await p.fill('#helper-input', '주소 검색이 안 돼요'); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 500);
      const v1 = await tourVis(p);
      /* 챗 아래 단추를 **실제로** 누를 수 있나 — 가운데 점에서 맨 위 요소가 그 단추인가 */
      const hit = await p.evaluate(() => {
        const bs = Array.from(document.querySelectorAll('#helper-msgs button')).filter((x) => /물어보기|문의 보내기/.test(x.textContent));
        const box = document.getElementById('helper-msgs');
        return bs.map((x) => { x.scrollIntoView({ block: 'nearest' }); const r = x.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === x || x.contains(e); });
      });
      say(v0 === 'visible' && v1 === 'hidden', tag + ' ★ 챗 열림 → 사용법 단추 숨김', v0 + '→' + v1);
      say(hit.length >= 2 && hit.every(Boolean), tag + ' ★ 챗 아래 단추(🤖·문의) 모두 눌림(가림 0)', JSON.stringify(hit));
      await p.evaluate(() => { const m = document.getElementById('helper-modal'); if (m) m.remove(); }); await wait(p, 500);
      const v2 = await tourVis(p);
      say(v2 === 'visible', tag + '   챗 닫으면 다시 보임', v2);
      await p.evaluate(() => { try { openPinCheckin('member'); } catch (e) {} }); await wait(p, 500);
      const v3 = await tourVis(p);
      const pinOpen = await p.evaluate(() => (window.__back && window.__back.open ? window.__back.open() : []).join(','));
      say(v3 === 'hidden' && /pin-checkin-modal/.test(pinOpen), tag + '   PIN 판(다른 창)이 열려도 숨김', v3 + ' · ' + pinOpen);
      say(p.__errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', p.__errs.join('|'));
      await p.__ctx.close();
    }
  }

  console.log(NL + '════ ④ 코스 단추 「창 열림 → 빼꼼」(80-D) — 전역 목록');
  const OLDF = COS_ROOT + '/_tmp_v358_index.html';
  fs.writeFileSync(OLDF, execSync('git show fad56d2:index.html', { cwd: COS_ROOT, maxBuffer: 64 << 20 }));
  try {
    for (const [label, file] of [['지금(v359)', APPF], ['대조 v358', OLDF]]) {
      const p = await openApp(b, file, 'academy', 390);
      const before = await p.evaluate(() => !!(window._fab && _fab.peek));
      await p.evaluate(() => { try { openPinCheckin('member'); } catch (e) {} }); await wait(p, 700);
      const r = await p.evaluate(() => ({ peek: !!(window._fab && _fab.peek), list: Array.isArray(window.BACK_PANEL_IDS) ? window.BACK_PANEL_IDS.length : 0 }));
      if (label === '지금(v359)') say(!before && r.peek && r.list > 20, '★ ' + label + ' — PIN 판 열림 → 코스 단추 빼꼼 · 전역 목록 ' + r.list + '칸', JSON.stringify(r));
      else say(!r.peek && r.list === 0, '  ' + label + ' — 같은 장면에서 빼꼼 안 됨 · 전역 목록 0(고치기 전 재현)', JSON.stringify(r));
      await p.__ctx.close();
    }
  } finally { try { fs.unlinkSync(OLDF); } catch (e) {} }

  S0.srv.close();
  await b.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); try { fs.unlinkSync(COS_ROOT + '/_tmp_v358_index.html'); } catch (x) {} process.exit(1); });

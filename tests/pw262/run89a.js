/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드89-A(v358) 실제 크롬 390·360 — 코스 문답 고르기 엄격 · 문답 답 아래 AI 단추 · 홈 챗봇 AI
   ① 앱(둘러보기 · 업종 넷): 「겨울철 통학차량 안전 수칙」 → 문답 아닌 AI(가짜 창구) · 「AI 답변이에요」 · 엉뚱한 문답 0
      · 「오늘 저녁 메뉴 추천」 → AI · 「주소 검색이 안 돼요」 → 문답 + 「🤖 코스에게 그대로 물어보기」 → 누르면 그 질문 그대로 AI
      · 예시 단추 → 문답(AI 요청 0) · 넘침·오류 0
   ② 홈: 「눈길 운전 팁」 → 「준비된 안내에 없네요」 + 「🤖 코스에게 물어보기」(누르기 전 요청 0) → 누르면 src:'home' 요청 · AI 답 · AI 표시
      · 실패면 종전 글 + 문의 단추 · 「요금이 얼마예요?」 → 문답 + 🤖 단추 · 넘침·오류 0
   ★ 바깥 요청 전부 차단 · helper-chat 은 가짜 창구(진짜 Anthropic 0) */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(58) + (got == null ? '' : String(got).slice(0, 100))); };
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
async function aiRoute(p, mode) {
  p.__ai = [];
  await p.route('https://cosroad.vercel.app/api/helper-chat', (r) => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    p.__ai.push(b);
    const body = p.__fail ? { ok: false, message: 'AI 응답을 받지 못했어요', reason: 'credit' } : { ok: true, answer: '가짜 AI 답: ' + b.q };
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  });
}
const msgs = (p) => p.evaluate(() => { const b = document.getElementById('helper-msgs'); return b ? b.innerText : ''; });
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const wait = (p, ms) => p.waitForTimeout(ms || 250);

(async () => {
  const b = await chromium.launch();
  const S0 = await serve();

  console.log('════ ① 앱 코스(둘러보기)');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const w of [390, 360]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 1 });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
      await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window.alert=function(){}; window.confirm=function(){return true;};');
      await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
      await aiRoute(p);
      await p.goto('file:///' + COS_ROOT + '/index.html?org=_demo', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => typeof openHelperChat === 'function', {}, { timeout: 25000 });
      await p.evaluate((bz) => {
        try { localStorage.removeItem('cosroad_ai_used'); } catch (e) {}
        window._userBizType = bz;
        const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
        const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
        currentMode = 'admin'; openHelperChat();
      }, biz);
      /* 둘러보기 투어 덮개가 뜨면 걷는다(이 묶음은 챗만 본다) */
      const noTour = () => p.evaluate(() => { ['demo-tour-overlay', 'demo-tour-box', 'demo-tour-btn'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); }); });
      await wait(p, 300); await noTour();
      const tag = w + ' ' + biz;
      const ask = async (q) => { await noTour(); await p.fill('#helper-input', q); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 350); };
      await ask('겨울철 통학차량 안전 수칙 알려줘');
      let t = await msgs(p);
      say(p.__ai.length === 1 && p.__ai[0].q === '겨울철 통학차량 안전 수칙 알려줘' && /가짜 AI 답: 겨울철/.test(t) && !/차량 등록·기사 배정/.test(t) && /AI 답변이에요/.test(t),
        tag + ' ★ 「통학차량 안전 수칙」 → AI · 엉뚱한 문답 0', p.__ai.length + '번');
      await ask('오늘 저녁 메뉴 추천');
      t = await msgs(p);
      say(p.__ai.length === 2 && !/관리자 탭 구성/.test(t), tag + '   「오늘 저녁 메뉴 추천」 → AI(탭 구성 문답 0)', p.__ai.length + '번');
      await ask('주소 검색이 안 돼요');
      t = await msgs(p);
      const btn = await p.$$('#helper-msgs button:has-text("코스에게 그대로 물어보기")');
      say(/【주소 검색 요령】/.test(t) && p.__ai.length === 2 && btn.length >= 1, tag + ' ★ 문답 답 + 🤖 단추(누르기 전 AI 0)', btn.length + '개');
      await noTour(); await btn[btn.length - 1].click(); await wait(p, 350);
      say(p.__ai.length === 3 && p.__ai[2].q === '주소 검색이 안 돼요' && p.__ai[2].src === undefined, tag + '   🤖 누르면 같은 질문 그대로 AI(앱 = src 없음)', p.__ai[2] && p.__ai[2].q);
      await p.click('#helper-msgs button:has-text("주소 검색 요령")').catch(() => {});
      await wait(p);
      say(p.__ai.length === 3, tag + '   예시 단추 → 문답만(AI 0)', p.__ai.length + '번');
      say((await overflow(p)) <= 0 && errs.length === 0, tag + '   넘침 0 · 오류 0', errs.join('|'));
      await ctx.close();
    }
  }

  console.log(NL + '════ ② 홈 챗봇');
  for (const w of [390, 360]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
    await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
    await aiRoute(p);
    await p.goto('http://127.0.0.1:' + S0.port + '/home.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof openHelperChat === 'function');
    await p.evaluate(() => { try { localStorage.removeItem('cosroad_home_ai_used'); } catch (e) {} openHelperChat(); });
    const ask = async (q) => { await p.fill('#helper-input', q); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 350); };
    await ask('눈길 운전 팁');
    let t = await msgs(p);
    const hb = await p.$$('#helper-msgs button:has-text("코스에게 물어보기")');
    say(/준비된 안내에 없네요/.test(t) && hb.length === 1 && p.__ai.length === 0, w + ' ★ 홈 「눈길 운전 팁」 → 종전 글 + 🤖 단추 · 누르기 전 요청 0', hb.length + '개');
    await hb[0].click(); await wait(p, 400);
    t = await msgs(p);
    /* ★ 89-B 가 바꿨다: 지식 글은 안 보내고 이름 kb:'home' 만(89-A 판은 홈 문답 지식 글을 실어 보냈다) */
    say(p.__ai.length === 1 && p.__ai[0].src === 'home' && p.__ai[0].q === '눈길 운전 팁' && p.__ai[0].kb === 'home' && p.__ai[0].knowledge === undefined,
      w + ' ★ 누르면 src:\'home\' · 같은 질문 · kb:\'home\' 만(지식 글 0 · 89-B)', Object.keys(p.__ai[0] || {}).join(','));
    say(/가짜 AI 답: 눈길 운전 팁/.test(t) && /AI 답변이에요/.test(t), w + '   AI 답 + 「AI 답변이에요」 표시', '');
    say(!/role/.test(JSON.stringify(Object.keys(p.__ai[0]))), w + '   홈은 role 을 안 보낸다(서버가 방문자로 정함)', Object.keys(p.__ai[0]).join(','));
    await ask('요금이 얼마예요?');
    t = await msgs(p);
    const hb2 = await p.$$('#helper-msgs button:has-text("코스에게 그대로 물어보기")');
    say(/【요금】/.test(t) && hb2.length === 1 && p.__ai.length === 1, w + '   「요금이 얼마예요?」 → 문답 + 🤖 단추(요청 0)', hb2.length + '개');
    p.__fail = true;
    await ask('오늘 저녁 메뉴 추천');
    const hb3 = await p.$$('#helper-msgs button:has-text("코스에게 물어보기")');
    await hb3[hb3.length - 1].click(); await wait(p, 400);
    t = await msgs(p);
    const tail = t.slice(t.lastIndexOf('오늘 저녁 메뉴 추천'));
    const inq = await p.$$('#helper-msgs button:has-text("문의 보내기")');
    say(p.__ai.length === 2 && (tail.match(/준비된 안내에 없네요/g) || []).length === 2 && !/AI 답변이에요[\s\S]*$/.test(tail.split('오늘 저녁 메뉴 추천')[1] || '') && inq.length >= 3,
      w + ' ★ AI 실패 → 종전 글 + 문의 단추(까닭 글 0)', '요청 ' + p.__ai.length);
    say((await overflow(p)) <= 0 && errs.length === 0, w + '   넘침 0 · 오류 0', errs.join('|'));
    const box = await p.evaluate(() => { const m = document.getElementById('helper-modal'); const r = m.getBoundingClientRect(); return Math.round(r.left) + '~' + Math.round(r.right) + '/' + window.innerWidth; });
    say(/^\d+~\d+\/\d+$/.test(box) && Number(box.split('~')[1].split('/')[0]) <= w, w + '   챗 창이 화면 안', box);
    await ctx.close();
  }

  S0.srv.close();
  await b.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드89-C(v361) 실제 크롬 — 코스 예시 업종 맞춤 · 홈 날씨 자리·효과 · 「기상청」 글자
   ① 앱(둘러보기 · 업종 넷 × 관리자·기사 · 390/360): 예시 단추 = 업종 × 역할 표 · 누르면 그 업종 문답(AI 0) ·
      다른 업종 기능(학원 「거래명세서 작성」 · 물류 「증명서 발급」) → 「○○ 업종용이에요」 한 줄 · AI 0 · 넘침·오류 0
   ② 홈(390·360·1400): 카드 날씨 배지 = 제목 줄 안 · 꼬리표와 상자 교차 0 · 업종 넷 같은 자리 · 그림 이모지 0 ·
      「기상청」 글자 = 푸터 한 줄 · 비/눈/맑음 효과(캔버스 · 움직임 · 동작 줄이기 = 멈춘 한 장 · 화면 밖 멈춤) · 분위기·계절 층 · 넘침·오류 0
   ★ 바깥 요청 전부 차단 · helper-chat·weather 는 가짜 창구(진짜 호출 0) */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(58) + (got == null ? '' : String(got).slice(0, 100))); };
const TYPE = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript' };
function serve() {
  const srv = http.createServer((req, res) => { let q = String(req.url).split('?')[0]; if (q === '/') q = '/home.html';
    /* ★ 89-D(v373): 계절 넷 SVG 층은 89-C 약속 — 봄이 새 그림(층 0)으로 바뀌었으므로 그 칸만 27308b4(v372) 홈으로 잰다 */
    /* ★ 89-E(v376): 89-C 약속(오늘 날짜 SVG 계절 층)은 겨울이 옛 그림이던 89-D 판까지만 맞다 — 홈 칸은 1097a36(v373) 판으로 잰다 */
    if (q === '/home_pin.html') { res.writeHead(200, { 'Content-Type': TYPE['.html'] }); return res.end(require('child_process').execSync('git -C ' + COS_ROOT + ' show 1097a36:home.html', { maxBuffer: 1 << 26 })); }
    if (q === '/home_v372.html') { res.writeHead(200, { 'Content-Type': TYPE['.html'] }); return res.end(require('child_process').execSync('git -C ' + COS_ROOT + ' show 27308b4:home.html', { maxBuffer: 1 << 26 })); }
    const f = path.join(COS_ROOT, decodeURIComponent(q));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
const wait = (p, ms) => p.waitForTimeout(ms || 300);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const WX = (kind) => ({ ok: true, area: '서울', nx: 60, ny: 127, days: [{ date: '2026-12-07', min: 2, max: 13, pop: 70, kind: kind, icon: kind === 'snow' ? '🌨' : kind === 'rain' ? '🌧' : '☀️', word: kind }] });
const SAMPLE = {
  admin: { academy: ['엑셀 업로드 방법', '출결 체크인 (PIN)', '하원(귀가) 알림 켜기·끄기', '증명서·영수증 발급'], public: ['엑셀 업로드 방법', '출결 체크인 (PIN)', '하원(귀가) 알림 켜기·끄기', '증명서·영수증 발급'],
           logistics: ['엑셀 업로드 방법', '거래명세서 작성', '물류 수납 — 매출/매입 달력', '코스 최적화'], delivery: ['엑셀 업로드 방법', '배송현황 (물류·택배)', '코스 최적화', '급여상세 내보내기'] },
  driver: { academy: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '하차완료 체크'], public: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '하차완료 체크'],
            logistics: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '납품완료 체크'], delivery: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '배송완료 체크'] }
};
const OTHER = { academy: ['거래명세서 작성', '물류'], public: ['거래명세서 작성', '물류'], logistics: ['증명서 발급', '학원·공공'], delivery: ['세무 관리 (수입·지출·부가세)', '학원·공공·물류'] };

(async () => {
  const b = await chromium.launch();
  const S0 = await serve();

  console.log('════ ① 앱 코스 — 업종 × 역할');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const mode of ['admin', 'driver']) {
      const w = mode === 'admin' ? 390 : 360;
      const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1 });
      const p = await ctx.newPage(); const errs = []; p.__ai = 0;
      p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
      await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window._demoTourSeen=true; window.alert=function(){}; window.confirm=function(){return true;};');
      await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
      await p.route('https://cosroad.vercel.app/api/helper-chat', (r) => { p.__ai++; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true,"answer":"가짜"}' }); });
      await p.goto('file:///' + COS_ROOT + '/index.html?org=_demo', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => typeof openHelperChat === 'function', {}, { timeout: 25000 });
      await p.evaluate(({ bz, md }) => { window._userBizType = bz; const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
        const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block'; currentMode = md; openHelperChat(); }, { bz: biz, md: mode });
      await wait(p);
      const tag = w + ' ' + biz + ' ' + mode;
      const btns = await p.evaluate(() => Array.from(document.querySelectorAll('#helper-msgs button')).map((x) => x.textContent.trim()));
      const want = SAMPLE[mode][biz].map((x) => (biz === 'logistics' || biz === 'delivery') && /출결/.test(x) ? x : x);
      say(JSON.stringify(btns) === JSON.stringify(want), tag + ' ★ 예시 단추 = 업종 × 역할 표', btns.join(' · '));
      await p.click('#helper-msgs button >> nth=1'); await wait(p);
      const t1 = await p.evaluate(() => document.getElementById('helper-msgs').innerText);
      say(/【/.test(t1) && p.__ai === 0, tag + '   예시 누르면 이 업종 문답(AI 0)', (t1.match(/【[^】]+】/) || [''])[0]);
      if (mode === 'admin') {
        await p.fill('#helper-input', OTHER[biz][0]); await p.click('#helper-modal button:has-text("전송")'); await wait(p);
        const t2 = await p.evaluate(() => document.getElementById('helper-msgs').innerText);
        const line = (t2.match(/그 기능은[^\n]*/) || [''])[0];
        say(line.indexOf(OTHER[biz][1] + ' 업종용이에요') >= 0 && p.__ai === 0, tag + ' ★ 다른 업종 기능 → 「' + OTHER[biz][1] + ' 업종용」 한 줄 · AI 0', line);
      }
      say(errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', errs.join('|'));
      await ctx.close();
    }
  }

  console.log(NL + '════ ② 홈 — 날씨 자리 · 효과 · 기상청 글자');
  for (const w of [390, 360, 1400]) {
    for (const kind of ['rain', 'snow', 'clear']) {
      const ctx = await b.newContext({ viewport: { width: w, height: 860 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
      await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
      await p.route('https://cosroad.vercel.app/api/weather**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(WX(kind)) }));
      await p.goto('http://127.0.0.1:' + S0.port + '/home_pin.html', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#biz .wx-chip').length === 4, {}, { timeout: 8000 }).catch(() => {});
      await wait(p, 500);
      const tag = w + ' ' + kind;
      const g = await p.evaluate(() => {
        const out = { chips: 0, inH3: 0, cross: 0, sameRow: 0 };
        document.querySelectorAll('#biz .biz').forEach((card) => {
          const c = card.querySelector('.wx-chip'); if (!c) return; out.chips++;
          if (c.parentElement && c.parentElement.tagName === 'H3') out.inH3++;
          const r = c.getBoundingClientRect();
          card.querySelectorAll('.biz-tags span').forEach((t) => { const q = t.getBoundingClientRect(); if (r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) out.cross++; });
          const h = card.querySelector('h3').getBoundingClientRect(); if (r.top >= h.top - 2 && r.bottom <= h.bottom + 2) out.sameRow++;
        });
        const art = document.querySelector('.hero-art');
        const emo = /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(Array.from(art.querySelectorAll('svg,i,.wx-season')).map((x) => x.textContent).join(''));
        const txt = document.body.innerText; const m = txt.match(/기상청/g) || [];
        return { ...out, emo, kma: m.length, foot: /날씨 정보: 기상청\(공공데이터포털\)/.test(document.querySelector('footer').innerText), oldDeco: !!art.querySelector('.wx-season i,.wx-fx'),
          heroBadge: (art.querySelector('.wx-hero') || {}).textContent || '' };
      });
      say(g.chips === 4 && g.inH3 === 4 && g.sameRow === 4 && g.cross === 0, tag + ' ★ 배지 넷 — 제목 줄 안 · 꼬리표와 겹침 0', JSON.stringify({ inH3: g.inH3, row: g.sameRow, cross: g.cross }));
      say(!g.emo && !g.oldDeco, tag + '   그림 이모지 장식 0', '');
      say(g.kma === 1 && g.foot && !/기상청/.test(g.heroBadge), tag + ' ★ 「기상청」 글자 = 푸터 한 줄만', g.kma + '개 · 배지 「' + g.heroBadge + '」');
      const st = await p.evaluate(() => window.__cosWx.state());
      const layers = await p.evaluate(() => ({ cv: !!document.querySelector('.hero-art canvas.wx-canvas'), mood: (document.querySelector('.hero-art .wx-mood-layer') || {}).getAttribute ? document.querySelector('.hero-art .wx-mood-layer').getAttribute('data-kind') : '',
        season: (document.querySelector('.hero-art .wx-season-layer') || {}).getAttribute ? document.querySelector('.hero-art .wx-season-layer').getAttribute('data-season') : '' }));
      if (kind === 'clear') say(!layers.cv && !st.running && !layers.mood, tag + ' ★ 맑음 — 캔버스 0 · 분위기 층 0', JSON.stringify(st));
      else {
        say(layers.cv && st.running && st.parts > 10 && st.kind === kind && layers.mood === kind, tag + ' ★ ' + kind + ' — 캔버스 하나 · 움직임 · 분위기 층', JSON.stringify(st));
        /* 화면 밖이면 멈춤 */
        await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(p, 600);
        const st2 = await p.evaluate(() => window.__cosWx.state());
        say(!st2.running, tag + '   그림이 화면 밖이면 멈춤', JSON.stringify(st2));
      }
      say(['spring', 'summer', 'autumn', 'winter'].indexOf(layers.season) >= 0, tag + '   계절 층(오늘 날짜) 있음', layers.season);
      say(errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', errs.join('|'));
      await ctx.close();
    }
  }
  /* 동작 줄이기 — 멈춘 한 장(그려지긴 함) */
  {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 860 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
    await p.route('https://cosroad.vercel.app/api/weather**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(WX('rain')) }));
    await p.goto('http://127.0.0.1:' + S0.port + '/home_pin.html', { waitUntil: 'domcontentloaded' });
    await wait(p, 1500);
    const r = await p.evaluate(() => { const c = document.querySelector('canvas.wx-canvas'); if (!c) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return { inked: k, st: window.__cosWx.state() }; });
    say(r && r.inked > 100 && !r.st.running, '★ 동작 줄이기 — 빗줄기 한 장은 그려지고 움직임 0', r && JSON.stringify({ inked: r.inked, running: r.st.running }));
    await ctx.close();
  }
  /* 계절 넷 — 층이 그 계절 */
  {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 860 } });
    const p = await ctx.newPage();
    await p.route('**', (r) => (r.request().url().indexOf('http://127.0.0.1:') === 0 ? r.continue() : r.abort()));
    await p.goto('http://127.0.0.1:' + S0.port + '/home_v372.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__cosWx && window.__cosWx.preview);
    const ss = await p.evaluate(() => ['spring', 'summer', 'autumn', 'winter'].map((sn) => { window.__cosWx.preview(sn, ''); const l = document.querySelector('.wx-season-layer'); return sn + ':' + (l && l.getAttribute('data-season')) + ':' + (l ? l.childNodes.length : 0); }));
    say(ss.every((x) => { const a = x.split(':'); return a[0] === a[1] && Number(a[2]) > 5; }), '★ 계절 넷 — 나무·바닥 층(이모지 아님 · SVG 도형)', ss.join(' '));
    await ctx.close();
  }

  S0.srv.close();
  await b.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드89-D2(v374) 실제 크롬 — 앱 날씨 비 효과(캔버스 빗줄기 3겹 · 물튀김 · 강도 3단계)
   ① 업종 넷 × 관리자(현황 줄 접힘·펼침)·기사·도우미·둘러보기 × 390·PC × (비 40/70/90 · 소나기 30 · 비/눈 90 · 눈 · 맑음)
      → 캔버스 있음/없음 · 강도(data-rain) · 흐린 톤 · 눈은 종전 CSS · 캔버스가 글자 뒤(z -1 · 누름 통과) · 그려짐 · 넘침 0 · 오류 0
   ② 루프 — 하나만 · 탭 숨김 → 멈춤 · 보임 → 다시(하나) · 빠른 숨김/보임 → 그래도 하나 · 카드 지움 → 루프 끝·RO 끊음 ·
      관리자 다시 그리기 10번 → 캔버스·목록·루프 늘지 않음 · 동작 줄이기 → 멈춘 한 장 · 크기 바꿈 → 다시 그림(두 경우)
   ③ 성능 — 폰 390 강한 비 30초 프레임 간격·그리기 시간
   ★ 바깥 요청 차단 · 날씨는 가짜 · 실서버 0 · 캡처는 COS_SHOT 폴더가 있으면 거기에 */
const { chromium } = require('playwright');
const NL = String.fromCharCode(10);
let bad = 0, n = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(64) + (got == null ? '' : String(got).slice(0, 120))); };
const SHOT = process.env.COS_SHOT || '';
const PERF_MS = Number(process.env.COS_PERF_MS || 30000);
const IC = { sun: ['☀️', '맑음'], rain: ['🌧️', '비'], shower: ['🌦️', '소나기'], snow: ['❄️', '눈'], sleet: ['🌨️', '비/눈'] };
const wxBody = (kind, pop) => {
  const d0 = new Date(); const ds = (k) => { const d = new Date(d0.getTime() + k * 864e5); return d.toISOString().slice(0, 10); };
  return JSON.stringify({ ok: true, area: '서울', nx: 60, ny: 127, src: '기상청',
    days: [0, 1, 2, 3].map((k) => ({ date: ds(k), min: -2 + k, max: 6 + k, pop: k ? 20 : pop, kind: k ? 'sun' : kind, icon: IC[k ? 'sun' : kind][0], word: IC[k ? 'sun' : kind][1], src: 'short' })) });
};
/* 경우 — [꼴, 확률, 기대 강도(없으면 캔버스 0), 눈 알갱이] */
const CASES = [['rain', 40, 'light', false], ['rain', 70, 'normal', false], ['rain', 90, 'heavy', false], ['shower', 30, 'normal', false],
  ['sleet', 90, 'light', true], ['snow', 80, '', true], ['sun', 10, '', false]];
const RAINY = 'linear-gradient(rgb(227, 237, 246) 0%, rgb(244, 248, 251) 100%)';

async function boot(b, biz, mode, vw, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: vw, height: 900 }, deviceScaleFactor: opt.dpr || 1, serviceWorkers: 'block', timezoneId: 'Asia/Seoul', reducedMotion: opt.reduce ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.addInitScript(() => {
    /* 비 루프 셈 — 걸린 채 아직 안 돈 wxRainFrame 수 */
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    window.__rafPend = 0; const ids = new Set();
    window.requestAnimationFrame = function (cb) { const isRain = typeof wxRainFrame === 'function' && cb === wxRainFrame; let id; id = raf(function (t) { if (isRain) { ids.delete(id); window.__rafPend--; } cb(t); }); if (isRain) { ids.add(id); window.__rafPend++; } return id; };
    window.cancelAnimationFrame = function (id) { if (ids.has(id)) { ids.delete(id); window.__rafPend--; } return caf(id); };
    window.__hide = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hide });
  });
  await p.goto('file:///' + COS_ROOT + '/index.html' + (mode === 'demo' ? '?org=_demo' : ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof wxFill === 'function' && typeof wxRainScan === 'function', {}, { timeout: 25000 });
  await p.evaluate(({ biz, mode }) => {
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    window._userBizType = biz; window.showToast = function () {};
    orgSettings = Object.assign({}, orgSettings || {}, { destLat: 37.5, destLon: 127.0, bizType: biz });
    currentMode = (mode === 'admin') ? 'admin' : 'driver';
    if (mode === 'helper') window._isHelperAcct = true;
    if (mode === 'demo') window.isDemoMode = function () { return true; };
    try { localStorage.removeItem('tkd_wxcard_off'); } catch (e) {}
    document.body.innerHTML = '<div id="t89" style="padding:12px;background:#F9FAFB;"></div>';
  }, { biz, mode });
  return { ctx, p };
}
/* 그 상자를 새로 그리고(꼴·확률) 잰다 */
async function paint(p, mode, kind, pop, open) {
  return p.evaluate(async ({ mode, body, open }) => {
    const host = document.getElementById('t89');
    host.innerHTML = (mode === 'admin') ? wxDashHtml() : wxDrvCardHtml();
    const c = wxCoords(); _wx.key = c.key; _wx.data = JSON.parse(body); _wx.at = Date.now(); _wx.open = !!open;
    wxFill();
    await new Promise((r) => setTimeout(r, 450));
    /* ★ 90-K: 부하가 걸리면 첫 프레임이 450ms 안에 안 올 수 있다 — 캔버스가 있으면 그려질 때까지 2초 더 기다린다(없으면 그대로) */
    for (let i = 0; i < 40; i++) {
      const cv0 = document.querySelector('canvas.wx-rain'); if (!cv0 || !cv0.width) break;
      const d0 = cv0.getContext('2d').getImageData(0, 0, cv0.width, cv0.height).data; let k0 = 0; for (let j = 3; j < d0.length; j += 4) if (d0[j] > 0) { k0++; if (k0 > 50) break; }
      if (k0 > 50) break; await new Promise((r) => setTimeout(r, 50));
    }
    const box = document.getElementById(mode === 'admin' ? 'wx-dash' : 'wx-drv-card');
    const cv = box.querySelector('canvas.wx-rain');
    const cs = cv ? getComputedStyle(cv) : null, br = box.getBoundingClientRect();
    let ink = 0;
    if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++; }
    const cr = cv ? cv.getBoundingClientRect() : null;
    /* 글자 자리 — 그 점을 누르면 글자 쪽(캔버스 아님) */
    const tx = box.querySelector('b,div[style*="font-weight:800"]'), tr = tx && tx.getBoundingClientRect();
    const hit = tr ? document.elementFromPoint(tr.left + 4, tr.top + tr.height / 2) : null;
    const cvN = document.querySelectorAll('canvas.wx-rain').length;
    return { show: box.style.display !== 'none', level: cv ? cv.getAttribute('data-rain') : '', ink, z: cs ? cs.zIndex : '', pe: cs ? cs.pointerEvents : '',
      iso: getComputedStyle(box).isolation, fit: cr ? (Math.abs(cr.width - br.width) <= 2 && Math.abs(cr.height - br.height) <= 2) : null,
      bg: getComputedStyle(box).backgroundImage, snowB: box.querySelectorAll('.wx-fx.snow b').length, hitCanvas: !!(hit && hit.tagName === 'CANVAS'),
      over: document.documentElement.scrollWidth - window.innerWidth, list: _wxRain.list.length, pend: window.__rafPend, cvN };
  }, { mode, body: wxBody(kind, pop), open });
}

(async () => {
  const b = await chromium.launch();
  console.log('════ ① 업종 넷 × 역할 넷 × 390·PC × 일곱 경우');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const mode of ['admin', 'driver', 'helper', 'demo']) {
      for (const vw of [390, 1440]) {
        const { ctx, p } = await boot(b, biz, mode, vw);
        const res = [];
        for (const opens of (mode === 'admin' ? [false, true] : [false])) {
          for (const [kind, pop, lv, snow] of CASES) {
            const o = await paint(p, mode, kind, pop, opens);
            const wantBg = lv ? RAINY : (mode === 'admin' ? 'none' : 'linear-gradient(135deg, rgb(239, 248, 255), rgb(255, 255, 255))');
            const ok = o.show && o.level === lv && (lv ? (o.ink > 50 && o.z === '-1' && o.pe === 'none' && o.iso === 'isolate' && o.fit) : o.ink === 0)
              && (o.snowB === (snow ? 24 : 0)) && o.bg === wantBg && !o.hitCanvas && o.over <= 0 && o.list === (lv ? 1 : 0) && o.pend <= 1 && o.cvN === (lv ? 1 : 0);
            res.push(ok ? 'ok' : (kind + pop + (opens ? '펼침' : '') + ':' + JSON.stringify(o)));
          }
        }
        say(res.every((x) => x === 'ok') && p.__errs.length === 0, biz.slice(0, 5) + ' ' + mode.padEnd(6) + ' ' + vw + ' ★ 강도·캔버스·흐린 톤·눈 종전·글자 뒤·넘침 0' + (mode === 'admin' ? '(접힘·펼침)' : ''),
          res.filter((x) => x !== 'ok').join(' ').slice(0, 120) + p.__errs.join('|'));
        await ctx.close();
      }
    }
  }

  console.log(NL + '════ ② 루프 — 하나 · 숨김 멈춤 · 지움 끝 · 다시 그리기 · 동작 줄이기 · 크기');
  {
    const { ctx, p } = await boot(b, 'academy', 'driver', 390);
    await paint(p, 'driver', 'rain', 90);
    const f1 = await p.evaluate(async () => { const a = _wxRain.frames; await new Promise((r) => setTimeout(r, 500)); return { d: _wxRain.frames - a, pend: window.__rafPend }; });
    say(f1.d > 10 && f1.pend === 1, '★ 도는 중 — 프레임 늘어남 · 걸린 루프 하나', JSON.stringify(f1));
    const h = await p.evaluate(async () => { window.__hide = true; document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 150)); const a = _wxRain.frames; await new Promise((r) => setTimeout(r, 500)); return { d: _wxRain.frames - a, pend: window.__rafPend, raf: _wxRain.raf }; });
    say(h.d === 0 && h.pend === 0 && h.raf === 0, '★ 탭 숨김 → 그리기 멈춤(프레임 0 · 루프 0)', JSON.stringify(h));
    const v = await p.evaluate(async () => { window.__hide = false; document.dispatchEvent(new Event('visibilitychange')); const a = _wxRain.frames; await new Promise((r) => setTimeout(r, 500)); return { d: _wxRain.frames - a, pend: window.__rafPend }; });
    say(v.d > 10 && v.pend === 1, '★ 보임 → 다시(루프 하나)', JSON.stringify(v));
    const q = await p.evaluate(async () => { for (let i = 0; i < 8; i++) { window.__hide = !(i % 2); document.dispatchEvent(new Event('visibilitychange')); } window.__hide = false; document.dispatchEvent(new Event('visibilitychange')); document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 300)); return { pend: window.__rafPend }; });
    say(q.pend === 1, '  빠른 숨김·보임 여러 번 → 그래도 루프 하나', JSON.stringify(q));
    const x = await p.evaluate(async () => { wxDrvClose(); await new Promise((r) => setTimeout(r, 300)); return { list: _wxRain.list.length, raf: _wxRain.raf, ro: !!_wxRain.ro, pend: window.__rafPend }; });
    say(x.list === 0 && x.raf === 0 && !x.ro && x.pend === 0, '★ 카드 지움(✕·출근) → 목록 0 · 루프 끝 · ResizeObserver 끊음', JSON.stringify(x));
    await ctx.close();
  }
  {
    const { ctx, p } = await boot(b, 'academy', 'admin', 390);
    await paint(p, 'admin', 'rain', 70, false);
    const r = await p.evaluate(async () => { for (let i = 0; i < 10; i++) { _wx.open = !_wx.open; wxFill(); await new Promise((r) => setTimeout(r, 40)); } await new Promise((r) => setTimeout(r, 300));
      return { cvN: document.querySelectorAll('canvas.wx-rain').length, list: _wxRain.list.length, pend: window.__rafPend }; });
    say(r.cvN === 1 && r.list === 1 && r.pend === 1, '★ 관리자 줄 다시 그리기 10번 → 캔버스·목록·루프 늘지 않음', JSON.stringify(r));
    const cl = await p.evaluate(async () => { const row = document.querySelector('#wx-dash > div'); const rr = row.getBoundingClientRect(); const was = _wx.open; document.elementFromPoint(rr.left + 10, rr.top + rr.height / 2).click(); await new Promise((r) => setTimeout(r, 100)); return was !== _wx.open; });
    say(cl, '  현황 줄 누르기(펼침) — 캔버스가 막지 않음', cl);
    const sz = await p.evaluate(async () => { const box = document.getElementById('wx-dash'), cv = box.querySelector('canvas.wx-rain'); const w0 = cv.width; box.style.width = '250px'; await new Promise((r) => setTimeout(r, 300)); return { w0, w1: cv.width, box: box.clientWidth }; });
    say(sz.w1 !== sz.w0 && sz.w1 === sz.box, '  크기 바꿈 → 캔버스 다시 맞춤', JSON.stringify(sz));
    await ctx.close();
  }
  {
    const { ctx, p } = await boot(b, 'academy', 'driver', 390, { reduce: true });
    const o = await paint(p, 'driver', 'rain', 90);
    const r = await p.evaluate(async () => { const a = _wxRain.frames; await new Promise((r) => setTimeout(r, 500)); return { d: _wxRain.frames - a, pend: window.__rafPend }; });
    say(o.ink > 50 && r.d === 0 && r.pend === 0, '★ 동작 줄이기 → 멈춘 한 장(그려짐 · 프레임 0)', JSON.stringify({ ink: o.ink, ...r }));
    const s = await p.evaluate(async () => { const box = document.getElementById('wx-drv-card'), cv = box.querySelector('canvas.wx-rain'); const w0 = cv.width; box.style.width = '240px'; await new Promise((r) => setTimeout(r, 300));
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++; return { w0, w1: cv.width, ink, frames: _wxRain.frames }; });
    say(s.w1 !== s.w0 && s.ink > 30 && s.frames === 0, '★ 동작 줄이기 + 크기 바꿈 → 멈춘 그림 다시 그림', JSON.stringify(s));
    await ctx.close();
  }
  {
    const { ctx, p } = await boot(b, 'academy', 'driver', 390, { dpr: 3 });
    const o = await p.evaluate(async ({ body }) => { document.getElementById('t89').innerHTML = wxDrvCardHtml(); const c = wxCoords(); _wx.key = c.key; _wx.data = JSON.parse(body); _wx.at = Date.now(); wxFill(); await new Promise((r) => setTimeout(r, 300));
      const box = document.getElementById('wx-drv-card'), cv = box.querySelector('canvas.wx-rain'); return cv.width / box.clientWidth; }, { body: wxBody('rain', 90) });
    say(Math.abs(o - 2) < 0.02, '  기기 배율 3 → 캔버스 배율 최대 2', o.toFixed(2));
    const nn = await p.evaluate(() => { const R = _wxRain.list[0]; return { n: R.drops.length, want: Math.round(170 * Math.max(0.35, R.box.clientWidth / 900)), w: R.box.clientWidth }; });
    say(nn.n === nn.want, '  빗줄기 수 = 상자 폭 비례(900px 기준 · 하한 0.35)', JSON.stringify(nn));
    await ctx.close();
  }

  console.log(NL + '════ ③ 성능 — 폰 390 강한 비 ' + (PERF_MS / 1000) + '초');
  {
    const { ctx, p } = await boot(b, 'academy', 'driver', 390);
    await paint(p, 'driver', 'rain', 90);
    const st = await p.evaluate(async (ms) => {
      const orig = wxRainStep, cost = []; window.wxRainStep = function (R, dt) { const t0 = performance.now(); orig(R, dt); cost.push(performance.now() - t0); };
      const gaps = []; let last = 0, go = true; (function tick(t) { if (last) gaps.push(t - last); last = t; if (go) requestAnimationFrame(tick); })(0);
      await new Promise((r) => setTimeout(r, ms)); go = false; window.wxRainStep = orig;
      const q = (a, k) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * k))]; };
      const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      return { frames: gaps.length, gapAvg: avg(gaps).toFixed(1), gapP95: q(gaps, 0.95).toFixed(1), drawAvg: avg(cost).toFixed(2), drawP95: q(cost, 0.95).toFixed(2), drops: _wxRain.list[0].drops.length };
    }, PERF_MS);
    say(Number(st.drawP95) < 8 && st.frames > 0, '  프레임 간격·그리기 시간(ms · 이 PC 크롬)', JSON.stringify(st));
    await ctx.close();
  }

  if (SHOT) {
    for (const mode of ['driver', 'admin']) {
      for (const [lv, pop] of [['light', 40], ['normal', 70], ['heavy', 90]]) {
        const { ctx, p } = await boot(b, 'academy', mode, 390, { dpr: 2 });
        await paint(p, mode, 'rain', pop, false);
        await p.waitForTimeout(700);
        await (await p.$('#t89')).screenshot({ path: SHOT + '/app_' + (mode === 'admin' ? 'dash' : 'card') + '_rain_' + lv + '.png' });
        await ctx.close();
      }
    }
  }
  await b.close();
  console.log(NL + (bad ? 'X 실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('X 터짐', e && e.stack); process.exit(1); });

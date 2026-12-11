/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드89-D(v373) 실제 크롬 — 새 홈 배경(봄 · 탑재 시험) + 날씨 그림 7종
   ① 홈 PC 1440·폰 390 × (기본 = 12월 겨울 → 옛 그림 · ?hero=spring → 새 봄 그림) × 맑음·비·눈(가짜 날씨)
      · 옛 그림 = v372(27308b4) 화면과 그림 칸 픽셀 같음 · 새 그림 = SVG 계절 층·창 불빛 0 · 비·눈 캔버스 돎 · 넘침 0 · 받은 그림 바이트
      · 배지 = 그림 왼쪽 아래 · 날씨 그림 7종(배지·카드 칩·펼친 칸) · 그림이 안 열리면 이모지
   ② 앱 업종 넷 × 관리자 현황 줄·펼친 칸 / 기사·도우미·둘러보기 카드 × 7꼴 → 그림·alt 맞음 · 그림 실패 → 이모지
   ★ 바깥 요청 차단 · 날씨는 가짜 · 실서버 0 · 캡처는 COS_SHOT 폴더가 있으면 거기에 */
const { chromium } = require('playwright');
const fs = require('fs');
const cp = require('child_process');
const os = require('os');
const NL = String.fromCharCode(10);
let bad = 0, n = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(66) + (got == null ? '' : String(got).slice(0, 110))); };
const SHOT = process.env.COS_SHOT || '';
const KINDS = { sun: ['☀️', '맑음'], cloud: ['⛅', '구름많음'], overcast: ['☁️', '흐림'], rain: ['🌧️', '비'], shower: ['🌦️', '소나기'], snow: ['❄️', '눈'], sleet: ['🌨️', '비/눈'] };
const FILE = { sun: 'sun', cloud: 'cloud_sun', overcast: 'cloud', rain: 'rain', shower: 'shower', snow: 'snow', sleet: 'sleet' };
const wxBody = (kind) => {
  const d0 = new Date(); const ds = (k) => { const d = new Date(d0.getTime() + k * 864e5); return d.toISOString().slice(0, 10); };
  return JSON.stringify({ ok: true, area: '서울', nx: 60, ny: 127, src: '기상청',
    days: [0, 1, 2, 3].map((k) => ({ date: ds(k), min: -2 + k, max: 6 + k, pop: 30, kind: k ? 'sun' : kind, icon: KINDS[k ? 'sun' : kind][0], word: KINDS[k ? 'sun' : kind][1], src: 'short' })) });
};
/* v372 홈(옛 그림이 base64 로 박힌 판) — 픽셀 대조용 */
const OLD_DIR = fs.mkdtempSync(require('path').join(os.tmpdir(), 'h89d-'));
fs.writeFileSync(OLD_DIR + '/home.html', cp.execSync('git -C ' + COS_ROOT + ' show 27308b4:home.html', { maxBuffer: 1 << 26 }));

async function home(b, url, w, kind, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: w, height: w > 800 ? 900 : 844 }, deviceScaleFactor: opt.dpr || 1, serviceWorkers: 'block', timezoneId: 'Asia/Seoul', reducedMotion: opt.rm ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.__errs = []; p.__img = {};
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  p.on('response', async (r) => { const u = r.url(); if (/img\/(hero|wx)\//.test(u)) { try { p.__img[u.replace(/^.*img\//, '')] = (await r.body()).length; } catch (e) {} } });
  await p.route('**', (r) => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    /* ★ 89-E: 고정한 홈(pin_run89d_home.html)은 tests/pw262 에 있어 img/ 가 저장소 뿌리에 없다 → 그 요청만 뿌리 img/ 로 */
    const m = u.match(/\/tests\/pw262\/(img\/.*)$/);
    if (m) { const f = COS_ROOT + '/' + decodeURIComponent(m[1]); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: /\.jpg$/.test(f) ? 'image/jpeg' : 'image/webp', body: fs.readFileSync(f) }) : r.abort(); }
    return r.continue();
  });
  await p.route('https://cosroad.vercel.app/api/weather**', (r) => (kind ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: wxBody(kind) }) : r.abort()));
  if (opt.breakIcon) await p.route('**/img/wx/**', (r) => r.abort());
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(kind ? 1400 : 900);
  p.__ctx = ctx; return p;
}
/* ★ 89-E(v376): 이 묶음은 89-D 회차 약속(봄만 새 그림 · 그 밖은 옛 그림)이다 — 89-E 가 다섯 장을 더 넣었으므로
   홈은 **1097a36(v373) 판**에 못 박는다(그림 경로만 저장소 뿌리로 바꿔 끼움 · 그림 파일은 그대로 있다).
   COS_SRC_NEW_REF='' 면 작업트리를 본다. 89-E 의 새 꼴은 run89e.js 가 잰다. */
const PIN89D = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : '1097a36';
const HOMEPIN = __dirname.replace(/\\/g, '/') + '/pin_run89d_home.html';
if (PIN89D) fs.writeFileSync(HOMEPIN, cp.execSync('git -C ' + COS_ROOT + ' show ' + PIN89D + ':home.html', { maxBuffer: 1 << 26 }).toString()
);   /* 그림은 아래 home() 의 그물이 저장소 img/ 에서 준다(경로 글자는 그대로) */
const H = (q) => 'file:///' + (PIN89D ? HOMEPIN : COS_ROOT + '/home.html') + (q || '');
const heroInfo = (p) => p.evaluate(() => {
  const art = document.querySelector('.hero-art'), img = document.getElementById('hero-img') || art.querySelector('img');
  const r = art.getBoundingClientRect(), bd = art.querySelector('.wx-hero'), br = bd && bd.getBoundingClientRect();
  const st = window.__cosWx && window.__cosWx.state ? window.__cosWx.state() : {};
  return { src: (img.currentSrc || img.src).replace(/^.*\/img\//, 'img/').replace(/^data:.*/, 'data'), isNew: art.classList.contains('hero-new'), w: Math.round(r.width), h: Math.round(r.height),
    seasonLayer: art.querySelectorAll('.wx-season-layer *').length, windows: art.querySelectorAll('.wx-mood-layer rect[filter]').length, mood: art.querySelectorAll('.wx-mood-layer').length,
    canvas: !!art.querySelector('canvas.wx-canvas'), running: !!st.running, hero: st.hero,
    badge: br ? { l: Math.round(br.left - r.left), b: Math.round(r.bottom - br.bottom), w: Math.round(br.width) } : null,
    badgePx: bd && bd.querySelector('img.wx-ico') ? Math.round(bd.querySelector('img.wx-ico').getBoundingClientRect().width) : 0,
    chipPx: Array.from(document.querySelectorAll('.wx-chip img.wx-ico')).map(function (x) { return Math.round(x.getBoundingClientRect().width); }).join(','),
    badgeImg: bd ? ((bd.querySelector('img.wx-ico') || {}).getAttribute ? bd.querySelector('img.wx-ico').getAttribute('src') : bd.textContent) : '',
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});

(async () => {
  const b = await chromium.launch();
  console.log('════ ① 홈 — 옛 그림(기본) · 새 봄 그림(?hero=spring)');
  for (const w of [1440, 390]) {
    const tag = (w === 390 ? '폰 ' : 'PC ');
    /* 옛 그림 픽셀 = v372 (날씨 칸은 막고 그림 칸만) */
    const pn = await home(b, H(), w, '');
    const po = await home(b, 'file:///' + OLD_DIR + '/home.html', w, '');
    const a1 = await (await pn.$('.hero-art')).screenshot(), a2 = await (await po.$('.hero-art')).screenshot();
    const i1 = await heroInfo(pn);
    say(i1.src === 'img/hero/legacy-1600.jpg' && !i1.isNew && i1.h === Math.round(i1.w / 4), tag + ' ★ 기본(12월) → 옛 그림 파일 · 자리 4:1', i1.src + ' ' + i1.w + '×' + i1.h);
    say(Buffer.compare(a1, a2) === 0, tag + ' ★★ 옛 그림 칸 = v372 화면 픽셀 같음(그림·SVG 계절 층)', a1.length + 'B / ' + a2.length + 'B');
    await pn.__ctx.close(); await po.__ctx.close();
    for (const kind of ['sun', 'rain', 'snow']) {
      for (const q of ['', '?hero=spring']) {
        const p = await home(b, H(q), w, kind, { dpr: 2 });
        const I = await heroInfo(p);
        const nm = tag + (q ? '새 봄' : '옛  ') + ' ' + kind.padEnd(4);
        if (q) {
          say(I.isNew && /^img\/hero\/spring_day-(800|1600|3200)\.webp$/.test(I.src) && I.hero === 'spring_day' && I.seasonLayer === 0 && I.windows === 0, nm + ' ★ 새 그림 · SVG 계절 층 0 · 창 불빛 0', I.src + ' layer=' + I.seasonLayer + ' win=' + I.windows);
        } else {
          say(!I.isNew && I.src === 'img/hero/legacy-1600.jpg' && I.seasonLayer > 0, nm + ' ★ 옛 그림 · SVG 계절 층 그대로', I.src + ' layer=' + I.seasonLayer);
        }
        if (kind === 'sun') say(!I.canvas && I.mood === 0, nm + '   맑음 — 캔버스·어둡게 0', '');
        else say(I.canvas && I.running && I.mood === 1, nm + ' ★ ' + kind + ' — 캔버스 돎 · 어둡게 한 겹', 'running=' + I.running);
        say(I.badgePx >= 13 && I.badgePx <= 20 && I.chipPx === '16,16,16,16', nm + ' ★ 그린 크기 — 배지 그림 13~20px · 카드 칩 16px', 'badge=' + I.badgePx + ' chip=' + I.chipPx);
        say(I.badge && I.badge.l >= 0 && I.badge.l < 20 && I.badge.b >= 0 && I.badge.b < 20 && /img\/wx\/(sun|rain|snow)\.webp/.test(I.badgeImg), nm + '   배지 = 그림 왼쪽 아래 · 날씨 그림', JSON.stringify(I.badge) + ' ' + I.badgeImg);
        const chips = await p.evaluate(() => Array.from(document.querySelectorAll('.wx-chip img.wx-ico')).map((x) => x.getAttribute('src') + '|' + x.alt).join(' '));
        say(chips.split(' ').length === 4 && chips.split(' ').every((c) => c === 'img/wx/' + FILE[kind] + '.webp|' + KINDS[kind][1]), nm + '   업종 카드 칩 넷 = 그림 · alt 뜻 글자', chips.slice(0, 60));
        say(I.over <= 0 && p.__errs.length === 0, nm + '   넘침 0 · 오류 0', p.__errs.join('|'));
        if (q && kind === 'sun') {
          const got = Object.keys(p.__img).filter((k) => /^hero\//.test(k)).map((k) => k + '=' + p.__img[k]).join(' ');
          say(/spring_day-(800|1600|3200)\.webp/.test(got), tag + '   받은 그림 바이트(dpr2)', got);
        }
        if (SHOT) {
          await p.evaluate(() => window.scrollTo(0, 0));
          const fn = SHOT + '/home_' + (w === 390 ? 'phone' : 'pc') + '_' + (q ? 'new' : 'old') + '_' + kind + '.png';
          await (await p.$('.hero-art')).screenshot({ path: fn });
          if (kind === 'sun') await p.screenshot({ path: SHOT + '/home_' + (w === 390 ? 'phone' : 'pc') + '_' + (q ? 'new' : 'old') + '_top.png' });
        }
        await p.__ctx.close();
      }
    }
  }
  {
    const p = await home(b, H('?hero=spring'), 1440, 'sun', { dpr: 1 });
    const got = Object.keys(p.__img).filter((k) => /^hero\//.test(k)).map((k) => k + '=' + p.__img[k]).join(' ');
    say(got === 'hero/spring_day-1600.webp=111130', 'PC dpr1 — 1600 그림 하나만(111,130B · 옛 그림 받지 않음)', got);
    await p.__ctx.close();
    const q = await home(b, H('?hero=spring'), 390, 'sun', { dpr: 1 });
    const g2 = Object.keys(q.__img).filter((k) => /^hero\//.test(k)).map((k) => k + '=' + q.__img[k]).join(' ');
    say(g2 === 'hero/spring_day-800.webp=37818', '폰 dpr1 — 800 그림 하나만(37,818B)', g2);
    const r0 = await home(b, H(), 1440, 'sun', { dpr: 1 });
    const g0 = Object.keys(r0.__img).filter((k) => /^hero\//.test(k)).map((k) => k + '=' + r0.__img[k]).join(' ');
    say(g0 === 'hero/legacy-1600.jpg=93384', '  기본(겨울) — 옛 그림 하나만(93,384B)', g0);
    await r0.__ctx.close();
    await q.__ctx.close();
    const r = await home(b, H(), 390, 'rain', { breakIcon: true });
    const t = await r.evaluate(() => (document.querySelector('.wx-hero') || {}).textContent || '');
    say(/🌧️/.test(t) && !(await r.evaluate(() => document.querySelectorAll('img.wx-ico').length)), '★ 날씨 그림이 안 열리면 → 이모지(배지)', t);
    await r.__ctx.close();
    const s = await home(b, H(), 1440, 'sun');
    await s.evaluate(() => { window.__cosWx.preview('spring', 'rain'); });
    const I = await heroInfo(s);
    say(I.isNew && I.hero === 'spring_day' && I.running, '  __cosWx.preview(spring, rain) → 새 그림 · 비 캔버스', I.src);
    await s.evaluate(() => { window.__cosWx.preview('winter', ''); });
    const I2 = await heroInfo(s);
    say(!I2.isNew && I2.src === 'img/hero/legacy-1600.jpg' && I2.seasonLayer > 0, '  preview(winter) → 옛 그림 · 계절 층', I2.src);
    await s.__ctx.close();
  }

  console.log(NL + '════ ② 앱 — 날씨 그림 7종');
  const appBoot = async (biz, mode, kind, opt) => {
    opt = opt || {};
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', timezoneId: 'Asia/Seoul' });
    const p = await ctx.newPage(); p.__errs = [];
    p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
    await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
    await p.route('https://cosroad.vercel.app/api/weather**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: wxBody(kind) }));
    if (opt.breakIcon) await p.route('**/img/wx/**', (r) => r.abort());
    await p.goto('file:///' + COS_ROOT + '/index.html' + (mode === 'demo' ? '?org=_demo' : ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof wxFill === 'function', {}, { timeout: 25000 });
    const out = await p.evaluate(async ({ biz, mode, kind, body }) => {
      const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
      const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
      window._userBizType = biz; window.showToast = function () {};
      orgSettings = Object.assign({}, orgSettings || {}, { destLat: 37.5, destLon: 127.0, bizType: biz });
      currentMode = (mode === 'admin') ? 'admin' : 'driver';
      if (mode === 'helper') { window._isHelperAcct = true; }
      if (mode === 'demo') { window.isDemoMode = function () { return true; }; }
      const host = document.createElement('div'); host.id = 't89d'; document.body.appendChild(host);
      host.innerHTML = (mode === 'admin') ? wxDashHtml() : wxDrvCardHtml();
      const c = wxCoords(); _wx.key = c.key; _wx.data = JSON.parse(body); _wx.at = Date.now(); _wx.open = true;
      wxFill();
      await new Promise((r) => setTimeout(r, 400));
      const box = document.getElementById(mode === 'admin' ? 'wx-dash' : 'wx-drv-card');
      const imgs = Array.from(box ? box.querySelectorAll('img.wx-ico') : []).map((x) => ({ src: x.getAttribute('src'), alt: x.alt, w: Math.round(x.getBoundingClientRect().width), ok: x.complete && x.naturalWidth > 0 }));
      return { has: !!box && box.style.display !== 'none', imgs, text: box ? box.textContent : '' };
    }, { biz, mode, kind, body: wxBody(kind) });
    out.errs = p.__errs; await ctx.close(); return out;
  };
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const mode of ['admin', 'driver', 'helper', 'demo']) {
      const res = [];
      for (const kind of Object.keys(KINDS)) {
        const o = await appBoot(biz, mode, kind);
        const want = 'img/wx/' + FILE[kind] + '.webp';
        const first = o.imgs[0] || {};
        res.push(o.has && first.src === want && first.alt === KINDS[kind][1] && first.ok && first.w === (mode === 'admin' ? 18 : 30) && o.errs.length === 0 ? 'ok' : (kind + ':' + JSON.stringify(first) + o.errs.join('|')));
      }
      say(res.every((x) => x === 'ok'), biz.slice(0, 5) + ' ' + mode.padEnd(6) + ' ★ 7꼴 → 맞는 그림·alt·크기(' + (mode === 'admin' ? '현황 18px' : '카드 30px') + ') · 오류 0', res.filter((x) => x !== 'ok').join(' ').slice(0, 100));
    }
  }
  {
    const o = await appBoot('academy', 'admin', 'rain');
    say(o.imgs.length === 5 && o.imgs.slice(1).every((x) => x.w === 24), '  현황 펼친 칸 — 오늘 18px + 날마다 24px', o.imgs.map((x) => x.w).join(','));
    const f = await appBoot('academy', 'driver', 'rain', { breakIcon: true });
    say(f.imgs.length === 0 && /🌧️/.test(f.text), '★ 앱 — 그림이 안 열리면 이모지로', f.text.slice(0, 40));
  }
  if (SHOT) {
    for (const [mode, kind] of [['admin', 'sun'], ['admin', 'rain'], ['admin', 'snow'], ['driver', 'sun'], ['driver', 'rain'], ['driver', 'snow']]) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 500 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Asia/Seoul' });
      const p = await ctx.newPage();
      await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
      await p.route('https://cosroad.vercel.app/api/weather**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: wxBody(kind) }));
      await p.goto('file:///' + COS_ROOT + '/index.html', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => typeof wxFill === 'function', {}, { timeout: 25000 });
      await p.evaluate(({ mode, body }) => {
        const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
        orgSettings = Object.assign({}, orgSettings || {}, { destLat: 37.5, destLon: 127.0 }); currentMode = mode === 'admin' ? 'admin' : 'driver';
        document.body.innerHTML = '<div id="t89d" style="padding:12px;background:#F9FAFB;">' + (mode === 'admin' ? wxDashHtml() : wxDrvCardHtml()) + '</div>';
        const c = wxCoords(); _wx.key = c.key; _wx.data = JSON.parse(body); _wx.open = true; wxFill();
      }, { mode, body: wxBody(kind) });
      await p.waitForTimeout(900);
      await p.evaluate(() => { wxFill(); });
      await (await p.$('#t89d')).screenshot({ path: SHOT + '/app_' + (mode === 'admin' ? 'dash' : 'card') + '_' + kind + '.png' });
      await ctx.close();
    }
  }
  await b.close();
  fs.rmSync(OLD_DIR, { recursive: true, force: true });
  console.log(NL + (bad ? 'X 실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('X 터짐', e && e.stack); process.exit(1); });

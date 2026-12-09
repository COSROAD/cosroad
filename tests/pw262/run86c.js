/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드86-C(v352) · 86-C2(v353) 실제 크롬 390·360 — 홈페이지 날씨·계절 그림 · 앱 날씨
   ★ 86-C3(v354): 가짜 응답 = 단기 다섯 날(중기 꺼짐 · 실제 응답과 같은 꼴) → 「5일 날씨 ▾」 · 칸 다섯 · 「—」 0
   홈 ① 업종 카드 넷에 오늘 날씨 · 맨 위 그림 배지 · 「N일 날씨 ▾」 펼침 · 「기상청 제공」
      ② 카드 날씨를 눌러도 체험 화면으로 안 넘어간다(펼침만) · 지역 바꾸기 → ?sido= 바뀜 · 기기 저장(cos_home_wx_sido) · 다시 열면 그 지역
      ③ 계절 넷(봄·여름·가을·겨울) 바탕·장식 · 비·눈 효과 · 동작 줄이기면 멈춤 · 맑음이면 효과 0
      ④ 실패(ok:false · 망 끊김)면 날씨 칸 전부 숨김(오류 글 0) · 위치 권한을 묻지 않는다 · 390·360 가로 넘침 0
   앱 ⑤ 관리자 현황 — 업체 위치 좌표로 ?lat=&lng= · 오늘 한 줄 · 누르면 N일 · 「기상청 제공」
      ⑥ 새 업체 기본 좌표(37.4467·126.6516) → 날씨 칸 0 · 요청 0 / 실패 → 숨김
      ⑦ 86-C2 관리자 줄 비·눈 효과(상자 안 · 맑음 0 · 동작 줄이기면 멈춤) · 업종 넷
      ⑧ 86-C2 기사 — 출근 전 첫 화면 날씨 카드(인사 · 카드 안 비·눈 · ✕ 하나) · 출근하면(운행 중) 날씨 0 · 퇴근 뒤 다시 ·
         ✕ → 그날 0 · 날 바뀜 → 다시 · 운행 머리 글(#wx-drive) 0 · 업종 넷 · 도우미(배정 없음) · 둘러보기
   ★ 날씨 응답은 가짜(page.route) — 기상청 진짜 호출 0 · 실서버 0 */
const { chromium } = require('playwright');
const path = require('path');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(56) + String(got).slice(0, 60) + (ok ? '' : '   (기대 ' + want + ')'));
};
/* ★ 89-D(v373): 이 묶음은 86-C·89-C 회차 약속(이모지 아이콘 · 봄 SVG 층)이다 — 89-D 가 날씨 아이콘을 그림으로,
   봄 그림칸을 새 그림으로 바꿨으므로 **27308b4(v372) 판**에 못 박는다(그 판 home·index 를 떠서 띄운다).
   COS_SRC_NEW_REF='' 를 주면 작업트리를 본다. 89-D 의 새 꼴은 run89d.js 가 잰다. */
const fs86 = require('fs'), cp86 = require('child_process');
const PIN86 = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : '27308b4';
const HOME = PIN86 ? (__dirname.replace(/\\/g, '/') + '/pin_run86c_home.html') : COS_ROOT + '/home.html';
const APP = PIN86 ? (__dirname.replace(/\\/g, '/') + '/pin_run86c_index.html') : COS_ROOT + '/index.html';
if (PIN86) {
  fs86.writeFileSync(HOME, cp86.execSync('git -C ' + COS_ROOT + ' show ' + PIN86 + ':home.html', { maxBuffer: 1 << 28 }));
  fs86.writeFileSync(APP, cp86.execSync('git -C ' + COS_ROOT + ' show ' + PIN86 + ':index.html', { maxBuffer: 1 << 28 }));
}
const ORG = 'biz_acme';

function td(i) { const d = new Date(); d.setDate(d.getDate() + i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function days(kind0) {
  const K = [[kind0 || 'sun', '☀️', '맑음'], ['cloud', '⛅', '구름많음'], ['rain', '🌧️', '비'], ['overcast', '☁️', '흐림'], ['snow', '❄️', '눈'], ['sun', '☀️', '맑음'], ['cloud', '⛅', '구름많음']];
  const IC = { sun: ['☀️', '맑음'], rain: ['🌧️', '비'], snow: ['❄️', '눈'], sleet: ['🌨️', '비/눈'], cloud: ['⛅', '구름많음'] };
  if (kind0) { K[0] = [kind0, IC[kind0][0], IC[kind0][1]]; }
  /* 86-C3: 중기를 안 쓰므로 실제 응답처럼 단기 다섯 날만 */
  return K.slice(0, 5).map((k, i) => ({ date: td(i), min: -3 + i, max: 5 + i, pop: [10, 20, 70, 30, 60][i], kind: k[0], icon: k[1], word: k[2], src: 'short' }));
}
/* 가짜 날씨 창구 — 나중에 건 그물이 이긴다(모두 막는 ** 를 먼저) */
async function wxRoute(p, mode) {
  p.__wx = [];
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.route('**/api/weather**', (r) => {
    const u = new URL(r.request().url());
    p.__wx.push(u.search);
    const m = typeof mode === 'function' ? mode(u) : mode;
    if (m === 'net') return r.abort();
    const area = ({ seoul: '서울', busan: '부산', jeju: '제주' })[u.searchParams.get('sido')] || (u.searchParams.get('sido') ? '경기' : '서울');
    const body = m === 'fail' ? { ok: false, why: 'kma' } : { ok: true, area: area, days: days(m === 'rain' || m === 'snow' || m === 'sleet' ? m : ''), src: '기상청' };
    return r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
}
async function homePage(b, w, mode, opt) {
  opt = opt || {};
  const ctx = opt.ctx || await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1, reducedMotion: opt.motion || 'no-preference' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(() => {
    window.__geo = 0;
    try { navigator.geolocation.getCurrentPosition = function () { window.__geo++; }; navigator.geolocation.watchPosition = function () { window.__geo++; }; } catch (e) {}
  });
  await wxRoute(p, mode);
  await p.goto('file:///' + HOME, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1300);
  p.__ctx = ctx;
  return p;
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

function seed(biz, lat, lon) {
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: lat, destLon: lon, tel: '0321112222' };
  return `(function(){
  var D7=['월','화','수','목','금','토','일'];
  var MEM=[{ id:1, name:'가하은', carId:'car1', courseId:'c1', days:D7, location:'인천 1', lat:37.41, lon:126.6, phone:'01011110001', on:true, offOn:true }];
  var CS={ ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{}, dropDone:{}, att:{} };
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': MEM, 'data/cars': ${JSON.stringify(CARS)}, 'data/courses': ${JSON.stringify(COURSES)},
    'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {}, 'carState/car1': CS,
    'carData/car1': { members: MEM, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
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
async function appPage(b, w, role, lat, lon, mode, opt) {
  opt = opt || {};
  const BIZ = opt.biz || 'academy';
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 1, reducedMotion: opt.motion || 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(BIZ, lat, lon));
  if (opt.closed) await p.addInitScript((d) => { try { localStorage.setItem('tkd_wxcard_off', d); } catch (e) {} }, opt.closed);
  await wxRoute(p, mode);
  await p.goto('file:///' + APP, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ role, ORG, BIZ }) => {
    window.showToast = function () {};
    window.driverAcctApi = async () => ({ ok: true });
    window._auth = { currentUser: { isAnonymous: false, uid: 'drv_' + ORG + '_car1', getIdToken: async () => 'tok' } };
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = BIZ;
    if (role === 'helper') {
      window._isDriverAcct = true; window._isHelperAcct = true; window._driverOrg = ORG; window._driverCarId = ''; window._driverStaffId = 'st1';
      window._userOrgId = null; window._userUid = 'hlp_' + ORG + '_st1';
      try { onDriverLoggedIn(); } catch (e) {}
    } else if (role === 'driver') {
      window._isDriverAcct = true; window._isHelperAcct = false; window._driverOrg = ORG; window._driverCarId = 'car1';
      window._userOrgId = null; window._userUid = 'drv_' + ORG + '_car1';
      try { onDriverLoggedIn(); } catch (e) {}
    } else {
      currentMode = 'admin';
      window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
      window._isDriverAcct = false; window._isHelperAcct = false;
      try { initApp(); } catch (e) {}
    }
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
  }, { role, ORG, BIZ });
  p.__ctx = ctx;
  return p;
}

(async () => {
  const b = await chromium.launch();
  try {
    console.log('════ 홈 ① 카드 넷 · 그림 배지 · N일');
    for (const w of [390, 360]) {
      const p = await homePage(b, w, 'ok');
      const st = await p.evaluate(() => ({
        panel: !document.getElementById('wx-panel').hidden,
        chips: document.querySelectorAll('#biz .biz .wx-chip').length,
        chipTxt: (document.querySelector('#biz .wx-chip') || {}).textContent,
        hero: (document.querySelector('.hero-art .wx-hero') || {}).textContent || '',
        src: /기상청 제공/.test(document.getElementById('wx-panel').textContent),
        sel: (document.getElementById('wx-sido') || {}).value,
      }));
      ck(w + ' ★ 날씨 줄 보임 · 카드 넷 모두 날씨', st.panel + '/' + st.chips, 'true/4');
      ck(w + '   카드 글 = 오늘 아이콘 + 최고 기온', st.chipTxt, '☀️ 5°');
      ck(w + '   그림 배지 — 지역·아이콘·기온(「기상청」 0 · 89-C)', st.hero, '📍 서울 ☀️ -3°/5°'); /* ★ 89-C 가 바꿨다: 「기상청」 글자는 홈 푸터 한 줄만(앱 0) · 그림 장식은 이모지 대신 SVG 층 */
      ck(w + '   날씨 줄 「기상청 제공」 0(89-C) · 기본 지역 서울(위치 권한 묻지 않음)', st.src + '/' + st.sel + '/' + p.__wx[0], 'false/seoul/?sido=seoul'); /* ★ 89-C 가 바꿨다: 「기상청」 글자는 홈 푸터 한 줄만(앱 0) · 그림 장식은 이모지 대신 SVG 층 */
      await p.click('#wx-more');
      const d7 = await p.evaluate(() => [...document.querySelectorAll('.wx-days .wx-day')].map((x) => x.querySelector('.i').textContent).join(''));
      ck(w + ' ★ 「5일 날씨 ▾」 → 다섯 칸', [...d7].length > 0 && d7, '☀️⛅🌧️☁️❄️');
      ck(w + ' ★ 86-C3 글 「5일 접기」 · 「7일」 0 · 「—」 0 · 칸 다섯이 한 줄', await p.evaluate(() => { const P = document.getElementById('wx-panel'); const t = P.textContent; const ds = [...P.querySelectorAll('.wx-day')]; return /5일 접기/.test(t) + '/' + /7일/.test(t) + '/' + /—/.test(t + document.querySelector('.wx-hero').textContent + [...document.querySelectorAll('.wx-chip')].map((c) => c.textContent).join('')) + '/' + (new Set(ds.map((d) => Math.round(d.getBoundingClientRect().top)))).size; }), 'true/false/false/1');
      const ov = await overflow(p);
      const cut = await p.evaluate(() => [...document.querySelectorAll('.wx-chip,.wx-hero,.wx-day')].filter((x) => { const r = x.getBoundingClientRect(); return r.right > innerWidth + 0.5 || r.left < -0.5; }).length);
      ck(w + '   가로 넘침 0 · 날씨 칸 잘림 0', ov + '/' + cut, '0/0');
      ck(w + '   위치 권한 물음 0 · 오류 0', (await p.evaluate(() => window.__geo)) + '/' + p.__errs.length, '0/0');
      await p.__ctx.close();
    }

    console.log('\n════ 홈 ② 카드 날씨 누름 · 지역 바꾸기 · 기기 저장');
    {
      const p = await homePage(b, 390, 'ok');
      const before = p.url();
      await p.evaluate(() => document.querySelector('#wx-panel .wx-days') && document.getElementById('wx-more').click());
      const pages0 = p.__ctx.pages().length;
      await p.click('#biz .biz:nth-child(2) .wx-chip');
      await p.waitForTimeout(400);
      ck('★ 카드 날씨 누름 → 체험 화면 안 열림 · 7일 펼침', (p.__ctx.pages().length === pages0) + '/' + (p.url() === before) + '/' + (await p.locator('.wx-days .wx-day').count()), 'true/true/5');
      await p.selectOption('#wx-sido', 'busan');
      await p.waitForTimeout(500);
      const st = await p.evaluate(() => ({ ls: localStorage.getItem('cos_home_wx_sido'), hero: document.querySelector('.wx-hero').textContent }));
      ck('★ 지역 → 부산 · 요청 ?sido=busan · 기기 저장', p.__wx[p.__wx.length - 1] + '/' + st.ls + '/' + /부산/.test(st.hero), '?sido=busan/busan/true');
      const p2 = await homePage(b, 390, 'ok', { ctx: p.__ctx });
      ck('  다시 열면 부산으로', p2.__wx[0] + '/' + (await p2.evaluate(() => document.getElementById('wx-sido').value)), '?sido=busan/busan');
      await p2.evaluate(() => localStorage.setItem('cos_home_wx_sido', '<x>'));
      const p3 = await homePage(b, 390, 'ok', { ctx: p.__ctx });
      ck('  모르는 값이 저장돼 있으면 서울', p3.__wx[0], '?sido=seoul');
      await p.__ctx.close();
    }

    console.log('\n════ 홈 ③ 계절 넷 · 비·눈');
    {
      const p = await homePage(b, 390, 'ok');
      /* ★ 89-C 가 바꿨다: 계절 장식은 이모지 다섯 개 → SVG 층(`.wx-season-layer` · 나무·지붕·바닥) · 비·눈은 CSS 알갱이 → 캔버스 하나 */
      const S = await p.evaluate(() => [[2026, 3, 15], [2026, 7, 1], [2026, 10, 10], [2026, 11, 20], [2027, 1, 5]].map((a) => {
        window.__cosWx.seasonPaint(new Date(a[0], a[1], a[2]));
        const l = document.querySelector('.hero-art .wx-season-layer');
        return document.body.className.match(/season-\w+/)[0].slice(7) + ':' + (l && l.getAttribute('data-season')) + ':' + (l ? l.childNodes.length > 5 : false);
      }));
      ck('★ 4월 봄 · 8월 여름 · 11월 가을 · 12월·2월 겨울 (SVG 층 · 89-C)', S.join(' '), 'spring:spring:true summer:summer:true autumn:autumn:true winter:winter:true winter:winter:true');
      ck('  그림에 이모지 장식 0(89-C)', await p.evaluate(() => /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(Array.from(document.querySelectorAll('.hero-art svg, .hero-art .wx-season')).map((x) => x.textContent).join(''))), false);
      const bg = await p.evaluate(() => ['spring', 'summer', 'autumn', 'winter'].map((sn) => { ['spring', 'summer', 'autumn', 'winter'].forEach((x) => document.body.classList.toggle('season-' + x, x === sn)); const a = document.querySelector('.hero-art'); return getComputedStyle(a).backgroundColor + '|' + getComputedStyle(a).backgroundImage; }));
      ck('  계절마다 그림 바탕이 다르다', new Set(bg).size, 4);
      ck('  맑음 → 비·눈 캔버스 0', await p.locator('.hero-art canvas.wx-canvas').count(), 0);
      await p.__ctx.close();
      for (const k of ['rain', 'snow']) {
        const q = await homePage(b, 390, k, { motion: 'no-preference' });
        await q.waitForTimeout(400);
        const f = await q.evaluate(() => { const st = window.__cosWx.state(); return document.querySelectorAll('.hero-art canvas.wx-canvas').length + '/' + st.kind + '/' + st.running; });
        ck('★ 오늘 ' + k + ' → 캔버스 하나 · 움직임(89-C)', f, '1/' + k + '/true');
        ck('  효과는 눌림을 막지 않는다', await q.evaluate(() => getComputedStyle(document.querySelector('.hero-art canvas.wx-canvas')).pointerEvents), 'none');
        await q.__ctx.close();
        const r = await homePage(b, 390, k, { motion: 'reduce' });
        await r.waitForTimeout(400);
        ck('  동작 줄이기 → 멈춤(움직임 0)', await r.evaluate(() => window.__cosWx.state().running), false);
        await r.__ctx.close();
      }
    }

    console.log('\n════ 홈 ④ 실패 → 숨김');
    for (const m of ['fail', 'net']) {
      const p = await homePage(b, 390, m);
      const st = await p.evaluate(() => document.getElementById('wx-panel').hidden + '/' + document.querySelectorAll('.wx-chip,.wx-hero,.wx-fx').length + '/' + /기상청|날씨를/.test(document.body.innerText.replace(document.querySelector('footer').innerText, '')));   /* ★ 89-C: 푸터 출처 한 줄은 뺀다 */
      ck('★ ' + m + ' → 날씨 줄·카드·배지 0 · 오류 글 0', st + '/' + p.__errs.length, 'true/0/false/0');
      ck('  계절 그림은 남는다(날씨와 무관 · 89-C SVG 층)', await p.locator('.hero-art .wx-season-layer').count(), 1); /* ★ 89-C 가 바꿨다: 「기상청」 글자는 홈 푸터 한 줄만(앱 0) · 그림 장식은 이모지 대신 SVG 층 */
      await p.__ctx.close();
    }

    console.log('\n════ 앱 ⑤ 관리자 현황');
    for (const w of [390, 360]) {
      const p = await appPage(b, w, 'admin', 37.56, 126.98, 'ok');
      await p.evaluate(() => renderAdminTab('dashboard'));
      await p.waitForTimeout(500);
      const st = await p.evaluate(() => { const a = document.getElementById('wx-dash'); return a ? (a.style.display + '|' + a.textContent.replace(/\s+/g, ' ').trim()) : 'none'; });
      ck(w + ' ★ 현황 날씨 한 줄(업체 좌표) · 기상청 제공', st, 'block|📍 서울오늘 ☀️ 맑음 -3° / 5°☔ 10%5일 날씨 ▾'); /* ★ 89-C 가 바꿨다: 「기상청」 글자는 홈 푸터 한 줄만(앱 0) · 그림 장식은 이모지 대신 SVG 층 */
      ck(w + '   요청 = ?lat=37.56&lng=126.98 한 번', p.__wx.join(','), '?lat=37.56&lng=126.98');
      await p.evaluate(() => document.querySelector('#wx-dash > div').click());
      const n = await p.evaluate(() => document.querySelectorAll('#wx-dash > div:nth-child(2) > div').length);
      ck(w + ' ★ 누르면 5일(받은 날 수)', n, 5);
      ck(w + '   86-C3 「5일 접기」 · 「7일」 0 · 「—」 0', await p.evaluate(() => { const t = document.getElementById('wx-dash').textContent; return /5일 접기/.test(t) + '/' + /7일/.test(t) + '/' + /—/.test(t); }), 'true/false/false');
      await p.evaluate(() => renderAdminTab('dashboard'));
      await p.waitForTimeout(300);
      ck(w + '   다시 그려도 요청 그대로 1(30분 기억)', p.__wx.length, 1);
      ck(w + '   가로 넘침 0 · 오류 0', (await overflow(p)) + '/' + p.__errs.length, '0/0');
      await p.__ctx.close();
    }

    console.log('\n════ 앱 ⑥ 기본 좌표 · 실패 → 숨김');
    {
      const p = await appPage(b, 390, 'admin', 37.4467, 126.6516, 'ok');
      await p.evaluate(() => renderAdminTab('dashboard'));
      await p.waitForTimeout(400);
      ck('★ 새 업체 기본 좌표 → 날씨 칸 0 · 요청 0', (await p.locator('#wx-dash').count()) + '/' + p.__wx.length, '0/0');
      await p.evaluate(() => { window.isDemoMode = () => true; renderAdminTab('dashboard'); });
      await p.waitForTimeout(500);
      ck('  둘러보기는 같은 샘플 자리로 보여 준다', (await p.evaluate(() => { const a = document.getElementById('wx-dash'); return a ? a.style.display : 'none'; })) + '/' + p.__wx.join(','), 'block/?lat=37.45&lng=126.65');
      await p.__ctx.close();
      for (const m of ['fail', 'net']) {
        const q = await appPage(b, 390, 'admin', 35.18, 129.08, m);
        await q.evaluate(() => renderAdminTab('dashboard'));
        await q.waitForTimeout(500);
        ck('  ' + m + ' → 숨김 · 오류 0', (await q.evaluate(() => { const a = document.getElementById('wx-dash'); return a ? a.style.display + '|' + a.textContent : 'none'; })) + '/' + q.__errs.length, 'none|/0');
        await q.__ctx.close();
      }
    }

    console.log('\n════ 앱 ⑦ 86-C2 관리자 줄 비·눈 효과');
    const BIZS = ['academy', 'public', 'logistics', 'delivery'];
    for (const biz of BIZS) {
      for (const [mode, want] of [['rain', 'wx-fx/24'], ['snow', 'wx-fx snow/24'], ['ok', 'none/0']]) {
        const p = await appPage(b, 390, 'admin', 37.56, 126.98, mode, { biz, motion: 'no-preference' });
        await p.evaluate(() => renderAdminTab('dashboard'));
        await p.waitForTimeout(500);
        const st = await p.evaluate(() => {
          const a = document.getElementById('wx-dash'); if (!a) return 'nodash';
          const fx = a.querySelector('.wx-fx'); if (!fx) return 'none/0';
          const ar = a.getBoundingClientRect(), fr = fx.getBoundingClientRect();
          const inside = fr.left >= ar.left - 0.5 && fr.right <= ar.right + 0.5 && fr.top >= ar.top - 0.5 && fr.bottom <= ar.bottom + 0.5;
          return fx.className + '/' + fx.children.length + '|' + getComputedStyle(a).overflow + '|' + inside + '|' + getComputedStyle(fx).pointerEvents + '|' + getComputedStyle(fx.querySelector('b')).animationName;
        });
        const exp = want === 'none/0' ? 'none/0' : (want + '|hidden|true|none|wxfallbox');
        ck(biz + ' ' + mode + (mode === 'ok' ? ' ★ 맑음 → 효과 0' : ' ★ 줄 상자 안에만 · 누름 통과 · 움직임'), st, exp);
        if (mode === 'rain') {
          await p.evaluate(() => document.querySelector('#wx-dash > div').click());
          ck(biz + '   효과 위로도 눌린다(5일 펼침)', await p.evaluate(() => document.querySelectorAll('#wx-dash > div:nth-child(2) > div').length), 5);
          ck(biz + '   넘침 0 · 오류 0', (await overflow(p)) + '/' + p.__errs.length, '0/0');
        }
        await p.__ctx.close();
      }
    }
    {
      const p = await appPage(b, 360, 'admin', 37.56, 126.98, 'snow', { motion: 'reduce' });
      await p.evaluate(() => renderAdminTab('dashboard'));
      await p.waitForTimeout(500);
      ck('360 동작 줄이기 → 멈춤(animation none)', await p.evaluate(() => getComputedStyle(document.querySelector('#wx-dash .wx-fx b')).animationName), 'none');
      ck('360 넘침 0 · 오류 0', (await overflow(p)) + '/' + p.__errs.length, '0/0');
      await p.__ctx.close();
    }

    console.log('\n════ 앱 ⑧ 86-C2 기사 — 운행 전 첫 화면만');
    const card = (p) => p.evaluate(() => { const a = document.getElementById('wx-drv-card'); if (!a) return 'none'; return a.style.display + '|' + a.textContent.replace(/\s+/g, ' ').trim(); });
    const attSet = (p, v) => p.evaluate((v) => { const k = attKey(window._driverCarId || currentCarId, todayStr()); window.loadDriverAtt = function () { const o = {}; o[k] = v; return o; }; renderDrive(); }, v);
    for (const w of [390, 360]) {
      for (const biz of BIZS) {
        const p = await appPage(b, w, 'driver', 37.56, 126.98, 'snow', { biz, motion: 'no-preference' });
        await p.evaluate(() => { try { renderDrive(); } catch (e) {} });
        await p.waitForTimeout(500);
        ck(w + ' ' + biz + ' ★ 출근 전 — 날씨 카드(지역·아이콘·기온·☔·인사·기상청)', await card(p), 'block|✕📍 서울 · 오늘 날씨❄️눈 -3° / 5°☔ 비 올 확률 10%오늘 눈 소식 — 미끄러워요, 천천히 안전운행하세요'); /* ★ 89-C 가 바꿨다: 「기상청」 글자는 홈 푸터 한 줄만(앱 0) · 그림 장식은 이모지 대신 SVG 층 */
        const fx = await p.evaluate(() => { const a = document.getElementById('wx-drv-card'), fx = a && a.querySelector('.wx-fx'); if (!fx) return 'none'; const ar = a.getBoundingClientRect(), fr = fx.getBoundingClientRect(); return fx.className + '|' + (fr.top >= ar.top - 0.5 && fr.bottom <= ar.bottom + 0.5) + '|' + getComputedStyle(fx).pointerEvents; });
        ck(w + ' ' + biz + '   카드 안에만 눈 · 누름 통과', fx, 'wx-fx snow|true|none');
        ck(w + ' ' + biz + '   단추는 ✕ 하나 · 운행 머리 글 0', (await p.evaluate(() => document.querySelectorAll('#wx-drv-card button').length + '/' + document.querySelectorAll('#wx-drive').length)), '1/0');
        ck(w + ' ' + biz + '   넘침 0 · 오류 0', (await overflow(p)) + '/' + p.__errs.length, '0/0');
        if (w === 390) {
          await attSet(p, { in: '08:00' });
          await p.waitForTimeout(300);
          ck(biz + ' ★ 출근해 운행 중 → 날씨 0(카드·운행 글 · 요청 그대로)', (await p.evaluate(() => document.querySelectorAll('#wx-drv-card,#wx-drive').length)) + '/' + p.__wx.length, '0/1');
          await attSet(p, { in: '08:00', out: '17:00' });
          await p.waitForTimeout(300);
          ck(biz + '   퇴근 뒤 → 다시 첫 화면 카드', (await card(p)).split('|')[0], 'block');
          await p.evaluate(() => document.querySelector('#wx-drv-card button').click());
          ck(biz + ' ★ ✕ → 카드 0 · 기기에 오늘 날짜', (await p.evaluate(() => document.querySelectorAll('#wx-drv-card').length + '/' + (localStorage.getItem('tkd_wxcard_off') === todayStr()))), '0/true');
          await p.evaluate(() => renderDrive());
          ck(biz + '   다시 그려도 그날은 0', await p.locator('#wx-drv-card').count(), 0);
        }
        await p.__ctx.close();
      }
    }
    {
      const q = await appPage(b, 390, 'driver', 37.56, 126.98, 'ok', { closed: '2000-01-01' });
      await q.evaluate(() => renderDrive());
      await q.waitForTimeout(500);
      ck('★ 날 바뀜(저장 날짜가 어제 이전) → 다시 뜬다 · 맑음 인사 · 효과 0', (await card(q)).split('|')[0] + '|' + /맑은 날 — 오늘도 안전운행하세요/.test(await card(q)) + '|' + (await q.locator('#wx-drv-card .wx-fx').count()), 'block|true|0');
      await q.__ctx.close();
    }
    {
      const q = await appPage(b, 390, 'helper', 37.56, 126.98, 'rain');
      await q.evaluate(() => renderDrive());
      await q.waitForTimeout(500);
      ck('  도우미(배정 없음) 첫 화면도 같은 카드 · 비 인사', /오늘 비 소식 — 빗길 안전운행하세요/.test(await card(q)) + '/' + q.__errs.length, 'true/0');
      await q.__ctx.close();
    }
    {
      const q = await appPage(b, 390, 'driver', 37.4467, 126.6516, 'ok');
      await q.evaluate(() => renderDrive());
      await q.waitForTimeout(400);
      ck('  기사 · 기본 좌표 → 카드 0 · 요청 0', (await q.locator('#wx-drv-card').count()) + '/' + q.__wx.length, '0/0');
      await q.evaluate(() => { window.isDemoMode = () => true; _demoPunch.in = ''; _demoPunch.out = ''; renderDrive(); });
      await q.waitForTimeout(500);
      ck('  둘러보기 기사 — 출근 전 카드', (await card(q)).split('|')[0], 'block');
      await q.evaluate(() => { _demoPunch.in = '08:00'; renderDrive(); });
      ck('  둘러보기 기사 — 출근하면 0', await q.locator('#wx-drv-card').count(), 0);
      await q.__ctx.close();
    }
    {
      const q = await appPage(b, 390, 'driver', 37.56, 126.98, 'fail');
      await q.evaluate(() => renderDrive());
      await q.waitForTimeout(500);
      ck('  실패 → 카드 숨김 · 오류 0', (await card(q)) + '/' + q.__errs.length, 'none|/0');
      await q.__ctx.close();
    }
  } catch (e) { fail++; console.log('✘ 예외', e && e.stack); }
  await b.close();
  console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
  console.log('※ 날씨 응답은 가짜 — 기상청 진짜 호출 0');
  process.exit(fail ? 1 : 0);
})();

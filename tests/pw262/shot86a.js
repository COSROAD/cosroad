/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드86-A **측정 도구**(묶음 아님 · 돌림판에 적지 않는다) — 기사 운행 카드 사진 · 한 줄 세로 가운데 재기
   쓰는 법: node shot86a.js <index.html 경로> <출력 폴더> <꼬리>
   업종 넷 × 단계 × 390·360 — 긴 이름 · 🚶 · ⚠ 위치 확인 필요 · 완료된 카드(흐림) · 📞² */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FILE = process.argv[2] || COS_ROOT + '/index.html';
const OUT = process.argv[3] || path.join(__dirname, 'shots86a');
const TAG = process.argv[4] || 'now';
const ORG = 'biz_acme';
function seed(biz) {
  const CARS = [{ id: 'car1', name: '1호차', driver: '문기사', phone: '01099998888', plate: '' }];
  const COURSES = [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '15:40' }];
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  return `(function(){
  var D7=['월','화','수','목','금','토','일'];
  var TD=(function(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();
  var MEM=[
    { id:1, name:'가하은', carId:'car1', courseId:'c1', days:D7, location:'인천 1', lat:37.41, lon:126.6, phone:'01011110001', phone2:'01022220001', on:true, offOn:true },
    { id:2, name:'아주아주긴이름의원생입니다님', carId:'car1', courseId:'c1', days:D7, location:'인천 2', lat:37.42, lon:126.6, phone:'01011110002', phone2:'01022220002', on:true, offOn:true, aloneDrop:true },
    { id:3, name:'다가을', carId:'car1', courseId:'c1', days:D7, location:'좌표없는 주소', phone:'01011110003', on:true, offOn:true },
    { id:4, name:'라온', carId:'car1', courseId:'c1', days:D7, location:'인천 4', lat:37.44, lon:126.6, phone:'01011110004', on:true, offOn:true }
  ];
  var CS={ ride:{}, rideOff:{}, carlog:{records:[],plans:{}}, delivDone:{4:TD}, dropDone:{4:TD}, att:{} };
  window.__srv={}; window.__srv['${ORG}']={
    'data/members': MEM, 'data/cars': ${JSON.stringify(CARS)}, 'data/courses': ${JSON.stringify(COURSES)},
    'data/org': ${JSON.stringify(ORGSET)}, 'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 },
    'data/staff': [], 'data/staffAtt': {}, 'data/notices': [], 'data/payments': {},
    'carState/car1': CS, 'carData/car1': { members: MEM, car: ${JSON.stringify(CARS[0])}, courses: ${JSON.stringify(COURSES)} } };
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
  window.alert=function(){}; window.confirm=function(){return true;}; window.open=function(){return null;};
})();`;
}
async function boot(b, biz, w, file) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + (file || FILE).replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(async ({ ORG, biz }) => {
    window.showToast = function () {};
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz; window._isDriverAcct = true; window._isHelperAcct = false; window._driverOrg = ORG; window._driverCarId = 'car1'; window._userOrgId = null;
    try { onDriverLoggedIn(); } catch (e) {}
    for (let i = 0; i < 80 && !window._firstSyncOk; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 300));
    try { var f = document.getElementById('helper-fab-wrap'); if (f) f.style.display = 'none'; } catch (e) {}
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
/* 카드마다 첫 줄 요소(📞·완료·토글·순번)의 세로 가운데 차(px)와 넘침 */
const measure = (p, leg) => p.evaluate((leg) => {
  if (leg) driveLeg = leg; optimizedOrder = null; renderDrive();
  const cards = Array.from(document.querySelectorAll('#app-content .student-card'));
  return cards.map((c) => {
    const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
    const els = [c.querySelector('.toggle-btn')]
      .concat(Array.from(c.querySelectorAll('a[href^="tel:"]')))
      .concat(Array.from(c.querySelectorAll('span')).filter((s) => /하차완료|납품완료|배송완료|완료됨|곧도착|^💬$/.test(s.textContent.trim())));
    const ms = els.filter(Boolean).map(mid);
    const spread = ms.length ? Math.max(...ms) - Math.min(...ms) : 0;
    const over = c.scrollWidth > c.clientWidth + 1;
    return { id: c.getAttribute('data-mid'), n: ms.length, spread: Math.round(spread * 10) / 10, over, h: Math.round(c.getBoundingClientRect().height) };
  });
}, leg);
module.exports = { seed, boot, measure };
if (require.main === module) {
  (async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const b = await chromium.launch({ channel: 'chrome' });
    const rows = [];
    for (const [biz, leg] of [['academy', 'pickup'], ['academy', 'dropoff'], ['public', 'dropoff'], ['logistics', null], ['delivery', null]]) {
      for (const w of [390, 360]) {
        const p = await boot(b, biz, w);
        const m = await measure(p, leg);
        await p.evaluate(() => { const ba = document.getElementById('bottom-action'); if (ba) ba.style.display = 'none'; });
        const cs = await p.locator('#app-content .student-card').elementHandles();
        for (let i = 0; i < cs.length; i++) await cs[i].screenshot({ path: path.join(OUT, TAG + '_' + biz + (leg ? '_' + leg : '') + '_' + w + '_c' + (i + 1) + '.png') });
        rows.push({ biz, leg, w, cards: m, errs: p.__errs.length });
        await p.__ctx.close();
      }
    }
    await b.close();
    console.log(JSON.stringify(rows));
  })().catch((e) => { console.log('ERR', e && e.stack); process.exit(1); });
}

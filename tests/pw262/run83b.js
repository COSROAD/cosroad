/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드83-B(v346) 실제 크롬 — 정부 지원사업 「업태·종목」 우선
   ⓐ 업태·종목이 있으면 요청에 cat·item 이 실린다(비면 안 실린다) · 검색어도 같이
   ⓑ 🎯 우리 종목 꼬리표(서버 mine) · 서버 차례(rank)를 두 출처를 합쳐도 지킴(🏦 은 맨 뒤 그대로)
   ⓒ 머리 줄 「🎯 우리 종목(○○) 공고 N건 먼저」 · 빈칸이면 설정 안내 → 누르면 설정 탭 · 종목 칸
   ⓓ 대시보드 배지 수 = 같은 목록 · 둘러보기 예시 종목 · 업종 넷 × 390 · 넘침 0 · 오류 0
   ★ 바깥 요청 전부 차단 — 지원사업 창구는 가짜 응답(키 0 · 실제 API 0) */
const { chromium } = require('playwright');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(346);
const APP = THIS_REF ? path.join(__dirname, 'pin_run83b.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';
const ITEM = { academy: ['교육서비스업', '입시학원'], public: ['보건업 및 사회복지서비스업', '노인요양'], logistics: ['운수업', '화물운송'], delivery: ['운수업', '택배'] };

function seed(biz, withItem) {
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' };
  if (withItem) { ORGSET.bizCat = ITEM[biz][0]; ORGSET.bizItem = ITEM[biz][1]; }
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': [], 'data/cars': [], 'data/courses': [], 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 }, 'data/staff': [], 'data/staffAtt': {}, 'data/notices': [] };
  window._db={}; window._fbReady=true;
  function boxOf(o){ window.__srv[o]=window.__srv[o]||{}; return window.__srv[o]; }
  function pathOf(a){ return Array.prototype.slice.call(a,1); }
  function dec(d){ return (d && d.value!==undefined)? JSON.parse(d.value) : d; }
  function snapOf(b,k){ var h=Object.prototype.hasOwnProperty.call(b,k);
    return { exists:function(){return h;}, id:k.split('/').pop(), data:function(){return {value:JSON.stringify(b[k])};} }; }
  window._firestore={
    doc:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/')}; },
    collection:function(){ var p=pathOf(arguments); return {org:p[1], key:p.slice(2).join('/'), col:true}; },
    getDoc:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
    getDocs:async function(){ return { forEach:function(){}, docs:[], size:0, empty:true }; },
    setDoc:async function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({ get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
      set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;};
  var D=function(n){ var d=new Date(); d.setDate(d.getDate()+n); var p=function(x){return String(x).padStart(2,'0');}; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); };
  window.__supReq=[];
  var rf=window.fetch;
  window.fetch=function(u){
    u=String(u);
    if(u.indexOf('/api/support-info')<0) return rf.apply(this, arguments);
    window.__supReq.push(u);
    var hasItem=/[?&]item=/.test(u);
    var items = /src=bizinfo/.test(u) ? [
      { id:'b_loan', title:'정책자금 융자', org:'중진공', endDate:D(1), src:'bizinfo', money:'loan', rank:4, mine:false },
      { id:'b_org',  title:'기관만 맞은 지원금', org:'중기부', endDate:D(2), src:'bizinfo', money:'cash', rank:3, mine:false },
      { id:'b_biz',  title:'업종 낱말 지원금', org:'지자체', endDate:D(9), src:'bizinfo', money:'cash', rank:2, mine:false },
      { id:'b_mine', title:'우리 종목 바우처', org:'지자체', endDate:D(20), src:'bizinfo', money:'voucher', rank:hasItem?1:2, mine:hasItem }
    ] : [
      { id:'g_mine', title:'우리 종목 보조금(보조금24)', org:'부처', endDate:'', src:'gov24', money:'cash', rank:hasItem?1:3, mine:hasItem },
      { id:'g_oth',  title:'그 밖 보조금(보조금24)', org:'부처', endDate:D(4), src:'gov24', money:'cash', rank:3, mine:false }
    ];
    return Promise.resolve({ json:function(){ return Promise.resolve({ ok:true, items:items }); } });
  };
})();`;
}

async function boot(b, biz, withItem) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, withItem));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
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
    switchTab('admin');
  }, { ORG, biz });
  p.__ctx = ctx;
  return p;
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const state = (p) => p.evaluate(() => {
  const m = document.getElementById('sup-modal');
  const cards = [...m.querySelectorAll('div[style*="border:1px solid #EAECF0;border-radius:10px"]')];
  return { titles: cards.map((c) => (c.querySelector('div[style*="font-size:13px;font-weight:700"]') || {}).textContent || ''),
    mines: cards.filter((c) => [...c.querySelectorAll('span')].some((s) => s.textContent === '🎯 우리 종목')).map((c) => (c.querySelector('div[style*="font-size:13px;font-weight:700"]') || {}).textContent),
    head: (document.getElementById('sup-item-head') || {}).textContent || '', hint: (document.getElementById('sup-item-hint') || {}).textContent || '',
    over: m.scrollWidth > window.innerWidth + 1, req: window.__supReq.slice(), badge: supportBadgeHtml() };
});

let pass = 0, fail = 0;
const fails = [];
function ck(name, ok, info) { if (ok) pass++; else { fail++; fails.push(name + (info !== undefined ? ' — ' + JSON.stringify(info).slice(0, 260) : '')); } }

(async () => {
  if (THIS_REF) {
    const src = cp.execSync('git show ' + THIS_REF + ':index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    fs.writeFileSync(APP, src);
  }
  const b = await chromium.launch();
  try {
    for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
      /* 종목 있음 */
      {
        const tag = biz + '·종목';
        const p = await boot(b, biz, true);
        await p.evaluate(() => { window.__supReq = []; openSupportList(); });
        await wait(p, 400);
        const s = await state(p);
        const enc = (x) => encodeURIComponent(x);
        ck(`ⓐ 요청에 cat·item 실림 ${tag}`, s.req.length === 2 && s.req.every((u) => u.indexOf('cat=' + enc(ITEM[biz][0])) >= 0 && u.indexOf('item=' + enc(ITEM[biz][1])) >= 0), s.req);
        ck(`ⓑ 🎯 두 건(두 출처) ${tag}`, s.mines.length === 2 && s.mines.indexOf('우리 종목 바우처') >= 0 && s.mines.indexOf('우리 종목 보조금(보조금24)') >= 0, s.mines);
        ck(`ⓑ 차례 ①①②③③🏦 (마감보다 차례가 먼저) ${tag}`, s.titles.join('|') === '우리 종목 바우처|우리 종목 보조금(보조금24)|업종 낱말 지원금|기관만 맞은 지원금|그 밖 보조금(보조금24)|정책자금 융자', s.titles);
        ck(`ⓒ 머리 줄 「🎯 우리 종목(${ITEM[biz][1]}) 공고 2건 먼저」 ${tag}`, s.head === '🎯 우리 종목(' + ITEM[biz][1] + ') 공고 2건 먼저' && !s.hint, s.head);
        ck(`ⓓ 배지 수 = 목록(6건) ${tag}`, /6건/.test(s.badge), s.badge);
        const q = await p.evaluate(async () => { window.__supReq = []; document.getElementById('sup-q').value = '보조금'; supportSearch(); await new Promise((r) => setTimeout(r, 300)); return window.__supReq.slice(); });
        ck(`ⓐ 검색어에도 cat·item 실림(차례만) ${tag}`, q.length === 2 && q.every((u) => /[?&]q=/.test(u) && /[?&]item=/.test(u)), q);
        ck(`넘침 0 ${tag}`, !s.over);
        ck(`오류 0 ${tag}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
      /* 빈칸 */
      {
        const tag = biz + '·빈칸';
        const p = await boot(b, biz, false);
        await p.evaluate(() => { window.__supReq = []; openSupportList(); });
        await wait(p, 400);
        const s = await state(p);
        ck(`ⓐ 빈칸이면 cat·item 안 실림 ${tag}`, s.req.length === 2 && s.req.every((u) => !/[?&](cat|item)=/.test(u)), s.req);
        ck(`ⓑ 🎯 0 ${tag}`, s.mines.length === 0, s.mines);
        ck(`ⓒ 빈칸 안내 한 줄 ${tag}`, /업태·종목을 넣으면 맞춤 공고가 먼저 나와요/.test(s.hint) && !s.head, s.hint);
        await p.evaluate(() => document.getElementById('sup-item-hint').click());
        await wait(p, 400);
        const go = await p.evaluate(() => ({ modal: !!document.getElementById('sup-modal'), tab: currentAdminTab, field: !!document.getElementById('org-bizitem'),
          focus: document.activeElement && document.activeElement.id }));
        ck(`ⓒ 누르면 설정 탭 · 종목 칸으로 ${tag}`, !go.modal && go.tab === 'settings' && go.field && (go.focus === 'org-bizitem'), go);
        ck(`오류 0 ${tag}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
      /* 둘러보기 — 예시 종목 */
      {
        const tag = biz + '·둘러보기';
        const p = await boot(b, biz, false);
        const d = await p.evaluate(() => { window._origDemo = isDemoMode; window.isDemoMode = function () { return true; }; const r = supportBizItem(); window.isDemoMode = window._origDemo; return r; });
        ck(`ⓓ 둘러보기 예시 종목 ${tag}`, d.cat === ITEM[biz][0] && d.item === ITEM[biz][1], d);
        await p.__ctx.close();
      }
    }
  } finally {
    await b.close();
    if (THIS_REF) try { fs.unlinkSync(APP); } catch (e) {}
  }
  fails.slice(0, 30).forEach((f) => console.log('  ✗ ' + f));
  console.log(`run83b: 통과 ${pass} · 실패 ${fail}건`);
  if (fail) process.exitCode = 1;
  else console.log('run83b.js 전부 통과 (' + pass + '칸)');
})();

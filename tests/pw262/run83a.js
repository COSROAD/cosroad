/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드83-A(v344) 실제 크롬 — 정부 지원사업 목록 카드
   ⓐ 「무슨 돈」 꼬리표(💵🎫👷🏦🧾) + 「최대 ○○만원」 · ⓑ 마감 7일 안 붉은 「D-○」 · 3일 안 「새」
   ⓒ 🏦 융자·보증(빌리는 돈)은 두 출처를 합쳐도 맨 뒤 · ⓓ 대시보드 배지 수 = 목록과 같은 한 벌(supportFetch)
   ⓔ 검색어 요청에 q 가 실린다(서버가 돈 판정을 안 거는 길) · 390·1280 넘침 0 · 오류 0
   ★ 바깥 요청 전부 차단 — 지원사업 창구는 가짜 응답(키 0 · 실제 API 0) */
const { chromium } = require('playwright');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(344);
const APP = THIS_REF ? path.join(__dirname, 'pin_run83a.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';

function seed(biz) {
  const ORGSET = { name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222', addr: '인천광역시 미추홀구 1', addrSido: '인천광역시', addrSigungu: '미추홀구' };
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
    getDocs:async function(ref){ return { forEach:function(){}, docs:[], size:0, empty:true }; },
    setDoc:async function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, updateDoc:async function(){}, deleteDoc:async function(){},
    deleteField:function(){}, serverTimestamp:function(){ return Date.now(); },
    runTransaction:async function(db,fn){ return await fn({ get:async function(ref){ return snapOf(boxOf(ref.org), ref.key); },
      set:function(ref,d){ boxOf(ref.org)[ref.key]=dec(d); }, update:function(){}, delete:function(){} }); },
    onSnapshot:function(){ return function(){}; },
    query:function(){ return arguments[0]; }, where:function(){ return {}; }, orderBy:function(){ return {}; }, limit:function(){ return {}; }
  };
  window.alert=function(m){ (window.__a=window.__a||[]).push(String(m)); }; window.confirm=function(){return true;};
  /* 지원사업 창구 가짜 — 오늘 기준 날짜로 만든다 */
  var D=function(n){ var d=new Date(); d.setDate(d.getDate()+n); var p=function(x){return String(x).padStart(2,'0');}; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); };
  window.__supReq=[];
  var realFetch=window.fetch;
  window.fetch=function(u){
    u=String(u);
    if(u.indexOf('/api/support-info')<0) return realFetch.apply(this, arguments);
    window.__supReq.push(u);
    var src=/src=bizinfo/.test(u)?'bizinfo':'gov24';
    var items = src==='bizinfo' ? [
      { id:'bz_loan', title:'중소기업 정책자금 융자', org:'중소벤처기업진흥공단', period:'', endDate:D(1), field:'금융', url:'https://a.example/1', src:'bizinfo', pub:D(-10), money:'loan', max:'최대 5억원' },
      { id:'bz_cash', title:'소상공인 경영개선 지원금', org:'소상공인시장진흥공단', period:'', endDate:D(3), field:'경영', url:'https://a.example/2', src:'bizinfo', pub:D(-1), money:'cash', max:'최대 3,000만원' },
      { id:'bz_vou', title:'물류 바우처 지원', org:'중소벤처기업부', period:'', endDate:D(20), field:'', url:'https://a.example/3', src:'bizinfo', pub:D(-8), money:'voucher', max:'' }
    ] : [
      { id:'g24_lab', title:'운전기사 인건비 지원', org:'고용노동부', period:'', endDate:D(10), field:'현금', url:'', src:'gov24', pub:D(0), money:'labor', max:'1인당 80만원' },
      { id:'g24_rel', title:'화물차 통행료 감면', org:'국토교통부', period:'', endDate:'', field:'감면', url:'', src:'gov24', pub:'', money:'relief', max:'' }
    ];
    return Promise.resolve({ json:function(){ return Promise.resolve({ ok:true, items:items }); } });
  };
})();`;
}

async function boot(b, biz, vp) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz));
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
      for (const vw of [390, 1280]) {
        const tag = biz + '·' + vw;
        const p = await boot(b, biz, { width: vw, height: 900 });
        await p.evaluate(() => { try { localStorage.removeItem('tkd_support_seen__' + getFbOrgId()); } catch (e) {} openSupportList(); });
        await wait(p, 400);
        const st = await p.evaluate(() => {
          const m = document.getElementById('sup-modal');
          const cards = [...m.querySelectorAll('div[style*="border:1px solid #EAECF0;border-radius:10px"]')];
          return { cards: cards.map((c) => ({ t: (c.querySelector('div[style*="font-size:13px;font-weight:700"]') || {}).textContent || '',
            badges: [...c.querySelectorAll('span')].map((s) => s.textContent) })),
            over: m.scrollWidth > window.innerWidth + 1, newCount: supportNewCount, badgeHtml: supportBadgeHtml(), req: window.__supReq.slice() };
        });
        const titles = st.cards.map((c) => c.t);
        const by = (t) => (st.cards.find((c) => c.t === t) || { badges: [] }).badges;
        ck(`ⓐ 카드 다섯 ${tag}`, st.cards.length === 5, titles);
        ck(`ⓐ 💵 지원금 · 최대 3,000만원 ${tag}`, by('소상공인 경영개선 지원금').some((x) => x === '💵 지원금·보조금 · 최대 3,000만원'), by('소상공인 경영개선 지원금'));
        ck(`ⓐ 🎫 바우처 ${tag}`, by('물류 바우처 지원').some((x) => x === '🎫 바우처'), by('물류 바우처 지원'));
        ck(`ⓐ 👷 인건비 · 1인당 80만원 ${tag}`, by('운전기사 인건비 지원').some((x) => x === '👷 인건비·고용 · 1인당 80만원'), by('운전기사 인건비 지원'));
        ck(`ⓐ 🧾 감면 ${tag}`, by('화물차 통행료 감면').some((x) => x === '🧾 감면·환급'), by('화물차 통행료 감면'));
        ck(`ⓐ 🏦 빌리는 돈 ${tag}`, by('중소기업 정책자금 융자').some((x) => /^🏦 융자·보증 · 빌리는 돈 · 최대 5억원$/.test(x)), by('중소기업 정책자금 융자'));
        ck(`ⓑ D-3 붉은 배지 ${tag}`, by('소상공인 경영개선 지원금').indexOf('⏰ D-3') >= 0, by('소상공인 경영개선 지원금'));
        ck(`ⓑ D-1(융자도) ${tag}`, by('중소기업 정책자금 융자').indexOf('⏰ D-1') >= 0, by('중소기업 정책자금 융자'));
        ck(`ⓑ 20일 남은 것은 D 배지 없음 ${tag}`, !by('물류 바우처 지원').some((x) => /D-20/.test(x) && /^⏰ D-/.test(x)), by('물류 바우처 지원'));
        ck(`ⓑ 「새」 — 오늘·어제 올라온 것 ${tag}`, by('운전기사 인건비 지원').indexOf('새') >= 0 && by('소상공인 경영개선 지원금').indexOf('새') >= 0, [by('운전기사 인건비 지원'), by('소상공인 경영개선 지원금')]);
        ck(`ⓑ 「새」 아님 — 8·10일 전 · 날짜 없음 ${tag}`, by('물류 바우처 지원').indexOf('새') < 0 && by('중소기업 정책자금 융자').indexOf('새') < 0 && by('화물차 통행료 감면').indexOf('새') < 0);
        ck(`ⓒ 🏦 융자는 맨 뒤(마감이 제일 급해도) ${tag}`, titles[titles.length - 1] === '중소기업 정책자금 융자', titles);
        ck(`ⓒ 나머지는 마감 임박 순 ${tag}`, titles.slice(0, 3).join('|') === '소상공인 경영개선 지원금|운전기사 인건비 지원|물류 바우처 지원', titles);
        ck(`ⓓ 배지 수 = 같은 목록(새로 본 5건) ${tag}`, st.newCount === 5 && /5건/.test(st.badgeHtml), [st.newCount, st.badgeHtml]);
        ck(`ⓓ 두 출처 · 업종 실림(들어올 때 자동 확인 포함) ${tag}`, st.req.length >= 2 && st.req.some((u) => /src=bizinfo/.test(u)) && st.req.some((u) => /src=gov24/.test(u)) && st.req.every((u) => u.indexOf('biz=' + biz) >= 0), st.req);
        ck(`넘침 0 ${tag}`, !st.over);
        /* ⓔ 검색어 */
        const q = await p.evaluate(async () => { window.__supReq = []; document.getElementById('sup-q').value = '박람회'; supportSearch(); await new Promise((r) => setTimeout(r, 300)); return window.__supReq.slice(); });
        ck(`ⓔ 검색어 요청에 q 실림 ${tag}`, q.length === 2 && q.every((u) => /q=%EB%B0%95%EB%9E%8C%ED%9A%8C/.test(u)), q);
        ck(`오류 0 ${tag}`, p.__errs.length === 0, p.__errs);
        await p.__ctx.close();
      }
    }
  } finally {
    await b.close();
    if (THIS_REF) try { fs.unlinkSync(APP); } catch (e) {}
  }
  fails.slice(0, 30).forEach((f) => console.log('  ✗ ' + f));
  console.log(`run83a: 통과 ${pass} · 실패 ${fail}건`);
  if (fail) process.exitCode = 1;
  else console.log('run83a.js 전부 통과 (' + pass + '칸)');
})();

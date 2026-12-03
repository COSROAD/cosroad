/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드84-A(v345) 실제 크롬 — 세무 일정 + 다가오면 알림
   시계를 2026-07-24(금) 09:00 KST 로 못 박는다 → 7/10 원천세·4대보험 「⚠ 지남」 · 7/27 부가세 D-3 · 7/31 일용·간이 D-7
   ⓐ 대시보드 「🧾 세무 할 일」 카드 · 하루 한 번 토스트(다시 그려도 1) · 지남 붉게
   ⓑ 세무관리 맨 위 띠(네 세부 탭 모두) · 넷째 탭 「📆 세무일정」 · 끝냄 → 띠에서 빠짐(그 회차만)
   ⓒ 사업자 종류 바꿔 저장 → 일정이 바뀜(면세 → 부가세 사라지고 사업장현황) · 확인 전 「확인해 주세요」
   ⓓ 내 일정 넣기 → 띠에 D-2 · 지우기(확인 창)
   ⓔ 업종 넷 × 390 · 넘침 0 · 오류 0 · 문자·알림톡 요청 0
   ★ 바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 발송 0 */
const { chromium } = require('playwright');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(345);
const APP = THIS_REF ? path.join(__dirname, 'pin_run84a.html') : COS_ROOT + '/index.html';
const ORG = 'biz_acme';
const NOW = new Date('2026-07-24T00:00:00Z');   /* = 09:00 KST */

function seed(biz, org) {
  const ORGSET = Object.assign({ name: 'A업체', bizType: biz, destName: 'A업체', destLat: 37.44, destLon: 126.65, tel: '0321112222' }, org || {});
  return `(function(){
  window.__srv={}; window.__srv['${ORG}']={ 'data/members': [], 'data/cars': [], 'data/courses': [], 'data/org': ${JSON.stringify(ORGSET)},
    'data/orgDriver': ${JSON.stringify(ORGSET)}, 'data/migration': { carState:true, at:1 }, 'data/staff': [], 'data/staffAtt': {}, 'data/notices': [] };
  window._db={}; window._fbReady=true; window.__sends=0;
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
  var rf=window.fetch; window.fetch=function(u){ u=String(u); if(/send-(sms|alimtalk)/.test(u)) window.__sends++;
    if(/support-info/.test(u)) return Promise.resolve({ json:function(){ return Promise.resolve({ ok:true, items:[] }); } });
    return rf.apply(this, arguments); };
})();`;
}

async function boot(b, biz, org) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.clock.install({ time: NOW });
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message).slice(0, 140)));
  await p.addInitScript(seed(biz, org));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + APP.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });
  await p.clock.runFor(500);
  await p.waitForFunction(() => typeof renderAdminTab === 'function', {}, { timeout: 25000 });
  await p.evaluate(({ ORG, biz }) => {
    window.__toasts = []; window.showToast = function (m) { window.__toasts.push(String(m)); };
    const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
    const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
    window._userBizType = biz; currentMode = 'admin';
    window._userPaidUntil = Date.now() + 9e9; window._userUid = 'OWNER'; window._userOrgId = ORG;
    window._isDriverAcct = false; window._isHelperAcct = false;
    try { initApp(); } catch (e) {}
  }, { ORG, biz });
  for (let i = 0; i < 60; i++) { await p.clock.runFor(200); if (await p.evaluate(() => !!window._firstSyncOk)) break; }
  await p.clock.runFor(500);
  p.__ctx = ctx;
  return p;
}
const tick = (p, ms) => p.clock.runFor(ms || 300);

let pass = 0, fail = 0;
const fails = [];
function ck(name, ok, info) { if (ok) pass++; else { fail++; fails.push(name + (info !== undefined ? ' — ' + JSON.stringify(info).slice(0, 260) : '')); } }
const bandRows = (p, sel) => p.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return null;
  return [...b.querySelectorAll('div')].filter((d) => d.querySelector('button') && /끝냄/.test(d.textContent) && d.children.length === 3)
    .map((d) => d.children[0].textContent + '|' + d.children[1].textContent.replace(/\s+/g, ' ').trim()); }, sel);

(async () => {
  if (THIS_REF) {
    const src = cp.execSync('git show ' + THIS_REF + ':index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    fs.writeFileSync(APP, src);
  }
  const b = await chromium.launch();
  try {
    for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
      const tag = biz;
      /* 개인 일반 · 급여 줌 · 확인됨 */
      const p = await boot(b, biz, { taxBizKind: 'general', taxPayroll: true, taxKindOk: true });
      await p.evaluate(() => { switchTab('admin'); switchAdminTab('dashboard'); });
      await tick(p, 1200);
      /* ⓐ 대시보드 */
      const dash = await bandRows(p, '#tax-dash-card');
      ck(`ⓐ 대시보드 할 일 카드 ${tag}`, Array.isArray(dash) && dash.length === 4, dash);
      ck(`ⓐ 첫 줄 = 4대보험료 지남 (7/10 금) ${tag}`, dash && /^⚠ 지남\|🧾 4대보험료 납부 \(7\/10 금\)/.test(dash[0]), dash && dash[0]);
      ck(`ⓐ D-3 부가세 (7/27 월) ${tag}`, dash && dash.some((x) => /^D-3\|🧾 부가세 확정신고·납부 \(1기\) \(7\/27 월\)/.test(x)), dash);
      const more = await p.evaluate(() => (document.getElementById('tax-dash-card') || {}).textContent || '');
      ck(`ⓐ 5건 · 1건 더 ${tag}`, /5건/.test(more) && /1건 더/.test(more), more.slice(0, 80));
      const pastBg = await p.evaluate(() => { const s = [...document.querySelectorAll('#tax-dash-card span')].find((x) => x.textContent === '⚠ 지남'); return s ? getComputedStyle(s).backgroundColor : ''; });
      ck(`ⓐ 지남은 붉게 ${tag}`, pastBg === 'rgb(240, 68, 56)', pastBg);
      let toasts = await p.evaluate(() => window.__toasts.filter((x) => /세무 일정/.test(x)));
      ck(`ⓐ 토스트 한 번 ${tag}`, toasts.length === 1 && /4대보험료 납부 ⚠ 지남 \(7\/10 금\) 외 4건/.test(toasts[0]), toasts);
      await p.evaluate(() => { renderAdminTab('dashboard'); renderAdminTab('dashboard'); });
      await tick(p, 1500);
      toasts = await p.evaluate(() => window.__toasts.filter((x) => /세무 일정/.test(x)));
      ck(`ⓐ 다시 그려도 토스트 1 ${tag}`, toasts.length === 1, toasts.length);
      /* ⓑ 세무관리 띠 — 네 세부 탭 */
      for (const st of ['monthly', 'records', 'tax', 'sched']) {
        await p.evaluate((st) => { switchAdminTab('tax'); taxTab = st; renderTax(); }, st);
        const rows = await bandRows(p, '#tax-due-band');
        ck(`ⓑ 띠 5줄 — ${st} ${tag}`, Array.isArray(rows) && rows.length === 5, rows);
      }
      const tabs = await p.evaluate(() => { const bs = [...document.querySelectorAll('#admin-content button')].filter((x) => /월별현황|수입\/지출|세금계산|세무일정/.test(x.textContent));
        return { n: bs.length, wrap: bs.some((x) => x.scrollWidth > x.clientWidth + 1), over: document.documentElement.scrollWidth > window.innerWidth + 1 }; });
      ck(`ⓑ 세부 탭 넷 · 넘침 0 ${tag}`, tabs.n === 4 && !tabs.wrap && !tabs.over, tabs);
      const sched = await p.evaluate(() => [...document.querySelectorAll('.tax-sched-row')].map((r) => r.getAttribute('data-id')));
      ck(`ⓑ 세무일정 탭 — 일정 목록(7/27 부가세·2027 간이 매월 포함) ${tag}`, sched.indexOf('vatG7_2026-07-25') >= 0 && sched.indexOf('simM_2027-02-28') >= 0, sched.slice(0, 8));
      const discl = await p.evaluate(() => /세무사와 다를 수 있어요/.test(document.getElementById('admin-content').textContent));
      ck(`ⓑ 맨 위 「세무사와 다를 수 있어요」 ${tag}`, discl);
      /* 끝냄 */
      await p.evaluate(() => taxToggleDone('wht_2026-07-10'));
      const rows2 = await bandRows(p, '#tax-due-band');
      ck(`ⓑ 끝냄 → 원천세 빠짐(4줄) ${tag}`, rows2 && rows2.length === 4 && !rows2.some((x) => /원천세/.test(x)), rows2);
      const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('tkd_tax_sched__' + getFbOrgId()) || localStorage.getItem('tkd_tax_sched') || '{}'));
      ck(`ⓑ 끝냄 저장(업체 칸 · 그 회차 id) ${tag}`, !!(saved.done && saved.done['wht_2026-07-10']), saved);
      /* ⓓ 내 일정 */
      await p.evaluate(() => { document.getElementById('tax-cu-date').value = '2026-07-26'; document.getElementById('tax-cu-title').value = '세무사 미팅'; taxCustomAdd(); });
      const rows3 = await bandRows(p, '#tax-due-band');
      ck(`ⓓ 내 일정 → 띠 D-2 ${tag}`, rows3 && rows3.some((x) => /^D-2\|🧾 세무사 미팅/.test(x)), rows3);
      await p.evaluate(() => { const cid = Object.keys(loadTaxSched().custom || {})[0]; taxCustomDel(cid); });
      const askDel = await p.evaluate(() => ({ open: document.getElementById('confirm-modal').style.display === 'flex', still: Object.keys(loadTaxSched().custom || {}).length }));
      ck(`ⓓ 지우기 — 확인 창이 먼저 · 그때는 안 지움 ${tag}`, askDel.open && askDel.still === 1, askDel);
      await p.evaluate(() => document.getElementById('confirm-ok-btn').click());
      const gone = await p.evaluate(() => ({ n: Object.keys(loadTaxSched().custom || {}).length, band: [...document.querySelectorAll('#tax-due-band div')].some((d) => /세무사 미팅/.test(d.textContent)) }));
      ck(`ⓓ 확인 뒤 지워짐 · 띠에서 빠짐 ${tag}`, gone.n === 0 && !gone.band, gone);
      /* ⓒ 사업자 종류 → 면세 */
      await p.evaluate(() => { document.getElementById('tax-kind').value = 'exempt'; taxProfileSave(); });
      const codes = await p.evaluate(() => [...document.querySelectorAll('.tax-sched-row')].map((r) => r.getAttribute('data-id').split('_')[0]));
      ck(`ⓒ 면세로 바꾸면 부가세 0 · 사업장현황 있음 ${tag}`, !codes.some((c) => /^vat/.test(c)) && codes.indexOf('biz') >= 0, [...new Set(codes)]);
      const org = await p.evaluate(() => ({ k: orgSettings.taxBizKind, ok: orgSettings.taxKindOk, pay: orgSettings.taxPayroll }));
      ck(`ⓒ 업체 설정에 저장 ${tag}`, org.k === 'exempt' && org.ok === true && org.pay === true, org);
      ck(`ⓔ 문자·알림톡 요청 0 ${tag}`, (await p.evaluate(() => window.__sends)) === 0);
      ck(`ⓔ 오류 0 ${tag}`, p.__errs.length === 0, p.__errs);
      await p.__ctx.close();
      /* 확인 전(짐작) — 학원 = 면세 · 「확인해 주세요」 */
      const q = await boot(b, biz, {});
      await q.evaluate(() => { switchTab('admin'); switchAdminTab('tax'); taxTab = 'sched'; renderTax(); });
      const g = await q.evaluate(() => ({ kind: (document.getElementById('tax-kind') || {}).value, ask: /확인해 주세요/.test(document.getElementById('admin-content').textContent) }));
      ck(`ⓒ 확인 전 짐작 · 「확인해 주세요」 ${tag}`, g.ask && g.kind === (biz === 'academy' ? 'exempt' : 'general'), g);
      await q.__ctx.close();
    }
    /* 한 번 더 — 아무것도 다가오지 않는 날(2026-09-01 · 면세 · 급여 안 줌) → 카드·띠 없음 */
  } finally {
    await b.close();
    if (THIS_REF) try { fs.unlinkSync(APP); } catch (e) {}
  }
  fails.slice(0, 30).forEach((f) => console.log('  ✗ ' + f));
  console.log(`run84a: 통과 ${pass} · 실패 ${fail}건`);
  if (fail) process.exitCode = 1;
  else console.log('run84a.js 전부 통과 (' + pass + '칸)');
})();

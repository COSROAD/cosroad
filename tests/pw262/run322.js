/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* v322(코스로드78-A2) 실제 크롬 — 기기 번호 **저장 확인** · 진단 줄 · 저장 실패 때 서버 안 부름
   ⓐ 정상 — 로그인 → 나가기 → 로그인 **×3**(「로그인 유지」 켬·끔 둘 다) · 번호 **한 가지** · 403 **0**
   ⓑ 저장 실패 **세 환경** — 서버를 **부르지 않고**(요청 0) 안내 문구 · 403 **0**
   ⓒ 진단 줄 — 열었을 때 「아직 없음」(**번호를 만들지 않는다**) → 로그인 뒤 **4자리** · 서버 해시와 같음
   ⓓ 다른 브라우저(다른 저장소) — 403 + **새 문구**
   ⓔ 네 크기에서 진단 줄이 안 잘린다 · 가로 넘침 0
   ★ **로컬 http 서버**로 띄운다 — `crypto.subtle` 은 보안 문맥에서만 돌고 `127.0.0.1` 은 보안 문맥이다.
   바깥 요청 전부 차단 · Firestore 가짜 — 실제 쓰기 0 · 문자 0 */
const { chromium } = require('playwright');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SIZES = [[1920, 969], [1366, 768], [390, 844], [360, 640]];
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
               '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const NL = String.fromCharCode(10);
let bad = 0;
const say = (ok, msg) => { if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + msg); };
const sha4 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 4);

function serve() {
  const srv = http.createServer((req, res) => {
    let p = String(req.url || '/').split('?')[0];
    if (p === '/') p = '/index.html';
    const f = path.join(COS_ROOT, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

/* 앱이 로그인을 끝낼 수 있게 **가장 작은** 가짜만 심는다 */
const SEED = `(function(){
  window.__fakeUser = null;
  window._auth = { get currentUser(){ return window.__fakeUser; } };
  window._authFns = {
    signInWithCustomToken: function(){ window.__fakeUser = { uid:'drv_x', isAnonymous:false,
      getIdToken: function(){ return Promise.resolve('FAKE-ID'); } };
      return Promise.resolve({ user: window.__fakeUser }); },
    signOut: function(){ window.__fakeUser = null; return Promise.resolve(); },
    onAuthStateChanged: function(){ return function(){}; }
  };
  window._db = {}; window._firestore = {};
})();`;
/* 저장 칸 고장 — **래퍼보다 먼저** 깐다(래퍼가 우리 것을 감싼다) */
const BREAK = {
  none: '(function(){})();',
  silent: `(function(){ var S=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){ if(k==='tkd_drvdev') return; return S.call(this,k,v); }; })();`,
  throws: `(function(){ var S=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){ if(k==='tkd_drvdev') throw new Error('x');
      return S.call(this,k,v); }; })();`,
  noread: `(function(){ var G=Storage.prototype.getItem;
    Storage.prototype.getItem=function(k){ if(k==='tkd_drvdev') return null; return G.call(this,k); }; })();`
};

(async () => {
  const { srv, port } = await serve();
  const base = 'http://127.0.0.1:' + port;
  const b = await chromium.launch({ channel: 'chrome' });

  /* 서버 흉내 — `bindDevice` 와 **같은 규칙**(완전 일치만 통과) · 새 403 문구 */
  const MSG = '이 차량은 다른 기기나 다른 브라우저에서 먼저 로그인돼 있어요. '
    + '처음 로그인한 그 브라우저로 들어오거나, 관리자에게 「기기 풀기」를 요청하세요.';
  function mkCtxOpen(ctx, store, hits) {
    return async (page) => {
      await page.addInitScript(BREAK[store]);
      await page.addInitScript(SEED);
      await page.route('**', async (r) => {
        const u = r.request().url();
        if (u.indexOf('/api/driver-auth') >= 0) {
          const bd = JSON.parse(r.request().postData() || '{}');
          hits.push({ action: bd.action, dev: String(bd.deviceId || '') });
          let rep;
          if (bd.action !== 'login') rep = { ok: true };
          else if (hits.doc && hits.doc !== bd.deviceId) rep = { ok: false, why: 'device', message: MSG };
          else { hits.doc = hits.doc || bd.deviceId; rep = { ok: true, token: 'T', org: 'academy_test', carId: 'car1' }; }
          return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) });
        }
        if (u.startsWith(base)) return r.continue();
        return r.abort();
      });
    };
  }
  const devRaw = (p) => p.evaluate(() => { try { return localStorage.getItem('tkd_drvdev'); } catch (e) { return null; } });
  const line = (p) => p.evaluate(() => {
    const e = document.getElementById('drv-devid');
    return e ? String(e.textContent || '').trim() : '(없음)';
  });
  const errTxt = (p) => p.evaluate(() => {
    const e = document.getElementById('login-err');
    return (e && e.style.display !== 'none') ? String(e.textContent || '').trim() : '';
  });
  const doLogin = async (p, keep) => {
    await p.evaluate((k) => {
      const a = document.getElementById('drv-orgcode'), c = document.getElementById('drv-pin');
      const kk = document.getElementById('keep-login-drv');
      if (a) a.value = '123456';
      if (c) c.value = '1234';
      if (kk) kk.checked = !!k;
    }, keep);
    try { await p.evaluate(() => loginDriverPin()); } catch (e) {}
    await p.waitForTimeout(1800);
  };
  const ready = async (p) => {
    await p.waitForFunction(() => typeof loginDriverPin === 'function', {}, { timeout: 25000 });
    await p.waitForTimeout(900);
  };

  /* ── ⓐ 정상 ×3 (로그인 유지 켬·끔) ───────────────────────────────────── */
  for (const keep of [false, true]) {
    const hits = [];
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    await (mkCtxOpen(ctx, 'none', hits))(p);
    console.log(NL + 'ⓐ 정상 — 로그인 유지 ' + (keep ? '켬' : '끔'));
    await p.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
    await ready(p);
    const vals = [];
    for (let i = 1; i <= 3; i++) {
      await doLogin(p, keep);
      vals.push(await devRaw(p));
      const e = await errTxt(p);
      say(!e, '  ' + i + '번째 로그인 — 안내 없음' + (e ? ('   ← 「' + e.slice(0, 40) + '」') : ''));
      if (i < 3) {
        try { await p.evaluate(() => logout()); } catch (e2) {}
        await p.waitForTimeout(400);
        try { await ready(p); } catch (e2) {}
      }
    }
    say(new Set(vals).size === 1, '  기기 번호 **한 가지** (' + new Set(vals).size + '가지)');
    say(hits.filter((h) => h.action === 'login').length === 3, '  로그인 요청 3건 (' + hits.length + ')');
    say(new Set(hits.map((h) => h.dev)).size === 1, '  보낸 deviceId 한 가지');
    await ctx.close();
  }

  /* ── ⓑ 저장 실패 세 환경 — 서버를 **안 부른다** ───────────────────────── */
  for (const [kind, label] of [['silent', '조용히 무시'], ['throws', '던짐'], ['noread', '읽기 null']]) {
    const hits = [];
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    await (mkCtxOpen(ctx, kind, hits))(p);
    console.log(NL + 'ⓑ 저장 실패 — ' + label);
    await p.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
    await ready(p);
    await doLogin(p, false);
    const e = await errTxt(p);
    say(hits.length === 0, '  ★ 서버 요청 **0건** (' + hits.length + '건)');
    say(e.indexOf('기기 정보를 저장하지 못해') >= 0, '  안내 문구가 뜬다: 「' + e.slice(0, 44) + '…」');
    say(e.indexOf('일반 창') >= 0 && e.indexOf('사이트 데이터') >= 0, '  「일반 창」·「사이트 데이터」가 들어 있다');
    const l = await line(p);
    say(l.indexOf('저장하지 못해요') >= 0, '  진단 줄이 ⚠ 를 보인다: 「' + l.slice(0, 36) + '」');
    /* 두 번 눌러도 요청 0 */
    await doLogin(p, false);
    say(hits.length === 0, '  두 번 눌러도 요청 0건');
    await ctx.close();
  }

  /* ── ⓒ 진단 줄 — 열었을 때 「아직 없음」 → 로그인 뒤 4자리 ───────────── */
  {
    const hits = [];
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    await (mkCtxOpen(ctx, 'none', hits))(p);
    console.log(NL + 'ⓒ 진단 줄');
    await p.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
    await ready(p);
    const l0 = await line(p);
    const raw0 = await devRaw(p);
    say(l0.indexOf('아직 없음') >= 0, '  열었을 때 「아직 없음」: 「' + l0.slice(0, 40) + '」');
    say(raw0 === null, '  ★★ **표시가 번호를 만들지 않았다** (저장 칸 비어 있음)');
    await doLogin(p, false);
    const raw1 = await devRaw(p);
    /* ★ 번호가 생긴 **뒤에 로그인 화면을 열면** 4자리가 보인다 — 첫 화면 그리기가
         `loginPickRestore()` → `renderDevIdLine()` 를 지난다(로그인 뒤에는 그 화면이 숨는다). */
    await p.reload({ waitUntil: 'load' });
    await ready(p);
    const l1 = await line(p);
    const want = sha4(raw1);
    say(l1.indexOf(want) >= 0, '  로그인 뒤 4자리 = ' + want + ' · 줄=「' + l1.slice(0, 30) + '」');
    say(/^[0-9a-f]{4}$/.test(want), '  4자리가 16진수');
    /* 출석 기기 줄도 같은 값 */
    const lk = await p.evaluate(() => {
      const e = document.getElementById('ksk-devid');
      return e ? String(e.textContent || '').trim() : '(없음)';
    });
    say(lk.indexOf(want) >= 0, '  출석 기기 줄도 같은 4자리');
    await ctx.close();
  }

  /* ── ⓓ 다른 브라우저(다른 저장소) → 403 + 새 문구 ───────────────────── */
  {
    const hits = [];
    console.log(NL + 'ⓓ 다른 브라우저(다른 저장소)');
    const c1 = await b.newContext(); const p1 = await c1.newPage();
    await (mkCtxOpen(c1, 'none', hits))(p1);
    await p1.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
    await ready(p1); await doLogin(p1, false);
    const d1 = await devRaw(p1);
    say(!(await errTxt(p1)), '  첫 브라우저 — 들어갔다');
    const c2 = await b.newContext(); const p2 = await c2.newPage();   /* 저장소가 **다르다** */
    await (mkCtxOpen(c2, 'none', hits))(p2);
    await p2.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
    await ready(p2); await doLogin(p2, false);
    const d2 = await devRaw(p2);
    const e2 = await errTxt(p2);
    say(d1 !== d2, '  두 브라우저의 기기 번호가 다르다');
    say(e2.indexOf('다른 기기나 다른 브라우저') >= 0, '  ★ 새 문구가 뜬다: 「' + e2.slice(0, 40) + '…」');
    say(sha4(d1) !== sha4(d2), '  관리자 화면에서 4자리가 다르게 보일 것 (' + sha4(d1) + ' ≠ ' + sha4(d2) + ')');
    await c1.close(); await c2.close();
  }

  /* ── ⓔ 네 크기 — 진단 줄이 안 잘리고 가로 넘침 0 ─────────────────────── */
  {
    console.log(NL + 'ⓔ 네 크기 — 진단 줄·가로 넘침');
    for (const [w, h] of SIZES) {
      const hits = [];
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      await (mkCtxOpen(ctx, 'none', hits))(p);
      await p.goto(base + '/index.html?org=academy_test', { waitUntil: 'load' });
      await ready(p);
      const r = await p.evaluate(() => {
        const e = document.getElementById('drv-devid');
        const cs = e ? getComputedStyle(e) : null;
        return { on: !!(e && e.offsetParent !== null), wb: cs ? cs.wordBreak : '',
                 scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      say(r.on, '  [' + w + 'x' + h + '] 진단 줄이 보인다');
      say(r.wb === 'keep-all', '  [' + w + 'x' + h + '] 줄바꿈 keep-all (' + r.wb + ')');
      say(r.scroll <= 0, '  [' + w + 'x' + h + '] 가로 넘침 0 (' + r.scroll + 'px)');
      await ctx.close();
    }
  }

  await b.close(); srv.close();
  console.log(NL + (bad ? 'X 실패 ' + bad + '건' : 'o 전부 통과 — 실제 크롬'));
  console.log('※ 바깥 요청 차단 · Firestore 가짜 — 실제 쓰기 0 · 문자 0');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

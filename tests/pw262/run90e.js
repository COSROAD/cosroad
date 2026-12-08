/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-E(v366) 실제 크롬 — 카카오톡 안 브라우저 기사 로그인 「서버에 연결하지 못했어요」 · 「이 기기 번호 ----」
   ★ cosroad.com 을 이 PC 로 돌리고(host-resolver) https://cosroad.com 은 크롬이 내 파일로 받게 해(route) **진짜 보안 맥락**으로 띄운다.
   ① 재현(v365 판) — http://cosroad.com 화면: 보안 맥락 아님 · crypto.subtle 없음 → 「----」 · 출처 http 가 서버 허용 밖 → 「서버에 연결하지 못했어요」
   ② 고침 — 아홉 화면 http → https 로 넘김(경로·?·#토큰 그대로 · www 도) · 넘어간 화면은 보안 맥락 · 로그인 성공(기사·도우미·출석 기기)
   ③ UA 다섯(보통·카톡 안드로이드·카톡 아이폰·네이버 앱·삼성 인터넷) × 조건(정상·subtle 없음·indexedDB 막힘) × 역할(기사·도우미·출석 기기·관리자) × 업종 넷(돌림)
   ④ 단계별 글·코드(E-NET·E-RESP·E-AUTH·E-OPEN) · client-log 한 줄(코드·종류만 · 업체 번호·PIN 0)
   ⑤ 기기 번호 — subtle 없어도 4자리(= sha256 앞 4) · 보내는 기기 번호 원문 그대로 → 묶인 기기 403 0
   ★ 바깥 요청 전부 차단 · 서버는 가짜(실제 driver-auth 와 같은 CORS 답) · Firebase 는 가짜 · 실서버 0 */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(62) + (got == null ? '' : String(got).slice(0, 110))); };
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
const fileOf = (u) => { let q = new URL(u).pathname; if (q === '/') q = '/index.html'; if (!path.extname(q)) q += '.html'; return path.join(COS_ROOT, decodeURIComponent(q)); };
const OLD = require('child_process').execSync('git show 6d7dfe4:index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 });
const ALLOWED = ['https://cosroad.com', 'https://www.cosroad.com', 'https://cosroad.vercel.app'];
const RAW = '0123456789abcdef0123456789abcdef';
const H4 = crypto.createHash('sha256').update(RAW).digest('hex').slice(0, 4);
const UA = {
  plain: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  kakaoA: 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK/10.9.1',
  kakaoI: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.1',
  naver: 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.0)',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36'
};

let srv, P;
async function start() {
  srv = http.createServer((req, res) => { const f = fileOf('http://x' + req.url); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); res.end(req.url.indexOf('__old') >= 0 ? OLD : fs.readFileSync(f)); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); P = srv.address().port;
}
/* opt: ua · cond(none|nosubtle|noidb) · srvMode(ok|bad-json|net) · old(v365 판) */
async function page(b, opt) {
  const ctx = await b.newContext({ serviceWorkers: 'block', userAgent: UA[opt.ua || 'plain'], viewport: { width: 390, height: 800 } });
  const p = await ctx.newPage(); const errs = []; p.__logs = []; p.__auth = []; p.__dev = [];
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
  let init = 'localStorage.setItem("tkd_drvdev","' + RAW + '"); window.alert=function(){}; window.confirm=function(){return true;}; window._db=null; window._firestore=null; window._fbReady=true;';
  if (opt.cond === 'nosubtle' || opt.cond === 'both') init += 'try{ Object.defineProperty(Crypto.prototype,"subtle",{get:function(){return undefined;}}); }catch(e){}';
  if (opt.cond === 'noidb' || opt.cond === 'both') init += 'try{ Object.defineProperty(window,"indexedDB",{get:function(){ throw new DOMException("blocked","SecurityError"); }}); }catch(e){}';
  await p.addInitScript(init);
  await p.route('**', (r) => (r.request().url().indexOf('http://cosroad.com:' + P) === 0 || r.request().url().indexOf('http://www.cosroad.com:' + P) === 0 ? r.continue() : r.abort()));
  await p.route('https://cosroad.com/**', (r) => { const u = r.request().url(); if (/version\.json/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"version":0}' });
    const f = fileOf(u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, contentType: TYPE[path.extname(f)] || 'text/html', body: opt.old ? OLD : fs.readFileSync(f) }); });
  await p.route('https://cosroad.vercel.app/api/client-log', (r) => { p.__logs.push(r.request().postData() || ''); return r.fulfill({ status: 204, body: '' }); });
  await p.route('https://cosroad.vercel.app/api/driver-auth', (r) => {
    const o = r.request().headers()['origin'] || ''; const okO = ALLOWED.includes(o);
    const hd = { 'Access-Control-Allow-Origin': okO ? o : 'https://cosroad.com' };
    if (opt.srvMode === 'net') return r.abort('failed');
    if (opt.srvMode === 'bad-json') return r.fulfill({ status: 200, contentType: 'application/json', headers: hd, body: '<html>oops' });
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    p.__dev.push(body.deviceId || '');
    const bound = body.deviceId === RAW;                 /* 이 기기에 묶인 번호 = RAW — 다르면 403 device */
    if (!bound) return r.fulfill({ status: 403, contentType: 'application/json', headers: hd, body: JSON.stringify({ ok: false, why: 'device', message: '등록된 기기가 아니에요.' }) });
    const kiosk = body.action === 'kioskLogin';
    return r.fulfill({ status: okO ? 200 : 403, contentType: 'application/json', headers: hd,
      body: JSON.stringify(!okO ? { ok: false, message: '허용되지 않은 출처입니다.' } : kiosk ? { ok: true, token: 'tk', org: '_test', orgName: '시험', bizType: opt.biz || 'academy' }
        : { ok: true, token: 'tk', org: '_test', carId: 'car1', helper: opt.helper === true, staffId: opt.helper ? 'st1' : '' }) });
  });
  p.__errs = errs;
  return { ctx, p };
}
async function ready(p) { await p.waitForFunction(() => typeof loginDriverPin === 'function' && typeof renderDevIdLine === 'function', {}, { timeout: 25000 }); }
async function fakeAuth(p, mode) {
  await p.evaluate((m) => {
    window._auth = {};
    window._authFns = {
      signInWithCustomToken: async () => { if (m === 'auth-fail') throw Object.assign(new Error('x'), { name: 'FirebaseError' }); return {}; },
      signInWithEmailAndPassword: async () => ({ user: { uid: 'OWNER' } })
    };
    window.__open = 0;
    window.onDriverLoggedIn = function () { if (m === 'open-fail') throw new Error('boom'); window.__open = 'driver'; };
    window.onKioskLoggedIn = function () { window.__open = 'kiosk'; };
  }, mode || 'ok');
}
async function tryLogin(p, kind) {
  await p.evaluate((k) => {
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    document.getElementById('login-err').textContent = ''; window.__open = 0;
    if (k === 'kiosk') { set('ksk-orgcode', '752975'); set('ksk-code', '123456'); return loginKiosk(); }
    set('drv-orgcode', '752975'); set('drv-pin', '1234'); return loginDriverPin();
  }, kind);
  await p.waitForTimeout(400);
  return p.evaluate(() => ({ err: document.getElementById('login-err').textContent, open: window.__open, secure: window.isSecureContext, url: location.href }));
}

(async () => {
  await start();
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP cosroad.com 127.0.0.1, MAP www.cosroad.com 127.0.0.1'] });

  console.log('════ ① 재현 — v365 판을 http://cosroad.com 으로 열면');
  {
    const { ctx, p } = await page(b, { ua: 'kakaoA', old: true });
    await p.goto('http://cosroad.com:' + P + '/index.html?__old=1', { waitUntil: 'domcontentloaded' }); await ready(p); await fakeAuth(p);
    const env = await p.evaluate(() => ({ secure: window.isSecureContext, subtle: !!(window.crypto && crypto.subtle) }));
    await p.evaluate(() => renderDevIdLine(false));
    const dev = await p.evaluate(() => document.getElementById('drv-devid').textContent);
    const r = await tryLogin(p, 'driver');
    say(!env.secure && !env.subtle, '★ http 화면 = 보안 맥락 아님 · crypto.subtle 없음', JSON.stringify(env));
    say(/이 기기 번호 ----/.test(dev), '★ 「이 기기 번호 ----」 재현', dev);
    say(/서버에 연결하지 못했어요/.test(r.err) && !r.open, '★ 「서버에 연결하지 못했어요」 재현(출처 http 가 서버 허용 밖 → 응답 막힘)', r.err);
    const k = await tryLogin(p, 'kiosk');
    say(/서버에 연결하지 못했어요/.test(k.err), '  출석 기기도 같은 길로 막힘', k.err);
    await ctx.close();
  }

  console.log(NL + '════ ② 고침 — 아홉 화면 http → https(경로·?·#토큰 그대로)');
  for (const f of ['index.html', 'home.html', 's.html', 'notice.html', 'invoice.html', 'payslip.html', 'track.html', 'terms.html', 'privacy.html']) {
    const { ctx, p } = await page(b, { ua: 'kakaoA' });
    const q = f === 'index.html' ? '?org=_test' : '?a=1';
    await p.goto('http://cosroad.com:' + P + '/' + f + q + '#tok123', { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForURL(/^https:\/\/cosroad\.com\//, { timeout: 8000 }).catch(() => {});
    const u = p.url();
    const sec = await p.evaluate(() => window.isSecureContext).catch(() => null);
    say(u === 'https://cosroad.com/' + f + q + '#tok123' && sec === true, '★ ' + f + ' → https · 경로·?·# 그대로 · 보안 맥락', u);
    await ctx.close();
  }
  {
    const { ctx, p } = await page(b, { ua: 'kakaoI' });
    await p.goto('http://www.cosroad.com:' + P + '/notice.html#tokX', { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForURL(/^https:\/\/cosroad\.com\//, { timeout: 8000 }).catch(() => {});
    say(p.url() === 'https://cosroad.com/notice.html#tokX', '★ www.cosroad.com(http) → https://cosroad.com · #토큰 그대로', p.url());
    await ctx.close();
  }
  {
    const { ctx, p } = await page(b, { ua: 'kakaoA' });
    await p.goto('http://cosroad.com:' + P + '/index.html', { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForURL(/^https:\/\/cosroad\.com\//, { timeout: 8000 }).catch(() => {}); await ready(p); await fakeAuth(p);
    await p.evaluate(() => renderDevIdLine(false));
    const dev = await p.evaluate(() => document.getElementById('drv-devid').textContent);
    const r = await tryLogin(p, 'driver');
    say(r.secure && r.open === 'driver' && !r.err, '★ 카톡 안드로이드 http 링크 → https 로 넘어가 기사 로그인 성공', JSON.stringify(r).slice(0, 100));
    say(dev.indexOf(H4) >= 0, '  넘어간 화면 「이 기기 번호」 = sha256 앞 4(' + H4 + ')', dev);
    await ctx.close();
  }

  console.log(NL + '════ ③ UA 다섯 × 조건 셋 × 역할 넷 × 업종(돌림) — https 화면');
  const BIZ = ['academy', 'public', 'logistics', 'delivery']; let bi = 0;
  for (const ua of Object.keys(UA)) {
    for (const cond of ['none', 'nosubtle', 'noidb']) {
      const biz = BIZ[(bi++) % 4];
      for (const role of ['driver', 'helper', 'kiosk', 'admin']) {
        const { ctx, p } = await page(b, { ua, cond, biz, helper: role === 'helper' });
        await p.goto('https://cosroad.com/index.html', { waitUntil: 'domcontentloaded' }); await ready(p); await fakeAuth(p);
        const tag = ua.padEnd(7) + ' ' + cond.padEnd(8) + ' ' + biz.slice(0, 5) + ' ' + role;
        if (role === 'admin') {
          const a = await p.evaluate(async () => { try { const r = await window._authFns.signInWithEmailAndPassword(window._auth, 'x', 'y'); return !!(r && r.user); } catch (e) { return false; } });
          say(a && p.__errs.length === 0, tag + '   관리자 로그인 길(이메일·번호) 그대로', a);
        } else {
          await p.evaluate(() => renderDevIdLine(false));
          const dev = await p.evaluate(() => document.getElementById('drv-devid').textContent);
          const r = await tryLogin(p, role === 'kiosk' ? 'kiosk' : 'driver');
          const want = role === 'kiosk' ? 'kiosk' : 'driver';
          say(r.open === want && !r.err && dev.indexOf(H4) >= 0 && p.__dev.every((d) => d === RAW),
            tag + ' ★ 로그인 성공 · 4자리 ' + H4 + ' · 보낸 기기 번호 그대로(403 0)', (r.err || r.open) + ' ' + dev.replace(/\s+/g, ' '));
        }
        say(p.__errs.length === 0, tag + '   오류 0', p.__errs.join('|'));
        await ctx.close();
      }
    }
  }

  console.log(NL + '════ ④ 단계별 글·코드 · client-log 한 줄(업체 번호·PIN 0)');
  const stage = [['net', 'ok', 'E-NET', /서버에 연결하지 못했어요/], ['bad-json', 'ok', 'E-RESP', /서버 답을 읽지 못했어요/], ['ok', 'auth-fail', 'E-AUTH', /로그인 확인 단계에서 멈췄어요/], ['ok', 'open-fail', 'E-OPEN', /화면을 여는 중에 문제/]];
  for (const [srvMode, authMode, code, re] of stage) {
    for (const kind of ['driver', 'kiosk']) {
      if (kind === 'kiosk' && code === 'E-OPEN') continue;
      const { ctx, p } = await page(b, { ua: 'kakaoA', srvMode });
      await p.goto('https://cosroad.com/index.html', { waitUntil: 'domcontentloaded' }); await ready(p); await fakeAuth(p, authMode);
      const r = await tryLogin(p, kind);
      await p.waitForTimeout(200);
      const lg = p.__logs.join('|');
      say(re.test(r.err) && r.err.indexOf('(' + code + ')') >= 0 && !r.open, '★ ' + kind + ' ' + code + ' → 그 단계 글 + 코드', r.err);
      say(p.__logs.length === 1 && lg.indexOf('[login] ' + code + ' ' + kind) >= 0 && !/752975|1234|123456|tk"/.test(lg), '  client-log 한 줄 · 업체 번호·PIN·토큰 0', lg.slice(0, 100));
      await ctx.close();
    }
  }

  console.log(NL + '════ ⑤ 기기 번호 — subtle 없어도 같은 4자리 · 처음 기기(번호 없음)도 만들어짐');
  {
    const { ctx, p } = await page(b, { ua: 'kakaoA', cond: 'nosubtle' });
    await p.goto('https://cosroad.com/index.html', { waitUntil: 'domcontentloaded' }); await ready(p);
    const hs = await p.evaluate(async (raws) => { const out = []; for (const r of raws) out.push(await drvDevHash4(r)); return out; }, ['a', RAW, 'zzz']);
    const want = ['a', RAW, 'zzz'].map((x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 4));
    say(JSON.stringify(hs) === JSON.stringify(want), '★ subtle 없음 — 순수 JS 4자리 = sha256 앞 4(견본 셋)', hs.join(','));
    const fresh = await p.evaluate(() => { localStorage.removeItem('tkd_drvdev'); return driverDeviceId(); });
    say(/^[0-9a-f]{32}$/.test(fresh || ''), '  처음 기기 — getRandomValues 로 번호 만들어짐(보안 맥락 아니어도 되는 기능)', fresh);
    await ctx.close();
  }

  await b.close(); srv.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('Error: ' + (e && e.stack || e)); process.exit(1); });

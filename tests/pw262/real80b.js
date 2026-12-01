/* 코스로드80-B — **측정 도구**(묶음 아님 · 돌림판에 안 적는다) · 진짜 Firebase SDK + 로컬 에뮬레이터로 재현
   필요한 것: Firestore 에뮬레이터 127.0.0.1:8988 · Auth 에뮬레이터 127.0.0.1:9099(프로젝트 cosroad-9a49c)
   · gstatic.com 에 닿는 인터넷(앱이 Firebase SDK 를 거기서 받는다). 실서버 Firestore 0 · 기사 로그인 창구는 가짜 응답.
   쓰는 법: node real80b.js <커밋|''(작업트리)> <''|'?org=academy_acme'> <''|fsdelay|fsfail|odo>
     fsdelay = 새로고침 뒤 Firestore 요청을 4초씩 늦춘다 · fsfail = 첫 10초 막는다 · odo = 출근 뒤 계기판 칸
   ★ Auth 에뮬레이터는 tests/rulestest/firebase.json 에 자리가 없다 — 임시 폴더에
     {"emulators":{"auth":{"port":9099}}} 만 적은 firebase.json 을 두고 시험 폴더 도구(13.x)로 띄운다. */
const COS = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const cp = require('child_process');

const REF = process.argv[2] || '';             /* 비면 작업트리 */
const QS = process.argv[3] || '';              /* '' 또는 '?org=academy_acme' */
const PROJECT = 'cosroad-9a49c';
const ORG = 'academy_acme';
const UID = 'drv_' + ORG + '_car1';

function appSrc() {
  let s = REF ? cp.execSync('git -C ' + COS + ' show ' + REF + ':index.html', { maxBuffer: 1 << 26 }).toString()
              : fs.readFileSync(COS + '/index.html', 'utf8');
  s = s.replace('import { getFirestore, doc,', 'import { connectFirestoreEmulator, getFirestore, doc,')
       .replace('import { getAuth, signInWithEmailAndPassword,', 'import { connectAuthEmulator, getAuth, signInWithEmailAndPassword,')
       .replace('const auth = getAuth(app);', 'const auth = getAuth(app); connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); connectFirestoreEmulator(db, "127.0.0.1", 8988);');
  if (s.indexOf('connectAuthEmulator(auth') < 0) throw new Error('주입 실패');
  return s;
}
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function customToken(uid, claims) {
  const now = Math.floor(Date.now() / 1000);
  return b64u({ alg: 'none', typ: 'JWT' }) + '.' + b64u({
    iss: 'x@x', sub: 'x@x', aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    uid: uid, claims: claims, iat: now, exp: now + 3600 }) + '.';
}
async function seed() {
  const base = 'http://127.0.0.1:8988/v1/projects/' + PROJECT + '/databases/(default)/documents/';
  const put = async (path, fields) => {
    const f = {};
    for (const k of Object.keys(fields)) {
      const v = fields[k];
      f[k] = typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
    }
    const r = await fetch(base + path, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: f }) });
    if (!r.ok) throw new Error('seed ' + path + ' ' + r.status + ' ' + (await r.text()));
  };
  await fetch('http://127.0.0.1:8988/emulator/v1/projects/' + PROJECT + '/databases/(default)/documents', { method: 'DELETE' });
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/' + PROJECT + '/accounts', { method: 'DELETE' });
  const now = Date.now();
  await put('users/OWNER', { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false, paidUntil: now + 30 * 86400000 });
  await put('users/' + UID, { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' });
  await put('orgs/' + ORG + '/drivers/' + UID, { carId: 'car1', ownerUid: 'OWNER' });
  await put('orgs/' + ORG + '/data/orgDriver', { value: JSON.stringify({ name: '코스로드학원', bizType: 'academy', destName: '학원', destLat: 37.44, destLon: 126.65 }) });
  await put('orgs/' + ORG + '/carData/car1', { value: JSON.stringify({ members: [{ id: 1, name: '가하은', carId: 'car1', days: ['월','화','수','목','금','토','일'], lat: 37.45, lon: 126.7, location: '인천' }], car: { id: 'car1', name: '1호차' }, courses: [{ id: 'c1', name: 'A반', depart: '15:00', arrive: '14:50' }] }) });
  await put('orgs/' + ORG + '/carState/car1', { value: JSON.stringify({ ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {} }) });
}

(async () => {
  await seed();
  const SRC = appSrc();
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/' || u === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(SRC); }
    const p = COS + u;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      const ct = /\.json$/.test(p) ? 'application/json' : /\.js$/.test(p) ? 'text/javascript' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': ct }); return res.end(fs.readFileSync(p));
    }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => srv.listen(8765, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', (m) => { const t = m.text(); if (/로그인|auth|Auth|permission|오류|실패|error/i.test(t)) logs.push(m.type() + ': ' + t.slice(0, 160)); });
  p.on('pageerror', (e) => logs.push('pageerror: ' + String(e.message).slice(0, 160)));
  await ctx.route('**', async (r) => {
    const url = r.request().url();
    if (url.indexOf('cosroad.vercel.app/api/driver-auth') >= 0) {
      let body = {};
      try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (body.action === 'login') {
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ ok: true, token: customToken(UID, { driver: true, org: ORG, carId: 'car1' }), org: ORG, carId: 'car1' }) });
      }
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' });
    }
    if (url.startsWith('http://127.0.0.1') || url.indexOf('gstatic.com/firebasejs') >= 0) return r.continue();
    return r.abort();
  });
  const look = () => p.evaluate(() => ({
    로그인화면: !document.getElementById('login-screen').classList.contains('hide'),
    앱: document.getElementById('main-app').style.display,
    모드: (typeof currentMode !== 'undefined') ? currentMode : '?',
    기사: window._isDriverAcct === true,
    유지키: Object.keys(localStorage).filter((k) => /keeplogin/.test(k)).map((k) => k + '=' + localStorage.getItem(k)).join(' '),
    사용자: (window._auth && window._auth.currentUser) ? (window._auth.currentUser.isAnonymous ? 'anon' : window._auth.currentUser.uid) : 'null',
    대기: !!document.getElementById('pending-screen'), 막힘: !!document.getElementById('driver-blocked')
  }));
  await p.goto('http://127.0.0.1:8765/index.html' + QS);
  await p.waitForFunction(() => window._fbReady === true, {}, { timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => loginPick('driver'));
  await p.fill('#drv-orgcode', '123456');
  await p.fill('#drv-pin', '1234');
  await p.check('#keep-login-drv');
  await p.click('#drv-login-btn');
  await p.waitForTimeout(5000);
  console.log('로그인 뒤   ', JSON.stringify(await look()));
  const MODE = process.argv[4] || '';
  if (MODE === 'odo') {
    /* ② — 출근(서버 흉내) → 칸에 숫자 넣는 중 → 서버가 쓴 출근이 차량 기록 리스너로 돌아온다 */
    const kst = new Date(Date.now() + 9 * 3600000);
    const today = kst.getUTCFullYear() + '-' + String(kst.getUTCMonth() + 1).padStart(2, '0') + '-' + String(kst.getUTCDate()).padStart(2, '0');
    await ctx.unroute('**');
    await ctx.route('**', async (r) => {
      const url = r.request().url();
      if (url.indexOf('cosroad.vercel.app/api/driver-auth') >= 0) {
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ ok: true, kind: 'in', time: '08:30', date: today }) });
      }
      if (url.startsWith('http://127.0.0.1') || url.indexOf('gstatic.com/firebasejs') >= 0) return r.continue();
      return r.abort();
    });
    const st = () => p.evaluate(() => { const e = document.getElementById('drv-odo');
      return { 칸: !!e, 값: e ? e.value : '', 포커스: !!e && document.activeElement === e,
               글: (document.getElementById('drv-punch-msg') || {}).textContent || '' }; });
    await p.evaluate(() => { try { switchTab('drive'); } catch (e) {} });
    await p.waitForTimeout(800);
    await p.click('button:has-text("출근")');
    await p.waitForTimeout(1500);
    console.log('출근 직후     ', JSON.stringify(await st()));
    await p.click('#drv-odo').catch(() => {});
    await p.keyboard.type('12');
    console.log('12 넣는 중    ', JSON.stringify(await st()));
    /* 서버가 쓴 출근 — 실제 서버 punch 와 같은 자리(carState/car1.att[오늘].in) */
    const base = 'http://127.0.0.1:8988/v1/projects/cosroad-9a49c/databases/(default)/documents/orgs/academy_acme/carState/car1';
    const cs = { ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: { [today]: { in: '08:30' } } };
    await fetch(base, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify({ fields: { value: { stringValue: JSON.stringify(cs) }, updatedAt: { integerValue: String(Date.now()) } } }) });
    await p.waitForTimeout(2500);
    console.log('리스너가 온 뒤', JSON.stringify(await st()));
    await p.keyboard.type('345');
    console.log('345 더 넣음   ', JSON.stringify(await st()));
    await p.click('#drv-punch-msg button').catch((e) => console.log('저장 단추 없음'));
    await p.waitForTimeout(2500);
    console.log('저장 뒤       ', JSON.stringify(await st()));
    const got = await (await fetch(base, { headers: { Authorization: 'Bearer owner' } })).json();
    const v = JSON.parse(((got.fields || {}).value || {}).stringValue || '{}');
    console.log('서버 차계부   ', JSON.stringify((v.carlog || {}).records || []).slice(0, 200));
    await b.close(); srv.close(); return;
  }
  for (let i = 1; i <= (MODE ? 1 : 3); i++) {
    /* MODE=fsdelay — 새로고침 뒤 Firestore 첫 요청을 4초 늦춘다 · fsfail — 첫 10초 막는다 */
    let blockUntil = Date.now() + (MODE === 'fsfail' ? 10000 : 0);
    let delay = MODE === 'fsdelay' ? 4000 : 0;
    if (MODE) {
      await ctx.unroute('**');
      await ctx.route('**', async (r) => {
        const url = r.request().url();
        if (url.indexOf('cosroad.vercel.app') >= 0) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' });
        if (url.indexOf('127.0.0.1:8988') >= 0) {
          if (Date.now() < blockUntil) return r.abort();
          if (delay) await new Promise((z) => setTimeout(z, delay));
          return r.continue();
        }
        if (url.startsWith('http://127.0.0.1') || url.indexOf('gstatic.com/firebasejs') >= 0) return r.continue();
        return r.abort();
      });
    }
    await p.reload();
    const tl = [];
    for (let t = 0; t < 40; t++) {
      await p.waitForTimeout(500);
      const s = await look();
      tl.push((t + 1) * 0.5 + 's:' + (s.대기 ? '대기' : s.로그인화면 ? '로그인' : s.모드 || '?'));
    }
    console.log('새로고침 ' + i + ' ', JSON.stringify(await look()));
    console.log('   흐름 ', tl.join(' '));
  }
  console.log(logs.slice(0, 25).join('\n'));
  await b.close(); srv.close();
})().catch((e) => { console.log('ERR', e && e.stack || e); process.exit(1); });

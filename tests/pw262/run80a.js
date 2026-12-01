/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-A(v330) 실제 크롬 — **기사·도우미·출석 기기 로그인 뒤 승인 대기 화면이 덮던 결함**
   원인: `onAuthStateChanged` → `_checkAccountGate` → `loadUserProfile` 이 기사·도우미에게
         `_userApproved` 를 안 세움 → `isAccountApproved()` 거짓 → `showPendingScreen()`.
         `_test`·`_demo` 주소는 게이트 앞에서 빠져 **시험에서 안 보였다**.
   보는 것 (★ `_test`·`_demo` 가 아닌 주소 둘: `?org=academy_acme` · **주소에 기관 없음(설치 앱)**)
     ⓞ 대조 — v329(77beed3)에서는 기사 로그인 뒤 **승인 대기 화면이 뜬다**(결함 재현)
     ① 기사 로그인(PIN) → 기사 화면 · 대기 화면 0
     ② 도우미 로그인 → 같음
     ③ 「로그인 유지」(tryAutoLogin) 다시 열기 — 기사 · 도우미 → 같음
     ④ 게이트가 **먼저** 도는 경우(로그인 전역이 아직 안 섰을 때) · `users` 읽기가 실패한 경우
        → 토큰 claim 으로 가린다
     ⑤ 출석 기기(`users` 문서 없음 · `_kioskOrg` 가 늦게 섬) → 대기 화면 0
     ⑥ ★ 승인 안 된 업주 → 대기 화면 **그대로 나온다** · 승인된 업주 → 안 나온다(대조)
   ★ 가짜 인증·가짜 Firestore · 바깥 요청 전부 차단 · 실서비스 Firestore 0 · 발송 0. */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

/* 이 회차 판 — 커밋 뒤에는 그 커밋 글 · 전에는 작업트리 */
const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(330);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80a.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || '77beed3';     /* v329 — 덮이던 판 */
const OLD = path.join(__dirname, 'old_index80a.html');
const ORG = 'academy_acme';

/* 계정 종류별 — users 문서 · 토큰 claim */
const ACCT = {
  driver: { uid: 'drv_' + ORG + '_car1', users: { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' },
            claims: { driver: true, org: ORG, carId: 'car1' } },
  helper: { uid: 'hlp_' + ORG + '_st1', users: { role: 'helper', driverOrg: ORG, ownerUid: 'OWNER', staffId: 'st1' },
            claims: { helper: true, org: ORG, staffId: 'st1' } },
  kiosk:  { uid: 'ksk_' + ORG, users: null, claims: { kiosk: true, org: ORG } },
  pending:{ uid: 'OWNER_P', users: { orgId: ORG, bizType: 'academy', approved: false, withdrawn: false, orgName: '대기학원' },
            claims: {} },
  owner:  { uid: 'OWNER', users: { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false,
            paidUntil: Date.now() + 30 * 86400000, orgName: '코스로드학원' }, claims: {} }
};

async function openApp(b, file, query) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message)));
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto('file:///' + file.replace(/\\/g, '/') + (query || ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window._checkAccountGate === 'function' && typeof onDriverLoggedIn === 'function',
    {}, { timeout: 20000 });
  p.__errs = errs;
  return p;
}

/* 가짜 Firebase — users·drivers 문서와 토큰 claim 만 안다(그 밖은 「없음」) */
function fake(kind, opt) {
  const a = ACCT[kind];
  return { users: a.users, claims: a.claims, uid: a.uid, usersFail: !!(opt && opt.usersFail) };
}
async function install(p, f) {
  await p.evaluate((f) => {
    window.__F = f;
    window._db = {}; window._fbReady = true;
    const none = { exists: () => false, data: () => ({}) };
    window._firestore = {
      doc: function (db, ...parts) { return { path: parts.join('/') }; },
      collection: function (db, ...parts) { return { path: parts.join('/') }; },
      getDoc: async function (ref) {
        if (ref.path === 'users/' + f.uid) {
          if (f.usersFail) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
          return f.users ? { exists: () => true, data: () => JSON.parse(JSON.stringify(f.users)) } : none;
        }
        if (/\/drivers\//.test(ref.path)) return { exists: () => true, data: () => ({ carId: 'car1' }) };
        return none;
      },
      getDocs: async function () { return { forEach: () => {}, docs: [], empty: true, size: 0 }; },
      setDoc: async function () {}, updateDoc: async function () {}, deleteDoc: async function () {},
      onSnapshot: function () { return function () {}; },
      runTransaction: async function () { return null; }, deleteField: function () { return null; }
    };
    window.__user = { uid: f.uid, isAnonymous: false,
      getIdTokenResult: async () => ({ claims: f.claims }) };
    window.alert = function (m) { (window.__a = window.__a || []).push(String(m)); };
    window.confirm = function () { return true; };
  }, f);
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const look = (p) => p.evaluate(() => {
  const ps = document.getElementById('pending-screen');
  const ma = document.getElementById('main-app');
  return { 대기: !!ps, 대기글: ps ? (ps.textContent || '').replace(/\s+/g, ' ').slice(0, 30) : '',
           앱: !!(ma && ma.style.display !== 'none'), 기사: window._isDriverAcct === true };
});

/* 장면 — 실제 순서 그대로 */
async function pinLogin(p, kind, gateFirst) {
  /* loginDriverPin: signInWithCustomToken(→ onAuthStateChanged → _checkAccountGate) → 전역 → onDriverLoggedIn */
  await p.evaluate(async ({ kind, gateFirst }) => {
    const a = window.__F;
    const setGlobals = () => {
      window._isDriverAcct = true; window._isHelperAcct = (kind === 'helper');
      window._driverStaffId = kind === 'helper' ? 'st1' : ''; window._driverOrg = a.claims.org;
      window._driverCarId = kind === 'helper' ? 'car1' : 'car1'; window._userOrgId = null;
    };
    window._isDriverAcct = false;
    window._checkAccountGate(window.__user);          /* 모듈의 onAuthStateChanged 가 부르는 그 함수 */
    if (!gateFirst) setGlobals();
    try { onDriverLoggedIn(); } catch (e) {}
    if (gateFirst) setGlobals();
  }, { kind, gateFirst: !!gateFirst });
  await wait(p, 1500);
}
async function kioskLogin(p) {
  await p.evaluate(async () => {
    window._kioskOrg = '';                             /* 로그인 **뒤에** 세워진다(4416→4418) */
    window._checkAccountGate(window.__user);
    await new Promise((r) => setTimeout(r, 0));
    window._kioskOrg = window.__F.claims.org;
  });
  await wait(p, 1500);
}
async function autoLogin(p, kind) {
  /* tryAutoLogin: 유지 표시 + 세션 복구 → (모듈 리스너도 같이 돈다) */
  await p.evaluate(async (kind) => {
    localStorage.setItem(keepLoginKey(), kind === 'owner' || kind === 'pending' ? 'admin' : 'driver');
    window._auth = {};
    window._authFns = Object.assign({}, window._authFns || {}, {
      onAuthStateChanged: function (auth, cb) { setTimeout(() => cb(window.__user), 10); return function () {}; },
      signOut: async function () {}
    });
    window._isDriverAcct = false;
    tryAutoLogin();
    window._checkAccountGate(window.__user);
  }, kind);
  await wait(p, 2000);
}
async function ownerLogin(p) {
  await p.evaluate(() => { window._isDriverAcct = false; window._checkAccountGate(window.__user); });
  await wait(p, 1500);
}

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  const QS = [['?org=' + ORG, '주소 ?org=' + ORG], ['', '주소에 기관 없음(설치 앱)']];
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  console.log('\nⓞ 대조 — v329 에서는 기사 로그인 뒤 **승인 대기 화면이 덮는다**');
  for (const [q, tag] of QS) {
    for (const kind of ['driver', 'helper']) {
      const p = await openApp(b, OLD, q);
      await install(p, fake(kind));
      await pinLogin(p, kind);
      const r = await look(p);
      say(r.대기 === true, ('[v329 · ' + tag + '] ' + kind + ' → 대기 화면 뜬다(결함)').padEnd(54) + (r.대기글 || '(안 뜸)'));
      await p.close();
    }
  }

  console.log('\n①② 기사·도우미 PIN 로그인 → 대기 화면 0');
  for (const [q, tag] of QS) {
    for (const kind of ['driver', 'helper']) {
      const p = await openApp(b, APP, q);
      await install(p, fake(kind));
      await pinLogin(p, kind);
      const r = await look(p);
      say(r.대기 === false, ('[' + tag + '] ' + kind + ' → 대기 화면 0 ★').padEnd(54) + (r.대기글 || 'OK'));
      say(r.앱 === true && r.기사 === true, ('[' + tag + '] ' + kind + ' → 기사 화면').padEnd(54) + JSON.stringify([r.앱, r.기사]));
      await p.close();
    }
  }

  console.log('\n③ 「로그인 유지」 다시 열기(tryAutoLogin) → 대기 화면 0');
  for (const [q, tag] of QS) {
    for (const kind of ['driver', 'helper']) {
      const p = await openApp(b, APP, q);
      await install(p, fake(kind));
      await autoLogin(p, kind);
      const r = await look(p);
      say(r.대기 === false, ('[' + tag + '] 유지 · ' + kind + ' → 대기 화면 0 ★').padEnd(54) + (r.대기글 || 'OK'));
      say(r.기사 === true, ('[' + tag + '] 유지 · ' + kind + ' → 기사 모드').padEnd(54) + r.기사);
      await p.close();
    }
  }

  console.log('\n④ 게이트가 먼저 돌 때 · users 읽기 실패 → 토큰 claim 으로 가린다');
  for (const [q, tag] of QS) {
    let p = await openApp(b, APP, q);
    await install(p, fake('driver'));
    await pinLogin(p, 'driver', true);
    let r = await look(p);
    say(r.대기 === false, ('[' + tag + '] 게이트 먼저 · 기사 → 대기 0').padEnd(54) + (r.대기글 || 'OK'));
    await p.close();
    p = await openApp(b, APP, q);
    await install(p, fake('driver', { usersFail: true }));
    await pinLogin(p, 'driver', true);
    r = await look(p);
    say(r.대기 === false, ('[' + tag + '] users 읽기 실패 · 기사 → 대기 0 (claim)').padEnd(54) + (r.대기글 || 'OK'));
    await p.close();
    /* 대조 — 같은 「읽기 실패」에서 v329 는 덮는다 */
    p = await openApp(b, OLD, q);
    await install(p, fake('driver', { usersFail: true }));
    await pinLogin(p, 'driver', true);
    r = await look(p);
    say(r.대기 === true, ('[v329 · ' + tag + '] 같은 장면 → 덮는다(대조)').padEnd(54) + (r.대기글 || '(안 뜸)'));
    await p.close();
  }

  console.log('\n⑤ 출석 기기(users 문서 없음 · _kioskOrg 늦게) → 대기 화면 0');
  for (const [q, tag] of QS) {
    let p = await openApp(b, APP, q);
    await install(p, fake('kiosk'));
    await kioskLogin(p);
    let r = await look(p);
    say(r.대기 === false, ('[' + tag + '] 출석 기기 → 대기 0 ★').padEnd(54) + (r.대기글 || 'OK'));
    await p.close();
    p = await openApp(b, OLD, q);
    await install(p, fake('kiosk'));
    await kioskLogin(p);
    r = await look(p);
    say(r.대기 === true, ('[v329 · ' + tag + '] 출석 기기 → 덮는다(대조)').padEnd(54) + (r.대기글 || '(안 뜸)'));
    await p.close();
  }

  console.log('\n⑥ ★ 업주 — 승인 안 됨 → 대기 화면 **그대로** · 승인됨 → 안 뜸');
  for (const [q, tag] of QS) {
    let p = await openApp(b, APP, q);
    await install(p, fake('pending'));
    await ownerLogin(p);
    let r = await look(p);
    say(r.대기 === true && /가입 신청이 접수/.test(r.대기글), ('[' + tag + '] 승인 안 된 업주 → 대기 화면 ★').padEnd(54) + (r.대기글 || '(안 뜸)'));
    await p.close();
    p = await openApp(b, APP, q);
    await install(p, fake('pending'));
    await autoLogin(p, 'pending');
    r = await look(p);
    say(r.대기 === true, ('[' + tag + '] 유지 · 승인 안 된 업주 → 대기 화면').padEnd(54) + (r.대기글 || '(안 뜸)'));
    await p.close();
    p = await openApp(b, APP, q);
    await install(p, fake('owner'));
    await ownerLogin(p);
    r = await look(p);
    say(r.대기 === false, ('[' + tag + '] 승인된 업주 → 대기 0(대조)').padEnd(54) + (r.대기글 || 'OK'));
    await p.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

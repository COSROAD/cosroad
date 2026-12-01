/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드80-B(v331) 실제 크롬 — ① 새로고침하면 로그인 유지가 풀림 ② 출근 뒤 계기판 km 칸이 사라짐
   ★ 원인은 **진짜 Firebase SDK + 로컬 에뮬레이터**로 먼저 재현했다(`tests/pw262/real80b.js` — 측정 도구):
     ① 새로고침 직후 `users` 읽기가 늦으면 **로그인 화면이 수 초 보이고**(7.5초 실측),
        **실패하면 기사에게도 「가입 신청이 접수됐습니다」**가 떴다(거기서 「로그아웃」 → 유지 풀림).
     ② 서버가 찍은 출근이 차량 기록 리스너로 돌아와 `renderDrive()` 가 다시 그리면 칸이 통째로 사라졌다.
   이 묶음은 그 장면을 **가짜 Firebase** 로 다시 만들어 **돌림판에서** 지킨다(바깥 요청 0).
   보는 것 (주소 `?org=academy_acme` · **주소에 기관 없음(설치 앱)** 둘 다)
     ⓞ 대조 — d7dba12(v330)는 ①·② 모두 재현된다
     ① 기사 유지 + `users` 읽기 실패 → **claim 으로 기사 화면** · 승인 대기 0
     ② 확인하는 동안 **로그인 화면을 가린다**(가림막) · 끝나면 걷힌다
     ③ 업주 유지 + 읽기 실패 → 승인 대기 0 · 로그인 화면 + 까닭 · **유지 표시 남음**
     ④ 승인 안 된 업주(읽기 됨) → 승인 대기 **그대로** · ⑤ 유지 끔 → 로그인 화면
     ⑥ 계기판 칸 — 다시 그리기가 와도 칸·숫자·포커스 유지 · 「저장」 뒤에만 사라짐 · 차계부에 값
     ⑦ PIN 판 계기판 칸 — 20초 타이머가 **넣는 중이면** 걷지 않는다 · 비우고 손 떼면 걷는다
   ★ 가짜 인증·가짜 Firestore · 바깥 요청 전부 차단 · 실서비스 Firestore 0 · 발송 0. */
const { chromium } = require('playwright');
const cp = require('child_process');
const path = require('path');
const T = require('../thisref.js');

const THIS_REF = ('COS_SRC_NEW_REF' in process.env) ? process.env.COS_SRC_NEW_REF : T.thisRef(331);
const APP = THIS_REF ? path.join(__dirname, 'pin_run80b.html') : COS_ROOT + '/index.html';
const OLD_REF = process.env.COS_SRC_OLD_REF || 'd7dba12';     /* v330 — 고치기 전 */
const OLD = path.join(__dirname, 'old_index80b.html');
const ORG = 'academy_acme';
const ACCT = {
  driver: { uid: 'drv_' + ORG + '_car1', users: { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' },
            claims: { driver: true, org: ORG, carId: 'car1' }, keep: 'driver' },
  owner:  { uid: 'OWNER', users: { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false,
            paidUntil: Date.now() + 30 * 86400000, orgName: '코스로드학원' }, claims: {}, keep: 'admin' },
  pending:{ uid: 'OWNER_P', users: { orgId: ORG, bizType: 'academy', approved: false, withdrawn: false }, claims: {}, keep: 'admin' }
};

async function openApp(b, file, query) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  p.__errs = [];
  p.on('pageerror', (e) => p.__errs.push(String(e && e.message)));
  await p.route('**', (r) => {
    const u = r.request().url();
    if (u.startsWith('file://')) return r.continue();
    if (u.indexOf('cosroad.vercel.app/api/driver-auth') >= 0) {
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ ok: true, kind: 'in', time: '08:30', date: '__TODAY__' }) });
    }
    return r.abort();
  });
  await p.goto('file:///' + file.replace(/\\/g, '/') + (query || ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof tryAutoLogin === 'function' && typeof renderDrive === 'function', {}, { timeout: 20000 });
  return p;
}
/* 가짜 Firebase — users 읽기: ok | fail | slow(3초 뒤) */
async function install(p, kind, usersMode) {
  const a = ACCT[kind];
  await p.evaluate(({ a, usersMode }) => {
    window.__A = a;
    window._db = {}; window._fbReady = true;
    const none = { exists: () => false, data: () => ({}) };
    window._firestore = {
      doc: function (db, ...parts) { return { path: parts.join('/') }; },
      collection: function (db, ...parts) { return { path: parts.join('/') }; },
      getDoc: async function (ref) {
        if (ref.path === 'users/' + a.uid) {
          if (usersMode === 'fail') { const e = new Error('Failed to get document because the client is offline.'); e.code = 'unavailable'; throw e; }
          if (usersMode === 'slow') await new Promise((r) => setTimeout(r, 3000));
          return { exists: () => true, data: () => JSON.parse(JSON.stringify(a.users)) };
        }
        return none;
      },
      getDocs: async function () { return { forEach: () => {}, docs: [], empty: true, size: 0 }; },
      setDoc: async function () {}, updateDoc: async function () {}, deleteDoc: async function () {},
      onSnapshot: function () { return function () {}; },
      runTransaction: async function () { return null; }, deleteField: function () { return null; }
    };
    window.__user = { uid: a.uid, isAnonymous: false, getIdTokenResult: async () => ({ claims: a.claims }),
                      getIdToken: async () => 'tok' };
    window._auth = { currentUser: window.__user };
    window._authFns = Object.assign({}, window._authFns || {}, {
      onAuthStateChanged: function (auth, cb) { setTimeout(() => cb(window.__user), 10); return function () {}; },
      signOut: async function () {}
    });
    window.alert = function (m) { (window.__a = window.__a || []).push(String(m)); };
    window.confirm = function () { return true; };
  }, { a, usersMode });
}
const wait = (p, ms) => p.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
const look = (p) => p.evaluate(() => ({
  로그인: !document.getElementById('login-screen').classList.contains('hide'),
  가림막: !!document.getElementById('auto-login-wait'),
  대기: !!document.getElementById('pending-screen'),
  모드: (typeof currentMode !== 'undefined') ? currentMode : '',
  유지: localStorage.getItem(keepLoginKey()) || '',
  까닭: (document.getElementById('login-err') || {}).style ? (document.getElementById('login-err').style.display === 'block' ? document.getElementById('login-err').textContent : '') : ''
}));
/* 새로 열기와 같은 자리 — load 처리기가 하는 그 줄 + 모듈 리스너(게이트) */
async function reopen(p, kind, keepOn) {
  await p.evaluate(({ kind, keepOn }) => {
    if (keepOn) localStorage.setItem(keepLoginKey(), window.__A.keep); else localStorage.removeItem(keepLoginKey());
    window._isDriverAcct = false;
    var ls = document.getElementById('login-screen'); if (ls) ls.classList.remove('hide');
    const r = tryAutoLogin();
    if (r && typeof _autoWaitStart === 'function') _autoWaitStart();
    window.__tryRet = r;
    window._checkAccountGate(window.__user);
  }, { kind, keepOn });
}

(async () => {
  cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':index.html > "' + OLD + '"', { shell: 'bash' });
  if (THIS_REF) cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS_REF + ':index.html > "' + APP + '"', { shell: 'bash' });
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0, n = 0;
  const say = (ok, line) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + line); };
  const QS = [['?org=' + ORG, '?org=' + ORG], ['', '주소 기관 없음']];
  console.log('    (이 회차 판: ' + (THIS_REF || '작업트리') + ' · 대조 판: ' + OLD_REF + ')');

  console.log('\nⓞ 대조 — d7dba12 에서 재현된다');
  for (const [q, tag] of QS) {
    let p = await openApp(b, OLD, q); await install(p, 'driver', 'fail'); await reopen(p, 'driver', true); await wait(p, 7000);
    let r = await look(p);
    say(r.대기 === true, ('[d7dba12 · ' + tag + '] 기사 유지 + 읽기 실패 → 승인 대기(결함)').padEnd(56) + JSON.stringify([r.대기, r.모드]));
    await p.close();
    p = await openApp(b, OLD, q); await install(p, 'driver', 'slow'); await reopen(p, 'driver', true); await wait(p, 1000);
    r = await look(p);
    say(r.로그인 === true, ('[d7dba12 · ' + tag + '] 확인 중 로그인 화면이 보인다(결함)').padEnd(56) + r.로그인);
    await p.close();
  }

  console.log('\n①② 기사 유지 — 읽기 실패·늦음');
  for (const [q, tag] of QS) {
    let p = await openApp(b, APP, q); await install(p, 'driver', 'fail'); await reopen(p, 'driver', true); await wait(p, 7000);
    let r = await look(p);
    say(r.대기 === false && r.모드 === 'driver', ('[' + tag + '] 읽기 실패 → claim 으로 기사 화면 ★').padEnd(56) + JSON.stringify([r.대기, r.모드]));
    say(r.유지 === 'driver', ('[' + tag + '] 유지 표시 남음').padEnd(56) + r.유지);
    say(r.가림막 === false, ('[' + tag + '] 가림막 걷힘').padEnd(56) + r.가림막);
    await p.close();
    p = await openApp(b, APP, q); await install(p, 'driver', 'slow'); await reopen(p, 'driver', true); await wait(p, 1000);
    r = await look(p);
    say(r.로그인 === false && r.가림막 === true, ('[' + tag + '] 확인 중 → 로그인 화면 가림 · 가림막 ★').padEnd(56) + JSON.stringify([r.로그인, r.가림막]));
    await wait(p, 4000);
    r = await look(p);
    say(r.모드 === 'driver' && r.가림막 === false, ('[' + tag + '] 끝나면 기사 화면 · 가림막 걷힘').padEnd(56) + JSON.stringify([r.모드, r.가림막]));
    await p.close();
  }

  console.log('\n③④⑤ 업주');
  for (const [q, tag] of QS) {
    let p = await openApp(b, APP, q); await install(p, 'owner', 'fail'); await reopen(p, 'owner', true); await wait(p, 7000);
    let r = await look(p);
    say(r.대기 === false, ('[' + tag + '] 업주 유지 + 읽기 실패 → 승인 대기 0 ★').padEnd(56) + r.대기);
    say(r.로그인 === true && /서버에 연결하지 못했어요/.test(r.까닭), ('[' + tag + '] 로그인 화면 + 까닭').padEnd(56) + r.까닭.slice(0, 24));
    say(r.유지 === 'admin', ('[' + tag + '] 유지 표시 남음(다시 열면 된다)').padEnd(56) + r.유지);
    await p.close();
    p = await openApp(b, OLD, q); await install(p, 'owner', 'fail'); await reopen(p, 'owner', true); await wait(p, 3000);
    r = await look(p);
    say(r.대기 === true, ('[d7dba12 · ' + tag + '] 같은 장면 → 승인 대기(대조)').padEnd(56) + r.대기);
    await p.close();
    p = await openApp(b, APP, q); await install(p, 'pending', 'ok'); await reopen(p, 'pending', true); await wait(p, 2000);
    r = await look(p);
    say(r.대기 === true, ('[' + tag + '] 승인 안 된 업주 → 승인 대기 그대로 ★').padEnd(56) + r.대기);
    await p.close();
    p = await openApp(b, APP, q); await install(p, 'driver', 'ok'); await reopen(p, 'driver', false); await wait(p, 1500);
    r = await look(p);
    say(r.로그인 === true && r.가림막 === false && r.모드 !== 'driver', ('[' + tag + '] 유지 끔 → 로그인 화면 그대로').padEnd(56) + JSON.stringify([r.로그인, r.모드]));
    await p.close();
  }

  console.log('\n⑥ 기사 화면 계기판 칸 — 다시 그리기가 와도 남는다');
  for (const [file, tag] of [[APP, '이 판'], [OLD, 'd7dba12']]) {
    const p = await openApp(b, file, '');
    await install(p, 'driver', 'ok');
    const today = await p.evaluate(() => todayStr());
    await p.unroute('**');
    await p.route('**', (r) => {
      const u = r.request().url();
      if (u.startsWith('file://')) return r.continue();
      if (u.indexOf('cosroad.vercel.app/api/driver-auth') >= 0) {
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ ok: true, kind: 'in', time: '08:30', date: today }) });
      }
      return r.abort();
    });
    await p.evaluate(() => {
      window._isDriverAcct = true; window._driverOrg = 'academy_acme'; window._driverCarId = 'car1'; window._userOrgId = null;
      localStorage.setItem('tkd_cars', JSON.stringify([{ id: 'car1', name: '1호차' }]));
      localStorage.setItem('tkd_courses', JSON.stringify([{ id: 'c1', name: 'A반', depart: '15:00', arrive: '14:50' }]));
      localStorage.setItem('tkd_members', JSON.stringify([]));
      currentMode = 'driver'; currentCarId = 'car1';
      document.getElementById('login-screen').classList.add('hide');
      document.getElementById('main-app').style.display = 'block';
      try { switchTab('drive'); } catch (e) {}
      renderDrive();
      navigator.geolocation.getCurrentPosition = function (ok, err) { err && err({ code: 1 }); };
    });
    await p.evaluate(() => driverPunch('checkin'));
    await wait(p, 800);
    const st = () => p.evaluate(() => { const e = document.getElementById('drv-odo');
      return { 칸: !!e, 값: e ? e.value : '', 포커스: !!e && document.activeElement === e }; });
    let r = await st();
    say(r.칸 === true, ('[' + tag + '] 출근 뒤 칸이 뜬다').padEnd(56) + JSON.stringify(r));
    await p.click('#drv-odo');
    await p.keyboard.type('12');
    await p.evaluate(() => renderDrive());               /* 리스너·동기화가 다시 그리는 것과 같다 */
    r = await st();
    if (tag === '이 판') {
      say(r.칸 === true && r.값 === '12' && r.포커스 === true, ('[' + tag + '] 다시 그린 뒤 칸·숫자·포커스 그대로 ★').padEnd(56) + JSON.stringify(r));
      await p.keyboard.type('345');
      r = await st();
      say(r.값 === '12,345', ('[' + tag + '] 이어서 넣기 · 쉼표').padEnd(56) + r.값);
      await p.evaluate(() => renderDrive());
      r = await st();
      say(r.칸 === true && r.값 === '12,345', ('[' + tag + '] 한 번 더 다시 그려도 그대로').padEnd(56) + JSON.stringify(r));
      await p.click('#drv-punch-msg button');
      await wait(p, 300);
      r = await st();
      const saved = await p.evaluate(() => JSON.stringify(loadCarlog()).indexOf('12345') >= 0);
      say(r.칸 === false, ('[' + tag + '] 「저장」 뒤에만 칸이 닫힌다').padEnd(56) + JSON.stringify(r));
      say(saved, ('[' + tag + '] 차계부에 12,345km(주행 전)').padEnd(56) + saved);
      await p.evaluate(() => renderDrive());
      r = await st();
      say(r.칸 === false, ('[' + tag + '] 저장 뒤 다시 그려도 칸이 안 살아난다').padEnd(56) + r.칸);
    } else {
      say(r.칸 === false, ('[' + tag + '] 다시 그리면 칸이 사라진다(결함 재현)').padEnd(56) + JSON.stringify(r));
    }
    await p.close();
  }

  console.log('\n⑦ PIN 판 계기판 칸 — 20초 타이머');
  for (const [file, tag] of [[APP, '이 판'], [OLD, 'd7dba12']]) {
    const p = await openApp(b, file, '');
    await install(p, 'owner', 'ok');
    const r0 = await p.evaluate(async () => {
      const cbs = [];
      const realST = window.setTimeout;
      window.setTimeout = function (fn, ms) { if (ms === 20000) { cbs.push(fn); return 0; } return realST(fn, ms); };
      document.getElementById('pin-result').closest('[id]');
      renderDriverPunchResult({ id: 'car1', name: '1호차', driver: '박기사' }, 'in', '08:30', {});
      window.setTimeout = realST;
      window.__cbs = cbs;
      const po = document.getElementById('pin-odo');
      po.focus(); po.value = '1';
      cbs.splice(0).forEach((f) => f());           /* 20초가 지난 것처럼 */
      const still = !!document.getElementById('pin-odo');
      return { still: still };
    });
    if (tag === '이 판') {
      say(r0.still === true, ('[' + tag + '] 넣는 중이면 20초 뒤에도 칸이 남는다 ★').padEnd(56) + r0.still);
      /* 다시 걸린 타이머를 직접 확인 — 칸을 비우고 손을 뗀 뒤 한 번 더 20초 */
      const r2 = await p.evaluate(async () => {
        const cbs = [];
        const realST = window.setTimeout;
        window.setTimeout = function (fn, ms) { if (ms === 20000) { cbs.push(fn); return 0; } return realST(fn, ms); };
        renderDriverPunchResult({ id: 'car1', name: '1호차', driver: '박기사' }, 'in', '08:30', {});
        window.setTimeout = realST;
        const po = document.getElementById('pin-odo'); po.value = ''; po.blur(); document.body.focus();
        cbs.forEach((f) => f());
        return !!document.getElementById('pin-odo');
      });
      say(r2 === false, ('[' + tag + '] 비운 채 손 떼면 20초 뒤 걷힌다').padEnd(56) + r2);
    } else {
      say(r0.still === false, ('[' + tag + '] 넣는 중에도 20초 뒤 사라진다(결함 재현)').padEnd(56) + r0.still);
    }
    await p.close();
  }

  await b.close();
  console.log('\n' + (bad ? '실패 ' + bad + '건 / ' + n : '✔ ' + n + '/' + n + ' 전부 통과'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

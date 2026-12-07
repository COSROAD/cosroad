/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* v327(코스로드79-D) 실제 크롬 — 둘러보기 샘플 + 문답표
   ⓐ 둘러보기 학원·공공 — **그 요일 탭에서 요일별 «회원» 이 다른 차 명단에** 나타난다
   ⓑ 「⚠ 위치 확인 필요」가 **0** (v326 에는 모든 카드에 떴다 — 대조로 같이 잰다)
   ⓒ 🚶 가 하차 카드에 보인다 · 명단에도 「📅 요일별」 글자
   ⓓ **서버 쓰기 0 · Firestore 요청 0** (데모 가드)
   ⓔ 물류·택배 샘플 변화 0 (요일을 바꿔도 같다 · byDay 0)
   ⓕ 도우미 문답 — 새 검색어로 찾히고 옛 단추 안내가 없다
   ⓖ 네 화면 크기 · 콘솔 오류 0
   ★ 바깥 요청 전부 차단 · Firestore 를 **아예 안 꽂는다**(데모라 그래야 맞다) */
const { chromium } = require('playwright');
const APP = 'file:///' + COS_ROOT + '/index.html?org=_demo';
const NL = String.fromCharCode(10);
let bad = 0;
const say = (ok, m, x) => { if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + m + (x === undefined ? '' : '   ' + x)); };

/* 둘러보기로 들어가 그 업종 샘플을 세운다 */
const enter = (p, biz) => p.evaluate(async (bz) => {
  try { Object.keys(localStorage).forEach((k) => { if (/^tkd_/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
  window._userBizType = bz;
  window.__writes = []; window.__fs = [];
  const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
  const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block';
  currentMode = 'admin';
  orgSettings = loadOrgSettings(); courses = loadCourses(); cars = loadCars(); members = loadMembers();
  return { demo: isDemoMode(), biz: getBizType(), n: members.length,
           geo: members.filter((m) => m.lat != null && m.lon != null).length,
           byDay: members.filter((m) => m.byDay).length,
           alone: members.filter((m) => m.aloneDrop === true).length };
}, biz);

/* 운행 화면을 그린다 */
const draw = (p, a) => p.evaluate(async (o) => {
  currentDay = o.day; driveLeg = o.leg; currentCarId = o.carId;
  if (o.courseId !== undefined) currentCourseId = o.courseId;
  optimizedOrder = null; etaMap = {};
  switchTab('drive'); renderDrive();
  await new Promise((r) => setTimeout(r, 180));
  const host = document.getElementById('app-content');
  return { names: Array.from(host.querySelectorAll('.card-name')).map((x) => x.textContent.trim()),
           locs: Array.from(host.querySelectorAll('.card-location')).map((x) => x.textContent.trim()),
           warn: (host.innerHTML.match(/위치 확인 필요/g) || []).length,
           walk: (host.innerHTML.match(/🚶/g) || []).length,
           cards: host.querySelectorAll('.student-card').length };
}, a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e && e.message).slice(0, 140)));
  p.on('console', (m) => { if (m.type() === 'error') { const t = m.text();
    if (!/net::ERR_|Failed to load|version\.json|ERR_FILE|registered handler|tmap:\/\//.test(t)) errs.push(t.slice(0, 130)); } });
  /* ★ 둘러보기는 Firestore 를 안 쓴다 — 가짜도 꽂지 않고 **부르면 세기만** 한다 */
  await p.addInitScript(`(function(){
    window.__writes=[]; window.__fs=[]; window.__sms=[];
    window._db=null; window._firestore=null; window._fbReady=true;
    window.alert=function(){}; window.confirm=function(){return true;};
    window.open=function(u){ window.__sms.push(String(u||'')); return null; };
    var _f=window.fetch;
    window.fetch=function(u){ window.__fs.push(String(u)); return Promise.resolve({json:function(){return Promise.resolve({ok:true});}}); };
  })();`);
  await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  await p.goto(APP, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderDrive === 'function', {}, { timeout: 25000 });

  console.log(NL + 'ⓐ 둘러보기 학원·공공 — 그 요일에 다른 차 명단으로');
  const PLAN = [{ biz: 'academy', day: '수', base: '월', c0: 'c1', c1: 'c2', who: '김민준', alone: '최지우' },
                { biz: 'public', day: '목', base: '월', c0: 'c1', c1: 'c2', who: '김어르신', alone: '이복지' }];
  for (const q of PLAN) {
    const e = await enter(p, q.biz);
    say(e.demo === true && e.biz === q.biz, '[' + q.biz + '] 둘러보기로 들어왔다', e.biz + ' · ' + e.n + '명');
    say(e.geo === e.n, '★★ 샘플 ' + e.n + '명 모두 좌표', e.geo + '/' + e.n);
    say(e.byDay === 1, '  요일별 «회원» 한 명', e.byDay + '명');
    say(e.alone === 1, '  🚶 혼자 하차 한 명', e.alone + '명');
    /* 기본 요일 — 1호차·기본 반에 있다 */
    const r0 = await draw(p, { day: q.base, leg: 'pickup', carId: 'car1', courseId: q.c0 });
    say(r0.names.indexOf(q.who) >= 0, '  ' + q.base + '요일 1호차에 ' + q.who, r0.names.join(','));
    /* 그 요일 — 1호차·기본 반에서 빠지고 2호차·다른 반에 나타난다 */
    const r1 = await draw(p, { day: q.day, leg: 'pickup', carId: 'car1', courseId: q.c0 });
    say(r1.names.indexOf(q.who) < 0, '★★ ' + q.day + '요일 1호차에서 **빠진다**', r1.names.join(',') || '(없음)');
    const r2 = await draw(p, { day: q.day, leg: 'pickup', carId: 'car2', courseId: q.c1 });
    say(r2.names.indexOf(q.who) >= 0, '★★ ' + q.day + '요일 **2호차·다른 반**에 나타난다', r2.names.join(','));
    const i = r2.names.indexOf(q.who);
    say(i >= 0 && /구월로 180|청능대로 70/.test(r2.locs[i] || ''), '★★ 카드 주소도 **그날 장소**', r2.locs[i]);
    /* 하원 차량은 **비워 두었다** → 「비우면 기본」(보완 A)이라 그날도 **1호차**다.
       ★ 반(코스)은 그날 바뀌므로 **그날 코스 탭**(c2)에서 봐야 한다 —
         명단은 「그날 차량 + **그날 코스**」로 거르기 때문이다(v326). */
    const r3 = await draw(p, { day: q.day, leg: 'dropoff', carId: 'car1', courseId: q.c1 });
    say(r3.names.indexOf(q.who) >= 0, '★ ' + q.day + '요일 **하원은 기본 1호차**(비우면 기본)', r3.names.join(','));
    const r3b = await draw(p, { day: q.day, leg: 'dropoff', carId: 'car2', courseId: q.c1 });
    say(r3b.names.indexOf(q.who) < 0, '  그날 2호차 하원에는 **없다**(하원차를 비웠으므로)', r3b.names.join(',') || '(없음)');

    console.log(NL + 'ⓑ·ⓒ [' + q.biz + '] 「위치 확인 필요」 0 · 🚶 보임');
    const r4 = await draw(p, { day: q.base, leg: 'dropoff', carId: 'car2', courseId: q.c1 });
    const r5 = await draw(p, { day: q.base, leg: 'dropoff', carId: 'car1', courseId: q.c0 });
    say(r4.warn === 0 && r5.warn === 0, '★★ 「⚠ 위치 확인 필요」 **0개**', r4.warn + '+' + r5.warn + '개');
    const aloneIn = (r4.names.indexOf(q.alone) >= 0) ? r4 : r5;
    say(aloneIn.names.indexOf(q.alone) >= 0, '  🚶 «회원» 이 하차 카드에 있다', q.alone);
    say(aloneIn.walk >= 1, '★★ 하차 카드에 🚶 가 보인다', aloneIn.walk + '개');
    /* 명단(«회원» 탭)에 「📅 요일별」 글자 */
    const r6 = await p.evaluate(async () => {
      currentMode = 'admin'; renderAdminTab('members');
      await new Promise((r) => setTimeout(r, 250));
      const h = document.getElementById('admin-content').innerHTML;
      return { byDay: (h.match(/📅 요일별/g) || []).length, walk: (h.match(/🚶/g) || []).length };
    });
    say(r6.byDay >= 1, '★ 관리자 명단에 「📅 요일별」 글자', r6.byDay + '개');
    say(r6.walk >= 1, '  🚶 도 보인다', r6.walk + '개');
  }

  console.log(NL + 'ⓓ 서버 쓰기 0 — 데모 가드');
  {
    const r = await p.evaluate(async () => {
      window.__fs = [];
      const before = (window.__writes || []).length;
      /* 둘러보기에서 저장을 **실제로 시도**해 본다 */
      try { saveMembers(); } catch (e) {}
      try { await saveCarState(); } catch (e) {}
      try { await rebuildCarData(); } catch (e) {}
      try { saveOrgSettings(loadOrgSettings()); } catch (e) {}
      await new Promise((x) => setTimeout(x, 400));
      return { writes: (window.__writes || []).length - before,
               fs: window.__fs.filter((u) => /firestore|googleapis/.test(u)).length,
               db: window._db, fst: window._firestore };
    });
    say(r.writes === 0, '★★ Firestore 쓰기 **0건**', r.writes + '건');
    say(r.fs === 0, '★★ 바깥 Firestore 요청 **0건**', r.fs + '건');
    say(r.db === null, '  `_db` 를 아예 안 꽂았다(데모)', String(r.db));
  }

  console.log(NL + 'ⓔ 물류·택배 샘플 변화 0');
  for (const bz of ['logistics', 'delivery']) {
    const e = await enter(p, bz);
    say(e.byDay === 0 && e.alone === 0, '[' + bz + '] `byDay`·`aloneDrop` **0명**', e.byDay + '/' + e.alone);
    say(e.geo === e.n, '  좌표는 ' + e.n + '명 모두 있다', e.geo + '/' + e.n);
    const r0 = await draw(p, { day: '월', leg: 'pickup', carId: 'car1' });
    const r1 = await draw(p, { day: '수', leg: 'pickup', carId: 'car1' });
    say(r0.locs.join('|') === r1.locs.join('|'), '★ 요일을 바꿔도 **주소가 같다**', r0.locs[0]);
    say(r0.warn === 0 && r1.warn === 0, '★★ 「위치 확인 필요」 0', r0.warn + '+' + r1.warn);
    say(r0.walk === 0, '  🚶 0개', r0.walk + '개');
  }

  console.log(NL + 'ⓕ 도우미 문답 — 새 검색어 · 옛 단추 안내 0');
  {
    const r = await p.evaluate(async () => {
      const ask = (q, mode) => { currentMode = mode;
        const a = helperAnswer(q);
        return (a.item ? [a.item.t] : (a.items || []).map((x) => x.t)); };
      const all = HELP_QA.map((x) => x.a).join('\n');
      return { n: HELP_QA.length,
               d1: ask('요일별', 'admin'), d2: ask('요일마다 달라요', 'admin'),
               d3: ask('혼자 하차', 'admin'), d4: ask('마중', 'driver'),
               d5: ask('다른 요일', 'driver'), d6: ask('안 눌려요', 'driver'),
               copy: /운행 정보 복사/.test(all), share: /문자로 공유/.test(all),
               btn: /공유 단추/.test(all) };
    });
    /* ★ 80-B: 「그 회차에 84」는 **그 커밋의 글**로 잰다 — 뒷 회차가 문답을 더하면 작업트리는 늘어난다 */
    const _qaAt = (function () { try { const T = require('../thisref.js'); const s = T.srcAt(T.thisRef(327));
      const i = s.indexOf('var HELP_QA=['); const j = s.indexOf(String.fromCharCode(10) + '];', i);
      return (s.slice(i, j).match(/{role:'/g) || []).length; } catch (e) { return -1; } })();
    say(_qaAt === 84, '★ 문답 수 84 — v327 커밋 글', _qaAt + '개');
    say(r.n >= 84, '  (지금도 84 이상)', r.n + '개');
    say(r.d1.join(',') === '요일마다 장소·차량·반이 달라요 (요일별 설정)', '★★ 「요일별」 → 새 문답 하나', r.d1.join(','));
    say(r.d2.indexOf('요일마다 장소·차량·반이 달라요 (요일별 설정)') >= 0, '  「요일마다 달라요」도 찾힌다');
    say(r.d3.indexOf('🚶 혼자 하차 (마중 없음)') >= 0, '★ 「혼자 하차」(관리자)', r.d3.join(','));
    say(r.d4.indexOf('🚶 혼자 하차 (마중 없음)') >= 0, '★ 「마중」(기사)', r.d4.join(','));
    say(r.d5.indexOf('다른 요일을 보면 보내기·완료가 꺼져요') >= 0, '★ 「다른 요일」(기사)', r.d5.join(','));
    say(r.d6.indexOf('다른 요일을 보면 보내기·완료가 꺼져요') >= 0, '★ 「안 눌려요」(기사)', r.d6.join(','));
    say(!r.copy && !r.share && !r.btn, '★★ 없어진 것을 안내하는 글 **0**');
    /* 도우미 창을 실제로 열어 새 문답이 그려지는지 */
    const r2 = await p.evaluate(async () => {
      currentMode = 'admin';
      window._userBizType = 'academy';   /* ★ 89-C: 문답에 업종 표가 붙었다 — 「요일별 설정」은 학원·공공 문답이라 학원에서 묻는다(앞 단계가 다른 업종으로 둘 수 있다) */
      if (typeof openHelperChat === 'function') openHelperChat();
      else if (typeof ensureHelperBtn === 'function') { ensureHelperBtn(); document.getElementById('helper-fab').click(); }
      await new Promise((x) => setTimeout(x, 400));
      const inp = document.getElementById('helper-input');
      if (!inp) return { ok: false };
      inp.value = '요일별';
      if (typeof helperSend === 'function') helperSend();
      await new Promise((x) => setTimeout(x, 500));
      /* ★ 답이 그려지는 자리는 **`#helper-msgs`** 다(창 몸통) — 화면 전체를 읽으면
         뒤에 깔린 운행 화면 글자가 섞여 **엉뚱한 글로 통과/실패한다**(처음에 그랬다). */
      const box = document.getElementById('helper-msgs');
      if (!box) return { ok: false };
      return { ok: true, txt: String(box.innerText || '').replace(/\s+/g, ' ').slice(0, 400) };
    });
    say(r2.ok !== false, '도우미 창이 열린다');
    if (r2.ok !== false) say(/요일마다/.test(r2.txt), '★★ 창에 새 답이 그려진다', (r2.txt || '').slice(0, 60));
  }

  console.log(NL + 'ⓖ 네 크기 — 둘러보기 운행 화면');
  for (const [w, h] of [[1920, 969], [1366, 768], [390, 844], [360, 640]]) {
    await p.setViewportSize({ width: w, height: h });
    const r = await p.evaluate(async () => {
      try { document.getElementById('helper-chat').style.display = 'none'; } catch (e) {}
      window._userBizType = 'academy';
      try { Object.keys(localStorage).forEach((k) => { if (/^tkd_/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
      orgSettings = loadOrgSettings(); courses = loadCourses(); cars = loadCars(); members = loadMembers();
      currentMode = 'admin'; currentDay = '수'; driveLeg = 'pickup';
      currentCarId = 'car2'; currentCourseId = 'c2';
      optimizedOrder = null; switchTab('drive'); renderDrive();
      await new Promise((x) => setTimeout(x, 200));
      const host = document.getElementById('app-content');
      const cs = getComputedStyle(document.body);
      return { cards: host.querySelectorAll('.student-card').length, wb: cs.wordBreak,
               warn: (host.innerHTML.match(/위치 확인 필요/g) || []).length,
               scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    say(r.cards >= 1, '[' + w + 'x' + h + '] 수요일 2호차 카드', r.cards + '장');
    say(r.warn === 0, '[' + w + 'x' + h + '] 위치 확인 필요 0', r.warn + '개');
    say(r.wb === 'keep-all', '[' + w + 'x' + h + '] keep-all', r.wb);
    say(r.scroll <= 0, '[' + w + 'x' + h + '] 가로 넘침 0', r.scroll + 'px');
  }

  say(errs.length === 0, '콘솔 오류 0', errs.slice(0, 3).join(' | '));
  await b.close();
  /* ★ 끝줄은 **돌림판이 찾는 문구**로 적는다(v325 에 「어긋남 0」으로 적어 「안 돌았다」가 됐다) */
  console.log(NL + (bad ? 'X 실패 ' + bad + '건' : 'o 전부 통과 — 실제 크롬 4크기'));
  console.log('※ 바깥 요청 차단 · 둘러보기라 Firestore 를 아예 안 꽂았다 — 쓰기 0 · 발송 0');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

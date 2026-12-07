/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '../..').replace(/\\/g, '/');
/* 코스로드90-C(v362) 실제 크롬 — 코스 자기소개 문답 새 범위 글(업종 넷 × 관리자·기사 · 390/360)
   · 코스 창 열고 「저는 코스예요」 → 범위 셋(앱 사용법 · 통학·운송 안전 · 업체 운영 일반 상식) · 숫자 바뀜·관계 기관 줄 보임
   · 예시 단추 = 89-C 표 그대로 · AI 호출 0 · 넘침·오류 0
   ★ 바깥 요청 전부 차단 · helper-chat 은 가짜 창구(진짜 호출 0) */
const { chromium } = require('playwright');
const NL = String.fromCharCode(10);
let n = 0, bad = 0;
const say = (ok, label, got) => { n++; if (!ok) bad++; console.log('  ' + (ok ? 'o' : 'X') + ' ' + String(label).padEnd(58) + (got == null ? '' : String(got).slice(0, 100))); };
const wait = (p, ms) => p.waitForTimeout(ms || 300);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const SAMPLE = {
  admin: { academy: ['엑셀 업로드 방법', '출결 체크인 (PIN)', '하원(귀가) 알림 켜기·끄기', '증명서·영수증 발급'], public: ['엑셀 업로드 방법', '출결 체크인 (PIN)', '하원(귀가) 알림 켜기·끄기', '증명서·영수증 발급'],
           logistics: ['엑셀 업로드 방법', '거래명세서 작성', '물류 수납 — 매출/매입 달력', '코스 최적화'], delivery: ['엑셀 업로드 방법', '배송현황 (물류·택배)', '코스 최적화', '급여상세 내보내기'] },
  driver: { academy: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '하차완료 체크'], public: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '하차완료 체크'],
            logistics: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '납품완료 체크'], delivery: ['출근·퇴근 방법', '차계부 입력 방법', 'T맵 5곳 이어가기', '배송완료 체크'] }
};

(async () => {
  const b = await chromium.launch();
  console.log('════ 코스 자기소개 — 업종 × 역할 × 폭');
  for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
    for (const mode of ['admin', 'driver']) {
      for (const w of [390, 360]) {
        const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1 });
        const p = await ctx.newPage(); const errs = []; p.__ai = 0;
        p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
        await p.addInitScript('window._db=null; window._firestore=null; window._fbReady=true; window._demoTourSeen=true; window.alert=function(){}; window.confirm=function(){return true;};');
        await p.route('**', (r) => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
        await p.route('https://cosroad.vercel.app/api/helper-chat', (r) => { p.__ai++; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true,"answer":"가짜"}' }); });
        await p.goto('file:///' + COS_ROOT + '/index.html?org=_demo', { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => typeof openHelperChat === 'function' && typeof helperAsk === 'function', {}, { timeout: 25000 });
        await p.evaluate(({ bz, md }) => { window._userBizType = bz; const ls = document.getElementById('login-screen'); if (ls) ls.classList.add('hide');
          const ap = document.getElementById('main-app'); if (ap) ap.style.display = 'block'; currentMode = md; openHelperChat(); }, { bz: biz, md: mode });
        await wait(p);
        const tag = w + ' ' + biz + ' ' + mode;
        const btns = await p.evaluate(() => Array.from(document.querySelectorAll('#helper-msgs button')).map((x) => x.textContent.trim()));
        say(JSON.stringify(btns) === JSON.stringify(SAMPLE[mode][biz]), tag + '   예시 단추 = 89-C 표 그대로', btns.join(' · '));
        await p.fill('#helper-input', '저는 코스예요'); await p.click('#helper-modal button:has-text("전송")'); await wait(p, 400);
        const t = await p.evaluate(() => document.getElementById('helper-msgs').innerText);
        const ok = /AI가 답하는 범위는 셋이에요/.test(t) && /업체 운영 일반 상식\(세무·급여·4대보험·자동차·복지·지원 제도·법 일반\)/.test(t)
          && /통학·운송 안전·운행 상식/.test(t) && /해마다 바뀌는 숫자/.test(t) && /세무사·노무사/.test(t) && /개별 사안의 결론은 내리지 않아요/.test(t);
        say(ok && p.__ai === 0, tag + ' ★ 자기소개 = 범위 셋 · 숫자 바뀜 · 관계 기관 · AI 0', (t.match(/4-1\.[^\n]{0,60}/) || [''])[0]);
        say(errs.length === 0 && (await overflow(p)) <= 0, tag + '   넘침 0 · 오류 0', errs.join('|'));
        await ctx.close();
      }
    }
  }
  await b.close();
  console.log(NL + (bad ? '실패 ' + bad + '건 · 통과 ' + (n - bad) : '✔ ' + n + '/' + n + ' 전부 통과') + ' — 실제 크롬');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('Error: ' + (e && e.stack || e)); process.exit(1); });

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드84-A — 세무 일정 날짜 계산 (index.html 「84-A 세무 일정」 한 벌)
   ① 국세청 2026 세무일정(공식 · tests/fixtures/nts84a.json)의 **실제 기한**과 앱이 계산한 기한을 한 줄씩 맞댄다
      (토·일·공휴일·대체공휴일·근로자의 날 미룸이 다 들어 있다)
   ② 주말·공휴일 미룸 단위(대체공휴일 사례 5개 이상) · 반기납부 · 사업자 종류 넷 × 급여 줌/안 줌 목록
   ③ 간이지급명세서(근로) 2026 반기 → 2027.1월 지급분부터 매월 · 공휴일 표 없는 해(토·일만)
   ④ 띠·할 일 고르기(D-7 이내·지남·끝냄 뺌) · 저장 틀(map 꼴 taxSched · ORG_KEYS·백업 목록·리스너·동기화)
   ★ 바깥 통신 0 — 소스에서 블록을 떠서 돌린다 · 시계는 손으로 정한다 */
const fs = require('fs');
const path = require('path');
const T = require('./thisref.js');
const LF = (x) => String(x).split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
const THIS = T.thisRef(345);
const APP = LF(THIS ? T.srcAt(THIS) : fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const i0 = APP.indexOf('/* ══ ★★ 84-A: 세무 일정');
const i1 = APP.indexOf('function renderTax(){');
const BLOCK = APP.slice(i0, i1);

function make(opt) {
  const store = {};
  const ctx = {
    TODAY: opt.today, ORG: Object.assign({}, opt.org || {}), BIZ: opt.biz || 'logistics', STORE: store,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }
  };
  const pre = 'var orgSettings = ORG; var currentMode = "admin"; var currentAdminTab = "tax";\n'
    + 'function getBizType(){ return BIZ; } function isDemoMode(){ return false; } function getFbOrgId(){ return "o1"; }\n'
    + 'function localDateStr(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }\n'
    + 'function todayStr(){ return TODAY; } function vs(x){ return (x===undefined||x===null)?"":String(x); }\n'
    + 'function escapeMasterHtml(x){ return String(x); } function fmtNum(n){ return String(n); }\n'
    + 'var _toasts=[]; function showToast(m){ _toasts.push(m); }\n'
    + 'function saveMapKey(){ return true; } function saveOrgSettings(o){ ORG=o; orgSettings=o; } function renderTax(){} function renderAdminTab(){} function showConfirmModal(cb){ cb(); }\n'
    + "function loadTaxSched(){ try{ return JSON.parse(localStorage.getItem('tkd_tax_sched')||'{}'); }catch(e){ return {}; } }\n"
    + "function saveTaxSched(d){ localStorage.setItem('tkd_tax_sched', JSON.stringify(d||{})); return true; }\n";
  const fn = new Function('TODAY', 'ORG', 'BIZ', 'localStorage', pre + BLOCK + '\nreturn { taxSchedItems, taxNextBizDay, taxIsOff, taxProfile, taxDueSoon, taxDailyToast, taxToggleDone, taxDaysLeft, taxLeftWord, TAX_RULES, TAX_HOLIDAYS, _toasts: function(){ return _toasts; } };');
  return fn(ctx.TODAY, ctx.ORG, ctx.BIZ, ctx.localStorage);
}

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(62) + String(got).slice(0, 44) + (ok ? '' : '   (기대 ' + want + ')'));
};
ck('블록을 찾았다', i0 > 0 && i1 > i0, true);

console.log('════ ① 국세청 2026 세무일정(공식)과 한 줄씩');
const NTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'nts84a.json'), 'utf8')).rows;
/* 공식 줄 → 앱 일정 코드 (신청기한처럼 앱이 다루지 않는 줄은 null) */
function codeOf(r) {
  const t = r.t;
  if (/반기별 납부 신청기한/.test(t)) return null;
  if (/^원천세/.test(t)) return 'wht';
  if (/부가가치세 확정신고/.test(t)) return /\.2기/.test(t) ? 'vatG1|vatC1' : 'vatG7|vatC7';
  if (/부가가치세 예정신고/.test(t)) return /\.1기/.test(t) ? 'vatC4|vatG4' : 'vatCa|vatGa';
  if (/사업장 현황신고/.test(t)) return 'biz';
  if (/종합소득세 확정신고 납부/.test(t)) return 'inc';
  if (/소득세 중간예납/.test(t)) return 'incM';
  if (/법인세 신고 납부/.test(t)) return 'cit';
  if (/법인세 중간예납/.test(t)) return 'citM';
  if (/^근로·퇴직/.test(t)) return 'pay';
  if (/간이지급명세서\(근로소득\)/.test(t)) return 'simH7|simH1|simM';
  if (/일용근로소득지급명세서/.test(t)) return 'dayw';
  return null;
}
const KINDS = ['general', 'simple', 'exempt', 'corp'];
const all = {};
KINDS.forEach((k) => { const E = make({ today: '2026-01-01', org: { taxBizKind: k, taxPayroll: true, taxKindOk: true } });
  E.taxSchedItems('2026-01-01', '2027-03-31').forEach((it) => { (all[it.code] = all[it.code] || new Set()).add(it.due); }); });
let matched = 0;
NTS.forEach((r) => {
  const c = codeOf(r); if (!c) return;
  const ok = c.split('|').some((x) => all[x] && all[x].has(r.due));
  if (ok) matched++;
  ck('공식 ' + r.due + ' ' + r.t.slice(0, 26), ok, true);
});
ck('공식 줄과 맞은 수(신청기한 1줄 제외 전부)', matched, NTS.filter((r) => codeOf(r)).length);

console.log('\n════ ② 쉬는 날 미룸 (국세기본법 제5조 · 대체공휴일 포함)');
{
  const E = make({ today: '2026-01-01' });
  ck('토 → 월: 2026-01-10(토) → 01-12', E.taxNextBizDay('2026-01-10'), '2026-01-12');
  ck('일 → 월: 2026-01-25(일) → 01-26', E.taxNextBizDay('2026-01-25'), '2026-01-26');
  ck('★ 대체공휴일 3.1절: 2026-02-28(토)→3/1(일)→3/2(대체)→03-03', E.taxNextBizDay('2026-02-28'), '2026-03-03');
  ck('★ 대체공휴일 부처님오신날: 2026-05-24(일)→5/25(대체)→05-26', E.taxNextBizDay('2026-05-24'), '2026-05-26');
  ck('★ 대체공휴일 광복절: 2026-08-15(토)→8/16(일)→8/17(대체)→08-18', E.taxNextBizDay('2026-08-15'), '2026-08-18');
  ck('★ 대체공휴일 개천절: 2026-10-03(토)→10/5(대체)→10-06', E.taxNextBizDay('2026-10-03'), '2026-10-06');
  ck('★ 설 연휴+대체: 2027-02-06(토)~2/9(대체) → 02-10', E.taxNextBizDay('2027-02-06'), '2027-02-10');
  ck('★ 대체공휴일 기독탄신일: 2027-12-25(토)→12/27(대체)→12-28', E.taxNextBizDay('2027-12-25'), '2027-12-28');
  ck('근로자의 날: 2026-05-01(금) → 05-04(월)', E.taxNextBizDay('2026-05-01'), '2026-05-04');
  ck('지방선거일: 2026-06-03(수) → 06-04', E.taxNextBizDay('2026-06-03'), '2026-06-04');
  ck('평일은 그대로: 2026-03-10(화)', E.taxNextBizDay('2026-03-10'), '2026-03-10');
  ck('공휴일 표 없는 해(2029) — 토·일만 미룸: 2029-03-10(토) → 03-12', E.taxNextBizDay('2029-03-10'), '2029-03-12');
  const it29 = E.taxSchedItems('2029-03-01', '2029-03-31').find((x) => x.code === 'wht');
  ck('  그 해 일정은 「공휴일 표 없음」 표시', it29 && it29.holKnown === false, true);
}

console.log('\n════ ③ 사업자 종류 × 급여 · 반기 · 간이지급명세서 주기');
{
  const codes = (k, pay, half) => { const E = make({ today: '2026-01-01', org: { taxBizKind: k, taxPayroll: pay, taxHalfYear: half, taxKindOk: true } });
    return [...new Set(E.taxSchedItems('2026-01-01', '2026-12-31').map((x) => x.code))].sort().join(','); };
  ck('개인 일반 · 급여 줌', codes('general', true, false), 'dayw,inc,incM,ins,pay,simH1,simH7,vatG1,vatG4,vatG7,vatGa,wht');
  ck('개인 간이 · 급여 줌', codes('simple', true, false), 'dayw,inc,incM,ins,pay,simH1,simH7,vatS1,vatS7,wht');
  ck('면세 개인 · 급여 줌', codes('exempt', true, false), 'biz,dayw,inc,incM,ins,pay,simH1,simH7,wht');
  ck('법인 · 급여 줌', codes('corp', true, false), 'cit,citL,citM,dayw,ins,pay,simH1,simH7,vatC1,vatC4,vatC7,vatCa,wht');   /* 84-A 보정: 법인지방소득세 citL */
  ck('면세 개인 · 급여 안 줌 → 사업장현황·종소세만', codes('exempt', false, false), 'biz,inc,incM');
  ck('반기납부 → 원천세는 1월·7월 + 3/10 연말정산분(매월 원천세 없음)', codes('general', true, true).split(',').filter((c) => /^wht/.test(c)).join(','), 'whtH1,whtH3,whtH7');
  const E = make({ today: '2026-01-01', org: { taxBizKind: 'general', taxPayroll: true, taxHalfYear: true } });
  ck('  반기 원천세 2026 기한 = 01-12 · 03-10 · 07-10', E.taxSchedItems('2026-01-01', '2026-12-31').filter((x) => /^whtH/.test(x.code)).map((x) => x.due).join(' · '), '2026-01-12 · 2026-03-10 · 2026-07-10');
  ck('  국세청 3/10 「반기별 납부자 포함」 줄과 같은 날', NTS.some((r) => r.due === '2026-03-10' && /반기별 납부자 포함/.test(r.t)), true);
  const EC = make({ today: '2026-01-01', org: { taxBizKind: 'corp', taxPayroll: false } });
  ck('법인지방소득세 — 2026-04-30(목) · 2027-04-30(금)', EC.taxSchedItems('2026-01-01', '2027-12-31').filter((x) => x.code === 'citL').map((x) => x.due).join(' · '), '2026-04-30 · 2027-04-30');
  ck('  쉬는 날 미룸 — 2028-04-30(일) → 05-01(월·근로자의 날은 2028 표 없음 → 토·일만)', EC.taxSchedItems('2028-04-01', '2028-05-31').filter((x) => x.code === 'citL').map((x) => x.due).join(''), '2028-05-01');
  const E2 = make({ today: '2026-01-01', org: { taxBizKind: 'general', taxPayroll: true } });
  const sim = E2.taxSchedItems('2026-01-01', '2027-06-30').filter((x) => /^sim/.test(x.code)).map((x) => x.due + ':' + x.code);
  ck('간이지급명세서(근로) — 2026 반기 · 2027.1월 지급분부터 매월', sim.slice(0, 6).join(' '), '2026-02-02:simH1 2026-07-31:simH7 2027-02-01:simH1 2027-03-02:simM 2027-03-31:simM 2027-04-30:simM');
  const g = make({ today: '2026-01-01', org: {}, biz: 'academy' }).taxProfile();
  ck('짐작 — 학원 = 면세 개인 · 급여 줌 · 확인 전', g.kind + '·' + g.payroll + '·' + g.ok, 'exempt·true·false');
  ck('짐작 — 물류 = 개인 일반', make({ today: '2026-01-01', org: {}, biz: 'logistics' }).taxProfile().kind, 'general');
}

console.log('\n════ ④ 띠·할 일·토스트 고르기');
{
  /* 오늘 2026-07-20 · 면세 학원 급여 줌 → 7/31 일용·간이(D-11 · 안 뜸) · 7/10 원천세(지남) · 7/27 부가세 없음(면세) */
  const E = make({ today: '2026-07-24', org: { taxBizKind: 'general', taxPayroll: true, taxKindOk: true } });
  const due = E.taxDueSoon().map((x) => x.code + ':' + x.left);
  ck('D-7 이내 + 지남(14일 안) — 7/10 둘 지남(-14) · 7/27 부가세 D-3 · 7/31 둘 D-7', due.join(' '), 'ins:-14 wht:-14 vatG7:3 simH7:7 dayw:7');   /* 같은 날은 이름 차례 */ 
  ck('  15일 전(6/30 일용)·53일 전(6/1 종소세)은 알림에 안 뜸', due.join(' ').indexOf(':-24') < 0 && due.join(' ').indexOf(':-53') < 0, true);
  ck('말: D-3 · 오늘 · 지남', [E.taxLeftWord(3), E.taxLeftWord(0), E.taxLeftWord(-2)].join(' '), 'D-3 오늘 ⚠ 지남');
  E.taxToggleDone('wht_2026-07-10');
  ck('끝냄 → 그 회차만 빠짐', E.taxDueSoon().map((x) => x.code).join(','), 'ins,vatG7,simH7,dayw');
  E.taxDailyToast(); E.taxDailyToast();
  ck('토스트 하루 한 번(두 번 불러도 1)', E._toasts().length, 1);
  ck('  토스트 글에 가장 이른 것 + 외 N건', /4대보험료 납부 ⚠ 지남 .* 외 3건/.test(E._toasts()[0]), true);
  const E2 = make({ today: '2026-07-01', org: { taxBizKind: 'exempt', taxPayroll: false, taxKindOk: true } });
  ck('면세·급여 안 줌 · 7/1 → 띠 없음(다음은 11/30)', E2.taxDueSoon().length, 0);
}

console.log('\n════ ⑤ 저장 틀 (map 꼴 · 업체 꼬리 · 내려받기 · 백업)');
{
  ck('MAP_KEYS 에 taxSched', /var MAP_KEYS = \[[^\]]*'taxSched'/.test(APP), true);
  ck('MAP_DEPTH taxSched { done:2, custom:2 }', /taxSched: \{ done: 2, custom: 2 \}/.test(APP), true);
  ck('ORG_KEYS·백업 목록 둘 다 tkd_tax_sched', (APP.match(/'tkd_certificates','tkd_tax_sched'\]/g) || []).length, 2);
  ck('동기화가 내려받는다(loadFromFirebase)', /loadFromFirebase\('taxSched'\)/.test(APP), true);
  ck('리스너 목록 + 가지', /'certificates','taxSched'\]/.test(APP) && /else if\(key==='taxSched'\)/.test(APP), true);
  ck('복원 — 그 칸을 들고 온 백업일 때만 올림', /if\(H\('tkd_tax_sched'\)\)/.test(APP), true);
  ck('규칙 파일 0줄(업체 data/* 는 아무 키나)', String(require('child_process').execSync('git -C ' + COS_ROOT + ' diff --stat ' + (THIS ? THIS + '~1 ' + THIS : 'HEAD') + ' -- firestore.rules')).trim(), '');
  ck('사업자 칸은 업체 설정(org) — taxBizKind·taxPayroll·taxHalfYear·taxKindOk', /o\.taxBizKind = k;/.test(APP) && /o\.taxKindOk = true;/.test(APP), true);
  ck('★ 문자·알림톡 0 — 세무 블록에 sendMsgApi 없음', BLOCK.indexOf('sendMsgApi') < 0 && BLOCK.indexOf('send-sms') < 0, true);
}

console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 공식 근거 = 국세청 세무일정 월별 목록(2026 · 2027.1~2월) · 공휴일 = 한국천문연구원 달력자료 — 바깥 통신 0');
if (fail) process.exitCode = 1;

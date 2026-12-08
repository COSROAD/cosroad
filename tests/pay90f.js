/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드90-F(v367) — 근무시간 규칙: 출근 쪽·퇴근 쪽 따로 1시간 문턱 → 쪽마다 인정·불인정 · 주말·공휴일 찍은 그대로
   ① 계산 표(기본 09~18 · 화요일): 08:41~18:22 · 07:40~18:20 · 09:10~19:30 · 19:00~21:00(안 겹침) × 대기·인정·불인정 → 근무분·금액(시급 1만 원 단순 셈)
   ② 토 07~12 · 임시공휴일 · 밤샘 기본 22~06
   ③ 경계 59·60·61분(출근·퇴근 쪽) · 일찍 40 + 늦게 40 = 묻지 않음 · 일찍 70 + 늦게 20 = 출근 쪽만 · 옛 true = 두 쪽 인정(옛 글 그대로)
   ④ 대조: 기본 칸 빈 사람 · 결정 전 평일은 v366(08cf9dd) 과 분 단위로 같다(무작위 600건씩) · 주말은 달라진다(의도)
   ⑤ 저장 꼴: otOk[키] = {in,out} · 옛 true 를 한 쪽만 바꾸면 두 쪽 인정으로 풀어 고침 · 모두 지우면 칸 없음
   ★ 실서버 0 */
const fs = require('fs'); const { execSync } = require('child_process');
let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(60) + String(got).slice(0, 80) + (ok ? '' : '   (기대 ' + want + ')')); };
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const TR = require('./thisref.js');
const THIS_REF = TR.thisRef(367);
const at = (ref, f) => LF(execSync('git show ' + ref + ':' + f, { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8'));
const APP = THIS_REF ? at(THIS_REF, 'index.html') : LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const OLD = at('08cf9dd', 'index.html');
function fnSrc(s, name) { const a = s.indexOf('function ' + name + '('); if (a < 0) return ''; return s.slice(a, s.indexOf(NL + '}', a) + 2); }
const NAMES = ['vs', '_hm2m', '_m2hm', 'payBaseOf', 'attKey', 'loadPayrollManual', 'savePayrollManual', 'payrollHolidays', 'payrollAddHoliday', 'payIsSpecialDay', 'payOtState', 'payOtOk', 'payOtSet', 'payOtSide', 'payEffTimes', 'payBreakCut', 'calcPayMinutes', 'calcWorkMinutes', 'calcStaffWorkMinutes', 'payAdjText'];
function mk(src) {
  const body = NAMES.map((n) => fnSrc(src, n)).join(NL);
  const varLine = (src.match(/^var PAY_OT_MIN = \d+;$/m) || [''])[0];
  return new Function('var _ls={}; var localStorage={ getItem:function(k){ return k in _ls ? _ls[k] : null; }, setItem:function(k,v){ _ls[k]=String(v); }, removeItem:function(k){ delete _ls[k]; } };'
    + 'function saveMapKey(){}' + NL + varLine + NL + body + NL
    + 'return { reset:function(){ _ls={}; }, raw:function(){ return JSON.parse(_ls["tkd_payroll_manual"]||"{}"); }, payEffTimes:typeof payEffTimes!=="undefined"?payEffTimes:null, calcPayMinutes:calcPayMinutes, payAdjText:payAdjText, payOtSet:payOtSet, payOtSide:typeof payOtSide!=="undefined"?payOtSide:null, payOtState:typeof payOtState!=="undefined"?payOtState:null, payrollAddHoliday:payrollAddHoliday };')();
}
const N = mk(APP), O = mk(OLD);
const P = { id: 'st1', baseIn: '09:00', baseOut: '18:00', breakAuto: false };
const TUE = '2026-12-08', SAT = '2026-12-12', WED = '2026-12-09';
const mins = (M, i, o, ds, p, staff) => M.calcPayMinutes({ in: i, out: o }, p || P, ds || TUE, !!staff);
const won = (m) => Math.round((m / 60) * 10000).toLocaleString('en-US');
const pend = (i, o, ds, p) => { const e = N.payEffTimes({ in: i, out: o }, p || P, ds || TUE); return e ? ((e.side.in.pending ? 'in' : '') + (e.side.out.pending ? 'out' : '')) || '-' : 'null'; };

console.log('════ ① 계산 표 — 기본 09:00~18:00 · 화요일 · 쪽마다 대기·인정·불인정');
const T = [['08:41', '18:22', '-'], ['07:40', '18:20', 'in'], ['09:10', '19:30', 'out'], ['19:00', '21:00', 'out']];
const WANT = { '08:41': [540, 540, 540], '07:40': [540, 620, 540], '09:10': [530, 620, 530], '19:00': [0, 120, 0] };
for (const [i, o, p] of T) {
  N.reset();
  ck(i + '~' + o + ' 대기 쪽', pend(i, o), p);
  const side = p === 'out' ? 'out' : 'in';
  const r = [];
  N.reset(); r.push(mins(N, i, o));
  N.reset(); if (p !== '-') N.payOtSide('st1', TUE, side, true); r.push(mins(N, i, o));
  N.reset(); if (p !== '-') N.payOtSide('st1', TUE, side, false); r.push(mins(N, i, o));
  ck('★ ' + i + '~' + o + ' 대기·인정·불인정 분(금액)', r.join('/') + ' (' + r.map(won).join('/') + '원)', WANT[i].join('/') + ' (' + WANT[i].map(won).join('/') + '원)');
}
N.reset();
ck('  안 겹치는 근무(19~21)는 퇴근 쪽 하나로 본다(그 근무 전부 120분)', N.payEffTimes({ in: '19:00', out: '21:00' }, P, TUE).side.out.min + '/' + N.payEffTimes({ in: '19:00', out: '21:00' }, P, TUE).side.in.min, '120/0');
ck('  기본 출근 전에 끝난 근무(06~08:30)는 출근 쪽 하나(그 근무 전부 150분)', N.payEffTimes({ in: '06:00', out: '08:30' }, P, TUE).side.in.min + '/' + N.payEffTimes({ in: '06:00', out: '08:30' }, P, TUE).side.out.min, '150/0');

console.log('\n════ ② 주말·임시공휴일 · 밤샘 기본');
N.reset();
ck('★ 토 07:00~12:00 → 찍은 그대로 300 · 묻지 않음', mins(N, '07:00', '12:00', SAT) + '/' + pend('07:00', '12:00', SAT), '300/-');
ck('  (대조) v366 은 토요일도 기본으로 잘랐다(180)', mins(O, '07:00', '12:00', SAT), 180);
N.reset(); N.payrollAddHoliday('2026-12', WED);
ck('★ 임시공휴일(수) 07:00~20:00 → 찍은 그대로 780 · 묻지 않음', mins(N, '07:00', '20:00', WED) + '/' + pend('07:00', '20:00', WED), '780/-');
ck('  주말·공휴일 「바뀐 날」 글 없음', N.payAdjText({ in: '07:00', out: '12:00' }, P, SAT), '');
N.reset();
const PN = { id: 'st2', baseIn: '22:00', baseOut: '06:00' };
ck('★ 밤샘 기본 22~06 · 21:30~06:20(30·20분) → 480 · 묻지 않음', mins(N, '21:30', '06:20', TUE, PN) + '/' + pend('21:30', '06:20', TUE, PN), '480/-');
ck('★ 밤샘 20:30~07:40(90·100분) → 대기 둘 · 480', mins(N, '20:30', '07:40', TUE, PN) + '/' + pend('20:30', '07:40', TUE, PN), '480/inout');
N.payOtSide('st2', TUE, 'in', true); N.payOtSide('st2', TUE, 'out', true);
ck('  밤샘 두 쪽 인정 → 670', mins(N, '20:30', '07:40', TUE, PN), 670);

console.log('\n════ ③ 문턱 경계 · 합치지 않음 · 옛 true');
N.reset();
ck('★ 출근 쪽 59·60·61분', ['08:01', '08:00', '07:59'].map((i) => pend(i, '18:00')).join(','), '-,in,in');
ck('★ 퇴근 쪽 59·60·61분', ['18:59', '19:00', '19:01'].map((o) => pend('09:00', o)).join(','), '-,out,out');
ck('★ 일찍 40 + 늦게 40 → 묻지 않음 · 540', pend('08:20', '18:40') + '/' + mins(N, '08:20', '18:40'), '-/540');
ck('★ 일찍 70 + 늦게 20 → 출근 쪽만', pend('07:50', '18:20'), 'in');
N.reset(); N.payOtSet('st1', TUE, true);
ck('★ 옛 true → 두 쪽 인정(07:40~19:30 = 710) · 옛 글 그대로', mins(N, '07:40', '19:30') + '/' + N.payAdjText({ in: '07:40', out: '19:30' }, P, TUE), '710/초과 인정(찍은 시각 그대로)');
O.reset(); O.payOtSet('st1', TUE, true);
ck('  (대조) v366 옛 true 금액과 같음(710)', mins(O, '07:40', '19:30') + '/' + mins(N, '07:40', '19:30'), '710/710');
N.reset(); N.payOtSet('st1', TUE, true);
ck('  옛 true 는 문턱 아래 쪽도 찍은 그대로(옛 금액) — 08:41~18:22 = 581', mins(N, '08:41', '18:22'), 581);
N.reset();
ck('  대기 쪽 글 — 「(초과 인정 대기)」', N.payAdjText({ in: '07:40', out: '18:20' }, P, TUE), '출근 07:40 → 09:00 (초과 인정 대기) · 퇴근 18:20 → 18:00');
N.payOtSide('st1', TUE, 'in', true);
ck('  인정 쪽 글 — 「출근 쪽 초과 인정」', N.payAdjText({ in: '07:40', out: '18:20' }, P, TUE), '출근 쪽 초과 인정 · 퇴근 18:20 → 18:00');
N.reset();
ck('  직원 휴게(8시간 이상 60분)는 계산된 분에 — 07:40~19:30 두 쪽 인정 → 650', (N.payOtSide('st1', TUE, 'in', true), N.payOtSide('st1', TUE, 'out', true), mins(N, '07:40', '19:30', TUE, Object.assign({}, P, { breakAuto: true }), true)), 650);

console.log('\n════ ④ 대조 — v366 과 같음(기본 칸 빈 사람 · 결정 전 평일)');
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const hm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
let d1 = 0, d2 = 0;
for (let k = 0; k < 600; k++) {
  const i = rnd(300, 720), o = i + rnd(0, 900), rec = { in: hm(i), out: hm(o) };
  const noBase = { id: 'nb', breakAuto: k % 2 === 0 };
  N.reset(); O.reset();
  if (N.calcPayMinutes(rec, noBase, TUE, k % 3 === 0) !== O.calcPayMinutes(rec, noBase, TUE, k % 3 === 0)) d1++;
  if (N.calcPayMinutes(rec, P, TUE, false) !== O.calcPayMinutes(rec, P, TUE, false)) d2++;
}
ck('★ 기본 칸 빈 사람 600건 — v366 과 다른 수 0', d1, 0);
ck('★ 기본 있는 사람 · 결정 전 · 평일 600건 — v366 과 다른 수 0', d2, 0);

console.log('\n════ ⑤ 저장 꼴');
N.reset(); N.payOtSide('st1', TUE, 'in', true); N.payOtSide('st1', TUE, 'out', false);
ck('★ otOk[키] = {in:true,out:false}', JSON.stringify(N.raw().otOk), '{"st1_2026-12-08":{"in":true,"out":false}}');
N.reset(); N.payOtSet('st1', TUE, true); N.payOtSide('st1', TUE, 'out', false);
ck('  옛 true 를 한 쪽만 바꾸면 두 쪽 인정으로 풀어 고침', JSON.stringify(N.raw().otOk), '{"st1_2026-12-08":{"in":true,"out":false}}');
N.payOtSide('st1', TUE, 'in', null); N.payOtSide('st1', TUE, 'out', null);
ck('  모두 지우면 칸 없음', JSON.stringify(N.raw().otOk), 'undefined');
ck('  payrollManual 깊이 그대로(otOk: 2)', /payrollManual: \{ holidays: 2, cars: 3, otOk: 2 \}/.test(APP), true);

console.log('\n════ ⑥ 화면 · 단추 조건(소스)');
ck('★ 대기 목록은 side.pending 만(60분 넘은 쪽 · 결정 전)', /var s=e\.side\[sd\]; if\(!s\.pending\) return;/.test(APP), true);
ck('★ 시각 창 칸은 60분 넘었거나 이미 정한 쪽만', /var big=!!\(e && e\.side\[sd\]\.big && !e\.special\);\s*\n\s*if\(big \|\| st\[sd\]!==null\)/.test(APP), true);
ck('  옛 체크 칸(att-t-ot) 없앰', /id="att-t-ot"/.test(APP), false);
ck('  대시보드 한 줄 · 탭 머리 숫자 · 근태 화면 위', /\$\{otPendDashHtml\(\)\}/.test(APP) && /ot-badge/.test(APP) && /h \+= otPendHtml\(\);/.test(APP), true);
ck('  급여 특근 판정 = payIsSpecialDay 한 벌', /if\(payIsSpecialDay\(ds\)\)\{/.test(APP) && !/if\(holSet\[ds\] \|\| dow===0 \|\| dow===6\)/.test(APP), true);
ck('  APP_VERSION = version.json = 367', ((/const APP_VERSION = (\d+);/.exec(APP) || [])[1]) + '/' + JSON.parse(THIS_REF ? at(THIS_REF, 'version.json') : fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version, '367/367');

console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

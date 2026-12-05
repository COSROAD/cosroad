/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드86-B — 기본 근무시간으로 급여 계산 · 수정 나누기 (v350 · 클로드 권고안)
   보는 것
     ① 계산 표 — 일찍 출근 · 늦게 퇴근 · 지각 · 조퇴 · 초과 인정 · 자정 넘김 · 휴게 경계 8h/4h · 한쪽만 기본 · 기본 밖 근무 · 퇴근 없음
     ② 기본 칸이 빈 사람 = 종전 함수와 **같은 분**(기사·직원 · 시각 2,000쌍) — 원 단위 비교는 크롬 run86b 가 buildPayrollData 로 한다
     ③ 자리 — 근무분을 쓰는 곳이 모두 `calcPayMinutes` · 옛 직접 호출 0 · 시각 창에 정보 칸 0 · 저장 길
     ④ 저장 칸 — otOk 는 payrollManual 가지(깊이 2) · 기본 근무시간은 staff·driverPay 레코드 안 · 규칙·서버 0줄 · 문답 · 버전
   ★ 실서버·발송 0 */
const fs = require('fs');
const cp = require('child_process');
const T = require('./thisref.js');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 50) + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const THIS = T.thisRef(350);
const OLD_REF = process.env.COS_SRC_OLD_REF || T.thisRef(349) || '699b7f9';
const APP = LF(T.srcAt(THIS) || fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const OLD = LF(T.srcAt(OLD_REF));
const blank = (s) => s.replace(/[^\n]/g, ' ');
const CODE = APP.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/^[ \t]*\/\/.*$/gm, blank);
function grab(src, n) {
  const a = src.indexOf('function ' + n + '(');
  if (a < 0) throw new Error(n + ' 를 못 찾음');
  const b = src.indexOf(NL + '}', a);
  return src.slice(a, b + 2);
}
const OT = {};
const api = new Function('OT', ['vs', 'calcWorkMinutes', 'calcStaffWorkMinutes', '_hm2m', '_m2hm', 'payBaseOf', 'payEffTimes', 'payBreakCut', 'calcPayMinutes', 'payAdjText']
  .map((n) => grab(CODE, n)).join(NL) + NL
  + 'function attKey(a,b){ return String(a)+"_"+b; }' + NL
  + 'function payOtOk(pid, ds){ return !!OT[attKey(pid, ds)]; }' + NL
  + 'return { calcPayMinutes, payAdjText, calcWorkMinutes, calcStaffWorkMinutes };')(OT);
const oldApi = new Function(['calcWorkMinutes', 'calcStaffWorkMinutes'].map((n) => grab(OLD, n)).join(NL) + NL + 'return { calcWorkMinutes, calcStaffWorkMinutes };')();

const D = '2026-12-03';
const drv = (bi, bo) => ({ id: 'car1', baseIn: bi || '', baseOut: bo || '' });
const stf = (bi, bo, brk) => ({ id: 'st1', baseIn: bi || '', baseOut: bo || '', breakAuto: brk !== false });
const P = (rec, person, isStaff) => api.calcPayMinutes(rec, person, D, isStaff);

console.log('════ ① 계산 표 (기본 09:00 ~ 18:00)');
const B = drv('09:00', '18:00'), S = stf('09:00', '18:00');
const rows = [
  ['일찍 출근 08:41 · 늦게 퇴근 18:22 (기사)', P({ in: '08:41', out: '18:22' }, B, false), 540, '출근 08:41 → 09:00 · 퇴근 18:22 → 18:00'],
  ['같은 날 직원 — 휴게 1시간 뺌', P({ in: '08:41', out: '18:22' }, S, true), 480, ''],
  ['지각 09:10 · 정시 퇴근', P({ in: '09:10', out: '18:00' }, B, false), 530, ''],
  ['정시 출근 · 조퇴 17:30', P({ in: '09:00', out: '17:30' }, B, false), 510, ''],
  ['일찍 08:30 · 조퇴 17:30 (직원 · 휴게)', P({ in: '08:30', out: '17:30' }, S, true), 450, ''],
  ['기본 밖 근무 19:00 ~ 21:00 → 0(초과 인정으로만)', P({ in: '19:00', out: '21:00' }, B, false), 0, ''],
  ['퇴근 없음 → 계산 안 함', P({ in: '08:50' }, B, false), null, ''],
  ['기본 출근만 09:00 · 08:00 ~ 19:00', P({ in: '08:00', out: '19:00' }, drv('09:00', ''), false), 600, ''],
  ['기본 퇴근만 18:00 · 08:00 ~ 19:00', P({ in: '08:00', out: '19:00' }, drv('', '18:00'), false), 600, '']
];
rows.forEach(([l, got, want]) => ck(l, got, want));
ck('  바뀐 날 글', api.payAdjText({ in: '08:41', out: '18:22' }, B, D), '출근 08:41 → 09:00 · 퇴근 18:22 → 18:00');
ck('  안 바뀐 날(지각·조퇴)은 글 없음', api.payAdjText({ in: '09:10', out: '17:30' }, B, D), '');
OT['car1_' + D] = true; OT['st1_' + D] = true;
ck('★ 초과 인정 켬 → 찍은 시각 그대로 08:41 ~ 18:22 = 581', P({ in: '08:41', out: '18:22' }, B, false), 581);
ck('  직원 초과 인정 → 581 − 휴게 60 = 521', P({ in: '08:41', out: '18:22' }, S, true), 521);
ck('  초과 인정 글', api.payAdjText({ in: '08:41', out: '18:22' }, B, D), '초과 인정(찍은 시각 그대로)');
delete OT['car1_' + D]; delete OT['st1_' + D];
ck('★ 자정 넘김 — 기본 22:00 ~ 06:00 · 21:50 ~ 06:20 → 480', P({ in: '21:50', out: '06:20' }, drv('22:00', '06:00'), false), 480);
ck('  자정 넘김 — 22:30 ~ 05:00 → 390(지각·조퇴 실제)', P({ in: '22:30', out: '05:00' }, drv('22:00', '06:00'), false), 390);
ck('  기본 없음 · 자정 넘김 22:00 ~ 02:00 → 240(종전 보정)', P({ in: '22:00', out: '02:00' }, drv(), false), 240);
const Sn = stf();
ck('★ 휴게 경계 — 기본 없음 직원 8h → 420', P({ in: '09:00', out: '17:00' }, Sn, true), 420);
ck('  4h → 210', P({ in: '09:00', out: '13:00' }, Sn, true), 210);
ck('  3h59m → 239(안 뺌)', P({ in: '09:00', out: '12:59' }, Sn, true), 239);
ck('  기본 있음 — 휴게는 **계산된** 시간으로: 08:00 ~ 17:20 · 기본 09~18 → 500 − 60', P({ in: '08:00', out: '17:20' }, S, true), 440);
ck('  휴게 끈 직원은 안 뺀다', P({ in: '08:41', out: '18:22' }, stf('09:00', '18:00', false), true), 540);

console.log(NL + '════ ② 기본 칸이 빈 사람 = 종전 함수와 같은 분 (v349 글로 대조)');
{
  let n = 0, same = 0, bad = '';
  const r = (k) => { let x = (k * 2654435761) >>> 0; return () => { x = (x * 1103515245 + 12345) >>> 0; return x; }; };
  const rnd = r(7);
  for (let i = 0; i < 1000; i++) {
    const t = () => String(rnd() % 24).padStart(2, '0') + ':' + String(rnd() % 60).padStart(2, '0');
    const rec = { in: t(), out: t() };
    const st = stf('', '', rnd() % 3 !== 0);
    const a1 = P(rec, drv(), false), o1 = oldApi.calcWorkMinutes(rec.in, rec.out);
    const a2 = P(rec, st, true), o2 = oldApi.calcStaffWorkMinutes(rec, st);
    n += 2; if (a1 === o1) same++; else bad = bad || JSON.stringify(rec); if (a2 === o2) same++; else bad = bad || JSON.stringify(rec);
  }
  ck('★ 시각 1,000쌍 × 기사·직원 — 종전과 같다', same + '/' + n + (bad ? ' ' + bad : ''), n + '/' + n);
  ck('  퇴근 없음·빈 기록도 같다(null)', [P({}, drv(), false), P({ in: '09:00' }, Sn, true), P(null, drv(), false)].join(',') + '=' + [oldApi.calcWorkMinutes(), oldApi.calcStaffWorkMinutes({ in: '09:00' }, Sn), oldApi.calcWorkMinutes()].join(','), ',,=,,');
  ck('  종전 두 함수는 손대지 않았다', grab(CODE, 'calcWorkMinutes') === grab(OLD.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/^[ \t]*\/\/.*$/gm, blank), 'calcWorkMinutes') && grab(APP, 'calcStaffWorkMinutes') === grab(OLD, 'calcStaffWorkMinutes'), true);
}

console.log(NL + '════ ③ 자리 — 근무분 한 벌 · 수정 나누기');
{
  const callers = (CODE.match(/calcPayMinutes\(/g) || []).length - 1;
  ck('★ `calcPayMinutes` 를 부르는 곳(급여상세·근태 둘·집계 둘·달력·대시보드 둘·PIN 셋)', callers, 11);
  /* 옛 함수를 직접 부르는 곳 — 정의와 한 벌 안쪽만 남아야 한다 */
  const direct = CODE.split(NL).map((l, i) => [i + 1, l]).filter(([, l]) => /calcStaffWorkMinutes\(|calcWorkMinutes\(/.test(l) && !/function calc(Staff)?WorkMinutes\(/.test(l));
  const allowed = direct.filter(([, l]) => /isStaff \? calcStaffWorkMinutes\(rec, person\) : calcWorkMinutes\(rec && rec\.in, rec && rec\.out\)|var m = calcWorkMinutes\(rec && rec\.in, rec && rec\.out\);|var raw = e \? \(e\.outM-e\.inM\) : calcWorkMinutes\(rec && rec\.in, rec && rec\.out\);/.test(l));
  ck('  옛 함수를 바로 부르는 근무분 자리 0(한 벌·휴게 글 안쪽만)', direct.length - allowed.length + ' (남은 ' + direct.map(([n]) => n).join(',') + ')', '0 (남은 ' + allowed.map(([n]) => n).join(',') + ')');
  ck('  급여상세 = calcPayMinutes · 바뀐 날 모음', /var mins=calcPayMinutes\(rec, _pp, ds, !!car\._staff\);/.test(CODE) && /adjList\.push\(mon\+'\/'\+d\+' '\+_adj\)/.test(CODE), true);
  const tw = grab(CODE, 'openAttTimeEdit');
  ck('★ 시각 창 칸 = 출근·퇴근·초과 인정 셋뿐', (tw.match(/<input id="att-t-[a-z]+"/g) || []).join(','), '<input id="att-t-in",<input id="att-t-out",<input id="att-t-ot"');
  ck('  시각 창에 정보 칸 0(이름·전화·PIN·시급·식대·공제·휴게·기본시간)', /st-name|st-phone|st-pin|st-wage|st-meal|st-tax|st-break|st-bin|st-bout/.test(tw), false);
  ck('  연결은 작은 줄 하나(직원 → 등록 창 · 기사 → 차량관리)', /attTimeToInfo\(/.test(tw) && /if\(findStaff\(pid\)\)\{ openStaffEdit\(pid\); return; \}/.test(grab(CODE, 'attTimeToInfo')), true);
  ck('  저장 = 종전 출퇴근 단추와 같은 길(saveDriverAtt) + payOtSet', /saveDriverAtt\(att\);\n  if\(ot!==payOtOk\(pid, ds\)\) payOtSet\(pid, ds, ot\);/.test(grab(CODE, 'saveAttTimeEdit')), true);
  ck('★ 근태 탭 직원 줄 「✏ 시각」 = 시각 창 · 정보 창을 바로 여는 단추 0', /openAttTimeEdit\(\\''\+st\.id\+'\\',driverAttViewDate\)"[^\n]*>✏ 시각</.test(CODE) && !/onclick="openStaffEdit\(\\''\+st\.id/.test(CODE), true);
  ck('  근태 탭 기사 줄에도 「✏ 시각」', /openAttTimeEdit\(\\''\+car\.id\+'\\',driverAttViewDate\)"[^\n]*>✏ 시각</.test(CODE), true);
  ck('  등록 창에 기본 출근·퇴근 두 칸 · 저장', /id="st-bin" type="time"/.test(CODE) && /baseIn: \(\/\^\\d\{2\}:\\d\{2\}\$\/\.test\(g\('st-bin'\)\)/.test(CODE), true);
  ck('  기사 — 차량관리 급여 줄 두 칸(driverPay)', /setCarPay\('\+jsArg\(car\.id\)\+',\\'baseIn\\',this\.value\)/.test(CODE) && /setCarPay\('\+jsArg\(car\.id\)\+',\\'baseOut\\',this\.value\)/.test(CODE), true);
  ck('  덮개 att-time-modal 이 뒤로가기 목록에', /'att-time-modal'\s*\n\s*\];/.test(APP), true);
}

console.log(NL + '════ ④ 저장 칸 · 규칙 · 문답 · 버전');
{
  ck('★ otOk = payrollManual 가지 · 깊이 2(한 날 한 레코드)', /payrollManual: \{ holidays: 2, cars: 3, otOk: 2 \}/.test(APP), true);
  const diff = cp.execSync('git -C ' + COS_ROOT + ' diff --name-only ' + OLD_REF + (THIS ? ' ' + THIS : '') + ' -- api lib firestore.rules storage.rules', { maxBuffer: 1 << 24 }).toString().trim();
  ck('  서버·규칙 0줄', '[' + diff + ']', '[]');
  const qa = (t) => { const i = APP.indexOf("t:'" + t + "'"); return i < 0 ? '' : APP.slice(i, APP.indexOf("'}", i)); };
  ck('★ 문답 「급여상세 내보내기」 3-1·3-2', /3-1\. <b>기본 근무시간<\/b>/.test(qa('급여상세 내보내기')) && /3-2\. 더 일한 날은/.test(qa('급여상세 내보내기')), true);
  ck('  문답 「기사 말고 직원 출퇴근은?」 3-3', /3-3\. <b>출퇴근 시각이 틀렸으면<\/b>/.test(qa('기사 말고 직원 출퇴근은?')), true);
  ck('  문답 수 그대로', (APP.match(/\{role:'(?:admin|driver|all)', keys:\[/g) || []).length, (OLD.match(/\{role:'(?:admin|driver|all)', keys:\[/g) || []).length);
  ck('`APP_VERSION` 350 = version.json', (/const APP_VERSION = (\d+);/.exec(APP) || [])[1] + '=' + JSON.parse(T.srcAt(THIS, 'version.json') || fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version, '350=350');
}

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 앱 소스를 떠서 함수만 돌렸다 — 실서버 0 · 발송 0');
process.exit(fail ? 1 : 0);

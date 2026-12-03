/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드85-B — 하차완료 잊음 막기 (v348 · 사장님 12-04 02:22 「네」 · 학원·공공 하원만)
   보는 것
     ① 판정 한 벌 `dropPendingToday` — 업종 넷 × 경우(타는 · 완료 · 오늘 뺌 · 🚶 · 요일별 차 · 안 다니는 요일 · 연락처 없음)
     ② 「탄다」 = 그날 다니는 요일도 본다 — 앱 `ridesDropToday` ↔ 서버 `DP.ridesDropToday` 맞대기(days 칸 포함) ·
        서버 하원 PIN: 안 다니는 요일에 온 «회원» → 즉시 귀가 알림(고치기 전 85-A 판 = 0건 재현)
     ③ 자리 — A 끝내는 자리 셋(퇴근·하원→픽업·나가기) · B 띠 기준 두 시각 · C 대시보드 · 뒤로가기 목록 · 발송 0(A·B)
     ④ 문답 둘 · 버전
   ★ 가짜 firebase-admin · 가짜 알리고 — 실서비스 Firestore 0 · 진짜 발송 0 */
const crypto = require('crypto');
const fs = require('fs');
const cp = require('child_process');
const E = require('./drvenv.js');
const T = require('./thisref.js');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(60) + String(got).slice(0, 46) + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const THIS = T.thisRef(348);
const OLD_REF = process.env.COS_SRC_OLD_REF || T.thisRef(347) || '087c747';
const APP = LF(T.srcAt(THIS) || fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const blank = (s) => s.replace(/[^\n]/g, ' ');
const CODE = APP.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/^[ \t]*\/\/.*$/gm, blank);
function grab(src, n) {
  const a = src.indexOf('function ' + n + '(');
  if (a < 0) throw new Error(n + ' 를 못 찾음');
  const b = src.indexOf(NL + '}', a);
  return src.slice(a, b + 2);
}
const TODAY = '2026-12-04', TDAY = '목';
function appApi(biz, doneIds) {
  const names = ['byDayUsable', 'byDayOf', 'dayCarOf', 'dropCarOf', 'ridesDropToday', 'dropPendingToday', 'vs'];
  let body = '';
  names.forEach((n) => { body += grab(CODE, n) + NL; });
  const pre = 'var ROLLOVER_SINCE=' + JSON.stringify((/const ROLLOVER_SINCE = '([0-9-]+)'/.exec(APP) || [])[1]) + ';' + NL
    + 'var members=[];' + NL
    + 'function getBizType(){ return ' + JSON.stringify(biz) + '; }' + NL
    + 'function todayStr(){ return ' + JSON.stringify(TODAY) + '; }' + NL
    + 'function todayDay(){ return ' + JSON.stringify(TDAY) + '; }' + NL
    + 'function isDropoffDoneToday(id){ return ' + JSON.stringify(doneIds || []) + '.indexOf(String(id))>=0; }' + NL;
  /* 묶음 쪽 가짜(오늘·업종)는 **뒤에** 둔다 — 같은 이름의 함수 선언은 뒤의 것이 이긴다(앱 글이 todayDay 를 함께 떠 올 수 있다) */
  return new Function('var DAYS=["월","화","수","목","금","토","일"];' + NL + body + NL + pre + NL + 'return { set:function(l){ members=l; }, ' + names.map((n) => n + ':' + n).join(',') + ' };')();
}
const DPSRC = LF(T.srcAt(THIS, 'lib/day-plan.js') || fs.readFileSync(COS_ROOT + '/lib/day-plan.js', 'utf8'));
const DP = new Function(DPSRC.replace(/^export /mg, '') + NL + 'return { ridesDropToday };')();

const D7 = ['월', '화', '수', '목', '금', '토', '일'];
const MEM = [
  { id: 1, name: '타는', carId: 'car1', days: D7, phone: '010-1111-0001' },
  { id: 2, name: '완료', carId: 'car1', days: D7, phone: '010-1111-0002' },
  { id: 3, name: '뺌', carId: 'car1', days: D7, phone: '010-1111-0003', offOn: false, offOnDay: TODAY },
  { id: 4, name: '혼자', carId: 'car1', days: D7, phone: '010-1111-0004', aloneDrop: true },
  { id: 5, name: '목3호', carId: 'car1', days: D7, phone: '010-1111-0005', byDay: { 목: { carIdDrop: 'car3' } } },
  { id: 6, name: '안다님', carId: 'car1', days: ['월', '화'], phone: '010-1111-0006' },
  { id: 7, name: '연락처없음', carId: 'car1', days: D7, phone: '' },
  { id: 8, name: '걸어서', carId: '', days: D7, phone: '010-1111-0008' }
];

(async () => {

console.log('════ ① 판정 한 벌 `dropPendingToday` — 업종 넷');
for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
  const A = appApi(biz, ['2']); A.set(MEM);
  const all = A.dropPendingToday('').map((m) => m.name).join(',');
  const c1 = A.dropPendingToday('car1').map((m) => m.name).join(',');
  const c3 = A.dropPendingToday('car3').map((m) => m.name).join(',');
  if (biz === 'academy' || biz === 'public') {
    ck('★ [' + biz + '] 전체 — 타는·혼자(🚶)·목3호', all, '타는,혼자,목3호');
    ck('  [' + biz + '] 1호차 — 목요일 3호차인 «회원» 은 빠진다', c1, '타는,혼자');
    ck('  [' + biz + '] 3호차 — 그날만 3호차', c3, '목3호');
  } else {
    ck('[' + biz + '] 물류·택배 — 늘 0 (이번 대상 아님)', all + '|' + c1, '|');
  }
}
{
  const A = appApi('academy', []); A.set(MEM);
  ck('  완료 기록이 없으면 「완료」도 잊음에 든다', A.dropPendingToday('car1').map((m) => m.name).join(','), '타는,완료,혼자');
  ck('  오늘 뺀 «회원»·안 다니는 요일·연락처 없음·차 없음은 늘 빠진다',
    ['뺌', '안다님', '연락처없음', '걸어서'].some((n) => A.dropPendingToday('').some((m) => m.name === n)), false);
}

console.log(NL + '════ ② 「탄다」 = 그날 다니는 요일도 본다 — 앱 ↔ 서버');
{
  let n = 0, same = 0;
  for (const biz of ['academy', 'public', 'logistics']) {
    const A = appApi(biz, []);
    for (const m of MEM) for (const day of ['월', '목', '일']) {
      const cell = (m.offOn === false) ? { offOn: false, offOnDay: m.offOnDay } : null;
      const mm = Object.assign({}, m); delete mm.offOn; delete mm.offOnDay;
      const a = A.ridesDropToday(Object.assign({}, mm, cell || {}), day);
      const s = DP.ridesDropToday(mm, day, cell, TODAY, biz);
      n++; if (a === s) same++;
    }
  }
  ck('★ 업종 셋 × «회원» 여덟 × 요일 셋 — 앱 = 서버', same + '/' + n, n + '/' + n);
  ck('  안 다니는 요일(목) → 안 탄다', DP.ridesDropToday(MEM[5], '목', null, TODAY, 'academy'), false);
  ck('  다니는 요일(월) → 탄다', DP.ridesDropToday(MEM[5], '월', null, TODAY, 'academy'), true);
  ck('  `days` 칸이 없는 옛 자료 → 종전대로 탄다', DP.ridesDropToday({ id: 9, carId: 'car1' }, '목', null, TODAY, 'academy'), true);
}
{
  /* 서버 하원 PIN — 안 다니는 요일에 온 «회원» */
  const SECRET = 'SEKRIT-TEST', OWNER = 'OWNER1', ORG = 'academy_owner1';
  const NOW = Date.UTC(2026, 11, 4, 8, 20, 0);   /* KST 2026-12-04 17:20 · 목 */
  const sha = (x) => crypto.createHash('sha256').update(String(x), 'utf8').digest('hex');
  const hashOf = (v) => sha(v + '|' + ORG + '|' + SECRET);
  const st = () => {
    const S = E.makeState({ now: NOW });
    S.docs['users/' + OWNER] = { orgId: ORG, approved: true, withdrawn: false, paidUntil: NOW + 30 * 864e5, plan: 'paid', bizType: 'academy' };
    S.docs['kioskCodes/' + ORG] = { org: ORG, codeHash: hashOf('777777'), updatedAt: 1 };
    S.docs['orgs/' + ORG + '/data/members'] = { value: JSON.stringify([MEM[5], MEM[0]]), updatedAt: 1 };
    S.docs['orgs/' + ORG + '/data/orgDriver'] = { value: JSON.stringify({ name: '가온', bizType: 'academy' }), updatedAt: 1 };
    S.docs['memberPins/' + ORG + '_6'] = { org: ORG, memberId: '6', pinHash: hashOf('1006'), updatedAt: 1 };
    S.docs['memberPins/' + ORG + '_1'] = { org: ORG, memberId: '1', pinHash: hashOf('1001'), updatedAt: 1 };
    S.docs['orgs/' + ORG + '/data/org'] = { value: JSON.stringify({ name: '가온', leaveNotify: true }), updatedAt: 1 };
    S.docs['orgs/' + ORG + '/data/attendanceTime'] = { value: JSON.stringify({ [TODAY]: { 6: '08:10', 1: '08:10' } }), updatedAt: 1 };
    S.tokens = { kioskTok: { uid: 'ksk_' + ORG, kiosk: true, org: ORG } };
    S.env = { FIREBASE_SERVICE_ACCOUNT: '{"project_id":"x"}', OTP_SECRET: SECRET, ALIGO_KEY: 'K', ALIGO_USER_ID: 'U', ALIGO_SENDER_KEY: 'SK', ALIGO_SENDER: '0212345678' };
    S.n = 0;
    S.fetch = async (url) => { S.n++; const at = /alimtalk/.test(String(url)); return { json: async () => (at ? { code: 0 } : { result_code: 1 }) }; };
    return S;
  };
  const run = async (src, pin) => { const S = st(); const r = await E.call(src, S, { action: 'kioskCheckin', pin: pin }, 'kioskTok', '1.2.3.4'); return r.body.leg + '/' + S.n + '/' + (r.body.leaveWhy || ''); };
  ck('★ 안 다니는 요일(목)에 온 «회원» 하원 PIN → 즉시 귀가 알림 1', await run(E.SRC.drv, '1006'), 'out/1/');
  ck('  매일 타는 «회원» 은 그대로 rider(0)', await run(E.SRC.drv, '1001'), 'out/0/rider');
  const oldDP = LF(cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':lib/day-plan.js').toString());
  ck('  고치기 전(85-A ' + String(OLD_REF).slice(0, 7) + ') 판정에는 요일 줄이 없었다(그래서 rider 로 잡혀 0건)', /m\.days\.indexOf/.test(oldDP), false);
  const OD = new Function(oldDP.replace(/^export /mg, '') + NL + 'return { ridesDropToday };')();
  ck('  고치기 전 판정으로는 안 다니는 요일 «회원» 도 「탄다」(재현)', OD.ridesDropToday(MEM[5], '목', null, TODAY, 'academy'), true);
}

console.log(NL + '════ ③ 자리 — A · B · C');
{
  ck('★ A 퇴근 — `driverPunch` 맨 앞에서 묻는다', /if\(which==='checkout' && !_pendOk\)\{ dropPendGate\(driverLockedCarId\(\), function\(\)\{ driverPunch\(which, true\); \}\); return; \}/.test(grab(CODE, 'driverPunch')), true);
  ck('  A 하원 → 픽업 단추 = `driveLegPick()`', /<button onclick="driveLegPick\(\)"/.test(CODE) && !/onclick="if\(driveLeg!=='pickup'\)stopLive/.test(CODE), true);
  ck('  A 머리줄 「나가기」 둘 = `logoutAsk()`', (CODE.match(/class="logout-btn" onclick="logoutAsk\(\)">나가기/g) || []).length + '/' + (CODE.match(/class="logout-btn" onclick="logout\(\)"/g) || []).length, '2/0');
  ck('  A 창 = 오늘·잊은 «회원» 있을 때만', /var list = \(carId && viewingToday\(\)\) \? dropPendingToday\(carId\) : \[\];\n  if\(!list\.length\)\{ endFn\(\); return; \}/.test(grab(CODE, 'dropPendGate')), true);
  ck('  A 「돌아가기」= 닫기 단추(뒤로가기도 이것) · 덮개가 뒤로가기 목록에', /onclick="closeDropPend\(true\)"/.test(grab(CODE, 'dropPendGate')) && /'drop-pend-modal'\s*\n\s*\];/.test(APP), true);
  ck('★ B 띠 기준 = 출발 알림 보낸 때 → 없으면 첫 하차완료', /var base=c\.depart\|\|c\.first;/.test(grab(CODE, 'dropPendBandHtml')) && /DROP_PEND_MIN = 30;/.test(CODE), true);
  ck('  B 출발 알림(하원)을 보내면 시각을 적는다', /if\(leg==='drop' && \(sum\.sent \+ sum\.already\) > 0\) dropWatchMark\(dropPendCar\(\), 'depart'\);/.test(grab(CODE, 'sendDepartNotify')), true);
  ck('  B 하차완료면 첫 시각을 적는다', /dropWatchMark\(dayCarOf\(m, todayDay\(\), 'drop'\), 'first'\);/.test(grab(CODE, 'sendDropoffDone')), true);
  ck('  B 기기 칸 = 업체 꼬리 · 오늘 것만(날 바뀌면 버림)', /'tkd_dropwatch_'\+getFbOrgId\(\)/.test(CODE) && /if\(o && o\.date===t && o\.cars/.test(grab(CODE, 'dropWatchLoad')), true);
  ck('  B 진동 한 번(되는 곳만)', /if\(!c\.buzz\)\{ dropWatchMark\(carId,'buzz'\); try\{ if\(navigator\.vibrate\) navigator\.vibrate\(200\);/.test(grab(CODE, 'dropPendBandHtml')), true);
  ck('★ C 대시보드 맨 위 · 빈 글이면 바이트 그대로', /\$\{_acctBox\}\$\{dropPendDashHtml\(\)\}\n  <div class="stat-grid">/.test(CODE), true);
  ck('  C 「하원 시작」 = 그 차 오늘 하차완료 있음 ‖ 그 «회원» 하원 PIN', /if\(startedCar\[dayCarOf\(m, day, 'drop'\)\]\) return true;\n    var ti=attTimeInfo\(att, t, m\.id\); return !!\(ti && ti\.out\);/.test(grab(CODE, 'dropPendDashHtml')), true);
  ck('  C 대신 하차완료 = 기사와 같은 함수(확인 창 뒤)', /showConfirmModal\(function\(\)\{\n    sendDropoffDone\(m\.id\);/.test(grab(CODE, 'dashDropDone')), true);
  /* A·B 는 발송 0 — 세 함수 안에 보내는 길이 없다 */
  const noSend = ['dropPendGate', 'dropPendBandHtml', 'closeDropPend', 'dropPendGoOn', 'driveLegPick', 'logoutAsk', 'dropPendScroll']
    .every((n) => !/sendMsgApi|sendDropoff|sendKakao|fetch\(/.test(grab(CODE, n)));
  ck('★ A·B 자리에 발송 길 0', noSend, true);
  ck('  기사 화면 새 단추 0 — 띠·창은 단추가 아니다(카드 단추 수는 run85b 가 잰다)', /<button/.test(grab(CODE, 'dropPendBandHtml')), false);
}

console.log(NL + '════ ④ 문답 둘 · 버전');
{
  const qa = (t) => { const i = APP.indexOf("t:'" + t + "'"); return i < 0 ? '' : APP.slice(i, APP.indexOf("'}", i)); };
  ck('★ 「운행 중 완료·알림」 1-2 하차완료 잊음 A·B·C', /1-2\. <b>하차완료를 잊지 않게<\/b>/.test(qa('운행 중 완료·알림')), true);
  ck('★ 「하원(귀가) 알림 켜기·끄기」 2-2 대시보드', /2-2\. <b>둘 다 안 누르면 보호자가 소식을 못 받아요<\/b>/.test(qa('하원(귀가) 알림 켜기·끄기')), true);
  ck('  문답 수 그대로', (APP.match(/\{role:'(?:admin|driver|all)', keys:\[/g) || []).length,
    (LF(T.srcAt(OLD_REF)).match(/\{role:'(?:admin|driver|all)', keys:\[/g) || []).length);
  ck('`APP_VERSION` 348 = version.json', (/const APP_VERSION = (\d+);/.exec(APP) || [])[1] + '=' + JSON.parse(T.srcAt(THIS, 'version.json') || fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version, '348=348');
}

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 가짜 firebase-admin · 가짜 알리고 — 실서비스 Firestore 0 · 진짜 발송 0');
process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

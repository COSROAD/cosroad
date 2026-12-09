/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '../..').replace(/\\/g, '/');
/* 코스로드90-I(v371) 규칙 — 「직접 정한 경유지 순서」(`carState/{차량}.routeOrder`)를 누가 쓸 수 있나 **실제 규칙으로** 잰다.
   ★ 규칙은 한 줄도 안 바꿨다 — 결과를 그대로 적는다:
     기사·도우미 = **자기 차량 문서**에 그 칸을 쓴다(허용) · **남의 차량 문서**는 거부 · 업체 `data/*` 에 따로 두는 길은 거부(그래서 거기 안 뒀다)
     소유자 = 아무 차량 문서 허용 · 만료 업체 소유자 = 읽기만 · 출석 기기·익명 = 거부.
   ★ 기사 쓰기는 **문서 단위**라 그 칸 **하나만**으로 좁혀지지는 않는다(탑승 토글·차계부 등 원래 쓰던 칸과 같은 문서 · 같은 권한) — 보고에 그대로. */
import fs from 'fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';

const lf = (s) => String(s).split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
const RULES = lf(fs.readFileSync('firestore.rules', 'utf8'));
let pass = 0, fail = 0;
const table = {};
async function t(label, want, fn, key) {
  let got;
  try { await (want === 'allow' ? assertSucceeds(fn()) : assertFails(fn())); got = want; }
  catch (e) { got = (want === 'allow' ? 'deny' : 'allow'); }
  if (key) table[key] = got;
  if (got === want) { pass++; console.log('  ✔ ' + (want === 'allow' ? '허용' : '거부') + '  ' + label); }
  else { fail++; console.log('  ✘ ' + (want === 'allow' ? '허용기대→거부' : '거부기대→허용') + '  ' + label); }
}
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔ ' : '✘ ') + label + '   ' + got + (ok ? '' : '   (기대 ' + want + ')')); };

const ORG = 'cosroad_acme', OWNER = 'cosroad_acme', EXP = 'cosroad_exp';
const DRV = 'drv_cosroad_acme_car1', HLP = 'hlp_cosroad_acme_st1', KSK = 'ksk_cosroad_acme';
const now = Date.now(), DAY = 86400000;
const CS = (ro) => ({ value: JSON.stringify({ ride: {}, rideOff: {}, carlog: { records: [], plans: {} }, delivDone: {}, dropDone: {}, att: {}, routeOrder: ro || {} }), updatedAt: now });

const env = await initializeTestEnvironment({ projectId: 'cos-90i', firestore: { host: '127.0.0.1', port: 8988, rules: RULES } });
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await setDoc(doc(db, 'users', OWNER), { orgId: ORG, bizType: 'academy', approved: true, withdrawn: false, paidUntil: now + 30 * DAY, plan: 'paid' });
  await setDoc(doc(db, 'users', EXP), { orgId: EXP, bizType: 'academy', approved: true, withdrawn: false, paidUntil: now - DAY, plan: 'paid' });
  await setDoc(doc(db, 'users', DRV), { role: 'driver', driverOrg: ORG, ownerUid: OWNER, carId: 'car1' });
  await setDoc(doc(db, 'users', HLP), { role: 'helper', driverOrg: ORG, ownerUid: OWNER, staffId: 'st1' });
  await setDoc(doc(db, 'orgs', ORG, 'drivers', DRV), { carId: 'car1', ownerUid: OWNER, createdAt: now });
  await setDoc(doc(db, 'orgs', ORG, 'drivers', HLP), { role: 'helper', staffId: 'st1', carId: 'car1', ownerUid: OWNER });
  await setDoc(doc(db, 'orgs', ORG, 'carState', 'car1'), CS());
  await setDoc(doc(db, 'orgs', ORG, 'carState', 'car2'), CS());
  await setDoc(doc(db, 'orgs', EXP, 'carState', 'car1'), CS({ 'c1|화|pickup': ['1'] }));
});
const as = (uid, claims) => env.authenticatedContext(uid, claims || {}).firestore();
const ro = { 'c1|화|pickup': ['3', '1', '2'] };

console.log('════ ① 자기 차량 문서의 routeOrder — 기사·도우미·소유자');
await t('기사 → 자기 차량(car1) 문서에 순서 저장', 'allow', () => setDoc(doc(as(DRV, { driver: true, org: ORG, carId: 'car1' }), 'orgs', ORG, 'carState', 'car1'), CS(ro)), 'drv.own');
await t('도우미(car1 배정) → car1 문서에 순서 저장', 'allow', () => setDoc(doc(as(HLP, { helper: true, org: ORG, staffId: 'st1' }), 'orgs', ORG, 'carState', 'car1'), CS(ro)), 'hlp.own');
await t('소유자 → car2 문서에 순서 저장', 'allow', () => setDoc(doc(as(OWNER), 'orgs', ORG, 'carState', 'car2'), CS(ro)), 'owner.car2');
await t('기사 → 자기 차량 문서 읽기(관리자가 정한 순서 보기)', 'allow', () => getDoc(doc(as(DRV, { driver: true, org: ORG, carId: 'car1' }), 'orgs', ORG, 'carState', 'car1')), 'drv.read');

console.log('\n② 막혀야 할 길');
await t('기사 → 남의 차량(car2) 문서', 'deny', () => setDoc(doc(as(DRV, { driver: true, org: ORG, carId: 'car1' }), 'orgs', ORG, 'carState', 'car2'), CS(ro)), 'drv.other');
await t('기사 → 업체 data/routeOrder (업체 문서에 두는 길)', 'deny', () => setDoc(doc(as(DRV, { driver: true, org: ORG, carId: 'car1' }), 'orgs', ORG, 'data', 'routeOrder'), { value: '{}' }), 'drv.data');
await t('출석 기기 → car1 문서', 'deny', () => setDoc(doc(as(KSK, { kiosk: true, org: ORG }), 'orgs', ORG, 'carState', 'car1'), CS(ro)), 'kiosk');
await t('익명 → car1 문서', 'deny', () => setDoc(doc(env.unauthenticatedContext().firestore(), 'orgs', ORG, 'carState', 'car1'), CS(ro)), 'anon');
await t('남의 업체 소유자 → car1 문서', 'deny', () => setDoc(doc(as(EXP), 'orgs', ORG, 'carState', 'car1'), CS(ro)), 'other.org');
await t('만료 업체 소유자 → 자기 차량 문서 쓰기', 'deny', () => updateDoc(doc(as(EXP), 'orgs', EXP, 'carState', 'car1'), { value: '{}' }), 'exp.write');
await t('만료 업체 소유자 → 자기 차량 문서 읽기(읽기만)', 'allow', () => getDoc(doc(as(EXP), 'orgs', EXP, 'carState', 'car1')), 'exp.read');

console.log('\n③ 규칙 그대로');
ck('규칙에 routeOrder 글자 0(새 칸이 규칙을 안 건드림)', (RULES.match(/routeOrder/g) || []).length, 0);
ck('(대조) carState 규칙은 있다', (RULES.match(/match \/orgs\/\{orgId\}\/carState\/\{carId\}/g) || []).length, 1);

fs.writeFileSync('t90i_table.json', JSON.stringify(table, null, 1));
console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass + '건' : '✔ ' + pass + '/' + pass + ' 전부 통과') + '  (표: t90i_table.json)');
await env.cleanup();
process.exit(fail ? 1 : 0);

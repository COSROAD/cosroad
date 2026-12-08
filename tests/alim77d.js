/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드77-D — 알림톡: 템플릿 8종 글자 · 출발 알림 일괄 발송 · 두 번 구멍 · 출석·하차 새 코드 · 완료 시각
   ① 글자 — 부록 원문(`tests/fixtures/tpl77d.md` = 드라이브 「코스로드77-D_부록_템플릿원문.md」 바이트 그대로)과
      서버 본문 7 + 앱 하차 UO_4686(77-D2 확정 · 하차 장소 줄 있음) + 앱·서버 출석 UO_4685 를 **바이트로** 맞댄다(변수는 부록 예시 값)
   ② 단추 — 단추 없음 승인(UO_4685·UO_4686·UN_7423·UN_7424)은 늘 없음 · 위치 판은 「실시간 위치 보기」 track 주소
   ③ 일괄 발송(`send-alimtalk mode:'depart'`) — 업종 넷 × 단계 × (처음 · 두 번째 = 이미 받음 · 번호 없음 ·
      다른 차 = 건너뜀) · ★ 77-D2: 위치 꺼짐 = live_off 거절(발송 0) · 켜짐(흉내) = 위치 판 · 토큰 실패(동의 없음) → 위치 없는 판 + 까닭
   ④ 두 번 구멍 — 하원 일괄 뒤 하원 PIN 귀가 = 0 (고치기 전 626e413 재현 = 1)
   ⑤ 출석 기기 = UO_4685 단추 없음 · 앱·서버·허용 목록 같은 코드 · 옛 코드 쓰는 곳 0
   ⑥ 완료 시각 — view `doneAt` = `dropAt`/`delivAt` · 옛 자료(시각 없음) 빈 값
   ⑦ 깃발 둘 꺼짐 그대로
   ★ 가짜 Firestore·가짜 알리고 — 실서비스 Firestore 0 · 진짜 발송 0 · 키 값 0. */
const fs = require('fs');
const cp = require('child_process');
const vm = require('vm');
const path = require('path');
const { pathToFileURL } = require('url');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 50)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).replace(/\r\n/g, '\n');
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));

(async () => {
  process.env.ALIGO_KEY = 'K';
  const AT = await import(pathToFileURL(COS_ROOT + '/lib/alimtalk-core.js').href);
  /* send-guard 는 firebase-admin 을 맨 위에서 부르므로 글로 읽는다(허용 목록 한 줄) */
  const GSRC = LF(fs.readFileSync(COS_ROOT + '/lib/send-guard.js', 'utf8'));
  const SGM = { TPL_ALLOWED: JSON.parse(((/^export const TPL_ALLOWED = (\[[^\]]*\]);$/m.exec(GSRC) || [])[1] || '[]').replace(/'/g, '"')) };

  /* ═══ ① 글자 ═══ */
  console.log(NL + '════ ① 템플릿 글자 = 부록 원문(바이트)');
  const fx = LF(fs.readFileSync(COS_ROOT + '/tests/fixtures/tpl77d.md', 'utf8'));
  const blocks = [];
  const re = /## (.+?)\n(?:[^`]*?)```\n([\s\S]*?)\n```/g;
  let m;
  while ((m = re.exec(fx))) blocks.push({ title: m[1], body: m[2] });
  ck('부록 코드 블록 9개(원본 1 넷 · 원본 2 셋 · 원본 3 둘)', blocks.length, 9);
  const V = { '#{업체명}': '코스로드학원', '#{이름}': '홍길동', '#{시각}': '15:05', '#{픽업장소}': '행복아파트 정문',
    '#{하차장소}': 'OO피아노학원', '#{거래처명}': '행복마트', '#{받는분}': '홍길동', '#{택배사}': 'CJ대한통운', '#{운송장번호}': '123456789012' };
  const fill = (t) => Object.keys(V).reduce((s, k) => s.split(k).join(V[k]), t);
  /* 앱 함수 — 소스에서 떠서 돌린다 */
  const grab = (name) => { const a = APP.indexOf('function ' + name + '('); const b = APP.indexOf('\n}\n', a); return APP.slice(a, b + 2); };
  /* ★ 77-D2: UO_4686 꼴 확정(하차 장소 줄 있음) — 꼴 고르기 칸을 지웠다 */
  const appRun = () => {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(grab('buildDropoffMessage') + grab('buildAlimtalkMessage'), ctx);
    return ctx;
  };
  const place = appRun();
  const cases = [
    ['UO_4332 학원 귀가(위치)', 0, AT.buildLiveMessage('academy', 'drop', '코스로드학원', '홍길동', '15:05')],
    ['UO_4333 공공 귀가(위치)', 1, AT.buildLiveMessage('public', 'drop', '코스로드학원', '홍길동', '15:05')],
    ['UO_4334 물류 납품 출발(위치)', 2, AT.buildLiveMessage('logistics', 'depart', '코스로드학원', '행복마트', '15:05')],
    ['UO_4335 택배 배송 출발(위치)', 3, AT.buildLiveMessage('delivery', 'depart', '', '홍길동', '15:05', '', '123456789012', '04')],
    ['UO_4687 학원 등원 픽업(위치)', 4, AT.buildLiveMessage('academy', 'pick', '코스로드학원', '홍길동', '15:05', '행복아파트 정문')],
    ['UO_4688 공공 등원 픽업(위치)', 5, AT.buildLiveMessage('public', 'pick', '코스로드학원', '홍길동', '15:05', '행복아파트 정문')],
    ['UO_4686 학원 하차 — 하차 장소 있음(앱)', 6, vm.runInContext('buildDropoffMessage("academy","코스로드학원","홍길동","15:05","OO피아노학원")', place)],
    ['UO_4685 학원 출석(서버)', 7, AT.buildAlimtalkMessage('academy', '코스로드학원', '홍길동', '15:05')],
    ['UO_4685 학원 출석(앱)', 7, vm.runInContext('buildAlimtalkMessage("academy","코스로드학원","홍길동","15:05")', place)]
  ];
  for (const [nm, i, got] of cases) {
    const want = fill(blocks[i].body);
    ck('★ ' + nm + ' — 바이트 같음', got === want ? 'SAME ' + Buffer.byteLength(got) + 'B' : 'DIFF', 'SAME ' + Buffer.byteLength(want) + 'B');
  }
  ck('★ 77-D2 UO_4686 확정 — 「하차 장소 없음」 꼴과 다르다(그 길 0)', vm.runInContext('buildDropoffMessage("academy","코스로드학원","홍길동","15:05","OO피아노학원")', place) === fill(blocks[8].body), false);
  ck('★ 77-D2 꼴 고르기 칸(UO_4686_FORM)·plain 갈래 지움', /UO_4686_FORM|'plain'/.test(APP), false);
  ck('공공 하차(UJ_4932)는 종전 그대로(하차 장소 줄 0)', /하차 장소/.test(vm.runInContext('buildDropoffMessage("public","A","B","15:05","X")', place)), false);

  /* ═══ ② 단추 ═══ */
  console.log(NL + '════ ② 단추');
  process.env.ALIGO_USER_ID = 'U'; process.env.ALIGO_SENDER_KEY = 'S'; process.env.ALIGO_SENDER = '0212345678';
  const btnOf = (o) => { const f = AT.alimtalkForm(Object.assign({ receiver: '01011112222', name: 'x', message: 'm' }, o)); return f.get('button_1') || ''; };
  for (const t of ['UO_4685', 'UO_4686', 'UN_7423', 'UN_7424']) ck(t + ' (학원 업종이어도) 단추 없음', btnOf({ tplCode: t, biz: 'academy' }), '');
  ck('옛 UI_7310(학원)은 종전대로 패밀리 링크 단추', /패밀리 링크 열기/.test(btnOf({ tplCode: 'UI_7310', biz: 'academy' })), true);
  const lb = JSON.parse(btnOf({ tplCode: 'UO_4687', biz: 'academy', button: AT.liveButton('a1B2c3D4e5F6g7H8i9J0kL') }));
  ck('위치 판 단추 = 「실시간 위치 보기」 · WL · 모바일=PC=track 주소',
    lb.button.length + '/' + lb.button[0].name + '/' + lb.button[0].linkType + '/' + (lb.button[0].linkMo === lb.button[0].linkPc) + '/' + lb.button[0].linkMo,
    '1/실시간 위치 보기/WL/true/https://cosroad.com/track?t=a1B2c3D4e5F6g7H8i9J0kL');
  ck('택배 출석·완료(UI_7257)는 배송조회 단추 그대로', /배송조회/.test(btnOf({ tplCode: 'UI_7257', biz: 'delivery', courier: '04', invoice: '1' })), true);

  /* ═══ ③ 일괄 발송 ═══ */
  console.log(NL + '════ ③ 출발 알림 일괄 발송 (send-alimtalk mode:depart)');
  const SE = require('./sendenv.js');
  const NOW = Date.UTC(2026, 11, 2, 6, 0, 0);            /* KST 2026-12-02 15:00 · 수 */
  const KD = '2026-12-02', DAYMS = 86400000;
  const D7 = ['월', '화', '수', '목', '금', '토', '일'];
  function seedS(biz, over) {
    const o = over || {};
    const ORG = biz + '_acme';
    const S = SE.makeState({ now: NOW });
    /* ★ 77-D2: 위치 꺼짐이면 일괄 발송 자체를 거절하므로, 발송 흐름은 「켜짐(흉내) + 동의 없음」으로 잰다 */
    S.liveOn = (o.liveOn !== false);
    S.atReply = o.atReply || { code: 0, message: '성공', info: {} };
    S.smsReply = o.smsReply || { result_code: 1, message: 'success', success_cnt: 1 };
    const MEM = [
      { id: 1, name: '가하은', carId: 'car1', days: D7, phone: '010-1111-0001', location: '행복아파트 정문', lat: 37.45, lon: 126.7, invoice: '123', courier: '04' },
      { id: 2, name: '나도윤', carId: 'car1', days: D7, phone: '', location: '인천 2', lat: 37.46, lon: 126.71 },
      { id: 3, name: '다가을', carId: 'car2', days: D7, phone: '010-1111-0003', location: '인천 3', lat: 37.47, lon: 126.72 }
    ];
    S.docs['users/OWNER'] = { orgId: ORG, bizType: biz, approved: true, withdrawn: false, paidUntil: NOW + 30 * DAYMS, plan: 'paid' };
    S.docs['users/drv_' + ORG + '_car1'] = { role: 'driver', driverOrg: ORG, ownerUid: 'OWNER', carId: 'car1' };
    S.docs['orgs/' + ORG + '/drivers/drv_' + ORG + '_car1'] = Object.assign({ carId: 'car1', ownerUid: 'OWNER' }, o.consent ? { liveConsentAt: NOW } : {});
    S.docs['orgs/' + ORG + '/data/members'] = { value: JSON.stringify(MEM) };
    S.docs['orgs/' + ORG + '/data/cars'] = { value: JSON.stringify([{ id: 'car1', name: '1호차', phone: '010-9999-0000' }, { id: 'car2', name: '2호차' }]) };
    S.docs['orgs/' + ORG + '/data/orgDriver'] = { value: JSON.stringify({ name: '가온', bizType: biz, tel: '032-111-2222' }) };
    S.tokens = { drv: { uid: 'drv_' + ORG + '_car1', driver: true, org: ORG, carId: 'car1', firebase: { sign_in_provider: 'custom' } } };
    S.ORG = ORG;
    return S;
  }
  const isAt = (x) => /alimtalk/.test(x.url);
  const dep = (S, leg, ids) => SE.call(SE.SRC.alim, S, { mode: 'depart', org: S.ORG, leg: leg, ids: ids || ['1', '2', '3'] }, 'drv');
  /* ★★ 77-D2: 위치 꺼짐(LIVE_ON=false · 실제 깃발) → live_off · 발송 0 · 표시 0 · 빈도 기록 0 */
  for (const [biz, leg] of [['academy', 'pick'], ['academy', 'drop'], ['public', 'pick'], ['public', 'drop'], ['logistics', 'depart'], ['delivery', 'depart']]) {
    const S = seedS(biz, { liveOn: false });
    const before = JSON.stringify(Object.keys(S.docs).sort());
    const r = await dep(S, leg);
    const after = JSON.stringify(Object.keys(S.docs).sort());
    /* ★ 85-A(사장님 12-03): **하원(drop) 단계는 위치 꺼짐에도 받는다**(위치 없는 귀가 알림톡) — 그 둘은 아래 85-A 묶음이 잰다 */
    if (leg === 'drop') { ck('★ [' + biz + ' · drop] 위치 꺼짐 → 85-A 부터 받는다(200)', r.code, 200); continue; }
    ck('★ [' + biz + ' · ' + leg + '] 위치 꺼짐 → 403 live_off · 발송 0 · 새 문서 0',
      r.code + '/' + r.body.code + '/' + S.aligo.length + '/' + (before === after), '403/live_off/0/true');
  }
  /* ★ 77-G: 기관 목록 — 본문 기관으로 맨 앞에서 끊고(읽기 0), 확인된 기관으로 한 번 더 본다 */
  ck('  서버 맨 앞에서 끊는다(로그인 확인보다 앞)', /async function departBulk[^{]*\{[\s\S]{0,1800}?if \(!LV\.liveOnFor\(String\(b\.org[\s\S]{0,300}?whoIsCalling/.test(LF(fs.readFileSync(COS_ROOT + '/api/send-alimtalk.js', 'utf8'))), true);
  const flow = [];
  for (const [biz, leg] of [['academy', 'pick'], ['academy', 'drop'], ['public', 'pick'], ['public', 'drop'], ['logistics', 'depart'], ['delivery', 'depart']]) {
    const S = seedS(biz);
    const r1 = await dep(S, leg);
    const n1 = S.aligo.length, at1 = S.aligo.filter(isAt), sms1 = S.aligo.filter((x) => !isAt(x));
    const tpl1 = at1.map((x) => x.form.get('tpl_code')).join(',');
    const r2 = await dep(S, leg);
    const n2 = S.aligo.length - n1;
    const wantTpl = (leg === 'drop') ? (biz === 'public' ? 'UN_7424' : 'UN_7423') : '';
    const okFirst = r1.code === 200 && r1.body.sent === 1 && r1.body.nophone === 1 && r1.body.skipped === 1 && r1.body.live === 0 && r1.body.why === 'consent';
    const okWay = (leg === 'drop') ? (tpl1 === wantTpl && sms1.length === 0 && at1[0].form.get('button_1') === null)
                                   : (at1.length === 0 && sms1.length === 1);
    const okSecond = r2.body.already === 1 && r2.body.sent === 0 && n2 === 0;
    flow.push([biz, leg, (leg === 'drop' ? '알림톡 ' + tpl1 : '문자'), JSON.stringify({ s: r1.body.sent, np: r1.body.nophone, sk: r1.body.skipped }), '두 번째 이미 ' + r2.body.already]);
    ck('[' + biz + ' · ' + leg + '] (켜짐·동의 없음) 처음 보냄 1 · 번호 없음 1 · 다른 차 1', okFirst, true);
    ck('  위치 없는 판 — ' + (leg === 'drop' ? '귀가 알림톡 ' + wantTpl + '(단추 없음)' : '문자'), okWay, true);
    ck('  같은 날 두 번째 → 이미 받음 1 · 발송 0', okSecond, true);
    const sms = sms1[0] && sms1[0].form.get('msg');
    /* EUC-KR 에 **안 실리는** 그림 글자만 센다(CLAUDE.md v311 표) — ♥·☎·━·· 는 실린다 */
    if (sms) ck('  문자 본문에 그림 글자 0(EUC-KR)', /[\u{1F000}-\u{1FFFF}⏰-⏿✅✔✨]/u.test(sms), false);
  }
  {
    /* 위치 켜짐(흉내) + 기사 동의 → 위치 판 · 단추 track 주소 */
    const S = seedS('academy', { liveOn: true, consent: true });
    const r = await dep(S, 'pick', ['1']);
    const a = S.aligo.filter(isAt)[0];
    const btn = a ? JSON.parse(a.form.get('button_1')) : null;
    ck('★ 위치 켜짐(흉내)·동의 → 위치 판 UO_4687 · 단추 track?t=토큰', r.body.live + '/' + (a && a.form.get('tpl_code')) + '/' + /^https:\/\/cosroad\.com\/track\?t=[A-Za-z0-9_-]{22}$/.test(btn && btn.button[0].linkMo), '1/UO_4687/true');
    ck('  본문에 픽업 장소(그날 픽업 · dayPlace)', /📍 픽업 장소: 행복아파트 정문/.test(a.form.get('message_1')), true);
    const S2 = seedS('public', { liveOn: true, consent: false });
    const r2 = await dep(S2, 'drop', ['1']);
    ck('★ 위치 켜짐·동의 없음 → 위치 없는 판 UN_7424 + 까닭 consent', r2.body.live + '/' + S2.aligo.filter(isAt).map((x) => x.form.get('tpl_code')).join(',') + '/' + r2.body.why, '0/UN_7424/consent');
    const S3 = seedS('academy', { atReply: { code: -99, message: '거절' } });
    const r3 = await dep(S3, 'drop', ['1']);
    ck('귀가 알림톡이 거절되면 → 문자로 떨어진다(보냄 1)', r3.body.sent + '/' + S3.aligo.filter((x) => !isAt(x)).length, '1/1');
    const S4 = seedS('academy', { atReply: { code: -99 }, smsReply: { result_code: -101 } });
    const r4 = await dep(S4, 'drop', ['1']);
    ck('둘 다 실패 → 실패 1 · 하루 한 번 표시 안 찍음', r4.body.failed + '/' + !!S4.docs['leaveSent/' + S4.ORG], '1/false');
    const S5 = seedS('academy');
    const r5 = await dep(S5, 'pick', Array.from({ length: 51 }, (_, i) => String(i)));
    ck('한 번에 50명 넘으면 400', r5.code, 400);
    const r6 = await SE.call(SE.SRC.alim, S5, { mode: 'depart', org: S5.ORG, leg: 'depart', ids: ['1'] }, 'drv');
    ck('학원에 물류 다리(depart) → 400', r6.code, 400);
    ck('★ 응답에 번호·이름 0', /010-|가하은|나도윤/.test(JSON.stringify(r6.body) + JSON.stringify((await dep(seedS('academy'), 'pick')).body)), false);
  }

  /* ═══ ④ 두 번 구멍 ═══ */
  console.log(NL + '════ ④ 두 번 구멍 — 하원 일괄 뒤 하원 PIN 귀가');
  {
    const E = require('./drvenv.js');
    const crypto = require('crypto');
    const SECRET = 'SEKRIT-TEST', ORG = 'academy_owner1', OWNER = 'OWNER1', KCODE = '777777';
    const T0 = Date.UTC(2026, 9, 31, 11, 20, 0), KDATE = '2026-10-31';
    const sha = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
    const hashOf = (v) => sha(v + '|' + ORG + '|' + SECRET);
    const st = (marked) => {
      const S = E.makeState({ now: T0 });
      S.docs['users/' + OWNER] = { orgId: ORG, approved: true, withdrawn: false, paidUntil: T0 + 30 * DAYMS, plan: 'paid' };
      S.docs['kioskCodes/' + ORG] = { org: ORG, codeHash: hashOf(KCODE), updatedAt: 1 };
      S.docs['orgs/' + ORG + '/data/members'] = { value: JSON.stringify([{ id: 1, name: '가하은', carId: 'car1', phone: '010-1111-1111' }]), updatedAt: 1 };
      S.docs['orgs/' + ORG + '/data/orgDriver'] = { value: JSON.stringify({ name: '가온학원', bizType: 'academy' }), updatedAt: 1 };
      S.docs['memberPins/' + ORG + '_1'] = { org: ORG, memberId: '1', pinHash: hashOf('1111'), updatedAt: 1 };
      S.docs['orgs/' + ORG + '/data/org'] = { value: JSON.stringify({ name: '가온학원', leaveNotify: true }), updatedAt: 1 };
      S.docs['orgs/' + ORG + '/data/attendanceTime'] = { value: JSON.stringify({ [KDATE]: { 1: '08:10' } }), updatedAt: 1 };
      if (marked) S.docs['leaveSent/' + ORG] = { day: KDATE, ids: { '1': true }, updatedAt: 1 };
      /* ★ 85-A: 차량 타는 «회원» 은 PIN 때 안 보낸다 — 이 장면은 「PIN 때 보내는」 길이라 오늘 하원을 뺀 «회원» 으로 둔다 */
      S.docs['orgs/' + ORG + '/carState/car1'] = { value: JSON.stringify({ rideOff: { 1: { offOn: false, offOnDay: KDATE } } }), updatedAt: 1 };
      S.tokens = { kioskTok: { uid: 'ksk_' + ORG, kiosk: true, org: ORG } };
      S.env = { FIREBASE_SERVICE_ACCOUNT: '{"project_id":"x"}', OTP_SECRET: SECRET, ALIGO_KEY: 'K', ALIGO_USER_ID: 'U', ALIGO_SENDER_KEY: 'SK', ALIGO_SENDER: '0212345678' };
      S.n = 0;
      S.fetch = async (url) => { S.n++; const at = /alimtalk/.test(String(url)); return { json: async () => (at ? { code: 0 } : { result_code: 1 }) }; };
      return S;
    };
    const out = async (src, marked) => { const S = st(marked); const r = await E.call(src, S, { action: 'kioskCheckin', pin: '1111' }, 'kioskTok', '1.2.3.4'); return r.body.leg + '/' + S.n; };
    const oldDrv = cp.execSync('git -C ' + COS_ROOT + ' show 626e413:api/driver-auth.js', { maxBuffer: 1 << 26 }).toString();
    ck('[전] 626e413 — 일괄로 귀가가 나간 뒤 하원 PIN → 또 보냄(재현)', await out(oldDrv, true), 'out/1');
    ck('★ [후] 같은 장면 → 보냄 0', await out(E.SRC.drv, true), 'out/0');
    ck('  (대조) 표시가 없으면 종전대로 보냄 1', await out(E.SRC.drv, false), 'out/1');
  }

  /* ═══ ⑤ 출석 새 코드 · 옛 코드 쓰는 곳 0 ═══ */
  console.log(NL + '════ ⑤ 출석·하차 새 코드');
  const appCodes = (name) => { const mm = APP.match(new RegExp('var ' + name + ' = \\{([^}]*)\\}')); return mm ? mm[1].replace(/\s+/g, ' ') : ''; };
  ck('앱 출석 학원 = UO_4685 = 서버 TPL_BY_BIZ', (/academy: *'(\w+)'/.exec(appCodes('BIZ_TEMPLATE_CODES')) || [])[1] + '=' + AT.TPL_BY_BIZ.academy, 'UO_4685=UO_4685');
  ck('앱 하차 학원 = UO_4686', (/academy:'(\w+)'/.exec(appCodes('BIZ_DROPOFF_TEMPLATE_CODES')) || [])[1], 'UO_4686');
  ck('앱이 보내는 코드 전부 TPL_ALLOWED 안', ['UO_4685', 'UI_7550', 'UI_7542', 'UI_7257', 'UO_4686', 'UJ_4932'].every((c) => SGM.TPL_ALLOWED.indexOf(c) >= 0), true);
  ck('★ 옛 UI_7310·UJ_4933 — 앱 코드 표에서 쓰는 곳 0', /UI_7310|UJ_4933/.test(appCodes('BIZ_TEMPLATE_CODES') + appCodes('BIZ_DROPOFF_TEMPLATE_CODES')), false);
  ck('  옛 코드는 서버 허용 목록에서도 뺐다(90-D · 12-02 뒤 새 코드로 문제없이 나감)', SGM.TPL_ALLOWED.indexOf('UI_7310') < 0 && SGM.TPL_ALLOWED.indexOf('UJ_4933') < 0, true);
  ck('위치 판·귀가 코드는 앱이 보내는 목록에 0(서버만 보낸다)', /UO_43|UO_468[78]|UN_74/.test(appCodes('BIZ_TEMPLATE_CODES') + appCodes('BIZ_DROPOFF_TEMPLATE_CODES') + SGM.TPL_ALLOWED.join(',')), false);

  /* ═══ ⑥ 완료 시각 ═══ */
  console.log(NL + '════ ⑥ 완료 시각 doneAt');
  {
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'alim77d-'));
    const U = (p) => pathToFileURL(COS_ROOT + '/' + p).href;
    const core = LF(fs.readFileSync(COS_ROOT + '/lib/live-core.js', 'utf8')).replace('export const LIVE_ON = false;', 'export const LIVE_ON = true;').replace("export const LIVE_ORGS = ['_test'];", "export const LIVE_ORGS = ['*'];")   /* ★ 77-G: 기관 목록 — 켠 판 = 전체 */
      .replace("from './period.js'", "from '" + U('lib/period.js') + "'").replace("from './day-plan.js'", "from '" + U('lib/day-plan.js') + "'");
    fs.writeFileSync(path.join(tmp, 'core.mjs'), core);
    const LVc = await import(pathToFileURL(path.join(tmp, 'core.mjs')).href);
    const T = Date.UTC(2026, 11, 2, 7, 0, 0), D = '2026-12-02';
    const docs = {};
    const ref = (p) => ({ get: async () => ({ exists: p in docs, data: () => docs[p] }), collection: (c) => ({ doc: (id) => ref(p + '/' + c + '/' + id) }) });
    const A = { db: { collection: (c) => ({ doc: (id) => ref(c + '/' + id) }) } };
    const TOK = 'a1B2c3D4e5F6g7H8i9J0kL';
    docs['liveView/' + TOK] = { org: 'o', memberId: '1', carId: 'car1', leg: 'drop', day: D, name: '가', place: null, orgName: '', carName: '', expiresAt: T + 3600000, closed: '', biz: 'academy' };
    docs['orgs/o/carState/car1'] = { value: JSON.stringify({ dropDone: { 1: D }, dropAt: { 1: '15:44' } }) };
    let v = await LVc.viewOf(A, TOK, T);
    ck('하차 완료 + 시각 → done · doneAt 15:44', v.state + '/' + v.doneAt, 'done/15:44');
    docs['orgs/o/carState/car1'] = { value: JSON.stringify({ dropDone: { 1: D } }) };
    v = await LVc.viewOf(A, TOK, T);
    ck('옛 자료(시각 없음) → doneAt 빈 값', v.state + '/' + JSON.stringify(v.doneAt), 'done/""');
    docs['liveView/' + TOK].leg = 'depart';
    docs['orgs/o/carState/car1'] = { value: JSON.stringify({ delivDone: { 1: D }, delivAt: { 1: '09:30' } }) };
    v = await LVc.viewOf(A, TOK, T);
    ck('납품·배송 완료 + 시각 → doneAt 09:30', v.state + '/' + v.doneAt, 'done/09:30');
    docs['orgs/o/carState/car1'] = { value: JSON.stringify({ delivDone: { 1: D }, delivAt: { 1: '<b>x' } }) };
    v = await LVc.viewOf(A, TOK, T);
    ck('HH:MM 꼴이 아니면 버린다', JSON.stringify(v.doneAt), '""');
    ck('앱 — 하차·납품 완료가 시각 칸에 적는다', /function markDropoffDone[\s\S]{0,400}dropoffAtKey\(\)/.test(APP) && /localStorage\.setItem\(deliveryAtKey\(\)/.test(APP), true);
    ck('앱 — carState 칸에 delivAt·dropAt', /var CAR_STATE_PARTS = \[[^\]]*'delivAt','dropAt'\]/.test(APP), true);
  }

  /* ═══ ⑦ 깃발 ═══ */
  console.log(NL + '════ ⑦ 깃발');
  const LVo = await import(pathToFileURL(COS_ROOT + '/lib/live-core.js').href);
  /* ★ 77-G: 깃발이 기관 목록 — 저장소 판 1단계 `['_test']` (서버·앱 같은 값) */
  ck('서버 LIVE_ORGS = ["_test"]', JSON.stringify(LVo.LIVE_ORGS), '["_test"]');
  ck('앱 LIVE_APP_ORGS = [\'_test\']', /^var LIVE_APP_ORGS = \['_test'\];$/m.test(APP), true);
  ck('api/ 12개', fs.readdirSync(COS_ROOT + '/api').filter((f) => /\.js$/.test(f) && f !== 'weather.js' && f !== 'client-log.js').length, 12); /* 90-B(v363)가 더한 오류 모으기 창구도 뺀다 — 그 회차 묶음(clog90b)이 14를 잰다 */ /* 86-C(v352)가 더한 날씨 창구는 뺀다 — 그 회차 묶음(weather86c)이 13을 잰다 */

  console.log(NL + '■ 발송 흐름 표(위치 켜짐 흉내 · 동의 없음 = 위치 없는 판)');
  flow.forEach((r) => console.log('  ' + r.join(' | ')));
  console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
  console.log('※ 가짜 Firestore·가짜 알리고 — 실서비스 Firestore 0 · 진짜 발송 0 · 키 값 0');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

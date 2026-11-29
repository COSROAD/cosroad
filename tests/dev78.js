/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드78-A2 — 기기 번호 **저장 확인** + 진단 4자리 + 「다른 기기」 문구 (v322)
   보는 것
     ⓞ **대조 시험** — 고치기 전(v321) 글은 저장이 조용히 실패하면 **매번 새 번호**를 만든다
     ① `driverDeviceId()` — 저장 확인 · 안 되면 **`null`**(`'nodev'` 로 **안** 떨어진다)
     ② 부르는 곳 셋 — 기사·출석기기는 **서버를 안 부르고** 안내 · 출퇴근은 **빈 값**
     ③ 진단 — 읽기 전용(`driverDeviceIdPeek`)이 **번호를 만들지 않는다** · 4자리 꼴이 서버와 같다
     ④ 403 문구 셋(기사·도우미·출석기기) — 주어만 다르고 「다른 기기나 다른 브라우저」가 들어간다
     ⑤ 서버 묶기 규칙 **0줄** · Firestore 규칙 **0줄** · `driverInfo` 는 **칸만** 늘었다
     ⑥ 원문은 **안 내려보낸다**(4자리만) · `nodev` 를 **자동으로 손대지 않는다**
     ⑦ 4업종 · 기사·도우미·출석기기 — 같은 기기 통과 · 다른 기기 403
     ⑧ 버전 322 · 로그아웃이 `tkd_drvdev` 를 **안 지운다**
   ★ 가짜 firebase-admin — 실서비스 Firestore 0 · 진짜 발송 0 */
const fs = require('fs');
const cp = require('child_process');
const crypto = require('crypto');
const E = require('./drvenv.js');
const { SRC, makeState, call } = E;
const T = require('./thisref.js');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(54) + String(got).slice(0, 44)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => x.replace(/\r\n/g, '\n');
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const DRV = LF(fs.readFileSync(COS_ROOT + '/api/driver-auth.js', 'utf8'));
const ADM = LF(fs.readFileSync(COS_ROOT + '/api/admin-account.js', 'utf8'));
const sha = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const SECRET = 'SEKRIT-TEST', OWNER = 'OWNER1', DAY = 86400000;
const pinHash = (pin, org) => sha(pin + '|' + org + '|' + SECRET);

/* `index.html` 의 함수를 **소스에서 그대로 떠서** 돌린다(가짜 localStorage 를 끼워 넣는다) */
function appFns(store) {
  const names = ['driverDeviceId', 'driverDeviceIdPeek', 'drvDevStoreOk'];
  let body = '';
  for (const n of names) {
    const a = APP.indexOf('function ' + n + '(');
    if (a < 0) throw new Error(n + ' 를 못 찾음');
    const b = APP.indexOf(NL + '}', a);
    body += APP.slice(a, b + 2) + NL;
  }
  const head = 'var DRVDEV_KEY=' + JSON.stringify('tkd_drvdev') + ';' + NL
    + 'var localStorage=__ls, window={crypto:__crypto}, crypto=__crypto;' + NL;
  return new Function('__ls', '__crypto',
    head + body + 'return { ' + names.map((n) => n + ':' + n).join(', ') + ' };')(store, {
      getRandomValues: (a) => { crypto.randomFillSync(a); return a; }
    });
}
/* 가짜 저장 칸 네 가지 */
function mkStore(kind) {
  const m = {};
  return {
    getItem: (k) => (kind === 'noread' && k === 'tkd_drvdev') ? null : (k in m ? m[k] : null),
    setItem: (k, v) => {
      if (kind === 'silent' && k === 'tkd_drvdev') return;          /* 조용히 무시 */
      if (kind === 'throws' && k === 'tkd_drvdev') throw new Error('blocked');
      if (kind === 'allthrow') throw new Error('blocked');
      m[k] = String(v);
    },
    removeItem: (k) => { delete m[k]; },
    _m: m
  };
}

/* ── 서버 쪽 환경 ───────────────────────────────────────────────────────── */
function base(org, biz) {
  const S = makeState({});
  S.tokens = { ownerTok: { uid: OWNER, firebase: { sign_in_provider: 'password' } } };
  Object.assign(S.docs, {
    ['users/' + OWNER]: { orgId: org, approved: true, withdrawn: false,
                          paidUntil: S.now + 30 * DAY, plan: 'paid', bizType: biz },
    ['orgCodes/123456']: { orgId: org, createdAt: 1 },
    ['orgs/' + org + '/data/staff']: { value: JSON.stringify(
      [{ id: 'st1', name: '김도우미', hasPin: true }]), updatedAt: 1 }
  });
  S.env = { FIREBASE_SERVICE_ACCOUNT: '{"project_id":"x"}', OTP_SECRET: SECRET };
  return S;
}
const drv = (S, body) => call(SRC.drv, S, body, null, '1.2.3.4');
const adm = (S, body) => call(SRC.admin, S, body, 'ownerTok');
const DEV_A = 'DEV-A-aaaaaaaaaaaaaaaaaaaaaaaaaa';
const DEV_B = 'DEV-B-bbbbbbbbbbbbbbbbbbbbbbbbbb';

(async () => {

console.log('════ ⓞ 대조 시험 — 고치기 전(v321)은 저장 실패를 못 잡았다');
{
  const PREV = process.env.COS_SRC_PREV_REF || T.thisRef(321);
  const old = LF(cp.execSync('git -C ' + COS_ROOT + ' show ' + PREV + ':index.html',
    { maxBuffer: 1 << 28 }).toString());
  ck('★ 옛 판은 저장 확인이 없었다', /localStorage\.setItem\(k,v\);\s*\n\s*return v;/.test(old), true);
  ck("  옛 판은 `'nodev'` 로 떨어졌다", /catch\(e\)\{ return 'nodev'; \}/.test(old), true);
  ck('  옛 판에는 읽기 전용 함수가 없다', /function driverDeviceIdPeek/.test(old), false);
  /* 옛 함수를 **조용히 실패하는** 저장 칸에 끼워 돌리면 매번 새 번호가 나온다 */
  const a = old.indexOf('function driverDeviceId(');
  const b = old.indexOf(NL + '}', a);
  const f = new Function('__ls', '__crypto',
    'var localStorage=__ls, window={crypto:__crypto}, crypto=__crypto;' + NL
    + old.slice(a, b + 2) + NL + 'return driverDeviceId;')(mkStore('silent'),
      { getRandomValues: (x) => { crypto.randomFillSync(x); return x; } });
  const three = [f(), f(), f()];
  ck('★ 옛 판 — 세 번 부르면 **세 가지 번호**', new Set(three).size, 3);
  ck('  (그래서 두 번째 로그인이 403 이 됐다)', three[0] !== three[1], true);
}

console.log(NL + '════ ① `driverDeviceId()` — 저장 확인 · 안 되면 null');
{
  /* 정상 */
  const okStore = mkStore('ok');
  const F = appFns(okStore);
  const v1 = F.driverDeviceId(), v2 = F.driverDeviceId(), v3 = F.driverDeviceId();
  ck('정상 — 세 번 다 같다', new Set([v1, v2, v3]).size, 1);
  ck('  32자 16진수', /^[0-9a-f]{32}$/.test(String(v1)), true);
  ck('  저장 칸에 들어갔다', okStore._m['tkd_drvdev'], v1);
  /* 세 가지 고장 — 모두 null */
  for (const [kind, label] of [['silent', '조용히 무시'], ['throws', '던짐'], ['noread', '읽기 null']]) {
    const G = appFns(mkStore(kind));
    const r = [G.driverDeviceId(), G.driverDeviceId()];
    ck('저장 실패(' + label + ') → **null**', JSON.stringify(r), '[null,null]');
  }
  ck("★★ 어디서도 `'nodev'` 를 돌려주지 않는다",
    /return 'nodev'/.test(APP.slice(APP.indexOf('function driverDeviceId('),
      APP.indexOf('function driverDeviceIdPeek('))), false);
  /* ★ **주석을 뺀 글**로 센다 — 쪽지에 그 낱말이 「왜 안 쓰는가」로 적혀 있다
     (글자만 세면 그 쪽지가 걸린다 · v320 `break-word` 때와 같은 자리) */
  const noCmt = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/mg, ' ');
  ck("  코드에 `'nodev'` 가 0회(쪽지는 뺀다)", (noCmt(APP).match(/'nodev'/g) || []).length, 0);
  ck("  (대조) 쪽지에는 까닭이 적혀 있다", /`'nodev'` 같은 고정값으로 떨어지지 않는다/.test(APP), true);
}

console.log(NL + '════ ② 부르는 곳 셋 — 기사·출석기기는 서버 안 부름 · 출퇴근은 빈 값');
{
  ck('기사 로그인이 null 이면 **막고 안내**',
    /var dev=driverDeviceId\(\);[\s\S]{0,120}if\(!dev\)\{ driverLoginErr\(DRVDEV_BLOCK_MSG\)/.test(APP), true);
  ck('출석기기도 **같은 자리·같은 문구**',
    /var kdev=driverDeviceId\(\);[\s\S]{0,120}if\(!kdev\)\{ driverLoginErr\(DRVDEV_BLOCK_MSG\)/.test(APP), true);
  ck('★ 출퇴근은 **빈 값**으로 보낸다(막지 않는다)',
    /deviceId:\(driverDeviceId\(\)\|\|''\)/.test(APP), true);
  ck('  안내 문구가 **한 곳**에만 있다', (APP.match(/var DRVDEV_BLOCK_MSG=/g) || []).length, 1);
  ck('  그 문구에 「일반 창」·「사이트 데이터」가 있다',
    /시크릿\(비공개\) 창이 아닌 일반 창/.test(APP) && /사이트 데이터\(쿠키\) 저장을 허용/.test(APP), true);
  /* 로그인 두 자리가 **더는** 그 함수를 몸통에 바로 넣지 않는다 */
  ck('★ 로그인 몸통에 `deviceId:driverDeviceId()` 가 0회',
    (APP.match(/deviceId:driverDeviceId\(\)/g) || []).length, 0);
}

console.log(NL + '════ ③ 진단 — 읽기만 한다 · 4자리 꼴이 서버와 같다');
{
  const st = mkStore('ok');
  const F = appFns(st);
  ck('★★ 읽기 전용이 **번호를 만들지 않는다**', JSON.stringify(F.driverDeviceIdPeek()), '""');
  ck('  그래서 저장 칸도 비어 있다', JSON.stringify(st._m['tkd_drvdev'] || null), 'null');
  const made = F.driverDeviceId();
  ck('  만든 뒤에는 읽힌다', F.driverDeviceIdPeek(), made);
  ck('  짧은 값은 없는 것으로 본다', (function () {
    const s2 = mkStore('ok'); s2.setItem('tkd_drvdev', 'abc'); return appFns(s2).driverDeviceIdPeek();
  })(), '');
  /* 저장 가능 여부 — 임시 키로만 본다 */
  ck('저장 가능 판정(정상)', appFns(mkStore('ok')).drvDevStoreOk(), true);
  ck('저장 가능 판정(전부 던짐)', appFns(mkStore('allthrow')).drvDevStoreOk(), false);
  ck('★ 그 판정이 `tkd_drvdev` 를 안 건드린다', (function () {
    const s3 = mkStore('ok'); appFns(s3).drvDevStoreOk();
    return JSON.stringify(s3._m['tkd_drvdev'] || null);
  })(), 'null');
  ck('  임시 키도 지운다', (function () {
    const s4 = mkStore('ok'); appFns(s4).drvDevStoreOk();
    return JSON.stringify(s4._m['tkd_drvdev_probe'] || null);
  })(), 'null');
  /* 4자리 꼴 — 서버가 적는 값과 같은 해시의 앞 4자리여야 한다 */
  ck('★★ 앱이 `sha256` 앞 4자리를 쓴다', /\.join\(''\)\.slice\(0,4\)/.test(APP), true);
  ck('  서버 기록은 같은 해시의 앞 12자리', /sha256\(deviceId\)\.slice\(0, 12\)/.test(DRV), true);
  ck('  그래서 앞 4자리가 서로 같다',
    sha(DEV_A).slice(0, 4), sha(DEV_A).slice(0, 12).slice(0, 4));
  ck('진단 줄 두 자리가 화면에 있다',
    /id="drv-devid"/.test(APP) && /id="ksk-devid"/.test(APP), true);
  ck('  입구를 고를 때 다시 그린다', /renderDevIdLine\(\); \}catch\(e\)\{\}/.test(APP), true);
  ck('  「아직 없음」 글이 있다', /아직 없음 · 첫 로그인 때 만들어져요/.test(APP), true);
  ck('  「저장하지 못해요」 글이 있다', /이 브라우저는 기기 정보를 저장하지 못해요/.test(APP), true);
}

console.log(NL + '════ ④ 403 문구 셋 — 사실대로');
{
  for (const [k, who] of [['DEVICE_MSG_DRIVER', '이 차량은'], ['DEVICE_MSG_HELPER', '이 직원은'],
                          ['DEVICE_MSG_KIOSK', '이 업체의 출석 기기는']]) {
    const m = new RegExp('const ' + k + "\\s*=\\s*'([^']*)'");
    const got = (m.exec(DRV) || [, ''])[1];
    ck(k + ' 주어', got.indexOf(who) === 0, true);
    ck('  「다른 기기나 다른 브라우저」', got.indexOf('다른 기기나 다른 브라우저') >= 0, true);
  }
  /* ★ 주석을 뺀 글로 센다 — 쪽지에 「v321 까지는 … 였는데」로 옛 문구가 적혀 있다 */
  const drvNoCmt = DRV.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/mg, ' ');
  ck('옛 문구가 **코드에** 0회', (drvNoCmt.match(/등록된 기기가 아니에요/g) || []).length, 0);
  ck('  (대조) 쪽지에는 바뀐 내력이 남아 있다', /v321 까지는 「등록된 기기가 아니에요/.test(DRV), true);
  ck('세 자리가 모두 상수를 쓴다', (DRV.match(/DEVICE_MSG_(DRIVER|HELPER|KIOSK), 'device'/g) || []).length, 3);
  ck('앱 막힘 화면도 같은 뜻', /다른 기기에서 먼저 로그인돼 있어요/.test(APP), true);
  ck('  브라우저가 서로 다름을 알린다', /크롬·엣지·삼성인터넷은 서로 다른 브라우저/.test(APP), true);
}

console.log(NL + '════ ⑤ 묶기 규칙 0줄 · 규칙 0줄 · `driverInfo` 는 칸만');
{
  const PREV = process.env.COS_SRC_PREV_REF || T.thisRef(321);
  const oldDrv = LF(T.srcAt(PREV, 'api/driver-auth.js'));
  const grab = (s) => {
    const a = s.indexOf('async function bindDevice(');
    const b = s.indexOf(NL + '  }', a);
    return s.slice(a, b + 4).replace(/\s+/g, ' ');
  };
  ck('★★ `bindDevice` 몸통이 **글자까지 같다**', grab(DRV) === grab(oldDrv), true);
  /* ★★ **양쪽을 커밋에 고정한다**(CLAUDE.md 검사 묶음 규칙) — `git diff HEAD` 하나만 쓰면
     **작업트리**를 재므로 **커밋한 순간 빈 목록**이 되어 이 검사가 거짓으로 깨진다
     (커밋 직후 실제로 깨져 고쳤다). 이 회차 커밋이 생기면 `v321 → v322` **두 커밋 사이**를
     재고, 커밋 전에는 `v321 → 작업트리`(두 번째 ref 없음)를 잰다. */
  const THIS = process.env.COS_SRC_NEW_REF || T.thisRef(322);
  const names = cp.execSync('git -C ' + COS_ROOT + ' diff --name-only ' + PREV
    + (THIS ? ' ' + THIS : ''), { maxBuffer: 1 << 24 }).toString().trim().split('\n').filter(Boolean);
  console.log('      (잰 자리: ' + PREV + ' → ' + (THIS || '작업트리') + ')');
  ck('★★ `firestore.rules` 0줄', names.indexOf('firestore.rules'), -1);
  ck('★★ `storage.rules` 0줄', names.indexOf('storage.rules'), -1);
  ck('  바뀐 `api/`·`lib/` 는 둘뿐',
    names.filter((f) => /^(api|lib)\//.test(f)).sort().join(','),
    'api/admin-account.js,api/driver-auth.js');
  ck('`driverInfo` 에 4자리 두 칸이 더해졌다',
    /deviceHash = v\.deviceId \? sha256/.test(ADM) && /dev: String\(v\.deviceId \|\| ''\)\.slice\(0, 4\)/.test(ADM), true);
}

console.log(NL + '════ ⑥ 원문은 안 내려보낸다 · `nodev` 는 자동으로 손대지 않는다');
{
  /* 서버 스텁으로 `driverInfo` 를 실제로 불러 **응답 칸**을 본다 */
  const org = 'academy_owner1';
  const S = base(org, 'academy');
  await adm(S, { action: 'setDriverPin', org: org, carId: 'car1', pin: '1234' });
  await drv(S, { action: 'login', orgCode: '123456', pin: '1234', deviceId: DEV_A });
  const info = await adm(S, { action: 'driverInfo', org: org });
  /* ★ `driverInfo` 응답은 `{ ok, info }` 꼴이다(`cars` 가 아니다 — 소스로 확인) */
  const c1 = ((info.body || {}).info || {}).car1 || {};
  console.log('      묶인 기기 4자리 = ' + c1.deviceHash + ' · 기록 = '
    + JSON.stringify((c1.logins || []).map((g) => g.dev)));
  ck('묶인 기기 4자리가 온다', c1.deviceHash, sha(DEV_A).slice(0, 4));
  ck('★★ **원문은 안 온다**', JSON.stringify(info.body).indexOf(DEV_A) < 0, true);
  ck('  4자리를 넘는 해시도 안 온다',
    JSON.stringify(info.body).indexOf(sha(DEV_A).slice(0, 5)) < 0, true);
  ck('기록 줄마다 4자리가 온다', (c1.logins || [])[0].dev, sha(DEV_A).slice(0, 4));
  ck('  기록 4자리 = 묶인 4자리(같은 기기)', (c1.logins || [])[0].dev, c1.deviceHash);
  /* 이미 `nodev` 로 묶인 문서 — 아무 코드도 자동으로 손대지 않는다 */
  const S2 = base(org, 'academy');
  S2.docs['driverPins/' + org + '_car1'] = { org: org, carId: 'car1', pinHash: pinHash('1234', org), updatedAt: 1 };
  S2.docs['driverDevices/' + org + '_car1'] = { org: org, carId: 'car1', deviceId: 'nodev', boundAt: 1 };
  const r = await drv(S2, { action: 'login', orgCode: '123456', pin: '1234', deviceId: DEV_A });
  ck('★ `nodev` 로 묶인 문서는 **그대로**(자동 삭제 0)',
    (S2.docs['driverDevices/' + org + '_car1'] || {}).deviceId, 'nodev');
  ck('  그 기기는 403 이다(관리자가 풀어야 한다)', r.code + '/' + ((r.body || {}).why || ''), '403/device');
  ck('  서버 소스에 `nodev` 글자 0회', (DRV.match(/nodev/g) || []).length, 0);
}

console.log(NL + '════ ⑦ 4업종 · 기사·도우미·출석기기 — 같은 기기 통과 · 다른 기기 403');
for (const biz of ['academy', 'public', 'logistics', 'delivery']) {
  const org = biz + '_owner1';
  const S = base(org, biz);
  await adm(S, { action: 'setDriverPin', org: org, carId: 'car1', pin: '1234' });
  const a = await drv(S, { action: 'login', orgCode: '123456', pin: '1234', deviceId: DEV_A });
  const b2 = await drv(S, { action: 'login', orgCode: '123456', pin: '1234', deviceId: DEV_A });
  const c = await drv(S, { action: 'login', orgCode: '123456', pin: '1234', deviceId: DEV_B });
  ck(biz + ' — 같은 기기 두 번 다 200', a.code + '/' + b2.code, '200/200');
  ck('  다른 기기는 403 + 새 문구',
    c.code + '/' + (String((c.body || {}).message || '').indexOf('다른 기기나 다른 브라우저') >= 0), '403/true');
}
{
  const org = 'academy_owner1';
  /* 도우미 */
  const S = base(org, 'academy');
  S.docs['orgs/' + org + '/drivers/hlp_' + org + '_st1'] =
    { role: 'helper', staffId: 'st1', carId: 'car1', ownerUid: OWNER };
  await adm(S, { action: 'setStaffPin', org: org, staffId: 'st1', pin: '2468' });
  const h1 = await drv(S, { action: 'login', orgCode: '123456', pin: '2468', deviceId: DEV_A });
  const h2 = await drv(S, { action: 'login', orgCode: '123456', pin: '2468', deviceId: DEV_A });
  const h3 = await drv(S, { action: 'login', orgCode: '123456', pin: '2468', deviceId: DEV_B });
  ck('도우미 — 같은 기기 두 번 다 200', h1.code + '/' + h2.code, '200/200');
  ck('  다른 기기는 403 + 「이 직원은」',
    h3.code + '/' + (String((h3.body || {}).message || '').indexOf('이 직원은') === 0), '403/true');
  /* 출석 기기 */
  const K = base(org, 'academy');
  const mk = await adm(K, { action: 'issueKioskCode', org: org });
  const kc = String((mk.body || {}).code || '');
  const k1 = await drv(K, { action: 'kioskLogin', orgCode: '123456', kioskCode: kc, deviceId: DEV_A });
  const k2 = await drv(K, { action: 'kioskLogin', orgCode: '123456', kioskCode: kc, deviceId: DEV_A });
  const k3 = await drv(K, { action: 'kioskLogin', orgCode: '123456', kioskCode: kc, deviceId: DEV_B });
  ck('출석기기 — 같은 기기 두 번 다 200', k1.code + '/' + k2.code, '200/200');
  ck('  다른 기기는 403 + 「이 업체의 출석 기기는」',
    k3.code + '/' + (String((k3.body || {}).message || '').indexOf('이 업체의 출석 기기는') === 0), '403/true');
}

console.log(NL + '════ ⑧ 버전 · 로그아웃 짝');
{
  /* ★★ **그 회차 커밋에서** 잰다 — 작업트리로 재면 **뒷 회차가 판을 올릴 때마다** 깨진다
     (v323 이 323 으로 올리자 실제로 그랬다 · leave76·kiosk70 과 **같은 함정** · CLAUDE.md 규칙). */
  const R322 = T.thisRef(322);
  ck('`APP_VERSION` 322', (/const APP_VERSION = (\d+);/.exec(T.srcAt(R322)) || [])[1], '322');
  ck('`version.json` 322', JSON.parse(T.srcAt(R322, 'version.json')).version, 322);
  console.log('      (잰 자리: ' + (R322 || '작업트리') + ')');
  /* ★ 로그아웃 짝 — `tkd_drvdev` 는 **기기 설정 칸**이라 지우지 않는다 */
  ck('★★ 로그아웃이 `tkd_drvdev` 를 **안 지운다**',
    /removeItem\(\s*['"]tkd_drvdev/.test(APP) || /removeItem\(DRVDEV_KEY\)/.test(APP), false);
  ck('  `csQueueReset` 에도 없다',
    (function () {
      const a = APP.indexOf('function csQueueReset');
      return APP.slice(a, a + 1800).indexOf('drvdev') >= 0;
    })(), false);
  ck('  `ORG_KEYS` 에도 안 넣었다(꼬리가 붙으면 업체마다 다른 기기가 된다)',
    /ORG_KEYS = \[[^\]]*drvdev/.test(APP), false);
  ck('  쓰는 키는 한 자리(`DRVDEV_KEY`)', (APP.match(/var DRVDEV_KEY=/g) || []).length, 1);
}

console.log(NL + '════ ⑨ 도우미 문답(HELP_QA) — 답과 **검색어**를 같이 고쳤나');
{
  /* 문답 하나를 **글자 그대로** 떠서 본다(배열 괄호 셈)
     ★★ v327(79-D): **그 회차 커밋의 글**로 읽는다 — 「이 회차는 더하지 않고 답만 고쳤다」는
       **v322 를 두고 한 약속**이라, 작업트리로 재면 **뒷 회차가 문답을 더할 때마다 거짓으로
       깨진다**(79-D 가 셋을 더해 81→84 가 되며 실제로 깨졌다 · CLAUDE.md `srcAt` 쪽지). */
  const QA_SRC = LF(T.srcAt(process.env.COS_SRC_NEW_REF || T.thisRef(322)));
  const qaItems = (function () {
    const m = /HELP_QA\s*=\s*\[/.exec(QA_SRC);
    let i = m.index + m[0].length, d = 1, j = i;
    while (d > 0 && j < QA_SRC.length) { const c = QA_SRC[j]; if (c === '[') d++; else if (c === ']') d--; j++; }
    const body = QA_SRC.slice(i, j - 1);
    /* `{role:` 으로 갈라 한 칸씩 — 제목(`t:`)이 있는 것만 센다 */
    return body.split(/\{role:/).slice(1).map((x) => '{role:' + x).filter((x) => /t:\s*['"]/.test(x));
  })();
  ck('문답 수 81(v322 회차에는 더하지 않고 **답만** 고쳤다)', qaItems.length, 81);
  const itemOf = (t) => qaItems.find((x) => x.indexOf("t:'" + t + "'") >= 0) || '';
  const A1 = itemOf('기사 로그인 만들어 주기 (업체 번호 + PIN)');
  const A2 = itemOf('「지금은 들어갈 수 없어요」가 나와요');
  ck('  관리자 문답을 찾았다', A1.length > 200, true);
  ck('  기사 문답을 찾았다', A2.length > 200, true);
  ck('★ 관리자 답에 「기기 4자리」', A1.indexOf('기기 4자리') >= 0, true);
  ck('★ 관리자 답에 「서로 다른 브라우저로 셉니다」', A1.indexOf('서로 다른 브라우저로 셉니다') >= 0, true);
  ck('★ 관리자 답에 「줄마다 다르면」(원인 가리는 법)', A1.indexOf('줄마다 다르면') >= 0, true);
  ck('★ 기사 답에 「다른 기기에서 먼저 로그인돼 있어요」',
    A2.indexOf('다른 기기에서 먼저 로그인돼 있어요') >= 0, true);
  ck('★ 기사 답에 「일반 창」·「쿠키」 안내', A2.indexOf('일반 창') >= 0 && A2.indexOf('쿠키') >= 0, true);
  ck('  옛 문구 「등록된 기기가 아니에요」는 답에서 빠졌다',
    A2.indexOf('등록된 기기가 아니에요') >= 0, false);
  /* ★★ **검색어**가 같이 바뀌었나 — 답만 고치면 그 문답을 **찾을 수 없다**(v256 보정4 사례).
     앱의 `helperAnswer` 와 **같은 규칙**으로 센다: 물음을 고르고(`helperNorm`) 검색어가
     **글자 그대로** 들어 있으면 맞음. 못 찾으면 **반대 역할 문답**으로 넘어가 엉뚱한 답이 나간다. */
  const norm = (function () {
    const a = APP.indexOf('function helperNorm(');
    const b = APP.indexOf(NL + '}', a);
    // eslint-disable-next-line no-new-func
    return new Function(APP.slice(a, b + 2) + NL + 'return helperNorm;')();
  })();
  const keysOf = (item) => {
    const m = /keys:\s*\[([\s\S]*?)\]/.exec(item);
    return m ? (m[1].match(/'([^']*)'/g) || []).map((x) => x.slice(1, -1)) : [];
  };
  const finds = (item, q) => keysOf(item).some((k) => norm(q).indexOf(norm(k)) >= 0);
  ck('★★ 기사가 「다른 기기에서 먼저 로그인돼 있어요」를 물으면 찾아진다',
    finds(A2, '다른 기기에서 먼저 로그인돼 있어요'), true);
  ck('★★   「시크릿 창이라 로그인이 안 돼요」도 찾아진다', finds(A2, '시크릿 창이라 로그인이 안 돼요'), true);
  ck('★★   「기기 정보를 저장하지 못해요」도 찾아진다', finds(A2, '기기 정보를 저장하지 못해요'), true);
  ck('★★   「쿠키 허용해야 하나요」도 찾아진다', finds(A2, '쿠키 허용해야 하나요'), true);
  ck('★★ 관리자가 「기기 번호 4자리가 뭐예요」를 물으면 찾아진다',
    finds(A1, '기기 번호 4자리가 뭐예요'), true);
  /* ★ 대조 시험 — v321 의 검색어로는 **못 찾는다**(그래서 더한 것이다) */
  const A2OLD = (function () {
    const R = T.thisRef(321);
    const S = T.srcAt(R);
    const i = S.indexOf("t:'「지금은 들어갈 수 없어요」가 나와요'");
    return i < 0 ? '' : S.slice(S.lastIndexOf('{role:', i), i + 60);
  })();
  ck('  (대조) v321 검색어로는 「다른 기기에서 먼저…」를 **못 찾았다**',
    A2OLD ? finds(A2OLD, '다른 기기에서 먼저 로그인돼 있어요') : 'v321 못 읽음', false);
  ck('  (대조) v321 검색어로는 「시크릿 창…」도 **못 찾았다**',
    A2OLD ? finds(A2OLD, '시크릿 창이라 로그인이 안 돼요') : 'v321 못 읽음', false);
}

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass
  : '✔ ' + pass + '/' + (pass + fail) + ' 전부 통과'));
console.log('※ 가짜 firebase-admin · 가짜 저장 칸 — 실서비스 Firestore 0 · 진짜 발송 0');
process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드78-D — 만료 업체도 **있는 업체 번호는 본다** + 뒷정리 셋 (v324)
   보는 것
     ⓞ **대조 시험** — 고치기 전(v323) 서버는 **번호가 있어도** 기간이 끝나면 403 이었다
     ① 서버 `issueOrgCode` 네 경우 — 기간 안/끝 × 번호 있음/없음
        · 기간 끝 + 번호 **있음** → **200 · made:false · 쓰기 0건**
        · 기간 끝 + 번호 **없음** → 403 `expired` · **만들어지지 않는다**(쓰기 0건)
     ② 업체 분리 — **남의 업체·권한 없는 사람은 기간과 상관없이 403**
     ③ 멱등 — 두 번 불러도 **같은 번호**(새로 안 만든다)
     ④ 앱 — 기간 끝 + 번호 없음이면 「다시 시도」 대신 새 문구 · 그 밖 실패는 종전 문구
     ⑤ 출석기기 — 읽기 전용 검사가 **확인 창보다 앞**
     ⑥ `drvPinDupCar` 0회(부르는 곳도 0) · 「폰」 전수 표
     ⑦ 규칙 0줄 · 서버는 **이 창구 하나**만 바뀜 · 버전 324 · 문답 수 81 · 로그아웃 짝
   ★ 가짜 firebase-admin — 실서비스 Firestore 0 · 진짜 발송 0 */
const fs = require('fs');
const cp = require('child_process');
const E = require('./drvenv.js');
const { SRC, makeState, call } = E;
const T = require('./thisref.js');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(56) + String(got).slice(0, 40)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => x.replace(/\r\n/g, '\n');
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const ADM = LF(fs.readFileSync(COS_ROOT + '/api/admin-account.js', 'utf8'));
const blank = (s) => s.replace(/[^\n]/g, ' ');
const codeOnly = (s) => s.replace(/\/\*[\s\S]*?\*\//g, blank)
  .replace(/^[ \t]*\/\/.*$/gm, blank).replace(/<!--[\s\S]*?-->/g, blank);
const CODE = codeOnly(APP);
const OWNER = 'OWNER1', OTHER = 'OWNER9', ORG = 'academy_t1', ORG2 = 'academy_t9';
const DAY = 86400000;

/* 업체 하나를 세운다 — `alive` 로 기간을 가르고 `code` 로 번호 있음/없음을 가른다 */
function st(opt) {
  const S = makeState({});
  S.tokens = {
    ownerTok: { uid: OWNER, firebase: { sign_in_provider: 'password' } },
    otherTok: { uid: OTHER, firebase: { sign_in_provider: 'password' } }
  };
  Object.assign(S.docs, {
    ['users/' + OWNER]: { orgId: ORG, approved: true, withdrawn: false, bizType: 'academy',
      paidUntil: S.now + (opt.alive ? 30 * DAY : -1 * DAY), plan: opt.alive ? 'paid' : 'expired' },
    ['users/' + OTHER]: { orgId: ORG2, approved: true, withdrawn: false, bizType: 'academy',
      paidUntil: S.now + 30 * DAY, plan: 'paid' }
  });
  if (opt.code) S.docs['orgCodes/' + opt.code] = { orgId: ORG, createdAt: 1 };
  S.env = { FIREBASE_SERVICE_ACCOUNT: '{"project_id":"x"}', OTP_SECRET: 'SEKRIT-TEST' };
  return S;
}
const codesOf = (S) => Object.keys(S.docs).filter((k) => k.indexOf('orgCodes/') === 0);
const ask = (S, tok) => call(SRC.admin, S, { action: 'issueOrgCode', org: ORG }, tok || 'ownerTok');

(async () => {
  console.log(NL + '════ ⓞ 대조 시험 — 고치기 전(v323)은 번호가 있어도 403 이었다');
  {
    const OLD = LF(T.srcAt(T.thisRef(323), 'api/admin-account.js'));
    /* 그 커밋 글에서 `issueOrgCode` 덩어리만 떠서 **순서**를 본다.
       ★★ **쪽지(주석)를 지운 뒤** 센다 — 새 쪽지에 「없을 때만 `orgAlive`」라고 적어 두었더니
         그 글자가 먼저 걸려 「찾기가 먼저다」가 거짓으로 나왔다(78-A2·78-C 와 **같은 함정**). */
    const cut = (s) => {
      const bare = codeOnly(s);
      const i = bare.indexOf("action === 'issueOrgCode'");
      return bare.slice(i, i + 1600);
    };
    const o = cut(OLD), n = cut(ADM);
    const posOld = { alive: o.indexOf('orgAlive'), find: o.indexOf("collection('orgCodes')") };
    const posNew = { alive: n.indexOf('orgAlive'), find: n.indexOf("collection('orgCodes')") };
    ck('v323 은 **기간 검사가 찾기보다 먼저**였다', posOld.alive < posOld.find, true);
    ck('v324 는 **찾기가 먼저**다', posNew.find < posNew.alive, true);
    ck('  권한 검사(`canManage`)는 **둘 다 맨 앞**',
      (o.indexOf('canManage') < posOld.find) && (n.indexOf('canManage') < posNew.find), true);
  }

  console.log(NL + '════ ① 서버 네 경우 — 기간 안/끝 × 번호 있음/없음');
  {
    /* 1) 기간 안 + 번호 있음 → 그대로 */
    let S = st({ alive: true, code: '111111' });
    let r = await ask(S);
    ck('기간 안 · 번호 있음 → 200 · made:false',
      r.code + '/' + (r.body || {}).code + '/' + (r.body || {}).made, '200/111111/false');
    ck('  쓰기 0건(번호 문서 그대로 1개)', codesOf(S).join(','), 'orgCodes/111111');

    /* 2) 기간 안 + 번호 없음 → 만들어진다 */
    S = st({ alive: true });
    r = await ask(S);
    ck('기간 안 · 번호 없음 → 200 · made:true',
      r.code + '/' + (r.body || {}).made + '/' + /^\d{6}$/.test(String((r.body || {}).code || '')),
      '200/true/true');
    ck('  번호 문서가 하나 생겼다', codesOf(S).length, 1);

    /* 3) ★★ 기간 끝 + 번호 있음 → **보인다**(이번 회차의 고침) */
    S = st({ alive: false, code: '222222' });
    r = await ask(S);
    ck('★★ 기간 끝 · 번호 있음 → **200 · 222222 · made:false**',
      r.code + '/' + (r.body || {}).code + '/' + (r.body || {}).made, '200/222222/false');
    ck('★ 그때 **쓰기 0건**', codesOf(S).join(','), 'orgCodes/222222');
    ck('  `why` 를 안 보낸다(오류가 아니다)', (r.body || {}).why === undefined, true);

    /* 4) 기간 끝 + 번호 없음 → 403 expired · 만들어지지 않는다 */
    S = st({ alive: false });
    r = await ask(S);
    ck('기간 끝 · 번호 없음 → 403 `expired`',
      r.code + '/' + (r.body || {}).why, '403/expired');
    ck('★ 번호가 **만들어지지 않았다**', codesOf(S).length, 0);
  }

  console.log(NL + '════ ② 업체 분리 — 남의 업체는 기간과 상관없이 403');
  {
    for (const alive of [true, false]) {
      const S = st({ alive: alive, code: '333333' });
      const r = await ask(S, 'otherTok');     /* 다른 업체 소유자가 우리 번호를 묻는다 */
      ck('[기간 ' + (alive ? '안' : '끝') + '] 남의 업체 → 403',
        r.code + '/' + String((r.body || {}).message || ''),
        '403/이 업체의 번호를 볼 권한이 없어요.');
      ck('  번호도 안 알려 준다', String((r.body || {}).code || '(없음)'), '(없음)');
    }
    /* 로그인 안 한 사람 */
    const S = st({ alive: true, code: '444444' });
    const r = await call(SRC.admin, S, { action: 'issueOrgCode', org: ORG }, null);
    ck('로그인 없이 부르면 막힌다(401/403)', r.code === 401 || r.code === 403, true, r.code);
  }

  console.log(NL + '════ ③ 멱등 — 두 번 불러도 같은 번호');
  {
    for (const alive of [true, false]) {
      const S = st({ alive: alive, code: '555555' });
      const a = await ask(S), b2 = await ask(S);
      ck('[기간 ' + (alive ? '안' : '끝') + '] 두 번 다 같은 번호',
        (a.body || {}).code + '/' + (b2.body || {}).code, '555555/555555');
    }
    /* 기간 안 · 번호 없음 → 처음에 만들고, 두 번째는 그것을 돌려준다 */
    const S = st({ alive: true });
    const a = await ask(S), b2 = await ask(S);
    ck('만든 뒤 두 번째는 made:false 로 같은 번호',
      ((a.body || {}).code === (b2.body || {}).code) + '/' + (b2.body || {}).made, 'true/false');
    ck('  번호 문서는 하나뿐', codesOf(S).length, 1);
  }

  console.log(NL + '════ ④ 앱 — 기간 끝 + 번호 없음일 때 글이 다르다');
  {
    ck('`_orgCodeExpired` 를 둔다', /var _orgCodeExpired = false;/.test(CODE), true);
    ck('  `why === \'expired\'` 로 가린다', /_orgCodeExpired = \(r\.why === 'expired'\)/.test(CODE), true);
    ck('  새 문구', /이용 기간이 끝나 번호를 <b>새로 만들 수 없어요<\/b>/.test(APP), true);
    ck('  그 가지에는 「다시 시도」가 없다', (function () {
      const i = CODE.indexOf('if(_orgCodeExpired)');
      return CODE.slice(i, i + 320).indexOf('다시 시도') >= 0;
    })(), false);
    ck('★ 그 밖의 실패는 **종전 문구 그대로**',
      /번호를 불러오지 못했어요 · '[\s\S]{0,200}다시 시도/.test(APP), true);
    /* 로그아웃 짝 — `_orgCodeErr` 와 나란히 비운다 */
    ck('★★ 로그아웃에서 비운다', /_orgCodeErr=false;_orgCodeExpired=false;/.test(CODE), true);
  }

  console.log(NL + '════ ⑤ 출석기기 — 읽기 전용 검사가 확인 창보다 앞');
  {
    const i = CODE.indexOf('async function kioskCodeIssue(');
    const body = CODE.slice(i, CODE.indexOf('async function _kioskCodeIssueGo(', i));
    const ro = body.indexOf('isReadOnlyMode()');
    const cm = body.indexOf('showConfirmModal(');
    ck('읽기 전용 검사가 **먼저**', ro >= 0 && ro < cm, true);
    ck('  막으면서 까닭을 적는다', /이용 기간이 끝나 만들 수 없어요/.test(body), true);
    ck('  그 자리에서 **서버를 안 부른다**', (body.match(/issueKioskCode/g) || []).length, 0);
    /* 78-C 가 넣은 확인 창은 **그대로** 있다 */
    ck('대조: 확인 창은 그대로(코드 있을 때)', /_kioskInfo\.hasCode/.test(body) && cm >= 0, true);
  }

  console.log(NL + '════ ⑥ 죽은 함수 지우기 · 「폰」 전수');
  {
    ck('`drvPinDupCar` 0회(코드)', (CODE.match(/drvPinDupCar/g) || []).length, 0);
    ck('  (쪽지에는 까닭이 남아 있다)', /drvPinDupCar\(\)` 를 \*\*지웠다\*\*/.test(APP), true);
    /* 기기 묶음을 말하는 「폰」 — 남는 것은 v322 의 한 줄뿐이고 거기에는 「브라우저」가 함께 있다 */
    const bind = (CODE.match(/로그인한 폰|폰에 묶|폰에 다시 묶|로그인하는 폰/g) || []).length;
    ck('★ 「로그인한 폰」류 0회', bind, 0);
    const left = (CODE.match(/폰을 바꿨/g) || []).length;
    ck('「폰을 바꿨」 1회(그 줄에 브라우저 설명이 함께 있다)', left, 1);
    ck('  그 줄 확인', /서로 다른 브라우저로 셉니다\.<\/b> 폰을 바꿨거나 다른 브라우저로/.test(APP), true);
    ck('기기 풀기 토스트 둘이 「기기(브라우저)」',
      (APP.match(/다음에 로그인한 기기\(브라우저\)에 다시 묶여요/g) || []).length, 2);
    ck('기기 풀기 확인 창 둘도 같은 말',
      (APP.match(/다음에 로그인하는 기기\(브라우저\)에 새로 묶입니다/g) || []).length, 2);
  }

  console.log(NL + '════ ⑦ 서버 한 곳 · 규칙 0줄 · 버전 · 문답 · 로그아웃 짝');
  {
    const PREV = process.env.COS_SRC_PREV_REF || T.thisRef(323);
    const THIS = process.env.COS_SRC_NEW_REF || T.thisRef(324);
    const names = cp.execSync('git -C ' + COS_ROOT + ' diff --name-only ' + PREV
      + (THIS ? ' ' + THIS : ''), { maxBuffer: 1 << 24 }).toString().trim().split('\n').filter(Boolean);
    console.log('      (잰 자리: ' + PREV + ' → ' + (THIS || '작업트리') + ')');
    ck('★★ 바뀐 서버 파일은 `admin-account` 하나',
      names.filter((f) => /^(api|lib)\//.test(f)).join(','), 'api/admin-account.js');
    ck('★★ `firestore.rules` 0줄', names.indexOf('firestore.rules'), -1);
    ck('★★ `storage.rules` 0줄', names.indexOf('storage.rules'), -1);
    /* 그 창구 **밖**은 한 줄도 안 바뀌었나 — 덩어리를 빼고 견준다 */
    {
      const OLD = LF(T.srcAt(PREV, 'api/admin-account.js'));
      const strip = (s) => {
        const i = s.indexOf("action === 'issueOrgCode'");
        const j = s.indexOf("action === 'setDriverPin'");
        return s.slice(0, i) + s.slice(j);
      };
      /* ★ 77-G: 그 회차(v324)의 약속 — 그 커밋의 글로 잰다(77-G 가 admin-account 에 purgeLoginLoc·좌표 빼기를 더했다) */
      const ADM324 = LF(T.srcAt(THIS, 'api/admin-account.js') || ADM);
      ck('★★ `issueOrgCode` **밖**은 글자까지 같다 — v324 커밋 글', strip(OLD) === strip(ADM324), true);
    }
    /* ★★ **그 회차 커밋에서** 잰다(커밋 전에는 작업트리) — 작업트리로만 재면 **다음 회차가
       판을 올릴 때** 거짓으로 깨진다. 78-A2·78-C 에서 세 묶음이 그래서 고쳤다 — 처음부터 이렇게 적는다. */
    ck('`APP_VERSION` 324', (/const APP_VERSION = (\d+);/.exec(T.srcAt(THIS)) || [])[1], '324');
    ck('`version.json` 324', JSON.parse(T.srcAt(THIS, 'version.json')).version, 324);
    const qaN = (src) => {
      const m = /HELP_QA\s*=\s*\[/.exec(src);
      let i = m.index + m[0].length, d = 1, j = i;
      while (d > 0 && j < src.length) { const c = src[j]; if (c === '[') d++; else if (c === ']') d--; j++; }
      return (src.slice(i, j - 1).match(/t:\s*['"]/g) || []).length;
    };
    /* ★★ v327(79-D): **그 회차 커밋의 글**로 센다(작업트리로 재면 뒷 회차에 깨진다) */
    ck('문답 수 81 그대로(v324 회차)',
      qaN(LF(T.srcAt(process.env.COS_SRC_NEW_REF || T.thisRef(324)))), 81);
    ck('새 기기 저장 칸 0', /setItem\('tkd_orgcode|setItem\('tkd_expired/.test(CODE), false);
  }

  console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass
    : '✔ ' + pass + '/' + (pass + fail) + ' 전부 통과'));
  console.log('※ 가짜 firebase-admin — 실서비스 Firestore 0 · 진짜 발송 0');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', (e && e.stack) || e); process.exit(1); });

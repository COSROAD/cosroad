/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드78-C — 겹침 찾기 지우기 + 확인 창 둘 + 「기기·브라우저」 안내 (v323)
   보는 것
     ⓞ **대조 시험** — 고치기 전(v322) 글에는 단추·함수가 있었고, 옮긴 업체에서 **0건**을 답했다
     ① 「🔍 PIN 겹침 찾기」가 **글자로 0건** — 단추·함수·결과 칸·문답 안내 전부
     ② **저장 때 겹침 막기는 그대로** — «회원»↔기사↔직원 **세 방향** · 4업종 (서버 `checkPinDup` 한 벌)
     ③ 출석기기 코드 — **있을 때만** 확인 창 · 처음 만들 때는 안 뜸 · **취소하면 서버 요청 0**
     ④ PIN 바꾸기 — **이미 있을 때만** 확인 창(기사·직원) · 처음 정할 때 안 뜸 · 취소하면 요청 0
     ⑤ 「폰」만 말하는 안내 **0건** · 「기기·브라우저」·「서로 다른 브라우저」가 들어 있다
     ⑥ 서버·규칙 **0줄** · 버전 323 · 문답 수 81 그대로 · 로그아웃 짝
   ★ 서버 스텁(가짜 firebase-admin)으로 **실제 `checkPinDup`** 을 돌려 ②를 잰다.
   ★ 실서비스 Firestore 0 · 진짜 발송 0. */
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
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(56) + String(got).slice(0, 42)
    + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => x.replace(/\r\n/g, '\n');
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const ADM = LF(fs.readFileSync(COS_ROOT + '/api/admin-account.js', 'utf8'));
const sha = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const SECRET = 'SEKRIT-TEST', OWNER = 'OWNER1', ORG = 'academy_t1';
const pinHash = (pin, org) => sha(pin + '|' + org + '|' + SECRET);
/* 쪽지(주석)를 뺀 **코드만** — 설명 글에 적힌 이름이 「아직 있다」로 세어지지 않게 (v322 교훈) */
const codeOnly = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const CODE = codeOnly(APP);

console.log(NL + '════ ⓞ 대조 시험 — 고치기 전(v322)에는 그 단추가 있었다');
{
  const OLD = T.srcAt(T.thisRef(322));
  const oldCode = codeOnly(OLD);
  ck('v322 소스에 `pinDupScan(` 이 있었다', (oldCode.match(/pinDupScan\(/g) || []).length > 0, true);
  ck('v322 소스에 「🔍 PIN 겹침 찾기」 단추가 있었다', OLD.indexOf('🔍 PIN 겹침 찾기') >= 0, true);
  /* 그 함수가 **평문을 씨앗으로** 썼다는 것(78-B 가 찾은 까닭)도 그 커밋 글로 보여 둔다 */
  const i = oldCode.indexOf('async function pinDupScan(');
  const body = i < 0 ? '' : oldCode.slice(i, oldCode.indexOf(NL + '}', i));
  ck('  씨앗이 **평문 «회원» PIN** 이었다', /\(members\s*\|\|\s*\[\]\)\.forEach/.test(body), true);
  ck('  씨앗이 비면 **바로 돌아갔다**(서버에 안 물었다)', /if\(!pins\.length\)\s*return \[\]/.test(body), true);
}

console.log(NL + '════ ① 「겹침 찾기」가 글자로 0건');
{
  ck('`pinDupScan` 0회(코드)', (CODE.match(/pinDupScan/g) || []).length, 0);
  ck('`pinDupScanRun` 0회(코드)', (CODE.match(/pinDupScanRun/g) || []).length, 0);
  ck('`pin-dup-result` 0회', (APP.match(/pin-dup-result/g) || []).length, 0);
  /* ★ **코드만** 센다 — 「왜 지웠나」를 적은 쪽지에 그 글자가 남아 있다(v322 에서 배운 자리).
     쪽지가 정말 있는지는 아래 「쪽지에 까닭이 적혀 있다」가 따로 지킨다. */
  ck('「🔍 PIN 겹침 찾기」 단추 글 0회(코드)', (codeOnly(APP).match(/🔍 PIN 겹침 찾기/g) || []).length, 0);
  ck('  (쪽지에는 남아 있다 — 까닭을 적은 자리)', (APP.match(/🔍 PIN 겹침 찾기/g) || []).length, 1);
  ck('문답에 「겹침 찾기」 0회(코드)', (CODE.match(/겹침 찾기/g) || []).length, 0);
  /* ★ 쪽지에는 **왜 지웠는지** 남아 있어야 한다(대조) */
  ck('  쪽지에 까닭이 적혀 있다', /v323\(78-C\)[\s\S]{0,400}겹침 찾기/.test(APP), true);
}

console.log(NL + '════ ② 저장 때 겹침 막기는 그대로 (세 방향 · 4업종)');
{
  ck('`pinDupWho` 가 남아 있다', (CODE.match(/pinDupWho/g) || []).length >= 3, true);
  ck('`drvPinTakenSet` 가 남아 있다(엑셀)', (CODE.match(/drvPinTakenSet/g) || []).length >= 2, true);
  ck('서버 `checkPinDup` 가 셋을 본다',
    /driverPins/.test(ADM) && /staffPins/.test(ADM) && /memberPins/.test(ADM), true);
  /* 쪽지가 떨어져 있던 것을 바로잡았나 — `drvPinTakenSet` 바로 위에 그 쪽지가 붙어야 한다 */
  ck('  「여러 PIN 을 한꺼번에」 쪽지가 제 함수 위에 붙었다',
    /여러 PIN 을 한꺼번에[\s\S]{0,160}async function drvPinTakenSet/.test(APP), true);

  /* 서버 스텁으로 **실제** `checkPinDup` 을 돌린다 — 세 방향 × 4업종.
     ★ 묶음 헬퍼 쓰는 법은 `dev78.js` 와 같다 — `makeState({})` 뒤에 `tokens`·`docs`·`env` 를
       손으로 채우고, `call(SRC.admin, S, body, '토큰이름')` 으로 부른다
       (처음에 `{uid, body}` 꼴로 적었다가 네 업종 모두 `undefined` 가 나왔다). */
  const BIZ = ['academy', 'public', 'logistics', 'delivery'];
  (async () => {
    for (const biz of BIZ) {
      const org = biz + '_t1';
      const S = makeState({});
      S.tokens = { ownerTok: { uid: OWNER, firebase: { sign_in_provider: 'password' } } };
      Object.assign(S.docs, {
        ['users/' + OWNER]: { orgId: org, approved: true, withdrawn: false,
                              paidUntil: S.now + 30 * 86400000, plan: 'paid', bizType: biz },
        ['driverPins/' + org + '_car1']: { org: org, carId: 'car1', pinHash: pinHash('1111', org) },
        ['staffPins/' + org + '_st1']: { org: org, staffId: 'st1', pinHash: pinHash('2222', org) },
        ['memberPins/' + org + '_7']: { org: org, memberId: '7', pinHash: pinHash('3333', org) }
      });
      S.env = { FIREBASE_SERVICE_ACCOUNT: '{"project_id":"x"}', OTP_SECRET: SECRET };
      const ask = (pin) => call(SRC.admin, S, { action: 'checkPinDup', org: org, pin: pin }, 'ownerTok');
      const r1 = await ask('1111'), r2 = await ask('2222'), r3 = await ask('3333'), r0 = await ask('9999');
      ck('[' + biz + '] 기사 PIN 겹침을 잡는다',
        (r1.body || {}).dup + '/' + (r1.body || {}).kind, 'true/driver');
      ck('[' + biz + '] 직원 PIN 겹침을 잡는다',
        (r2.body || {}).dup + '/' + (r2.body || {}).kind, 'true/staff');
      ck('[' + biz + '] «회원» PIN 겹침을 잡는다',
        (r3.body || {}).dup + '/' + (r3.body || {}).kind, 'true/member');
      ck('[' + biz + '] 안 겹치면 통과', (r0.body || {}).dup, 'false');
    }
    main2();
  })();
}

function main2() {
  console.log(NL + '════ ③ 출석기기 코드 — 있을 때만 확인 창');
  {
    const i = CODE.indexOf('async function kioskCodeIssue(');
    const body = CODE.slice(i, CODE.indexOf('async function _kioskCodeIssueGo(', i));
    ck('`kioskCodeIssue` 가 `hasCode` 를 본다', /_kioskInfo\s*&&\s*_kioskInfo\.hasCode/.test(body), true);
    ck('  있으면 `showConfirmModal`', /showConfirmModal\(/.test(body), true);
    ck('  확인 창 글에 「바로 끊어져요」', /바로 끊어져요/.test(body), true);
    ck('  단추 글이 「새로 만들기」', /'새로 만들기'/.test(body), true);
    ck('★ **창 안에서만** 서버를 부른다(`issueKioskCode` 가 바깥에 0회)',
      (body.match(/issueKioskCode/g) || []).length, 0);
    const go = CODE.slice(CODE.indexOf('async function _kioskCodeIssueGo('));
    ck('  실제 호출은 `_kioskCodeIssueGo` 안에 있다',
      (go.slice(0, 900).match(/issueKioskCode/g) || []).length, 1);
    ck('  처음 만들 때는 창 없이 그대로(`await _kioskCodeIssueGo`)',
      /await _kioskCodeIssueGo\(\)/.test(body), true);
  }

  console.log(NL + '════ ④ PIN 바꾸기 — 이미 있을 때만 확인 창');
  {
    const i = CODE.indexOf('async function setDriverPinAsk(');
    const body = CODE.slice(i, CODE.indexOf('async function _setDriverPinGo(', i));
    ck('기사 — `hasPin` 을 본다', /_drvInfo\[carId\]\s*&&\s*_drvInfo\[carId\]\.hasPin/.test(body), true);
    ck('  처음 정할 때는 **창 없이** 바로 저장', /if\(!_had\)\s*\{\s*await _setDriverPinGo/.test(body), true);
    ck('  있을 때만 `showConfirmModal`', /showConfirmModal\(/.test(body), true);
    ck('  글에 「묶인 기기가 풀리고」', /묶인 기기가 풀리고/.test(body), true);
    ck('★ **창 밖에서 서버를 안 부른다**(`setDriverPin` 0회)',
      (body.match(/action:'setDriverPin'/g) || []).length, 0);
    const go = CODE.slice(CODE.indexOf('async function _setDriverPinGo('));
    ck('  실제 호출은 `_setDriverPinGo` 안', (go.slice(0, 700).match(/action:'setDriverPin'/g) || []).length, 1);
    ck('  바꿨을 때 토스트가 다르다', /PIN 을 바꿨어요 — 묶인 기기가 풀렸어요/.test(go.slice(0, 900)), true);

    const j = CODE.indexOf('async function saveStaffEdit(');
    const sbody = CODE.slice(j, j + 3000);
    ck('직원 — `saveStaffEdit(id, _okd)` 두 번째 인자', /function saveStaffEdit\(id, _okd\)/.test(sbody), true);
    ck('  이미 PIN 이 있고 새 PIN 이면 확인 창',
      /if\(pin && _had0 && !_okd\)/.test(sbody), true);
    ck('  확인하면 `saveStaffEdit(id, true)` 로 다시', /saveStaffEdit\(id, true\)/.test(sbody), true);
    ck('★ 확인 창보다 **뒤**에서 서버를 부른다',
      sbody.indexOf('if(pin && _had0 && !_okd)') < sbody.indexOf("action:'setStaffPin'"), true);
    ck('  바꿨을 때 토스트가 다르다', /PIN 을 바꿨어요 — 묶인 기기가 풀렸어요/.test(sbody), true);
  }

  console.log(NL + '════ ⑤ 「폰」만 말하는 안내 0건');
  {
    ck('「폰에 묶여요」 0회', (APP.match(/폰에 묶/g) || []).length, 0);
    ck('「처음 로그인한 폰」 0회', (APP.match(/처음 로그인한 폰/g) || []).length, 0);
    /* 「폰을 바꿨」 — v322 가 고친 관리자 문답 한 줄만 남는다(거기에는 「다른 브라우저로」가 함께 있다) */
    const left = (APP.match(/폰을 바꿨/g) || []).length;
    ck('「폰을 바꿨」 은 1회뿐(그 줄에 브라우저 설명이 함께 있다)', left, 1);
    ck('  그 줄에 「다른 브라우저로 들어가려면」', /폰을 바꿨거나 다른 브라우저로 들어가려면/.test(APP), true);
    ck('기사 문답에 「기기·브라우저」', /처음 로그인한 <b>기기·브라우저<\/b>에 묶여요/.test(APP), true);
    const n = (APP.match(/서로 다른 브라우저/g) || []).length;
    ck('「서로 다른 브라우저」가 여러 자리에 있다(5자리 이상)', n >= 5, true, n);
    ck('차량 카드도 「기기나 브라우저」', /기사가 기기나 브라우저를 바꿨으면/.test(APP), true);
    ck('직원 수정 창도 「기기나 브라우저」', /직원이 <b>기기나 브라우저<\/b>를 바꿨으면/.test(APP), true);
    ck('도우미 문답도 「기기·브라우저」',
      /처음 로그인한 <b>기기·브라우저<\/b>에 묶여요 — 기사와 같아요/.test(APP), true);
  }

  console.log(NL + '════ ⑥ 서버·규칙 0줄 · 버전 · 문답 수 · 로그아웃 짝');
  {
    const PREV = process.env.COS_SRC_PREV_REF || T.thisRef(322);
    const THIS = process.env.COS_SRC_NEW_REF || T.thisRef(323);
    const names = cp.execSync('git -C ' + COS_ROOT + ' diff --name-only ' + PREV
      + (THIS ? ' ' + THIS : ''), { maxBuffer: 1 << 24 }).toString().trim().split('\n').filter(Boolean);
    console.log('      (잰 자리: ' + PREV + ' → ' + (THIS || '작업트리') + ')');
    ck('★★ `api/`·`lib/` 0줄', names.filter((f) => /^(api|lib)\//.test(f)).join(','), '');
    ck('★★ `firestore.rules` 0줄', names.indexOf('firestore.rules'), -1);
    ck('★★ `storage.rules` 0줄', names.indexOf('storage.rules'), -1);
    /* ★★ **그 회차 커밋에서** 잰다 — 작업트리로 재면 뒷 회차가 판을 올릴 때마다 깨진다
       (v324 가 324 로 올리자 실제로 그랬다 · 커밋 전에는 작업트리로 떨어진다). */
    ck('`APP_VERSION` 323', (/const APP_VERSION = (\d+);/.exec(T.srcAt(THIS)) || [])[1], '323');
    ck('`version.json` 323', JSON.parse(T.srcAt(THIS, 'version.json')).version, 323);
    const qaN = (src) => {
      const m = /HELP_QA\s*=\s*\[/.exec(src);
      let i = m.index + m[0].length, d = 1, j = i;
      while (d > 0 && j < src.length) { const c = src[j]; if (c === '[') d++; else if (c === ']') d--; j++; }
      return (src.slice(i, j - 1).match(/t:\s*['"]/g) || []).length;
    };
    /* ★★ v327(79-D): **그 회차 커밋의 글**로 센다 — 「v323 회차에는 더하지 않았다」는
       약속이라 작업트리로 재면 뒷 회차가 문답을 더할 때마다 깨진다(79-D 가 셋 더함). */
    ck('문답 수 81 그대로(v323 회차에는 답만 고쳤다)',
      qaN(LF(T.srcAt(process.env.COS_SRC_NEW_REF || T.thisRef(323)))), 81);
    /* 로그아웃 짝 — 이번에 **지웠을 뿐** 새로 만든 전역·칸·리스너가 없다 */
    ck('새 기기 저장 칸 0(`localStorage.setItem` 새 키 0)',
      /setItem\('tkd_(dup|pindup)/.test(CODE), false);
    ck('`csQueueReset` 에 더할 것 없음(겹침 찾기 전역 0)',
      /_pinDup|_dupScan/.test(CODE), false);
    /* 지운 함수가 어디서도 안 불린다(onclick 포함) */
    ck('★ 지운 함수를 부르는 곳 0', /onclick="pinDup/.test(APP), false);
  }

  console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass
    : '✔ ' + pass + '/' + (pass + fail) + ' 전부 통과'));
  console.log('※ 가짜 firebase-admin — 실서비스 Firestore 0 · 진짜 발송 0');
  process.exit(fail ? 1 : 0);
}

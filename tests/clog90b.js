/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드90-B(v363) — 앱 오류 모으기 서버(api/client-log.js) + 화면 거르기 + 새 판 띠 글
   ① 창구: 허용 출처만 · POST 만 · 본문 2KB 넘으면 버림 · 늘 204 · Firestore 쓰기 0 · 로그 한 줄 꼴 `[APP_ERR] v= kind= role= tab= ua= msg= at=`
   ② 개인정보: 전화번호 꼴·전자우편 가림 · 허용 칸만(업체 id·이름·토큰·주소 칸은 와도 버림) · 300자
   ③ 확장 프로그램 오류·파일 없는 Script error. 버림
   ④ 횟수: IP 1분 10 · 1시간 60 · 하루 전체 1,000 (가짜 Firestore 로 rate-limit 한 벌을 돌림) · 넘으면 로그 0 · 204
   ⑤ 화면·서버 거르기 한 벌 맞댐(clogScrub = scrub · 확장 정규식 같음) · 화면은 파일 이름만(쿼리·경로 0)
   ⑥ index.html: 옛 reload(true) 0 · 확인 셋(열 때·보일 때·30분) · `_v` 지우기 · 띠 글 · 저절로 안 하는 때 넷 · 출석 기기 1분 · 문답 글 · api 14개 · 버전 363
   ★ 실서버 0 · 바깥 호출 0 */
const fs = require('fs');
let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 90) + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const TR = require('./thisref.js');
const THIS_REF = TR.thisRef(363);
const SRC = LF(fs.readFileSync(COS_ROOT + '/api/client-log.js', 'utf8'));
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const RLSRC = LF(fs.readFileSync(COS_ROOT + '/lib/rate-limit.js', 'utf8'));

/* 창구를 떠서 rlGuard 를 끼워 돌린다 */
function load(rlGuard) {
  const body = SRC.replace(/^import .*$/m, '').replace('export default async function handler', 'async function handler')
    .replace(/export function /g, 'function ').replace(/export const /g, 'const ');
  return new Function('rlGuard', 'Buffer', body + NL + 'return { handler, clean, scrub, logLine, MAX_BODY, EXT_RE };')(rlGuard, Buffer);
}
function fakeRes() { const r = { code: 0, headers: {}, body: null }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.end = (b) => { r.body = b == null ? null : b; return r; }; r.json = (b) => { r.body = b; return r; }; return r; }
async function call(M, opt) {
  const logs = []; const oe = console.error; console.error = (x) => logs.push(String(x));
  const req = { method: opt.method || 'POST', headers: Object.assign({ origin: opt.origin == null ? 'https://cosroad.com' : opt.origin }, opt.headers || {}), body: opt.body };
  const res = fakeRes();
  try { await M.handler(req, res); } finally { console.error = oe; }
  return { res, logs };
}
const good = { v: 363, kind: 'logistics', role: 'admin', tab: 'payment', ua: 'pc chrome', msg: "Cannot read properties of undefined (reading 'push')", at: 'index.html:4123:17' };

(async () => {
  let rlCalls = 0;
  const M = load(async () => { rlCalls++; return null; });

  console.log('════ ① 창구');
  let r = await call(M, { body: JSON.stringify(good) });
  ck('★ 허용 출처 · 정상 → 204 · 로그 한 줄', r.res.code + '/' + r.logs.length, '204/1');
  ck('★ 로그 꼴', r.logs[0], '[APP_ERR] v=363 kind=logistics role=admin tab=payment ua=pc/chrome msg="Cannot read properties of undefined (reading \'push\')" at=index.html:4123:17');
  r = await call(M, { body: good });
  ck('  몸통이 객체로 와도(application/json) 같은 줄', r.logs.length, 1);
  r = await call(M, { body: JSON.stringify(good), origin: 'https://evil.example' });
  ck('★ 허용 출처 밖 → 204 · 로그 0', r.res.code + '/' + r.logs.length, '204/0');
  r = await call(M, { body: JSON.stringify(good), origin: '' });
  ck('  출처 없음 → 204 · 로그 0', r.res.code + '/' + r.logs.length, '204/0');
  r = await call(M, { method: 'GET', body: JSON.stringify(good) });
  ck('  GET → 204 · 로그 0', r.res.code + '/' + r.logs.length, '204/0');
  r = await call(M, { method: 'OPTIONS' });
  ck('  OPTIONS → 204 · CORS 머리말', r.res.code + '/' + r.res.headers['Access-Control-Allow-Origin'], '204/https://cosroad.com');
  const big = Object.assign({}, good, { msg: 'x'.repeat(2100) });
  r = await call(M, { body: JSON.stringify(big) });
  ck('★ 본문 2KB 넘음 → 버림', r.res.code + '/' + r.logs.length, '204/0');
  r = await call(M, { body: '{깨진' });
  ck('  깨진 JSON → 버림', r.res.code + '/' + r.logs.length, '204/0');
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { msg: '' })) });
  ck('  빈 글 → 버림', r.logs.length, 0);
  ck('★ Firestore 쓰기 글자 0(셈은 rate-limit 한 벌)', /collection\(|\.doc\(|setDoc|\.set\(|firebase-admin/.test(SRC), false);
  ck('  늘 204 — 다른 상태 코드 0', (SRC.match(/status\((?!204)\d+/g) || []).length, 0);

  console.log(NL + '════ ② 개인정보');
  const pii = Object.assign({}, good, { msg: '회원 010-1234-5678 / 01098765432 / +82 10 1234 5678 / 032-123-4567 / a.b@x.co.kr 실패', org: 'academy_acme', name: '홍길동', token: 'eyJabc', addr: '인천 중구', url: 'https://cosroad.com/?org=academy_acme' });
  r = await call(M, { body: JSON.stringify(pii) });
  ck('★ 전화·메일 가림', (r.logs[0] || '').match(/msg="[^"]*"/)[0], 'msg="회원 [번호] / [번호] / [번호] / [번호] / [메일] 실패"');
  ck('★ 허용 칸 밖(업체·이름·토큰·주소·주소창) 로그 0', /academy_acme|홍길동|eyJabc|인천|org=/.test(r.logs.join('')), false);
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { msg: 'y'.repeat(400) })) });
  ck('  글 300자로 자름', ((r.logs[0] || '').match(/msg="(y+)"/) || ['', ''])[1].length, 300);
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { kind: 'x', role: 'root', tab: 'a b<', ua: 'Mozilla/5.0', v: 'abc', at: 'https://cosroad.com/index.html?org=x:1:2' })) });
  ck('  모르는 값은 ? 로(업종·역할·탭·기기·판·위치)', (r.logs[0] || '').replace(/ msg="[^"]*"/, ''), '[APP_ERR] v=? kind=? role=? tab=? ua=? at=?');
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { msg: '줄\n바꿈\t글' })) });
  ck('  줄바꿈은 한 줄로', /\n/.test(r.logs[0] || '\n'), false);

  console.log(NL + '════ ③ 확장 프로그램 · Script error.');
  const ext = [['chrome-extension://abc/inpage.js:1:1', 'x'], ['inpage.js:3:9', 'x'], ['contentscript.js:1:1', 'x'], ['injected.js:2:2', 'x'], ['index.html:1:1', 'at moz-extension://q/a.js']];
  for (const [at, msg] of ext) { r = await call(M, { body: JSON.stringify(Object.assign({}, good, { at: at, msg: msg })) }); ck('★ 버림 · ' + at + ' ' + msg, r.logs.length, 0); }
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { at: ':0:0', msg: 'Script error.' })) });
  ck('★ 파일 없는 Script error. 버림', r.logs.length, 0);
  r = await call(M, { body: JSON.stringify(Object.assign({}, good, { at: 'index.html:9:9', msg: 'Script error.' })) });
  ck('  파일이 있으면 Script error. 도 남김', r.logs.length, 1);

  console.log(NL + '════ ④ 횟수 — 한도에 닿으면 로그 0');
  const M2 = load(async () => ({ code: 429, message: 'x' }));
  r = await call(M2, { body: JSON.stringify(good) });
  ck('★ rlGuard 가 막으면 204 · 로그 0', r.res.code + '/' + r.logs.length, '204/0');
  ck('  셈은 거르기 뒤(버린 것은 안 셈) — 이번 묶음 셈 수', rlCalls, 7);
  /* rate-limit 한 벌을 가짜 Firestore 로 돌린다 */
  const RL = new Function(RLSRC.replace(/^import .*$/mg, '').replace(/export (async )?function /g, '$1function ').replace(/export const /g, 'const ')
    .replace(/sha256\(/g, '__h(') + NL + 'function __h(x){ return String(x); }' + NL + 'return { LIMITS, DAY_CAP, ipLimited, dayCapped };')();
  ck('★ LIMITS client-log = 1분 10 · 1시간 60', JSON.stringify(RL.LIMITS['client-log']), JSON.stringify([[60000, 10], [3600000, 60]]));
  ck('★ DAY_CAP client-log = 1,000', RL.DAY_CAP['client-log'], 1000);
  const store = {};
  const db = { collection: () => ({ doc: (id) => ({ id }) }), runTransaction: async (fn) => fn({ get: async (ref) => ({ exists: !!store[ref.id], data: () => store[ref.id] }), set: (ref, v) => { store[ref.id] = v; } }) };
  const T0 = Date.UTC(2026, 11, 7, 5, 0, 0);
  let ok1 = 0; for (let i = 0; i < 11; i++) if (!(await RL.ipLimited(db, 'client-log', '1.1.1.1', T0 + i * 1000))) ok1++;
  ck('★ 한 IP 1분 — 10 통과 · 11번째 막힘', ok1, 10);
  let ok2 = 0; for (let i = 0; i < 70; i++) if (!(await RL.ipLimited(db, 'client-log', '2.2.2.2', T0 + i * 10000))) ok2++;
  ck('★ 한 IP 1시간 — 60 통과', ok2, 60);
  let ok3 = 0; for (let i = 0; i < 1005; i++) if (!(await RL.dayCapped(db, 'client-log', T0))) ok3++;
  ck('★ 하루 전체 1,000 통과 · 그 뒤 막힘', ok3, 1000);
  ck('  다른 창구 한도 그대로(helper-chat 6/20 · 하루 200)', JSON.stringify(RL.LIMITS['helper-chat']) + RL.DAY_CAP['helper-chat'], JSON.stringify([[60000, 6], [3600000, 20]]) + '200');

  console.log(NL + '════ ⑤ 화면·서버 거르기 한 벌');
  const fnSrc = (name) => { const a = APP.indexOf('function ' + name + '('); return APP.slice(a, APP.indexOf(NL + '}', a) + 2); };
  const C = new Function(fnSrc('clogScrub') + NL + fnSrc('clogFile') + NL + 'return { clogScrub, clogFile };')();
  const samples = ['회원 010-1234-5678 실패', 'tel 01098765432', '+82-10-1234-5678', '02-123-4567', 'a@b.com x', 'line 123', 'id 1234567890', '평범한 글 (reading push)', 'z'.repeat(320)];
  ck('★ clogScrub(화면) = scrub(서버) — 견본 ' + samples.length + '개', samples.every((x) => C.clogScrub(x) === M.scrub(x)), true);
  const extA = (APP.match(/var CLOG_EXT_RE = (\/.*\/i);/) || [])[1], extS = (SRC.match(/const EXT_RE = (\/.*\/i);/) || [])[1];
  ck('★ 확장 오류 정규식 화면 = 서버', !!extA && extA === extS, true);
  ck('★ 화면은 파일 이름만 — 경로·쿼리·해시 0', [C.clogFile('https://cosroad.com/index.html?org=academy_acme#x'), C.clogFile('file:///D:/a/b/index.html'), C.clogFile('')].join('|'), 'index.html|index.html|');
  ck('  화면이 보내는 칸 = 일곱(v·kind·role·tab·ua·msg·at)', (APP.match(/JSON\.stringify\(\{ v: APP_VERSION, kind: kind, role: clogRole\(\), tab: clogTab\(\), ua: clogUa\(\), msg: m, at: at \}\)/) || []).length, 1);
  ck('  같은 오류 기기당 하루 한 번(cos_clog_seen) · 한 페이지 10건', /cos_clog_seen/.test(APP) && /var CLOG_MAX_PAGE = 10;/.test(APP), true);
  ck('  sendBeacon → 안 되면 fetch keepalive(text/plain)', /navigator\.sendBeacon\(CLOG_URL, body\)/.test(APP) && /keepalive: true/.test(APP), true);

  console.log(NL + '════ ⑥ index.html 새 판 띠 · api · 버전');
  ck('★ 옛 location.reload(true) 0(쪽지 글 빼고)', APP.split(NL).filter((l) => /location\.reload\(true\)/.test(l) && !/까닭/.test(l)).length, 0);
  ck('★ 확인 셋 — 열 때 · 보일 때(1분 간격) · 30분(보일 때만)', /verCheck\('open'\)/.test(APP) && /visibilitychange/.test(APP) && /var VER_CHECK_MS = 30 \* 60 \* 1000;/.test(APP) && /verCheck\('timer'\)/.test(APP) && /var VER_VIS_GAP_MS = 60 \* 1000;/.test(APP), true);
  ck('★ 캐시 피하기 — _v 붙여 replace · 뜬 뒤 _v 만 지움', /searchParams\.set\('_v'/.test(APP) && /location\.replace\(verFreshUrl\(\)\)/.test(APP) && /searchParams\.delete\('_v'\)/.test(APP), true);
  ck('★ 띠 글 · ✕ 없음 · 카톡 노랑 아님', /새 판\(v' \+ Number\(v\) \+ '\)이 나왔어요/.test(APP) && /지금 새로고침<\/button>/.test(APP) && !/ver-band[^\n]*kakao/.test(APP), true);
  const auto = fnSrc('verAutoOk');
  ck('★ 저절로 안 하는 때 넷 — 입력(80-C)·창·저장·운행', /liveEditing\(\)/.test(auto) && /_anyPanelOpen\(false\)/.test(auto) && /verSaving\(\)/.test(auto) && /verDriving\(\)/.test(auto), true);
  ck('★ 출석 기기 — 1분 가만히면 저절로', /var VER_KIOSK_IDLE_MS = 60 \* 1000;/.test(APP) && /window\._kioskOrg\) verKioskWatch\(\)/.test(APP), true);
  const qa = (APP.match(/t:'앱 업데이트 \(새 버전 반영\)',\s*a:'([^']*)'/) || [])[1] || '';
  ck('  문답 「앱 업데이트」 = 띠 안내 · (v363)', /새 판\(v○○○\)이 나왔어요 — 지금 새로고침/.test(qa) && /\(v363\)/.test(qa) && /출석 기기는 1분/.test(qa), true);
  const KB = new Function(LF(fs.readFileSync(COS_ROOT + '/lib/helper-kb.js', 'utf8')).replace('export const KB =', 'return'))();
  ck('  지식 사본(앱 넷)에 새 문답 글', ['academy', 'public', 'logistics', 'delivery'].every((k) => KB[k].indexOf('지금 새로고침') >= 0), true);
  ck('★ api 함수 14개(client-log 더함)', fs.readdirSync(COS_ROOT + '/api').filter((f) => f.endsWith('.js')).length, 14);
  const { execSync } = require('child_process');
  const verOf = (ref) => ref ? [(/const APP_VERSION = (\d+);/.exec(LF(execSync('git show ' + ref + ':index.html', { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString())) || [])[1], JSON.parse(execSync('git show ' + ref + ':version.json', { cwd: COS_ROOT }).toString()).version].join('/')
    : [(/const APP_VERSION = (\d+);/.exec(APP) || [])[1], JSON.parse(fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version].join('/');
  ck('  APP_VERSION = version.json = 363 (그 회차 커밋)', verOf(THIS_REF), '363/363');
  ck('  규칙 0줄 · 새 env 0', /process\.env/.test(SRC), false);

  console.log(NL + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
  console.log('※ 실서버 0 — 창구를 떠서 가짜 rlGuard·가짜 Firestore 로 돌림');
  process.exit(fail ? 1 : 0);
})();

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드90-E(v366) — 카카오톡 안 기사 로그인 「서버에 연결하지 못했어요」(원인: http:// 로 열린 화면)
   ① 아홉 화면이 charset 바로 뒤에서 `https.js` 한 벌을 부른다(공유 입구 인라인 script 0 약속 그대로) · http→https · cosroad.com·www 만(시험 주소·다른 곳 0)
   ② 순수 JS SHA-256 = node crypto(500건) · subtle 없을 때만 씀 · 기기 번호 원문 만드는 길(getRandomValues) 0줄 변경
   ③ 단계 코드 넷(E-NET·E-RESP·E-AUTH·E-OPEN) · 기사·출석 기기 두 입구가 한 벌(loginFail) · 옛 「한 catch」 글은 fetch 실패 자리만
   ④ client-log 한 줄 — 코드·종류·오류 이름만 · 서버·규칙 0줄 · 버전 366
   ★ 실서버 0 */
const fs = require('fs'); const crypto = require('crypto');
const { execSync } = require('child_process');
let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 80) + (ok ? '' : '   (기대 ' + want + ')')); };
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const TR = require('./thisref.js');
const THIS_REF = TR.thisRef(366);
const at = (ref, f) => LF(execSync('git show ' + ref + ':' + f, { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8'));
const read = (f) => THIS_REF ? at(THIS_REF, f) : LF(fs.readFileSync(COS_ROOT + '/' + f, 'utf8'));
const PAGES = ['index.html', 'home.html', 's.html', 'notice.html', 'invoice.html', 'payslip.html', 'track.html', 'terms.html', 'privacy.html'];
const APP = read('index.html');
const OLDAPP = at('6d7dfe4', 'index.html');

console.log('════ ① http → https 넘김 줄');
const lineOf = (s) => (s.split(NL).find((l) => l === '<script src="https.js"></script>') || '');
const lines = PAGES.map((f) => lineOf(read(f)));
ck('★ 아홉 화면 모두 있음', lines.filter(Boolean).length, 9);
ck('★ 아홉 줄이 같음 · 넘기는 글은 https.js 한 벌(복사본 0)', new Set(lines).size + '/' + PAGES.filter((f) => /location\.replace\('https:\/\/cosroad\.com'/.test(read(f))).length, '1/0');
ck('  charset 바로 다음 줄', PAGES.every((f) => { const ls = read(f).split(NL); const i = ls.findIndex((l) => /<meta charset=/i.test(l)); return ls[i + 1] === lines[0]; }), true);
const run = (href) => { let to = null; const loc = new URL(href); const L = { protocol: loc.protocol, hostname: loc.hostname, pathname: loc.pathname, search: loc.search, hash: loc.hash, replace: (u) => { to = u; } };
  new Function('location', read('https.js'))(L); return to; };
ck('★ http://cosroad.com → https · 경로·?·# 그대로', run('http://cosroad.com/notice.html?a=1#tok'), 'https://cosroad.com/notice.html?a=1#tok');
ck('★ http://www.cosroad.com → https://cosroad.com', run('http://www.cosroad.com/#x'), 'https://cosroad.com/#x');
ck('  https 는 그대로(넘김 0)', run('https://cosroad.com/index.html'), null);
ck('  시험 주소·다른 곳은 안 넘김(localhost·127.0.0.1·vercel)', [run('http://localhost:3000/index.html'), run('http://127.0.0.1:9/index.html'), run('http://cosroad.vercel.app/x')].join(','), ',,');
ck('  v365 판에는 넘김 줄 0(대조)', lineOf(OLDAPP), '');

console.log(NL + '════ ② 기기 번호 4자리 — subtle 없어도');
const fnSrc = (s, name) => { const a = s.indexOf('function ' + name + '('); return s.slice(a, s.indexOf(NL + '}', a) + 2); };
const sha = new Function(fnSrc(APP, 'sha256HexJs') + NL + 'return sha256HexJs;')();
let mis = 0; const cases = ['', 'abc', '가나다', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(119)];
for (let i = 0; i < 494; i++) cases.push(crypto.randomBytes(16).toString('hex'));
cases.forEach((c) => { if (sha(c) !== crypto.createHash('sha256').update(c, 'utf8').digest('hex')) mis++; });
ck('★ 순수 JS SHA-256 = node crypto (' + cases.length + '건)', mis, 0);
ck('★ subtle 없을 때만 그것을 씀(있으면 종전 subtle)', /if\(!c \|\| !c\.subtle \|\| !c\.subtle\.digest\) return sha256HexJs\(String\(raw\)\)\.slice\(0,4\);/.test(APP) && /c\.subtle\.digest\('SHA-256', b\)/.test(APP), true);
ck('★ 기기 번호 원문 만드는 함수(driverDeviceId) 0줄 변경 → 서버 묶음 그대로(403 0)', fnSrc(APP, 'driverDeviceId') === fnSrc(OLDAPP, 'driverDeviceId'), true);

console.log(NL + '════ ③ 단계별 글 — 한 벌');
ck('★ 코드 넷', ['E-NET', 'E-RESP', 'E-AUTH', 'E-OPEN'].every((c) => APP.indexOf("'" + c + "'") >= 0), true);
const LD = fnSrc(APP, 'loginDriverPin'), LK = fnSrc(APP, 'loginKiosk');
ck('★ 기사 — 네 단계 모두 loginFail', ['E-NET', 'E-RESP', 'E-AUTH', 'E-OPEN'].every((c) => LD.indexOf("loginFail('" + c + "', 'driver'") >= 0), true);
ck('★ 출석 기기 — 네 단계 모두 loginFail', ['E-NET', 'E-RESP', 'E-AUTH', 'E-OPEN'].every((c) => LK.indexOf("loginFail('" + c + "', 'kiosk'") >= 0), true);
ck('  옛 한 덩어리 글 「서버에 연결하지 못했어요」는 두 입구 본문에 0(표에만)', (LD + LK).indexOf('서버에 연결하지 못했어요') < 0, true);
ck('  (대조) v365 두 입구에는 그 글이 둘', ((fnSrc(OLDAPP, 'loginDriverPin') + fnSrc(OLDAPP, 'loginKiosk')).match(/서버에 연결하지 못했어요/g) || []).length, 2);

console.log(NL + '════ ④ client-log · 서버 · 버전');
const LF_ = fnSrc(APP, 'loginFail');
ck('★ client-log 한 줄 — 코드·종류·오류 이름만', /clogSend\('\[login\] ' \+ code \+ ' ' \+ kind \+ ' ' \+ String\(\(err && err\.name\) \|\| ''\), 'login', 0, 0\)/.test(LF_), true);
ck('  업체 번호·PIN·토큰을 넘기지 않음', /code\b.*pin|orgCode|token/.test(LF_.replace(/code \+|code\]|code,|\(code|'code'/g, '')), false);
const diffNames = execSync('git diff --name-only 6d7dfe4' + (THIS_REF ? ' ' + THIS_REF : '') + ' -- api lib firestore.rules storage.rules', { cwd: COS_ROOT }).toString().trim();
ck('★ 서버·규칙 0줄', diffNames, '');
ck('  APP_VERSION = version.json = 366', ((/const APP_VERSION = (\d+);/.exec(APP) || [])[1]) + '/' + JSON.parse(read('version.json')).version, '366/366');

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

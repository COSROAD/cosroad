/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
import { fileURLToPath as _cosF, pathToFileURL } from 'url';
import { dirname as _cosD, resolve as _cosR } from 'path';
const COS_ROOT = _cosR(_cosD(_cosF(import.meta.url)), '..').replace(/\\/g, '/');
/* 코스로드90-G(v368) — 작은 일 묶음
   ① 시험 업체 위치 켜기 — 서버 liveOnFor = 앱 liveAppOn(같은 표) · `_test`·`logistics_test`·`academy_test` 켜짐 · `freezon`·`test`·`_testx`·`a_test_b`·'' 꺼짐 · LIVE_ORGS 그대로
   ② 인앱 판정 — 카카오톡(안드로이드·아이폰)·네이버·인스타·페북·라인 참 · 크롬·삼성인터넷·사파리·앱 WebView(코스로드) 거짓
   ③ 소스 — 403 device 글에 인앱일 때만 한 줄(기사·출석 기기) · 로그인 안내 한 줄 · 머리줄 한 벌(동기화·org·orgDriver 세 자리) ·
      물류·택배 도착 = 마지막 곳 도착 예정(요약·안내 글) · 학원·공공 그대로 · 마스터 줄 줄바꿈·아이디 · 버전
   ★ 실서버 0 */
import fs from 'fs';
import { execSync } from 'child_process';
let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 80) + (ok ? '' : '   (기대 ' + want + ')')); };
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const { thisRef } = await import(pathToFileURL(COS_ROOT + '/tests/thisref.js').href).then((m) => m.default || m);
const THIS_REF = thisRef(368);
const at = (ref, f) => LF(execSync('git show ' + ref + ':' + f, { cwd: COS_ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8'));
const APP = THIS_REF ? at(THIS_REF, 'index.html') : LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const LV = await import(pathToFileURL(COS_ROOT + '/lib/live-core.js').href);
function fnSrc(s, name) { const a = s.indexOf('function ' + name + '('); return s.slice(a, s.indexOf(NL + '}', a) + 2); }
const lineFn = (s, name) => { const a = s.indexOf('function ' + name + '('); return s.slice(a, s.indexOf(NL, a)); };

console.log('════ ① 시험 업체 위치 켜기 — 서버 = 앱');
const appOn = (org) => new Function('var LIVE_APP_ORGS=["_test"]; function getFbOrgId(){ return ' + JSON.stringify(org) + '; }' + NL + lineFn(APP, 'isLiveTestOrg') + NL + fnSrc(APP, 'liveAppOn') + NL + 'return liveAppOn();')();
const IDS = [['_test', true], ['logistics_test', true], ['academy_test', true], ['freezon', false], ['test', false], ['_testx', false], ['a_test_b', false], ['', false], ['academy_acme', false]];
for (const [id, want] of IDS) ck('★ ' + (id || '(빈 값)') + ' → ' + (want ? '켜짐' : '꺼짐') + ' (서버/앱)', LV.liveOnFor(id) + '/' + appOn(id), want + '/' + want);
ck('  LIVE_ORGS 그대로 ["_test"]', JSON.stringify(LV.LIVE_ORGS), '["_test"]');
ck('  두 판정 글이 같은 정규식(/_test$/)', /return \/_test\$\/\.test\(String\(org \|\| ''\)\);/.test(LF(fs.readFileSync(COS_ROOT + '/lib/live-core.js', 'utf8'))) && /return \/_test\$\/\.test\(String\(org\|\|''\)\);/.test(APP), true);

console.log('\n════ ② 인앱 판정');
const inApp = (ua) => new Function('var navigator={userAgent:' + JSON.stringify(ua) + '};' + NL + lineFn(APP, 'isInAppBrowser') + NL + 'return isInAppBrowser();')();
const UAS = [
  ['카톡 안드로이드', 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK/10.9.1', true],
  ['카톡 아이폰', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.1', true],
  ['네이버 앱', 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.0)', true],
  ['인스타그램', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0', true],
  ['페이스북', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]', true],
  ['라인', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Line/14.0.0', true],
  ['크롬', 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', false],
  ['삼성인터넷', 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36', false],
  ['사파리', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', false],
  ['코스로드 앱(WebView)', 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36', false]
];
for (const [n, ua, want] of UAS) ck('★ ' + n + ' → ' + (want ? '인앱' : '아님'), inApp(ua), want);

console.log('\n════ ③ 소스 약속');
const LD = fnSrc(APP, 'loginDriverPin'), LK = fnSrc(APP, 'loginKiosk');
ck('★ 기사·출석 기기 403 device 에 인앱일 때만 한 줄', /j\.why==='device' && isInAppBrowser\(\)\) \? INAPP_DEVICE_HINT/.test(LD) && /j\.why==='device' && isInAppBrowser\(\)\) \? INAPP_DEVICE_HINT/.test(LK), true);
ck('  그 한 줄 글', (APP.match(/var INAPP_DEVICE_HINT = '([^']*)';/) || [])[1], ' — 카카오톡·네이버 앱 안에서 연 화면도 다른 브라우저로 봐요. 평소 쓰던 브라우저(또는 코스로드 앱)로 열어 주세요.');
ck('  로그인 화면 안내 한 줄', /동승 도우미도 여기에서 자기 PIN 으로 들어와요<br\/>카카오톡·네이버 앱 안에서 연 화면은 다른 브라우저로 봐요<\/div>/.test(APP), true);
ck('★ 머리줄 한 벌 — initApp·업체 저장·동기화·org·orgDriver 다섯 자리에서 부름', (APP.match(/orgHeaderSync\(\)/g) || []).length >= 5 && !/getElementById\('org-name-display'\)\.textContent=orgSettings\.name;/.test(APP), true);
ck('★ 물류·택배 요약 도착 = 마지막 곳(없으면 —) · 학원·공공 코스 도착 그대로', /isLogiBiz\(\)\?\(logiLastEta\(\)\|\|'—'\):\(course\?\.arrive\|\|'–'\)/.test(APP), true);
ck('★ 안내 글 — 물류·택배는 곳 수·출발·마지막 곳 도착 예정(없으면 줄 빼기) · 학원·공공 그대로', /isLogiBiz\(\)\s*\n\s*\? `📅 \$\{currentDay\}요일 · \$\{T\('회원'\)\}/.test(APP) && /마지막 곳 도착 예정: \$\{_lastEta\}/.test(APP) && /\$\{orgSettings\.destName\} 도착예정: \$\{course\.arrive\}/.test(APP), true);
ck('★ 마스터 승인 줄 — 줄바꿈 허용 · 단추 묶음 줄어들 수 있음 · 업체 아이디', /class="mst-row" style="[^"]*flex-wrap:wrap;/.test(APP) && /class="mst-btns" style="display:flex;gap:4px;flex:0 1 auto;flex-wrap:wrap;/.test(APP) && /mst-orgid/.test(APP), true);
{ const nm = {}; const re = /^(?:async )?function ([A-Za-z_$][\w$]*)\(/gm; let m; while ((m = re.exec(APP))) nm[m[1]] = (nm[m[1]] || 0) + 1;
  ck('★ 맨 위 같은 이름 함수 0(isLogiBiz 를 두 번 선언하지 않음 — 89-C 함정)', Object.keys(nm).filter((k) => nm[k] > 1).join(','), ''); }
ck('  APP_VERSION = version.json = 368', ((/const APP_VERSION = (\d+);/.exec(APP) || [])[1]) + '/' + JSON.parse(THIS_REF ? at(THIS_REF, 'version.json') : fs.readFileSync(COS_ROOT + '/version.json', 'utf8')).version, '368/368');

console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

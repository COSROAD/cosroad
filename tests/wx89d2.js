/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드89-D2(v374) — 앱 비 효과 캔버스 · 강도 3단계 (스텁 · 글·표 약속)
   ① wxRainLevel 표 — 확률 < 60 약 · 60~79 보통 · ≥ 80 강 · 소나기 최소 보통 · 비/눈 약 · 확률 없음 약
   ② wxFxHtml — 비·소나기 = 캔버스 하나(data-rain) · 비/눈 = 약 캔버스 + 눈 알갱이 24 · 눈 = 알갱이 24(캔버스 0) · 맑음·흐림 = 빈 글
   ③ 엔진 한 벌(rAF 하나 · 떨어진 캔버스 빼기 · RO 끊기 · 숨김 멈춤 · 동작 줄이기) · 두 자리가 pop 을 넘김 · 흐린 톤
   ④ 화면만 — 홈·서버·규칙·sw.js 1097a36(89-D) 과 같음 · 버전 374 */
const fs = require('fs');
const cp = require('child_process');
const { thisRef } = require('./thisref.js');
let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(60) + String(got).slice(0, 80) + (ok ? '' : '   (기대 ' + want + ')')); };
const LF = (s) => String(s).split('\r\n').join('\n');
const BASE = '1097a36';
const gshow = (ref, f) => LF(cp.execSync('git -C ' + COS_ROOT + ' show ' + ref + ':' + f, { maxBuffer: 1 << 28 }).toString());
const THIS = thisRef(374);
const read = (f) => (THIS ? gshow(THIS, f) : LF(fs.readFileSync(COS_ROOT + '/' + f, 'utf8')));
const A = read('index.html');
const fn = (name) => { const i = A.indexOf('function ' + name + '('); let d = 0, j = A.indexOf('{', i); for (let k = j; k < A.length; k++) { if (A[k] === '{') d++; else if (A[k] === '}') { d--; if (!d) return A.slice(i, k + 1); } } return ''; };

console.log('════ ① 강도 표');
const sb = { setTimeout: () => 0 };
new Function('S', 'with(S){ S.wxRainLevel = (function(){ ' + fn('wxRainLevel') + '; return wxRainLevel; })(); S.wxRainScan=function(){}; S.wxFxHtml = (function(){ var wxRainScan=S.wxRainScan, setTimeout=function(){}; ' + fn('wxFxHtml') + '; return wxFxHtml; })(); }')(sb);
const T = [['rain', 0, 'light'], ['rain', 59, 'light'], ['rain', 60, 'normal'], ['rain', 79, 'normal'], ['rain', 80, 'heavy'], ['rain', 100, 'heavy'], ['rain', null, 'light'], ['rain', '', 'light'],
  ['shower', 10, 'normal'], ['shower', 70, 'normal'], ['shower', 85, 'heavy'], ['shower', null, 'normal'], ['sleet', 95, 'light'], ['sleet', 10, 'light']];
for (const [k, p, w] of T) ck('  ' + k + ' ' + p + ' → ' + w, sb.wxRainLevel(k, p), w);

console.log('\n════ ② 효과 글');
const cnt = (s, re) => (s.match(re) || []).length;
const fx = (k, p) => sb.wxFxHtml(k, p);
ck('  비 70 — 캔버스 하나(normal) · 알갱이 0', cnt(fx('rain', 70), /<canvas class="wx-rain" data-rain="normal"/g) + '/' + cnt(fx('rain', 70), /<b /g), '1/0');
ck('  소나기 30 — 캔버스(normal)', /data-rain="normal"/.test(fx('shower', 30)), true);
ck('  비/눈 90 — 약 캔버스 + 눈 알갱이 24', cnt(fx('sleet', 90), /data-rain="light"/g) + '/' + cnt(fx('sleet', 90), /<b /g) + '/' + /wx-fx snow/.test(fx('sleet', 90)), '1/24/true');
ck('★ 눈 — 종전 CSS 알갱이 24 · 캔버스 0', cnt(fx('snow', 80), /<b /g) + '/' + cnt(fx('snow', 80), /canvas/g), '24/0');
ck('  맑음·흐림·구름 — 빈 글', fx('sun', 0) + fx('overcast', 0) + fx('cloud', 0), '');

console.log('\n════ ③ 엔진 한 벌 · 두 자리');
ck('★ 엔진 함수 각 한 번 선언', ['wxRainLevel', 'wxToneSet', 'wxRainDrop', 'wxRainSize', 'wxRainStep', 'wxRainPrune', 'wxRainFrame', 'wxRainKick', 'wxRainScan'].map((x) => cnt(A, new RegExp('function ' + x + '\\(', 'g'))).join(''), '111111111');
ck('  루프는 이미 돌면 다시 걸지 않음', /if\(W\.raf \|\| document\.hidden\) return;/.test(fn('wxRainKick')), true);
ck('  매 프레임 떨어진 캔버스 빼기(isConnected) · 남은 게 없으면 RO 끊기', /isConnected/.test(fn('wxRainPrune')) && /W\.ro\.disconnect\(\)/.test(fn('wxRainPrune')), true);
ck('  숨김·동작 줄이기면 프레임 멈춤', /document\.hidden \|\| wxRainReduce\(\)/.test(fn('wxRainFrame')), true);
ck('  dpr 최대 2 · 폭 비례(900 · 0.35)', /Math\.min\(window\.devicePixelRatio\|\|1, 2\)/.test(fn('wxRainSize')) && /Math\.max\(0\.35, W\/900\)/.test(fn('wxRainSize')), true);
ck('  캔버스 = 상자 맨 뒤(z -1 · isolate) · 누름 통과', /\.wx-box\{position:relative;overflow:hidden;isolation:isolate;\}/.test(A) && /canvas\.wx-rain\{[^}]*z-index:-1;pointer-events:none;/.test(A), true);
ck('★ 두 자리(현황 줄 · 기사 카드)가 pop 을 넘기고 흐린 톤', /wxFxHtml\(t\.kind, t\.pop\)/.test(A) && /wxFxHtml\(t2\.kind, t2\.pop\)/.test(A) && cnt(A, /wxToneSet\((a|b), /g), 2);
ck('  wxFxHtml 부르는 곳 = 둘', cnt(A, /wxFxHtml\(/g) - 1, 2);

console.log('\n════ ④ 화면만');
for (const f of ['home.html', 'lib/weather-core.js', 'api/weather.js', 'sw.js', 'firestore.rules']) ck('  ' + f + ' = ' + BASE, read(f) === gshow(BASE, f), true);
ck('  APP_VERSION = version.json = 374', ((/const APP_VERSION = (\d+);/.exec(A) || [])[1]) + '/' + JSON.parse(read('version.json')).version, '374/374');

console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

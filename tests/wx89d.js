/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드89-D(v373) — 새 홈 배경(봄) + 날씨 그림 7종 (스텁 · 파일·표·글 약속)
   ① 파일 — img/hero spring_day 800·1600·3200 WebP(4:1) · legacy-1600.jpg = 27308b4 홈에 base64 로 박혀 있던 **그 바이트** · img/wx 7종 128×128 WebP
   ② 홈 — base64 그림 0 · 그림 표 한 벌(spring 만 이름 · 나머지 null) · 계절 함수 한 벌 · 시험값 ?hero=/?season= · noscript 옛 그림
   ③ 앱·홈 날씨 그림 표가 같다 · 서버 ICON 꼴 7종을 모두 덮는다 · 서버 weather-core 0줄 · sw.js 0줄 · 버전 373 */
const fs = require('fs');
const cp = require('child_process');
const { thisRef } = require('./thisref.js');
let pass = 0, fail = 0;
const ck = (label, got, want) => { const ok = String(got) === String(want); if (ok) pass++; else fail++; console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(62) + String(got).slice(0, 70) + (ok ? '' : '   (기대 ' + want + ')')); };
const LF = (s) => String(s).split('\r\n').join('\n');
const BASE = '27308b4';
const gshow = (ref, f, raw) => { const b = cp.execSync('git -C ' + COS_ROOT + ' show ' + ref + ':' + f, { maxBuffer: 1 << 26 }); return raw ? b : LF(b.toString()); };
const THIS = thisRef(373);
const read = (f, raw) => (THIS ? gshow(THIS, f, raw) : (raw ? fs.readFileSync(COS_ROOT + '/' + f) : LF(fs.readFileSync(COS_ROOT + '/' + f, 'utf8'))));
/* WebP 크기 — RIFF 머리(VP8 · VP8L · VP8X)에서 바로 읽는다(그림 풀기 0) */
function webpSize(b) {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), alpha: !!(b[20] & 0x10) };
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3FFF), h: 1 + ((v >> 14) & 0x3FFF), alpha: !!((v >> 28) & 1) }; }
  if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3FFF, h: b.readUInt16LE(28) & 0x3FFF, alpha: false };
  return null;
}

console.log('════ ① 파일');
for (const w of [800, 1600, 3200]) {
  const b = read('img/hero/spring_day-' + w + '.webp', true); const s = webpSize(b);
  ck('  spring_day-' + w + '.webp — ' + w + '×' + (w / 4) + ' · 크기', s.w + '×' + s.h + ' ' + (b.length < 300000), w + '×' + (w / 4) + ' true');
}
{
  const OLD = gshow(BASE, 'home.html');
  const m = OLD.match(/src="data:image\/jpeg;base64,([^"]+)"/);
  const old = Buffer.from(m[1], 'base64'), now = read('img/hero/legacy-1600.jpg', true);
  ck('★ legacy-1600.jpg = ' + BASE + ' 홈 base64 그림과 바이트 같음', Buffer.compare(old, now) === 0 && now.length, 93384);
}
const KINDS = ['sun', 'cloud_sun', 'cloud', 'rain', 'shower', 'snow', 'sleet'];
for (const k of KINDS) {
  const b = read('img/wx/' + k + '.webp', true); const s = webpSize(b);
  ck('  img/wx/' + k + '.webp — 128×128 · 투명 · 10KB 미만', s.w + '×' + s.h + ' ' + s.alpha + ' ' + (b.length < 10000), '128×128 true true');
}

console.log('\n════ ② 홈');
const H = read('home.html');
ck('★ base64 그림 0', (H.match(/data:image\//g) || []).length, 0);
ck('  홈 크기 — 그림을 꺼내 가벼워짐(전 ' + gshow(BASE, 'home.html').length + '자)', H.length < 110000, true);
ck('★ 그림 표 한 벌 — spring 만 이름 · 나머지 null', /var HERO=\{ spring:'spring_day', summer:null, autumn:null, winter:null, rain:null, snow:null \};/.test(H), true);
ck('  srcset 800·1600·3200 + sizes 100vw', /var W=\[800,1600,3200\];/.test(H) && /img\.setAttribute\('sizes','100vw'\)/.test(H), true);
ck('  그림 칸 width·height·fetchpriority · noscript 옛 그림', /<img id="hero-img" width="1600" height="400" fetchpriority="high" alt="" \/><noscript><img src="img\/hero\/legacy-1600\.jpg"/.test(H), true);
ck('  시험값 ?hero= · ?season= (그 탭만 · 저장 0)', /q\.get\('hero'\)\|\|q\.get\('season'\)/.test(H) && !/localStorage[^\n]*hero/.test(H), true);
ck('  계절 함수 한 벌(날씨 스크립트가 표 스크립트를 부름)', /function season\(d\)\{ return window\.__cosHero\.season\(d\); \}/.test(H) && (H.match(/\(m>=3&&m<=5\)\?'spring'/g) || []).length === 1, true);
ck('  새 그림이면 SVG 층 0 — sceneDraw 가 hero-new 를 본다', /var heroNew=art\.classList\.contains\('hero-new'\);/.test(H), true);

console.log('\n════ ③ 날씨 그림 표 — 앱 = 홈 · 서버 꼴 전부');
const A = read('index.html');
const appT = (A.match(/var WX_ICON_FILE = (\{[^}]+\});/) || [])[1], homeT = (H.match(/var WXF=(\{[^}]+\});/) || [])[1];
const norm = (t) => JSON.stringify(new Function('return ' + t)());
ck('★ 앱 WX_ICON_FILE = 홈 WXF', norm(appT) === norm(homeT), true);
const ICON = (LF(fs.readFileSync(COS_ROOT + '/lib/weather-core.js', 'utf8')).match(/export const ICON = (\{[^}]+\});/) || [])[1];
ck('  서버 ICON 꼴 일곱을 모두 덮음', Object.keys(new Function('return ' + ICON)()).sort().join(',') === Object.keys(new Function('return ' + appT)()).sort().join(','), true);
ck('  표의 파일이 모두 있음', Object.values(new Function('return ' + appT)()).every((f) => KINDS.indexOf(f) >= 0), true);
ck('★ 서버 lib/weather-core.js · api/weather.js ' + BASE + ' 과 같음', LF(fs.readFileSync(COS_ROOT + '/lib/weather-core.js', 'utf8')) === gshow(BASE, 'lib/weather-core.js') && LF(fs.readFileSync(COS_ROOT + '/api/weather.js', 'utf8')) === gshow(BASE, 'api/weather.js'), true);
ck('  sw.js 0줄(같은 출처 GET 은 그대로 통과)', LF(fs.readFileSync(COS_ROOT + '/sw.js', 'utf8')) === gshow(BASE, 'sw.js'), true);
ck('  앱 세 자리 — 현황 18 · 펼친 칸 24 · 기사 카드 30', /wxIconHtml\(t,18\)/.test(A) && /wxIconHtml\(d,24\)/.test(A) && /wxIconHtml\(t2,30\)/.test(A), true);
ck('  그림이 안 열리면 이모지(onerror · data-e)', /data-e=/.test(A) && /onerror="this\.replaceWith/.test(A), true);
ck('  APP_VERSION = version.json = 373', ((/const APP_VERSION = (\d+);/.exec(A) || [])[1]) + '/' + JSON.parse(read('version.json')).version, '373/373');

console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 · 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
process.exit(fail ? 1 : 0);

/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드86-C — 날씨 창구 (api/weather.js · lib/weather-core.js · v352) · 86-C3(v354): 중기 꺼짐(USE_MID=false) → 기상청 1회 · 단기에서 온 날만 · 빈 칸 0
   보는 것
     ① 격자 변환 — 기상청 공식 격자 표(가이드 첨부 엑셀 · 393행) · 시도 행 전부 정확 · 나머지 98% 이상 정확 · 틀려도 ±1
     ② 발표 시각 — 단기 Base_time 8회 + 10분 · 중기 18시(2026-11-26 이후 하루 한 번) + 30분
     ③ 하루 요약 — 단기(TMN/TMX · TMP · POP 최대 · SKY 낮 최빈 · PTY 가장 센 것) · 중기(18시 = 5~10일 · 06시 = 4일부터) · 7일 묶기(단기 먼저)
     ④ 창구 — 가짜 기상청으로: 7일 · CORS(코스로드 셋만) · 캐시(둘째는 기상청 0·횟수 셈 0) · 실패 → { ok:false } 200 ·
        키 둘(첫 키가 키 오류면 둘째 한 번) · 키 없음 · 잘못된 좌표 · 기록에 키 값 0
   ★ 진짜 기상청 호출 0(가짜 fetch) · 실서버 0 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 50) + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const KST = 9 * 3600 * 1000;
const at = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h, mi || 0) - KST;     /* KST 시각 → ms */

(async () => {
const W = await import(pathToFileURL(COS_ROOT + '/lib/weather-core.js').href);

console.log('════ ① 격자 변환 — 기상청 공식 표');
{
  const fx = JSON.parse(fs.readFileSync(COS_ROOT + '/tests/fixtures/kma86c_grid.json', 'utf8'));
  let exact = 0, near = 0, far = [], sidoBad = [];
  fx.rows.forEach((r) => {
    const g = W.latLonToGrid(r[5], r[6]);
    const dx = Math.abs(g.nx - r[3]), dy = Math.abs(g.ny - r[4]);
    if (!dx && !dy) exact++; else if (dx <= 1 && dy <= 1) near++; else far.push(r.slice(0, 3).join(' '));
    if (r[1] === '' && r[2] === '' && (dx || dy)) sidoBad.push(r[0]);
  });
  const n = fx.rows.length;
  ck('★ 시도 행 — 전부 정확', sidoBad.length + ' ' + sidoBad.join(','), '0 ');
  ck('★ 정확 98% 이상', (exact / n >= 0.98) + ' (' + exact + '/' + n + ')', 'true (' + exact + '/' + n + ')');
  ck('  틀린 것도 ±1 격자 안(경계 동네)', far.length + ' ' + far.slice(0, 3).join(' / '), '0 ');
  ck('  서울(가이드 예 · 60,127)', JSON.stringify(W.latLonToGrid(37.5635694, 126.9800083)), '{"nx":60,"ny":127}');
  ck('  부산 98,76 · 제주 53,38 · 강릉 92,131', [W.latLonToGrid(35.1770194, 129.0769528), W.latLonToGrid(33.4963111, 126.5332083), W.latLonToGrid(37.7491361, 128.8784972)].map((g) => g.nx + ',' + g.ny).join(' · '), '98,76 · 53,38 · 92,131');
  ck('  시도 표 17 · 격자가 공식 공식과 같다', W.SIDO.length + '/' + W.SIDO.every((s) => { const g = W.latLonToGrid(s.lat, s.lon); return g.nx === s.nx && g.ny === s.ny; }), '17/true');
  ck('  가까운 도시 — 강릉 바닷가 → 강원영동(11D20000)', W.nearestCity(37.75, 128.9).land, '11D20000');
  ck('  가까운 도시 — 춘천 → 강원영서(11D10000)', W.nearestCity(37.88, 127.73).land, '11D10000');
  ck('  한국 밖 좌표 거절', W.latLonOk(40, 127) + '/' + W.latLonOk(37.5, 127), 'false/true');
}

console.log(NL + '════ ② 발표 시각');
{
  const sb = (h, mi) => { const b = W.shortBase(at(2026, 12, 6, h, mi)); return b.date + ' ' + b.time; };
  ck('★ 02:09 → 어제 23시', sb(2, 9), '20261205 2300');
  ck('  02:10 → 오늘 02시(가이드 「API 제공 시간 02:10」)', sb(2, 10), '20261206 0200');
  ck('  11:35 → 11시', sb(11, 35), '20261206 1100');
  ck('  23:59 → 23시', sb(23, 59), '20261206 2300');
  ck('  00:30 → 어제 23시', sb(0, 30), '20261205 2300');
  ck('★ 중기 18:29 → 어제 18시 · 18:30 → 오늘 18시', W.midTmFc(at(2026, 12, 6, 18, 29)) + ' · ' + W.midTmFc(at(2026, 12, 6, 18, 30)), '202612051800 · 202612061800');
  ck('  오전에는 어제 18시(06시 발표는 2026-11-26 부터 없음)', W.midTmFc(at(2026, 12, 6, 9, 0)), '202612051800');
}

console.log(NL + '════ ③ 하루 요약');
const mk = (date, time, cat, v) => ({ fcstDate: date, fcstTime: time, category: cat, fcstValue: String(v) });
const SHORT = [];
['20261206', '20261207', '20261208', '20261209', '20261210'].forEach((d, i) => {
  for (let h = 0; h < 24; h += (i < 3 ? 1 : 3)) {
    const tm = String(h).padStart(2, '0') + '00';
    SHORT.push(mk(d, tm, 'TMP', -3 + i + Math.round(h / 3)));
    SHORT.push(mk(d, tm, 'SKY', (i === 1 ? 4 : (h % 6 === 0 ? 3 : 1))));
    SHORT.push(mk(d, tm, 'PTY', (i === 2 && h === 15) ? 3 : (i === 3 && h === 9 ? 1 : 0)));
    SHORT.push(mk(d, tm, 'POP', (i === 2 ? 70 : 10 + h)));
  }
  if (i === 1) { SHORT.push(mk(d, '0600', 'TMN', -6)); SHORT.push(mk(d, '1500', 'TMX', 4)); }
});
const S = W.summarizeShort(SHORT);
ck('★ 오늘 — TMP 최소·최대 · POP 최대 · 맑음', JSON.stringify(S['20261206']), '{"min":-3,"max":5,"pop":33,"kind":"sun"}');
ck('  내일 — TMN·TMX 가 있으면 그것 · 흐림', S['20261207'].min + '/' + S['20261207'].max + '/' + S['20261207'].kind, '-6/4/overcast');
ck('  모레 — 15시 눈 한 번 → 눈 · 강수확률 70', S['20261208'].kind + '/' + S['20261208'].pop, 'snow/70');
ck('  글피 — 9시 비 → 비', S['20261209'].kind, 'rain');
ck('  꼴 — PTY 우선 · SKY 1/3/4', [W.kindOf(1, 0), W.kindOf(3, 0), W.kindOf(4, 0), W.kindOf(4, 1), W.kindOf(1, 2), W.kindOf(1, 3), W.kindOf(1, 4)].join(','), 'sun,cloud,overcast,rain,sleet,snow,shower');
ck('  중기 글 — 흐리고 비/구름많고 비/눈/흐리고 눈/맑음/소나기', ['흐리고 비', '구름많고 비/눈', '흐리고 눈', '맑음', '구름많고 소나기', '흐림'].map(W.kindOfWf).join(','), 'rain,sleet,snow,sun,shower,overcast');
const LAND18 = { regId: '11B00000', wf5Am: '맑음', wf5Pm: '구름많음', wf6Am: '흐리고 비', wf6Pm: '흐림', wf7Am: '구름많고 눈', wf7Pm: '맑음', wf8: '맑음', wf9: '흐림', wf10: '맑음',
  rnSt5Am: 10, rnSt5Pm: 20, rnSt6Am: 60, rnSt6Pm: 30, rnSt7Am: 50, rnSt7Pm: 10, rnSt8: 0, rnSt9: 30, rnSt10: 10 };
const TA18 = { regId: '11B10101', taMin5: -7, taMax5: 2, taMin6: -4, taMax6: 3, taMin7: -9, taMax7: -1, taMin8: -5, taMax8: 4, taMin9: -3, taMax9: 5, taMin10: -2, taMax10: 6 };
const M = W.summarizeMid(LAND18, TA18, '202612051800');
ck('★ 중기 18시(12/5) — 5일 뒤 = 12/10', JSON.stringify(M['20261210']), '{"min":-7,"max":2,"pop":20,"kind":"cloud"}');
ck('  6일 뒤 12/11 — 오전 비 → 비 · 강수 60', M['20261211'].kind + '/' + M['20261211'].pop, 'rain/60');
ck('  7일 뒤 12/12 — 눈', M['20261212'].kind, 'snow');
ck('  4일째 칸 없음(18시 발표)', !!M['20261209'], false);
const M06 = W.summarizeMid({ wf4Am: '맑음', wf4Pm: '맑음', rnSt4Am: 0, rnSt4Pm: 10 }, { taMin4: 1, taMax4: 9 }, '202611250600');
ck('  06시 발표(옛 자료)는 4일째부터', JSON.stringify(M06['20261129']), '{"min":1,"max":9,"pop":10,"kind":"sun"}');
const NOW = at(2026, 12, 6, 11, 35);
const days = W.buildDays(S, M, NOW);
ck('★ 7일 — 오늘~12/12 · 단기 다섯 + 중기 둘', days.map((d) => d.date.slice(5) + d.src[0]).join(','), '12-06s,12-07s,12-08s,12-09s,12-10s,12-11m,12-12m');
ck('  12/10 은 단기·중기 둘 다 있어도 단기(더 정확)', days[4].src + '/' + days[4].min, 'short/1');
ck('  아이콘·글', days.map((d) => d.icon).join('') + ' ' + days[2].word, '☀️☁️❄️🌧️⛅🌧️❄️ 눈');
ck('  응답 꼴 — 칸 이름', Object.keys(days[0]).join(','), 'date,min,max,pop,kind,icon,word,src');
ck('★ 86-C3 최저·최고가 빈 날은 뺀다(「—」 칸 0)', W.buildDays({ '20261206': { min: 1, max: 5, pop: 0, kind: 'sun' }, '20261207': { min: null, max: 4, pop: 10, kind: 'cloud' }, '20261208': { min: 0, max: null, pop: 0, kind: 'sun' }, '20261209': { min: -1, max: 3, pop: 20, kind: 'rain' } }, {}, NOW).map((d) => d.date.slice(5)).join(','), '12-06,12-09');
ck('★ 86-C3 USE_MID = false(중기 꺼짐 · 함수는 그대로)', W.USE_MID + '/' + (typeof W.summarizeMid) + '/' + (typeof W.midTmFc), 'false/function/function');
ck('  기상청 오류 코드 → err', JSON.stringify(W.itemsOf({ response: { header: { resultCode: '22' } } })), '{"err":"kma22"}');

console.log(NL + '════ ④ 창구 (가짜 기상청 · 진짜 호출 0)');
{
  /* api/weather.js 를 떠서 import 두 줄을 가짜로 바꿔 돌린다 */
  const src = fs.readFileSync(COS_ROOT + '/api/weather.js', 'utf8').replace(/\r\n/g, '\n');
  const W = await import(pathToFileURL(COS_ROOT + '/lib/weather-core.js').href);
  const body = src.replace(/^import \{ rlGuard \} from '\.\.\/lib\/rate-limit\.js';$/m, '')
    .replace(/^import \* as W from '\.\.\/lib\/weather-core\.js';$/m, '')
    .replace('export default async function handler', 'return async function handler');
  const mkHandler = (env, fetchImpl, rl, now, Wx) => {
    const logs = [];
    const fn = new Function('W', 'rlGuard', 'fetch', 'process', 'console', 'Date', body);
    const D = class extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
    const h = fn(Wx || W, rl, fetchImpl, { env }, { log: (m) => logs.push(String(m)) }, D);
    h.logs = logs;
    return h;
  };
  const shortJson = { response: { header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' }, body: { items: { item: SHORT } } } };
  const landJson = { response: { header: { resultCode: '00' }, body: { items: { item: [{ regId: '11B00000', wf5Am: '맑음', wf5Pm: '맑음', wf6Am: '흐리고 비', wf6Pm: '흐림', wf7Am: '구름많음', wf7Pm: '맑음', rnSt5Am: 0, rnSt5Pm: 10, rnSt6Am: 60, rnSt6Pm: 40, rnSt7Am: 20, rnSt7Pm: 10 }] } } } };
  const taJson = { response: { header: { resultCode: '00' }, body: { items: { item: [{ regId: '11B10101', taMin5: -5, taMax5: 3, taMin6: -2, taMax6: 4, taMin7: -6, taMax7: 1 }] } } } };
  const NOW = at(2026, 12, 6, 11, 35);
  const fake = (calls, over) => async (url) => {
    calls.push(String(url));
    const u = String(url);
    if (over && over(u)) return over(u);
    const j = /getVilageFcst/.test(u) ? shortJson : /getMidLandFcst/.test(u) ? landJson : taJson;
    return { text: async () => JSON.stringify(j) };
  };
  const req = (q, origin, method) => ({ method: method || 'GET', query: q, headers: { origin: origin || 'https://cosroad.com' } });
  const resOf = () => { const r = { h: {}, code: 0, body: null }; r.setHeader = (k, v) => { r.h[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
  let rlCalls = 0;
  const rl = async () => { rlCalls++; return null; };
  const ENV = { KMA_SERVICE_KEY: 'KMA-TEST-KEY+/=', DATA_GO_KR_KEY: 'DGK-TEST-KEY' };
  const calls = [];
  const H = mkHandler(ENV, fake(calls), rl, NOW);
  const r1 = resOf(); await H(req({ sido: 'seoul' }), r1);
  ck('★ 시도(서울) → ok · 단기에서 온 날만(5일) · 출처 기상청', r1.code + '/' + r1.body.ok + '/' + r1.body.days.length + '/' + r1.body.src + '/' + r1.body.area, '200/true/5/기상청/서울');
  ck('★ 86-C3 기상청 호출 1(단기만 · 중기 0)', calls.length + ' ' + calls.map((u) => (/getVilageFcst/.test(u) ? 'S' : /Land/.test(u) ? 'L' : 'T')).join(''), '1 S');
  ck('  날마다 최저·최고가 있다(「—」 0) · 모두 단기', r1.body.days.every((d) => d.min != null && d.max != null && d.src === 'short'), true);
  ck('  단기 요청 칸 — base 1100 · 격자 60,127 · JSON · 1~2000행', /base_date=20261206&base_time=1100&nx=60&ny=127/.test(calls[0]) && /dataType=JSON/.test(calls[0]) && /numOfRows=2000/.test(calls[0]), true);
  {
    /* 켤 수 있게 — USE_MID 를 참으로 준 판은 예전처럼 세 번 · 중기 칸 그대로 · 7일 */
    const cm = [];
    const HM = mkHandler(ENV, fake(cm), async () => null, NOW, Object.assign({}, W, { USE_MID: true }));
    const rm = resOf(); await HM(req({ sido: 'seoul' }), rm);
    ck('  USE_MID 를 켜면 — 호출 셋(SLT) · 중기 칸(regId·tmFc 어제 18시) · 7일', cm.length + ' ' + cm.map((u) => (/getVilageFcst/.test(u) ? 'S' : /Land/.test(u) ? 'L' : 'T')).join('') + '/' + (/regId=11B00000&tmFc=202612051800/.test(cm[1]) && /regId=11B10101&tmFc=202612051800/.test(cm[2])) + '/' + rm.body.days.length, '3 SLT/true/7');
  }
  ck('  키 = 인코딩(디코딩 키는 한 번 인코딩)', /serviceKey=KMA-TEST-KEY%2B%2F%3D&/.test(calls[0]), true);
  ck('  Cache-Control 30분', r1.h['cache-control'], 'public, s-maxage=1800, stale-while-revalidate=600');
  ck('  횟수 셈 1번(기상청 부르기 전)', rlCalls, 1);
  const r2 = resOf(); await H(req({ sido: 'seoul' }), r2);
  ck('★ 같은 30분 안 둘째 — 기상청 0 · 셈 0(캐시)', calls.length + '/' + rlCalls + '/' + r2.body.ok, '1/1/true');
  const r3 = resOf(); await H(req({ lat: '37.56', lng: '126.98' }), r3);
  ck('  좌표(서울 시청 근처) = 같은 격자 → 캐시', calls.length + '/' + r3.body.nx + ',' + r3.body.ny, '1/60,127');
  /* CORS */
  ck('★ CORS 코스로드 주소는 그대로 돌려줌', r1.h['access-control-allow-origin'], 'https://cosroad.com');
  const r4 = resOf(); await H(req({ sido: 'seoul' }, 'https://evil.example'), r4);
  ck('  남의 주소 → 코스로드 첫 주소(브라우저가 막는다)', r4.h['access-control-allow-origin'], 'https://cosroad.com');
  const r5 = resOf(); await H(req({}, 'https://www.cosroad.com', 'OPTIONS'), r5);
  ck('  OPTIONS 200 · GET 만', r5.code + '/' + r5.h['access-control-allow-methods'], '200/GET, OPTIONS');
  /* 실패 */
  const c2 = [];
  const H2 = mkHandler(ENV, fake(c2, () => ({ text: async () => JSON.stringify({ response: { header: { resultCode: '22' } } }) })), rl, NOW);
  const r6 = resOf(); await H2(req({ sido: 'busan' }), r6);
  ck('★ 기상청 한도 초과(22) → { ok:false } 200 · 짧은 캐시', r6.code + '/' + r6.body.ok + '/' + r6.body.why + '/' + r6.h['cache-control'], '200/false/kma/public, s-maxage=300');
  ck('  한도 초과는 둘째 키로 안 간다(키 문제가 아님)', c2.filter((u) => /DGK/.test(u)).length, 0);
  const c3 = [];
  const H3 = mkHandler(ENV, fake(c3, (u) => (/KMA-TEST/.test(u) ? { text: async () => '<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>' } : null)), rl, NOW);
  const r7 = resOf(); await H3(req({ sido: 'daegu' }), r7);
  ck('★ 첫 키 미등록(30, XML) → DATA_GO_KR_KEY 로 한 번 → ok', r7.body.ok + '/' + c3.filter((u) => /DGK-TEST-KEY/.test(u)).length, 'true/1');
  const c4 = [];
  const H4 = mkHandler({}, fake(c4), rl, NOW);
  const r8 = resOf(); await H4(req({ sido: 'seoul' }), r8);
  ck('  키 없음 → ok:false · 기상청 0', r8.body.ok + '/' + c4.length, 'false/0');
  const c5 = [];
  const H5 = mkHandler(ENV, async (u) => { c5.push(u); throw new Error('망 끊김'); }, rl, NOW);
  const r9 = resOf(); await H5(req({ sido: 'jeju' }), r9);
  ck('  망 끊김 → ok:false 200', r9.code + '/' + r9.body.ok, '200/false');
  const r10 = resOf(); await H(req({ lat: '45', lng: '127' }), r10);
  ck('  한국 밖 좌표 → ok:false latlng', r10.body.why, 'latlng');
  const r11 = resOf(); await H(req({ sido: 'tokyo' }), r11);
  ck('  모르는 시도 → ok:false sido', r11.body.why, 'sido');
  const busy = mkHandler(ENV, fake([]), async () => ({ code: 429, message: 'x' }), NOW);
  const r12 = resOf(); await busy(req({ sido: 'ulsan' }), r12);
  const c6 = [];
  const H6 = mkHandler(ENV, fake(c6, (u) => (/getVilageFcst/.test(u) ? { text: async () => JSON.stringify({ response: { header: { resultCode: '03' } } }) } : null)), rl, NOW);
  const r13 = resOf(); await H6(req({ sido: 'gwangju' }), r13);
  ck('★ 86-C3 단기 실패(03) → ok:false(중기로 메우지 않음) · 중기 호출 0', r13.body.ok + '/' + r13.body.why + '/' + c6.filter((u) => /MidFcst/.test(u)).length, 'false/kma/0');
  ck('  횟수 제한에 걸리면 → ok:false busy(200)', r12.code + '/' + r12.body.why, '200/busy');
  const allLogs = [H, H2, H3, H4, H5].map((h) => h.logs.join(NL)).join(NL);
  ck('★ 기록에 키 값 0', /KMA-TEST-KEY|DGK-TEST-KEY/.test(allLogs), false);
  ck('  응답에도 키 값 0', /KMA-TEST|DGK-TEST/.test(JSON.stringify([r1.body, r6.body, r7.body, r8.body])), false);
}

console.log(NL + '════ ⑤ 횟수 제한 · 자리');
{
  const RL = fs.readFileSync(COS_ROOT + '/lib/rate-limit.js', 'utf8');
  ck('★ lib/rate-limit.js weather — 1분 30 · 1시간 300 · 하루 2,500', /'weather': \[\[MIN, 30\], \[HOUR, 300\]\]/.test(RL) && /'weather': 2500/.test(RL), true);
  const API = fs.readFileSync(COS_ROOT + '/api/weather.js', 'utf8');
  ck('  세는 자리는 「캐시에 없을 때」 기상청 부르기 전', /if \(!\(cacheGet\(sk, now\)[\s\S]{0,80}\)\) \{\n    const rl = await rlGuard\(req, 'weather', now\);/.test(API.replace(/\r\n/g, '\n')), true);
  ck('  firebase-admin 을 맨 위에서 안 부른다', /^import .*firebase-admin/m.test(API), false);
  const n = fs.readdirSync(COS_ROOT + '/api').filter((f) => f.endsWith('.js') && f !== 'client-log.js').length; /* 90-B(v363)가 더한 오류 모으기 창구도 뺀다 — 그 회차 묶음(clog90b)이 14를 잰다 */
  ck('  api 함수 13개(Pro 제한 없음 · 지시문)', n, 13);
}

console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 가짜 기상청 — 진짜 호출 0 · 키는 가짜 글자');
process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

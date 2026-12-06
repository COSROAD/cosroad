/* ══ 날씨 한 벌 — 기상청 단기예보(·중기예보) → 「며칠 하루 요약」 (86-C · v352 · 86-C3 v354) ═════════
   ★★ 86-C3(사장님 12-06 15:03 「중기는 사용 안 해도 돼요」): **중기 호출을 끈다** — `USE_MID = false` 한 칸.
      중기 표·함수(`MID_CITIES`·`midTmFc`·`summarizeMid`)는 **지우지 않는다**(켜면 그대로 돈다) · 꺼진 동안 날씨는 **단기에서 온 날만**(보통 4~5일).
   firebase-admin·바깥 호출을 **안 한다**(순수 계산만) — `api/weather.js` 가 부르고, 묶음이 그대로 떠서 잰다.
   근거(검증 3원칙 A) = **기상청 공식 활용가이드 원문**(공공데이터포털 첨부 · 2026-12-06 받음):
     · 단기예보: 「단기예보조회서비스_API활용가이드_261019.docx」 + 「…격자_위경도(2610).xlsx」
     · 중기예보: 「기상청28_중기예보 조회서비스_오픈API활용가이드_261127.docx」 + 「중기예보_중기기온예보구역코드_2025.12.xlsx」
   ★ 대조표는 결과_86C 2절 · 격자 공식은 가이드 C 코드(map_conv · lamcproj)를 그대로 옮겼다. */

/* ── 격자 변환 (가이드 「격자_위경도」 C 코드 그대로) ──
   Re 6371.00877 · grid 5.0 · slat1 30 · slat2 60 · olon 126 · olat 38 · xo 210/grid · yo 675/grid
   · 정수 격자 = (int)(x + 1.5) — map_conv 의 반올림 그대로 */
export function latLonToGrid(lat, lon) {
  const PI = Math.asin(1.0) * 2.0, DEGRAD = PI / 180.0;
  const Re = 6371.00877, grid = 5.0, slat1d = 30.0, slat2d = 60.0, olond = 126.0, olatd = 38.0;
  const xo = 210 / grid, yo = 675 / grid;
  const re = Re / grid;
  const slat1 = slat1d * DEGRAD, slat2 = slat2d * DEGRAD, olon = olond * DEGRAD, olat = olatd * DEGRAD;
  let sn = Math.tan(PI * 0.25 + slat2 * 0.5) / Math.tan(PI * 0.25 + slat1 * 0.5);
  sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
  let sf = Math.tan(PI * 0.25 + slat1 * 0.5);
  sf = Math.pow(sf, sn) * Math.cos(slat1) / sn;
  let ro = Math.tan(PI * 0.25 + olat * 0.5);
  ro = re * sf / Math.pow(ro, sn);
  let ra = Math.tan(PI * 0.25 + Number(lat) * DEGRAD * 0.5);
  ra = re * sf / Math.pow(ra, sn);
  let theta = Number(lon) * DEGRAD - olon;
  if (theta > PI) theta -= 2.0 * PI;
  if (theta < -PI) theta += 2.0 * PI;
  theta *= sn;
  const x = ra * Math.sin(theta) + xo;
  const y = ro - ra * Math.cos(theta) + yo;
  return { nx: Math.trunc(x + 1.5), ny: Math.trunc(y + 1.5) };
}

/* 한국 육지 근처만 받는다(좌표 오타·바다 한가운데 막기) */
export function latLonOk(lat, lon) {
  const a = Number(lat), o = Number(lon);
  return isFinite(a) && isFinite(o) && a >= 32.8 && a <= 38.8 && o >= 124.4 && o <= 131.0;
}

/* ── 지역 표 ── 시도 17(홈페이지 고르기) + 중기 지역을 고를 도시들
   좌표·격자 = 가이드 격자 엑셀의 그 행 · 중기기온 코드 = 「중기기온예보구역코드_2025.12」 · 중기육상 = 같은 표의 「A」 구역
   ★ 2026-07-01 「전남광주통합특별시」(격자 엑셀 1단계)는 홈 고르기에서 **광주·전남 두 칸**으로 남겼다(사람이 찾는 이름). */
export const SIDO = [
  { key: 'seoul',    label: '서울', lat: 37.5635694, lon: 126.9800083, nx: 60,  ny: 127, ta: '11B10101', land: '11B00000' },
  { key: 'busan',    label: '부산', lat: 35.1770194, lon: 129.0769528, nx: 98,  ny: 76,  ta: '11H20201', land: '11H20000' },
  { key: 'daegu',    label: '대구', lat: 35.8685417, lon: 128.6035528, nx: 89,  ny: 90,  ta: '11H10701', land: '11H10000' },
  { key: 'incheon',  label: '인천', lat: 37.4532333, lon: 126.7073528, nx: 55,  ny: 124, ta: '11B20201', land: '11B00000' },
  { key: 'gwangju',  label: '광주', lat: 35.1431,    lon: 126.9251778, nx: 60,  ny: 74,  ta: '11F20501', land: '11F20000' },
  { key: 'daejeon',  label: '대전', lat: 36.3471194, lon: 127.3865667, nx: 67,  ny: 100, ta: '11C20401', land: '11C20000' },
  { key: 'ulsan',    label: '울산', lat: 35.5354083, lon: 129.3136889, nx: 102, ny: 84,  ta: '11H20101', land: '11H20000' },
  { key: 'sejong',   label: '세종', lat: 36.4800121, lon: 127.2890691, nx: 66,  ny: 103, ta: '11C20404', land: '11C20000' },
  { key: 'gyeonggi', label: '경기', lat: 37.3010111, lon: 127.0122222, nx: 60,  ny: 121, ta: '11B20601', land: '11B00000' },
  { key: 'gangwon',  label: '강원', lat: 37.8785417, lon: 127.7324417, nx: 73,  ny: 134, ta: '11D10301', land: '11D10000' },
  { key: 'chungbuk', label: '충북', lat: 36.5839972, lon: 127.5117306, nx: 69,  ny: 106, ta: '11C10301', land: '11C10000' },
  { key: 'chungnam', label: '충남', lat: 36.5983611, lon: 126.6629083, nx: 55,  ny: 106, ta: '11C20104', land: '11C20000' },
  { key: 'jeonbuk',  label: '전북', lat: 35.8205389, lon: 127.1427111, nx: 63,  ny: 89,  ta: '11F10201', land: '11F10000' },
  { key: 'jeonnam',  label: '전남', lat: 34.8087889, lon: 126.3944194, nx: 50,  ny: 67,  ta: '21F20801', land: '11F20000' },
  { key: 'gyeongbuk',label: '경북', lat: 36.5654639, lon: 128.7316222, nx: 91,  ny: 106, ta: '11H10501', land: '11H10000' },
  { key: 'gyeongnam',label: '경남', lat: 35.2540033, lon: 128.6401544, nx: 90,  ny: 77,  ta: '11H20301', land: '11H20000' },
  { key: 'jeju',     label: '제주', lat: 33.4963111, lon: 126.5332083, nx: 53,  ny: 38,  ta: '11G00201', land: '11G00000' }
];
/* 좌표로 들어올 때 중기 지역을 고를 도시(시도 대표 + 지역이 갈리는 곳) — 가까운 도시 하나 */
const MID_CITIES = SIDO.concat([
  { key: 'gangneung', label: '강릉', lat: 37.7491361, lon: 128.8784972, ta: '11D20501', land: '11D20000' },
  { key: 'wonju',     label: '원주', lat: 37.3390833, lon: 127.9220556, ta: '11D10401', land: '11D10000' },
  { key: 'chungju',   label: '충주', lat: 36.9881806, lon: 127.9281444, ta: '11C10101', land: '11C10000' },
  { key: 'cheonan',   label: '천안', lat: 36.804125,  lon: 127.1524667, ta: '11C20301', land: '11C20000' },
  { key: 'gunsan',    label: '군산', lat: 35.9646417, lon: 126.7388444, ta: '21F10501', land: '11F10000' },
  { key: 'yeosu',     label: '여수', lat: 34.7573111, lon: 127.6643861, ta: '11F20401', land: '11F20000' },
  { key: 'pohang',    label: '포항', lat: 36.0056861, lon: 129.3616667, ta: '11H10201', land: '11H10000' },
  { key: 'seogwipo',  label: '서귀포', lat: 33.2540601, lon: 126.55955, ta: '11G00401', land: '11G00000' }
]);
export function sidoByKey(k) { return SIDO.find((s) => s.key === String(k || '')) || null; }
export function nearestCity(lat, lon) {
  let best = null, bd = Infinity;
  const kx = Math.cos(Number(lat) * Math.PI / 180);
  MID_CITIES.forEach((c) => {
    const d = Math.pow((c.lat - lat), 2) + Math.pow((c.lon - lon) * kx, 2);
    if (d < bd) { bd = d; best = c; }
  });
  return best;
}

/* ── 시각 (서버 KST · 폰 시계를 안 본다) ── */
const KST = 9 * 3600 * 1000;
function kst(ms) { const d = new Date(ms + KST); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; }
const p2 = (n) => String(n).padStart(2, '0');
export function ymd(ms) { const k = kst(ms); return k.y + p2(k.m) + p2(k.d); }
export function dashDate(s8) { return s8.slice(0, 4) + '-' + s8.slice(4, 6) + '-' + s8.slice(6, 8); }
/* 단기예보 발표 — 가이드: Base_time 0200·0500·…·2300(1일 8회) · API 제공 시간 = 발표 + 10분 */
export const SHORT_BASES = [2, 5, 8, 11, 14, 17, 20, 23];

/* ★ 86-C3: 중기예보를 부를지 — 거짓이면 `api/weather.js` 가 중기 두 창구를 **부르지 않는다**(캐시 없을 때 기상청 3회 → 1회) */
export const USE_MID = false;
export function shortBase(now) {
  const k = kst(now);
  const mins = k.h * 60 + k.mi;
  for (let i = SHORT_BASES.length - 1; i >= 0; i--) {
    if (mins >= SHORT_BASES[i] * 60 + 10) return { date: ymd(now), time: p2(SHORT_BASES[i]) + '00' };
  }
  return { date: ymd(now - 24 * 3600 * 1000), time: '2300' };      /* 02:10 전 = 어제 23시 */
}
/* 중기예보 발표 — 가이드(261127): 「일 1회(18:00)회 생성 / 2026.11.26. 이후」 · 「최근 24시간 자료만 제공」
   ★ 제공 시각(지연)은 가이드에 없다 → 18:30 이후를 오늘 18시로 본다(앞이면 어제 18시) */
export function midTmFc(now) {
  const k = kst(now);
  const today = (k.h * 60 + k.mi) >= 18 * 60 + 30;
  return (today ? ymd(now) : ymd(now - 24 * 3600 * 1000)) + '1800';
}

/* ── 날씨 꼴 ── 가이드: SKY 맑음(1)·구름많음(3)·흐림(4) · PTY(단기) 없음(0)·비(1)·비/눈(2)·눈(3)·소나기(4) */
export const ICON = { sun: '☀️', cloud: '⛅', overcast: '☁️', rain: '🌧️', sleet: '🌨️', snow: '❄️', shower: '🌦️' };
export const WORD = { sun: '맑음', cloud: '구름많음', overcast: '흐림', rain: '비', sleet: '비/눈', snow: '눈', shower: '소나기' };
export function kindOf(sky, pty) {
  const p = Number(pty);
  if (p === 3) return 'snow';
  if (p === 2) return 'sleet';
  if (p === 1) return 'rain';
  if (p === 4) return 'shower';
  const s = Number(sky);
  if (s === 1) return 'sun';
  if (s === 3) return 'cloud';
  if (s === 4) return 'overcast';
  return '';
}
/* 중기 wf 글(「흐리고 비」·「구름많고 비/눈」·「맑음」 …) → 꼴 */
export function kindOfWf(t) {
  const s = String(t || '').replace(/\s+/g, '');
  if (!s) return '';
  if (/비\/눈|눈\/비/.test(s)) return 'sleet';
  if (/눈/.test(s)) return 'snow';
  if (/소나기/.test(s)) return 'shower';
  if (/비/.test(s)) return 'rain';
  if (/흐림|흐리/.test(s)) return 'overcast';
  if (/구름/.test(s)) return 'cloud';
  if (/맑/.test(s)) return 'sun';
  return '';
}
const RANK = { snow: 7, sleet: 6, rain: 5, shower: 4, overcast: 3, cloud: 2, sun: 1, '': 0 };
const worse = (a, b) => (RANK[a] >= RANK[b] ? a : b);

/* ── 단기예보 → 날짜별 하루 요약 ──
   · 최저·최고 = TMN·TMX(있으면) · 없으면 그날 TMP 의 최소·최대(오늘은 남은 시간만 있다)
   · 강수확률 = 그날 POP 최대 · 하늘 = 06~18시 SKY 가장 많은 값 · 강수형태 = 그날 가장 센 것(눈 > 비/눈 > 비 > 소나기) */
export function summarizeShort(items) {
  const by = {};
  (Array.isArray(items) ? items : []).forEach((it) => {
    if (!it || !it.fcstDate) return;
    const d = by[it.fcstDate] || (by[it.fcstDate] = { tmp: [], tmn: null, tmx: null, pop: null, sky: {}, pty: 0 });
    const v = Number(it.fcstValue);
    const h = Number(String(it.fcstTime || '0000').slice(0, 2));
    switch (it.category) {
      case 'TMP': if (isFinite(v)) d.tmp.push(v); break;
      case 'TMN': if (isFinite(v)) d.tmn = v; break;
      case 'TMX': if (isFinite(v)) d.tmx = v; break;
      case 'POP': if (isFinite(v)) d.pop = Math.max(d.pop == null ? 0 : d.pop, v); break;
      case 'SKY': if (isFinite(v) && h >= 6 && h <= 18) d.sky[v] = (d.sky[v] || 0) + 1; break;
      case 'PTY': if (isFinite(v) && v > 0) { const order = { 3: 4, 2: 3, 1: 2, 4: 1 }; if ((order[v] || 0) > (order[d.pty] || 0)) d.pty = v; } break;
      default: break;
    }
  });
  const out = {};
  Object.keys(by).forEach((k) => {
    const d = by[k];
    if (!d.tmp.length && d.tmn == null && d.tmx == null) return;
    let sky = 0, sc = -1;
    Object.keys(d.sky).forEach((s) => { if (d.sky[s] > sc) { sc = d.sky[s]; sky = Number(s); } });
    const min = d.tmn != null ? d.tmn : (d.tmp.length ? Math.min.apply(null, d.tmp) : null);
    const max = d.tmx != null ? d.tmx : (d.tmp.length ? Math.max.apply(null, d.tmp) : null);
    const kind = kindOf(sky, d.pty) || 'cloud';
    out[k] = { min: min == null ? null : Math.round(min), max: max == null ? null : Math.round(max), pop: d.pop == null ? null : d.pop, kind };
  });
  return out;
}

/* ── 중기 → 날짜별 (발표일 + N일) ── 18시 발표 = 5~10일 · 6시 발표 = 4~10일(가이드 261127) */
export function summarizeMid(land, ta, tmFc) {
  const out = {};
  const L = land || {}, T = ta || {};
  const base = String(tmFc || '').slice(0, 8);
  if (!/^\d{8}$/.test(base)) return out;
  const b = Date.UTC(Number(base.slice(0, 4)), Number(base.slice(4, 6)) - 1, Number(base.slice(6, 8)));
  for (let n = 3; n <= 10; n++) {
    const wf = (n <= 7) ? [L['wf' + n + 'Am'], L['wf' + n + 'Pm']] : [L['wf' + n]];
    const rn = (n <= 7) ? [L['rnSt' + n + 'Am'], L['rnSt' + n + 'Pm']] : [L['rnSt' + n]];
    const mn = T['taMin' + n], mx = T['taMax' + n];
    const kinds = wf.map(kindOfWf).filter(Boolean);
    if (!kinds.length && mn == null && mx == null) continue;
    const dt = new Date(b + n * 24 * 3600 * 1000);
    const key = dt.getUTCFullYear() + p2(dt.getUTCMonth() + 1) + p2(dt.getUTCDate());
    const pops = rn.map(Number).filter((x) => isFinite(x));
    out[key] = { min: (mn == null || !isFinite(Number(mn))) ? null : Math.round(Number(mn)), max: (mx == null || !isFinite(Number(mx))) ? null : Math.round(Number(mx)),
                 pop: pops.length ? Math.max.apply(null, pops) : null, kind: kinds.reduce(worse, '') || 'cloud' };
  }
  return out;
}

/* ── 며칠 ── 오늘부터 6일 뒤까지 · 단기 먼저(더 정확) · 없는 날만 중기 · ★ 86-C3: **최저·최고가 둘 다 있는 날만**(빈 칸 「—」 0) */
export function buildDays(shortSum, midSum, now) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const key = ymd(now + i * 24 * 3600 * 1000);
    const s = (shortSum || {})[key], m = (midSum || {})[key];
    const v = s || m;
    if (!v || v.min == null || v.max == null) continue;
    days.push({ date: dashDate(key), min: v.min, max: v.max, pop: v.pop, kind: v.kind, icon: ICON[v.kind] || '', word: WORD[v.kind] || '', src: s ? 'short' : 'mid' });
  }
  return days;
}

/* 기상청 응답(JSON) → items · 실패면 { err } — 가이드: header.resultCode 「00」 NORMAL_SERVICE · 03 NODATA_ERROR · 22 요청제한 초과 · 30 키 미등록 */
export function itemsOf(json) {
  try {
    const r = json && json.response;
    const code = String(r && r.header && r.header.resultCode);
    if (code !== '00' && code !== '0') return { err: 'kma' + code };
    const it = r.body && r.body.items && r.body.items.item;
    return { items: Array.isArray(it) ? it : (it ? [it] : []) };
  } catch (e) { return { err: 'parse' }; }
}

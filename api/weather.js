// COSROAD — 날씨 창구 (86-C · 홈페이지 업종 그림 · 앱 대시보드·운행 머리)
// GET /api/weather?sido=seoul        (홈페이지 — 시도 17 가운데 하나)
// GET /api/weather?lat=37.5&lng=127  (앱 — 업체 주소 좌표)
// → { ok:true, area, days:[{date,min,max,pop,kind,icon,word,src}], src:'기상청' } · 실패는 **{ ok:false }** 200(화면은 날씨 칸만 숨김)
//
// 근거 = 기상청 공식 활용가이드 원문(공공데이터포털 첨부 · 결과_86C 2절 대조표) · 계산은 `lib/weather-core.js` 한 벌.
// ★ 키: Vercel 환경변수 `KMA_SERVICE_KEY`(없거나 키 오류면 `DATA_GO_KR_KEY` 로 한 번) — **키 값은 응답·기록에 넣지 않는다.**
// ★ 캐시: ① 서버 메모리(같은 격자·같은 발표 시각) ② `Cache-Control: s-maxage=1800`(30분 · Vercel 앞단)
// ★★ 86-C3: 중기는 `W.USE_MID` 가 거짓이면 **안 부른다**(지금 꺼짐) — 캐시 없을 때 기상청 **1회**(단기만) · days = 단기에서 온 날만
// ★ 횟수 제한: 기상청을 **부르기 바로 전에만** 센다(`lib/rate-limit.js` 'weather' · 캐시에 맞으면 세지 않는다 · 78-E 원칙)
// ★ CORS: 코스로드 주소 셋만(홈 cosroad.com · 앱 cosroad.com/www · vercel)

import { rlGuard } from '../lib/rate-limit.js';
import * as W from '../lib/weather-core.js';

const ALLOWED = ['https://cosroad.com', 'https://www.cosroad.com', 'https://cosroad.vercel.app'];
const BASE_SHORT = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';
const BASE_MID = 'https://apis.data.go.kr/1360000/MidFcstInfoService';
const TTL = 30 * 60 * 1000;
const CACHE = new Map();               /* 키 → { t, v } · 많아지면 오래된 것부터 버린다 */
const CACHE_MAX = 400;

function cacheGet(k, now) { const e = CACHE.get(k); return (e && now - e.t < TTL) ? e.v : null; }
function cacheSet(k, v, now) {
  if (CACHE.size >= CACHE_MAX) { const first = CACHE.keys().next().value; CACHE.delete(first); }
  CACHE.set(k, { t: now, v: v });
}
/* 공공데이터포털 키 — 「인코딩 키」(% 들어 있음)는 그대로 · 「디코딩 키」는 한 번 인코딩 */
function keyParam(k) { const s = String(k || '').trim(); return /%[0-9A-Fa-f]{2}/.test(s) ? s : encodeURIComponent(s); }

async function kmaJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  const txt = await r.text();
  try { return JSON.parse(txt); }
  catch (e) {
    /* 키 오류 등은 XML(OpenAPI_ServiceResponse)로 온다 — 까닭 코드만 남기고 글은 버린다(키가 섞일 수 있다) */
    const m = /<returnReasonCode>(\d+)<\/returnReasonCode>/.exec(txt);
    return { _xmlErr: m ? m[1] : 'xml' };
  }
}
/* 키 둘을 차례로 — 첫 키가 키 문제(30 미등록 · 20 거부 · 21 일시 정지 · XML)면 둘째로 한 번 */
async function callKma(build) {
  const keys = [process.env.KMA_SERVICE_KEY, process.env.DATA_GO_KR_KEY].filter((k, i, a) => k && String(k).trim() && a.indexOf(k) === i);
  if (!keys.length) return { err: 'nokey' };
  let last = { err: 'kma' };
  for (let i = 0; i < keys.length; i++) {
    let j;
    try { j = await kmaJson(build(keyParam(keys[i]))); } catch (e) { last = { err: 'net' }; break; }
    if (j && j._xmlErr) { last = { err: 'key' + j._xmlErr }; continue; }
    const r = W.itemsOf(j);
    if (!r.err) return r;
    last = r;
    if (!/^kma(20|21|30|31|32)$/.test(r.err)) break;      /* 키 문제가 아니면 둘째 키로 안 간다 */
  }
  return last;
}

async function loadShort(nx, ny, now) {
  const b = W.shortBase(now);
  const ck = 's:' + nx + ',' + ny + ':' + b.date + b.time;
  const hit = cacheGet(ck, now); if (hit) return { v: hit, cached: true };
  const r = await callKma((k) => BASE_SHORT + '?serviceKey=' + k + '&pageNo=1&numOfRows=2000&dataType=JSON'
    + '&base_date=' + b.date + '&base_time=' + b.time + '&nx=' + nx + '&ny=' + ny);
  if (r.err) return { err: r.err };
  const v = W.summarizeShort(r.items);
  cacheSet(ck, v, now);
  return { v: v };
}
async function loadMid(city, now) {
  if (!city) return { v: {} };
  const tm = W.midTmFc(now);
  const ck = 'm:' + city.land + ',' + city.ta + ':' + tm;
  const hit = cacheGet(ck, now); if (hit) return { v: hit, cached: true };
  const land = await callKma((k) => BASE_MID + '/getMidLandFcst?serviceKey=' + k + '&pageNo=1&numOfRows=10&dataType=JSON&regId=' + city.land + '&tmFc=' + tm);
  const ta = await callKma((k) => BASE_MID + '/getMidTa?serviceKey=' + k + '&pageNo=1&numOfRows=10&dataType=JSON&regId=' + city.ta + '&tmFc=' + tm);
  if (land.err && ta.err) return { err: land.err };
  const v = W.summarizeMid((land.items || [])[0], (ta.items || [])[0], tm);
  cacheSet(ck, v, now);
  return { v: v };
}

export default async function handler(req, res) {
  const origin = (req.headers && req.headers.origin) || '';
  res.setHeader('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  const no = (why, maxAge) => { res.setHeader('Cache-Control', 'public, s-maxage=' + (maxAge || 300)); return res.status(200).json({ ok: false, why: why }); };
  if (req.method !== 'GET') return no('method', 60);

  const q = req.query || {};
  const now = Date.now();
  let place = null;
  if (q.sido) {
    const s = W.sidoByKey(q.sido);
    if (!s) return no('sido', 3600);
    place = { nx: s.nx, ny: s.ny, area: s.label, city: s };
  } else {
    const lat = Number(q.lat), lng = Number(q.lng);
    if (!W.latLonOk(lat, lng)) return no('latlng', 3600);
    const g = W.latLonToGrid(lat, lng);
    const c = W.nearestCity(lat, lng);
    place = { nx: g.nx, ny: g.ny, area: c ? c.label : '', city: c };
  }

  /* 캐시에 다 있으면 기상청도 횟수 셈도 없이 바로 */
  const sk = 's:' + place.nx + ',' + place.ny + ':' + W.shortBase(now).date + W.shortBase(now).time;
  const midOn = !!(W.USE_MID && place.city);
  const mk = midOn ? ('m:' + place.city.land + ',' + place.city.ta + ':' + W.midTmFc(now)) : '';
  if (!(cacheGet(sk, now) && (!mk || cacheGet(mk, now)))) {
    const rl = await rlGuard(req, 'weather', now);
    if (rl) return no('busy', 120);
  }
  let sh, md;
  try { sh = await loadShort(place.nx, place.ny, now); } catch (e) { sh = { err: 'short' }; }
  if (midOn) { try { md = await loadMid(place.city, now); } catch (e) { md = { err: 'mid' }; } }
  else md = { v: {} };                  /* 86-C3: 중기 꺼짐 — 호출 0 */
  if (sh.err && (!midOn || md.err)) { console.log('[weather] 기상청 실패 ' + sh.err + '/' + (md.err || '-')); return no('kma', 300); }
  const days = W.buildDays(sh.v || {}, md.v || {}, now);
  if (!days.length) return no('empty', 300);
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=600');
  return res.status(200).json({ ok: true, area: place.area, nx: place.nx, ny: place.ny, days: days, src: '기상청' });
}

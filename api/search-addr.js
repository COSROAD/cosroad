// COSROAD — 티맵 장소 검색 중계 (옛 창구)
//
// ★★ v325(78-E): **앱에서 부르는 곳이 0곳**이다(78-E 전수 — `index.html`·`home.html`·`s.html`
//   ·공유 입구 넷 전부에서 0회). 열려만 있는 창구라 **지우는 것이 맞다고 보고했다**(사장님 판단).
//   지우기 전까지는 다른 열린 창구와 **같은 사용 횟수 제한**을 둔다.
// ★ 이 창구는 **키를 부르는 쪽이 보낸다**(`appKey`) — 서버 키를 쓰지 않는다. 그래서 남이
//   불러도 사장님 키가 깎이지는 않지만, **아무 데로나 중계하는 자리**는 두지 않는 것이 맞다.
import { rlGuard } from '../lib/rate-limit.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://cosroad.com');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { keyword, appKey } = req.query;
  if (!keyword || !appKey) {
    return res.status(400).json({ error: '파라미터 누락' });
  }

  const rl = await rlGuard(req, 'search-addr');
  if (rl) return res.status(rl.code).json({ error: rl.message });

  try {
    const response = await fetch(
      `https://apis.openapi.sk.com/tmap/pois?version=1&searchKeyword=${encodeURIComponent(keyword)}&resCoordType=WGS84GEO&reqCoordType=WGS84GEO&count=1&appKey=${appKey}`
    );
    const data = await response.json();
    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

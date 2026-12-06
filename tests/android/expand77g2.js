/* 77-G2 측정 도구 조각 — uiautomator 덤프(표준입력)에서 제목 「코스로드」 알림 줄 옆의 「Expand」 단추 가운데를 찍는다 */
let s = '';
process.stdin.on('data', (d) => { s += d; }).on('end', () => {
  const B = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/;
  const nodes = s.split('<node ').map((x) => {
    const b = B.exec(x);
    return b ? { t: (/text="([^"]*)"/.exec(x) || [])[1] || '', d: (/content-desc="([^"]*)"/.exec(x) || [])[1] || '',
                 x1: +b[1], y1: +b[2], x2: +b[3], y2: +b[4] } : null;
  }).filter(Boolean);
  const title = nodes.find((n) => n.t === '코스로드');
  if (!title) return;
  const ex = nodes.filter((n) => n.d === 'Expand' && n.y1 <= title.y2 + 120 && n.y2 >= title.y1 - 120);
  const e = ex.length ? ex[0] : title;
  console.log(((e.x1 + e.x2) >> 1) + ' ' + ((e.y1 + e.y2) >> 1));
});

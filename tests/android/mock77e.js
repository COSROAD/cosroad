/* 코스로드77-E 측정 도구(묶음 아님 · 돌림판에 적지 않는다) — 안드로이드 에뮬레이터 시험용 흉내 서버.
   에뮬레이터 안의 앱(시험판)이 이 컴퓨터를 10.0.2.2 로 부른다. 실서버 0 · 진짜 위치 공유 0.
   · GET  /p/<장면>.html — 다리를 부르는 시험 페이지
   · POST /api/live      — api/live 흉내(push·stop 을 적어 둔다 · 열쇠 원문은 적지 않고 길이만)
   · GET  /ev?e=…        — 앱이 웹에 알린 끝(denied/stopped/server)을 적어 둔다
   · GET  /log           — 적어 둔 것(JSON)
   쓰는 법: node tests/android/mock77e.js 8977 */
const http = require('http');
const PORT = Number(process.argv[2] || 8977);
const LOG = { live: [], ev: [], hits: [] };
let liveReply = 200;

const page = (body) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>t</title></head><body>'
  + '<h3 id="h">77-E 시험</h3>'
  + '<script>window.__cosNativeEvent=function(ev){ fetch("/ev?e="+ev); };'
  + 'function start(){ var r=CosroadNative.startLive(JSON.stringify({org:"o1",carId:"car1",leg:"pick",key:"k".repeat(32),expiresAt:Date.now()+3600e3})); fetch("/ev?e=start-"+r); }'
  + '</script>' + body + '</body></html>';
const SCENES = {
  /* 처음 열 때만 시작 — 새로 받기(당겨서 새로고침) 뒤에는 다시 시작하지 않는다(새로 받기 = 웹 위치 상태가 사라지는 장면) */
  live: page('<script>if(!sessionStorage.s){ sessionStorage.s=1; setTimeout(start, 1500); }</script>'),
  livestop: page('<script>setTimeout(start, 1500); setTimeout(function(){ CosroadNative.stopLive(); fetch("/ev?e=webstop"); }, 40000);</script>'),
  download: page('<script>setTimeout(function(){ var b=new Blob(["a,b\\n1,2\\n"],{type:"text/csv"}); var a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download="cos_test_77e.csv"; a.click(); fetch("/ev?e=dl-clicked"); }, 1500);</script>'),
  tel: page('<a id="t" href="tel:0212345678">전화</a><script>setTimeout(function(){ document.getElementById("t").click(); fetch("/ev?e=tel-clicked"); }, 1500);</script>'),
  intent: page('<a id="i" href="intent://nothing/#Intent;scheme=cosroadnone;package=com.cosroad.none;S.browser_fallback_url=http%3A%2F%2F10.0.2.2%3A' + PORT + '%2Ffallback.html;end">앱</a><script>setTimeout(function(){ document.getElementById("i").click(); fetch("/ev?e=intent-clicked"); }, 1500);</script>'),
  outside: page('<script>setTimeout(function(){ location.href="https://example.com/"; fetch("/ev?e=outside"); }, 1500);</script>'),
  /* ★ 크롬은 「사용자가 누르지 않고」 쌓은 기록을 뒤로 때 건너뛴다(history intervention) — 웹앱처럼 **누를 때** 쌓는다 */
  back: page('<button id="b" style="position:fixed;inset:0;width:100%;height:100%;font-size:30px" onclick="history.pushState({p:1},\'\',\'#panel\');fetch(\'/ev?e=pushed\')">창 열기</button><script>window.addEventListener("popstate", function(){ fetch("/ev?e=popstate"); });</script>'),
  share: page('<script>setTimeout(function(){ fetch("/ev?e=share-"+(typeof navigator.share)).then(function(){ navigator.share({title:"t",text:"x",url:"https://cosroad.com/"}); }); }, 1500);</script>'),
  /* ★ 77-G2: 웹 ⚙ 설정처럼 — 시작 20초 뒤 다리로 잠시 멈춤 · 45초 뒤 다시 켜기 */
  webpause: page('<script>if(!sessionStorage.s){ sessionStorage.s=1; setTimeout(start, 1500); setTimeout(function(){ fetch("/ev?e=wp-"+CosroadNative.pauseLive(true)); }, 20000); setTimeout(function(){ fetch("/ev?e=wr-"+CosroadNative.pauseLive(false)); }, 45000); }</script>'),
  outsidebridge: page('<script>setTimeout(function(){ fetch("/ev?e=bridge-"+(typeof window.CosroadNative)); }, 800);</script>')
};

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  LOG.hits.push(req.method + ' ' + u.pathname);
  if (req.method === 'POST' && u.pathname === '/api/live') {
    let b = '';
    req.on('data', (c) => { b += c; });
    req.on('end', () => {
      let j = {}; try { j = JSON.parse(b); } catch (e) {}
      LOG.live.push({ t: Date.now(), action: j.action, org: j.org, carId: j.carId, keyLen: String(j.key || '').length,
        hasLat: typeof j.lat === 'number', hasLon: typeof j.lon === 'number', keys: Object.keys(j).sort().join(','),
        paused: (typeof j.paused === 'boolean') ? j.paused : null });   /* ★ 77-G2: 잠시 멈춤 */
      res.writeHead(liveReply, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    });
    return;
  }
  if (u.pathname === '/ev') { LOG.ev.push({ t: Date.now(), e: u.searchParams.get('e') }); res.end('ok'); return; }
  if (u.pathname === '/log') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(LOG)); return; }
  if (u.pathname === '/reset') { LOG.live = []; LOG.ev = []; LOG.hits = []; liveReply = Number(u.searchParams.get('reply') || 200); res.end('ok'); return; }
  if (u.pathname === '/fallback.html') { LOG.ev.push({ t: Date.now(), e: 'fallback-opened' }); res.end('<h1>fallback</h1>'); return; }
  const m = /^\/p\/([a-z]+)\.html$/.exec(u.pathname);
  if (m && SCENES[m[1]]) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(SCENES[m[1]]); return; }
  res.writeHead(404); res.end('no');
}).listen(PORT, () => console.log('mock77e on ' + PORT));

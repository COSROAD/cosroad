// 코스로드 공유 화면 — 그리는 글 **한 벌** (v320 · 코스로드75)
//
// ★★ 입구 넷(`s.html`·`notice.html`·`invoice.html`·`payslip.html`)이 **이 파일 하나**를 쓴다.
//   전에는 `s.html` 안에 박혀 있었다. 종류별 입구를 만들면서 **복사하지 않고** 밖으로 뺐다
//   (교훈 ㉒ · 복사해 두면 한쪽만 고쳐져 화면·셈이 갈린다).
// ★ 글은 `s.html` 에 있던 것을 **그대로** 옮긴 것이다 — 한 글자도 안 바꿨다.
// ★ 토큰은 `location.hash` 에서 읽는다 — **프래그먼트는 서버로 가지 않는다**(접근 기록·리퍼러에
//   토큰이 안 남는다). 입구 주소가 `/notice`·`/invoice`·`/payslip` 로 갈려도 그 성질은 같다.
// ★ 이 파일은 **`type="module"`** 로 불린다(안에서 Firebase 를 `import` 한다).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
// Firebase Auth 는 **불러오지 않는다.** 아래 load() 의 설명 참고 —
// 공유 열람에 인증이 필요 없고, Auth 를 초기화하면 Firestore 가 그 상태를 기다리다 멈춘다.

// 앱과 같은 Firebase 웹 설정 (웹 설정값은 비밀이 아니다 — 실제 방어선은 보안 규칙이다)
const firebaseConfig = {
  apiKey: "AIzaSyBTpvJtKQvfpmyyJS6rteCJDgsphvMyCgI",
  authDomain: "cosroad-9a49c.firebaseapp.com",
  projectId: "cosroad-9a49c",
  storageBucket: "cosroad-9a49c.firebasestorage.app",
  messagingSenderId: "491198626337",
  appId: "1:491198626337:web:48b1e2cbd833abfd590160"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const root = document.getElementById('root');
/* HTML escape — **따옴표까지** 바꾼다 (v247 보안).
   v246까지는 & < > 만 바꿨다. 그러면 속성 자리(src="…")에 들어간 값이
   따옴표 하나로 속성을 닫고 onerror= 같은 것을 끼워 넣을 수 있다(XSS).
   s.html 은 앱(index.html)과 같은 cosroad.com 이라 앱의 localStorage·로그인 정보까지 위험해진다.
   shares 문서는 로그인한 누구나 만들 수 있으므로(규칙이 ownerUid 만 본다)
   **문서 값은 전부 남이 쓴 글로 보고** 다룬다.
   & 를 먼저 바꾸는 순서는 그대로 — 나중에 바꾸면 &amp;quot; 처럼 두 번 escape 된다. */
function esc(s){
  return String(s==null?'':s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function won(n){ return (Number(n)||0).toLocaleString(); }
function show(title, lines){
  root.innerHTML = '<div class="msg"><h2>'+esc(title)+'</h2>'
    + (lines||[]).map(function(l){ return '<p>'+esc(l)+'</p>'; }).join('') + '</div>';
}

// 토큰은 '#' 뒤에서만 읽는다
const token = (location.hash || '').replace(/^#/, '').trim();
// 우리가 만드는 토큰은 base64url 22자 이상 — 형식이 아니면 조회 자체를 하지 않는다
const TOKEN_OK = /^[A-Za-z0-9_-]{22,128}$/;

// 만료일 'YYYY-MM-DD' (Firestore Timestamp → 기기 날짜). 못 읽으면 빈 문자열.
function expStr(d){
  try{
    const ed = d.expiresAt && d.expiresAt.toDate ? d.expiresAt.toDate() : null;
    if(ed) return ed.getFullYear()+'-'+String(ed.getMonth()+1).padStart(2,'0')+'-'+String(ed.getDate()).padStart(2,'0');
  }catch(e){}
  return '';
}
function barHtml(){
  return '<div class="bar"><button class="sub" onclick="window.print()">🖨 인쇄 / PDF 저장</button></div>';
}
function noteHtml(exp){
  return exp ? '<div class="note">이 링크는 '+esc(exp)+'까지 볼 수 있어요.</div>' : '';
}

/* ══════════ 알림장 (kind:'notice', v246) ══════════
   담긴 값: 기관명 · 작성일 · 본문 · 사진 주소. 받는 대상 이름·연락처는 애초에 담기지 않는다. */
function renderNotice(d){
  const org = String((d.org && d.org.name) || '');
  const date = String(d.date || '');
  const imgs = Array.isArray(d.images) ? d.images : [];
  /* v309(코스로드68): 제목·머리글을 **업종 용어**로 — 발급할 때 `org.label` 에 담아 보낸다
     (물류는 「공지」). 그 칸이 없는 **옛 링크**는 종전 글자 「알림장」으로 떨어진다. */
  const label = String((d.org && d.org.label) || '알림장');
  try{ if(org) document.title = org + ' ' + label + (date ? '_'+date : ''); }catch(e){}

  let pics = '';
  imgs.forEach(function(u){
    const s = String(u||'');
    /* 우리 Firebase Storage 가 준 주소만 그린다 (v247 보안).
       앱의 getDownloadURL(SDK 10.12.0)은 반드시
         https://firebasestorage.googleapis.com/v0/b/<버킷>/o/<경로>?alt=media&token=…
       형태를 돌려준다(SDK 안의 _host="firebasestorage.googleapis.com" · makeUrl 실측 확인).
       v246의 `^https://` 검사는 아무 https 주소나 통과시켰다 — 남이 만든 문서로
       외부 주소를 심을 수 있었다. 여기서 호스트를 못 박고, esc 가 따옴표까지 막는다. */
    if(s.indexOf('https://firebasestorage.googleapis.com/') !== 0) return;
    pics += '<img class="nt-img" src="'+esc(s)+'" onclick="window.open(this.src,\'_blank\')" alt="첨부 사진"/>';
  });

  root.innerHTML = barHtml()
    + '<div class="doc">'
      + '<h1>'+esc(label)+'</h1>'
      + '<div class="org">'+esc(org)+(date ? '　|　'+esc(date) : '')+'</div>'
      + '<div class="nt-body">'+esc(d.content||'')+'</div>'
      + pics
      + (pics ? '<div class="small">사진을 누르면 원본이 새 창으로 열려요.</div>' : '')
    + '</div>'
    + noteHtml(expStr(d));
}

/* ══════════ 급여명세서 (kind:'payslip', v246) ══════════
   항목 순서는 임금명세서 양식에 맞춘다 —
   기관명 / 성명(구분) / 대상 기간 / 지급일 / 지급 내역+식대 / 지급 합계 /
   공제 내역+합계 / 실지급액 / 근로 정보 / 안내. */
function renderPayslip(d){
  const org  = String((d.org && d.org.name) || '');
  const w    = d.worker || {};
  const ym   = String(d.ym || '');
  const y    = ym.slice(0,4), m = Number(ym.slice(5,7));
  const last = (y && m) ? new Date(Number(y), m, 0).getDate() : 0;
  const period = (y && m) ? (ym+'-01 ~ '+ym+'-'+String(last).padStart(2,'0')) : '';
  const lines  = Array.isArray(d.lines) ? d.lines : [];
  const deds   = Array.isArray(d.deductions) ? d.deductions : [];
  try{ if(w.name && ym) document.title = '급여명세서_'+String(w.name).replace(/[\\/:*?"<>|]/g,' ').trim()+'_'+ym; }catch(e){}

  let pay = '';
  lines.forEach(function(l){
    const h = Number(l.hours)||0, r = Number(l.rate)||0;
    pay += '<tr><td>'+esc(l.label)+'</td>'
         + '<td class="rgt">'+(h?h:'')+(h&&r?' × '+won(r)+'원':'')+'</td>'
         + '<td class="rgt">'+won(l.amount)+'</td></tr>';
  });
  if(Number(d.meal)||0){
    pay += '<tr><td>식대</td><td class="rgt">—</td><td class="rgt">'+won(d.meal)+'</td></tr>';
  }
  if(!pay) pay = '<tr><td colspan="3" style="text-align:center;color:#98A2B3;">지급 내역이 없어요</td></tr>';

  let ded = '';
  deds.forEach(function(x){
    ded += '<tr><td>'+esc(x.label)+'</td><td class="rgt">'+won(x.amount)+'</td></tr>';
  });
  if(!ded) ded = '<tr><td colspan="2" style="text-align:center;color:#98A2B3;">공제 내역이 없어요</td></tr>';

  /* 지급 합계 = 항목 합계(d.total) + 식대. 실지급액(d.net)은 앱이 계산한 값을 그대로 쓴다. */
  const payTotal = (Number(d.total)||0) + (Number(d.meal)||0);
  /* 4대보험은 공제가 네 줄로 온다 — 그때만 참고 계산 안내를 붙인다 */
  const isIns4 = deds.length > 1;

  root.innerHTML = barHtml()
    + '<div class="doc">'
      + '<h1>임금명세서</h1>'
      + '<div class="org">'+esc(org)+'</div>'
      + '<div class="meta">'
        + '<div>성명 : <b>'+esc(w.name||'')+'</b>'+(w.role?' ('+esc(w.role)+')':'')+'</div>'
        + '<div>대상 기간 : <b>'+esc(period)+'</b></div>'
        + '<div>지급일 : <b>'+esc(d.payDate||'')+'</b></div>'
      + '</div>'
      + '<div class="ps-sec">지급 내역</div>'
      + '<table class="ps-tbl"><thead><tr><th>항목</th><th>계산 방법 (시간 × 시급)</th><th>금액</th></tr></thead>'
      + '<tbody>'+pay+'</tbody>'
      + '<tfoot><tr class="sum"><td colspan="2" class="rgt">지급 합계</td><td class="rgt">'+won(payTotal)+'</td></tr></tfoot></table>'
      + '<div class="ps-sec">공제 내역</div>'
      + '<table class="ps-tbl"><thead><tr><th>항목</th><th>금액</th></tr></thead>'
      + '<tbody>'+ded+'</tbody>'
      + '<tfoot><tr class="sum"><td class="rgt">공제 합계</td><td class="rgt">'+won(d.dedTotal)+'</td></tr></tfoot></table>'
      + '<div class="ps-net"><span>실지급액</span><b>'+won(d.net)+' 원</b></div>'
      + '<div class="ps-sec">근로 정보</div>'
      + '<div class="meta" style="border-top:none;padding-top:0;">'
        + '<div>출근일수 : <b>'+esc(d.workDays==null?'':d.workDays)+'일</b></div>'
        + '<div>총 근로시간 (출퇴근 기록 기준) : <b>'+esc(d.totalHours==null?'':d.totalHours)+'시간</b></div>'
      + '</div>'
      + (isIns4 ? '<div class="small">4대보험은 요율 기준 참고 계산이에요 — 실제 고지액과 다를 수 있어요.</div>' : '')
    + '</div>'
    + noteHtml(expStr(d));
}

function render(d){
  const rows = Array.isArray(d.rows) ? d.rows : [];
  const t = d.totals || {};
  const nb = d.net || {};
  let body = '';
  rows.forEach(function(r){
    const its = Array.isArray(r.items) ? r.items : [];
    body += '<tbody>';
    if(its.length >= 2){
      const span = its.length + 1;
      its.forEach(function(it, ii){
        body += '<tr>'
          + (ii===0 ? '<td class="ctr" rowspan="'+span+'">'+esc(r.date)+'</td><td class="ctr" rowspan="'+span+'">'+esc(r.kind)+'</td>' : '')
          + '<td class="item">'+esc(it.label)+'</td>'
          + '<td class="rgt">'+won(it.supply)+'</td>'
          + '<td class="rgt">'+won(it.vat)+'</td>'
          + '<td class="rgt">'+won((Number(it.supply)||0)+(Number(it.vat)||0))+'</td>'
          + '<td></td><td></td></tr>';
      });
      body += '<tr class="subt"><td class="rgt">소계</td>'
        + '<td class="rgt">'+won(r.supply)+'</td><td class="rgt">'+won(r.vat)+'</td>'
        + '<td class="rgt">'+won(r.grand)+'</td><td class="rgt">'+won(r.paid)+'</td>'
        + '<td class="rgt">'+won(r.unpaid)+'</td></tr>';
    } else {
      body += '<tr><td class="ctr">'+esc(r.date)+'</td><td class="ctr">'+esc(r.kind)+'</td>'
        + '<td class="item">'+esc(its.length ? its[0].label : '')+'</td>'
        + '<td class="rgt">'+won(r.supply)+'</td><td class="rgt">'+won(r.vat)+'</td>'
        + '<td class="rgt">'+won(r.grand)+'</td><td class="rgt">'+won(r.paid)+'</td>'
        + '<td class="rgt">'+won(r.unpaid)+'</td></tr>';
    }
    body += '</tbody>';
  });

  const period = (d.period && (esc(d.period.start)+' ~ '+esc(d.period.end))) || '';

  // 받는 분이 인쇄→PDF 저장할 때의 기본 파일명 = 이 title → 앱과 같은 「거래처명_기간」.
  // 스냅샷에 이미 있는 값(client.name · period)만 쓴다. 다른 정보는 넣지 않는다.
  try{
    const cn = String((d.client && d.client.name) || '').replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim();
    const ps = d.period && d.period.start, pe = d.period && d.period.end;
    if(cn && ps && pe) document.title = cn + '_' + ps + '~' + pe;
  }catch(e){}

  let exp = '';
  try{
    const ed = d.expiresAt && d.expiresAt.toDate ? d.expiresAt.toDate() : null;
    if(ed) exp = ed.getFullYear()+'-'+String(ed.getMonth()+1).padStart(2,'0')+'-'+String(ed.getDate()).padStart(2,'0');
  }catch(e){}

  root.innerHTML =
    '<div class="bar">'
      + '<button class="sub" onclick="window.print()">🖨 인쇄 / PDF 저장</button>'
    + '</div>'
    + '<div class="inv-sheet">'
      + '<div class="inv-head"><div class="inv-title">거래내역 명세</div>'
      + '<div class="inv-sub">'+esc((d.client&&d.client.name)||'')+' · '+period+'</div></div>'
      + '<div class="inv-date">공급자 : '+esc((d.org&&d.org.name)||'')+'　|　거래처 : '+esc((d.client&&d.client.name)||'')+'　|　건수 : '+esc(d.count||rows.length)+'건</div>'
      + '<table class="range-tbl"><colgroup><col class="rc-date"><col class="rc-kind"><col class="rc-item">'
      + '<col class="rc-num"><col class="rc-num"><col class="rc-num"><col class="rc-num"><col class="rc-num"></colgroup>'
      + '<thead><tr><th>거래일자</th><th>구분</th><th>품목</th><th>공급가액</th><th>세액</th><th>합계</th><th>수금/결제</th><th>미수/미결</th></tr></thead>'
      + body
      + '<tfoot><tr><td colspan="3" class="rgt">합 계</td>'
      + '<td class="rgt">'+won(t.supply)+'</td><td class="rgt">'+won(t.vat)+'</td>'
      + '<td class="rgt">'+won(t.grand)+'</td><td class="rgt">'+won(t.paid)+'</td>'
      + '<td class="rgt">'+won(nb.net)+'</td></tr></tfoot>'
      + '</table>'
      + '<div class="inv-foot"><div>기간 내 거래를 모두 표시합니다.</div>'
      + '<div class="inv-net">'
        + '<div>매출 미수 : '+won(nb.sale)+' 원</div>'
        + '<div>매입 미지급 : '+won(nb.purchase)+' 원</div>'
        + '<div class="inv-grand">순 미수 : '+won(nb.net)+' 원</div>'
      + '</div></div>'
    + '</div>'
    + (exp ? '<div class="note">이 링크는 '+esc(exp)+'까지 볼 수 있어요.</div>' : '');
}

async function load(){
  if(!token){
    show('주소가 올바르지 않아요', ['링크를 다시 확인해 주세요.']);
    return;
  }
  if(!TOKEN_OK.test(token)){
    show('링크가 올바르지 않아요', ['주소가 잘렸는지 확인해 주세요.']);
    return;
  }
  /* 로그인하지 않고 바로 읽는다. 보안 규칙의 공유 열람 조건이
       allow get: if resource.data.expiresAt > request.time
     이라 **인증이 필요 없다.**
     예전에는 signInAnonymously 를 먼저 했는데 화면이 "불러오는 중…" 에서 멈췄다.
     원인은 로그인 자체가 아니라 **같은 Firebase 앱에 Auth 를 초기화한 것**이다 —
     Auth 가 붙어 있으면 Firestore 가 인증 상태가 정해질 때까지 요청을 미룬다.
     그래서 로그인을 백그라운드로 돌려도 소용이 없고, Auth 를 아예 안 부르는 것이 답이다.
     (실측: Auth 초기화 O → 멈춤 / Auth 초기화 X → 정상 렌더) */
  try{
    const snap = await getDoc(doc(db, 'shares', token));
    if(!snap.exists()){
      // 만료된 문서도 규칙에서 막히므로 여기로 떨어질 수 있다 — 어느 쪽인지 알려주지 않는다
      show('링크가 만료되었거나 주소가 올바르지 않아요', ['보낸 분께 새 링크를 받아 주세요.']);
      return;
    }
    /* 문서의 kind 로 화면을 가른다 (v246).
       kind 가 없거나 'oneInvoice'·'clientRange'(지금까지 만든 문서들)이면
       **종전 render() 그대로** — 이미 보낸 링크가 그대로 열려야 한다. */
    const d = snap.data();
    const kind = String((d && d.kind) || '');
    if(kind === 'notice')       renderNotice(d);
    else if(kind === 'payslip') renderPayslip(d);
    else                        render(d);
  }catch(e){
    // permission-denied = 만료 또는 없는 토큰. 구분해 알려주면 토큰 확인 수단이 되므로 합쳐서 안내한다.
    show('링크가 만료되었거나 주소가 올바르지 않아요', ['보낸 분께 새 링크를 받아 주세요.']);
  }
}
/* ══════════ 실시간 위치 (`track.html` · 77-C · **꺼진 채**) ══════════
   ★ 이 화면은 Firestore 를 **안 읽는다** — 서버 창구 `api/live` 의 `view` 만 부른다(그 아이 몫만 · 77-B0 B-2).
   ★ 토큰은 `?t=` 로 오고 **읽자마자 주소에서 지운다**(`replaceState`) · 서버에는 **POST 본문**으로만.
   ★ 보이는 것은 B-2 칸 + `driverTel` 뿐이다 — 다른 아이·다른 지점·명단 0(서버가 애초에 안 준다).
   ★ 15초마다 다시 묻는다 · **화면이 가려지면 멈추고** 다시 보이면 곧바로 묻는다 ·
     `done`·`ended`·`expired`(또는 서버가 꺼짐 `off`)를 받으면 **스스로 멈춘다**.
   ★★ 77-C2: 지도 = **카카오**(사장님 12-02 00:25) — 키는 앱 `index.html` 의 `KAKAO_JS_KEY` 와 **같은 값 한 벌**
     (공개용 JavaScript 키 · 도메인 셋 제한 · 절대규칙 1 의 예외 — CLAUDE.md · 묶음이 두 값이 같은지 맞댄다).
     지도 SDK 는 **이 화면에서만** 부른다(공유 화면 넷은 0) · 못 띄우면 **글로만**(지점·도착 예정·전화).
     지도는 **한 번만** 만든다 — 15초마다 **차량 점만 옮긴다**(다시 만들기 0) · 보이는 것은 차량 점(live 때만) + 그 지점 하나. */
const TRACK_API = 'https://cosroad.vercel.app/api/live';
const TRACK_EVERY = 15000;
const KAKAO_MAP_KEY = '94961729e3fc7ed924bd6e41f03b2ee8';   /* = index.html KAKAO_JS_KEY (같은 값 한 벌) */
const TRACK_TOKEN_OK = /^[A-Za-z0-9_-]{22}$/;
/* ★★ 77-C2: 업종·다리별 낱말 — 응답의 `biz`(academy·public·logistics·delivery) + `leg`(pick·drop·depart) 로 고른다.
   학원 등원 「픽업」 · 하원 「귀가」 · 공공 「픽업」·「귀가」 · 물류 「납품」 · 택배 「배송」(사장님 12-02 00:25 ·
   학원 하원은 01:26 에 「하차」→「귀가」 — 위치 판 템플릿 UO_4332 「귀가 알림」과 같게 · 완료 글·지점 글은 그대로).
   `biz` 가 없는 옛 토큰(77-C 발급분)은 다리 낱말(`LEG_WORD`)로 떨어진다. */
const BIZ_WORD = {
  'academy:pick':     { head: '픽업 차량', what: '픽업', place: '타는 곳',   done: '',                  sfx: ' 님' },
  'academy:drop':     { head: '귀가 차량', what: '귀가', place: '내리는 곳', done: '안전하게 내렸어요', sfx: ' 님' },
  'public:pick':      { head: '픽업 차량', what: '픽업', place: '타는 곳',   done: '',                  sfx: ' 님' },
  'public:drop':      { head: '귀가 차량', what: '귀가', place: '내리는 곳', done: '안전하게 내리셨어요', sfx: ' 님' },
  'logistics:depart': { head: '납품 차량', what: '납품', place: '거래처',    done: '납품을 마쳤어요',   sfx: '' },
  'delivery:depart':  { head: '배송 차량', what: '배송', place: '받는 곳',   done: '배송을 마쳤어요',   sfx: ' 님' }
};
const LEG_WORD = {
  pick:   { head: '픽업 차량', what: '픽업', place: '타는 곳', done: '', sfx: ' 님' },
  drop:   { head: '귀가 차량', what: '귀가', place: '내리는 곳', done: '안전하게 내렸어요', sfx: ' 님' },   /* 옛 토큰 하원 — 학원·공공 둘 다 「귀가」 */
  depart: { head: '납품·배송 차량', what: '도착', place: '받는 곳', done: '납품·배송을 마쳤어요', sfx: ' 님' }
};
function wordOf(j){ return BIZ_WORD[String(j.biz||'') + ':' + String(j.leg||'')] || LEG_WORD[j.leg] || LEG_WORD.pick; }
let _tk = { token: '', timer: null, stopped: false, last: null, fails: 0, map: null, mapTried: false, carMk: null, placeMk: null };

function hm(ms){ const d = new Date(Number(ms)||0); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function agoText(ms){
  const m = Math.max(0, Math.round((Date.now() - Number(ms||0)) / 60000));
  return m <= 0 ? '방금 전' : (m + '분 전');
}
function trackStop(){ _tk.stopped = true; if(_tk.timer){ clearTimeout(_tk.timer); _tk.timer = null; } }
function trackNext(){
  if(_tk.stopped) return;
  if(_tk.timer) clearTimeout(_tk.timer);
  if(document.visibilityState === 'hidden'){ _tk.timer = null; return; }     /* 가려지면 멈춘다 */
  _tk.timer = setTimeout(trackPoll, TRACK_EVERY);
}
async function trackPoll(){
  _tk.timer = null;
  if(_tk.stopped || _tk.busy) return;
  _tk.busy = true;
  let j = null;
  try{
    const r = await fetch(TRACK_API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view', t: _tk.token }), cache: 'no-store', referrerPolicy: 'no-referrer' });
    j = await r.json();
  }catch(e){ j = null; }
  _tk.busy = false;
  if(!j){
    _tk.fails++;
    if(_tk.last) renderTrack(_tk.last, true);
    else show('연결이 끊겼어요 — 다시 시도 중', ['잠시만 기다려 주세요.']);
    trackNext();
    return;
  }
  _tk.fails = 0;
  if(j.ok === false){
    if(j.why === 'off'){ trackStop(); show('실시간 위치는 아직 준비 중이에요', ['보내 드린 알림에 적힌 시각을 참고해 주세요.']); return; }
    if(j.why === 'rate'){ if(_tk.last) renderTrack(_tk.last, true); trackNext(); return; }
    trackStop(); show('위치를 불러오지 못했어요', ['잠시 뒤 링크를 다시 열어 주세요.']); return;
  }
  _tk.last = j;
  renderTrack(j, false);
  if(j.state === 'done' || j.state === 'ended' || j.state === 'expired') trackStop();
  else trackNext();
}
function telHtml(j){
  /* 사장님 12-01 18:17: 「📞 기사에게 전화」 — **wait·live 일 때만**(서버가 그때만 번호 칸을 준다) */
  if(!(j.state === 'wait' || j.state === 'live')) return '';
  const t = String(j.driverTel || '').replace(/[^0-9+-]/g, '');
  if(t.replace(/[^0-9]/g, '').length < 9) return '';
  return '<a class="tk-call" href="tel:'+esc(t)+'">📞 기사에게 전화</a>'
       + '<div class="tk-small">운행 중 통화는 짧게 부탁드려요</div>';
}
/* 화면 틀은 **한 번만** 만든다 — 지도 칸(#tk-map)이 다시 그리기에 지워지지 않게(지도는 하나 · 점만 옮긴다) */
function trackShell(){
  if(document.getElementById('tk-map')) return;
  _tk.map = null; _tk.carMk = null; _tk.placeMk = null;
  root.innerHTML = '<div class="doc tk" role="status" aria-live="polite">'
    + '<div id="tk-top"></div><div id="tk-mid"></div>'
    + '<div class="tk-map" id="tk-map" role="img" aria-label="차량과 도착 지점 지도"></div>'
    + '<div id="tk-bot"></div></div>';
}
function renderTrack(j, offline){
  const w = wordOf(j);
  if(j.state === 'expired'){
    _tk.map = null;
    show('링크가 만료되었거나 주소가 올바르지 않아요', ['위치 보기는 운행하는 날, 정해진 시간 동안만 열려요.']);
    return;
  }
  try{ document.title = (j.orgName ? j.orgName + ' ' : '') + w.head + ' 위치'; }catch(e){}
  let mid = '';
  if(j.state === 'done'){
    mid = '<div class="tk-big tk-ok">✅ '+esc(w.done || '운행을 마쳤어요')+(j.doneAt ? ' <span>('+esc(j.doneAt)+')</span>' : '')+'</div>'
        + '<div class="tk-small">위치 보기가 끝났어요.</div>';
  } else if(j.state === 'ended'){
    mid = '<div class="tk-big">위치 보기가 끝났어요</div><div class="tk-small">오늘 운행 안내는 여기까지예요.</div>';
  } else {
    const eta = j.eta ? '<div class="tk-big">'+esc(w.what)+' 예정 <b>'+esc(j.eta)+'</b></div>'
                      : '<div class="tk-small">도착 예정 정보가 아직 없어요</div>';
    const where = (j.state === 'live' && j.car)
      ? '<div class="tk-line">🚐 마지막 위치 <b>'+esc(agoText(j.car.at))+'</b></div>'
      : '<div class="tk-line">🚐 차량이 아직 위치를 보내지 않았어요</div>';
    mid = eta + where;
  }
  const place = j.place
    ? '<div class="tk-line">📍 '+esc(w.place)+': '+esc(j.place.label || '등록된 장소')+'</div>'
    : '<div class="tk-line">📍 '+esc(w.place)+' 위치 정보 없음</div>';
  trackShell();
  document.getElementById('tk-top').innerHTML =
      '<div class="org">'+esc(j.orgName || '')+(j.carName ? ' · '+esc(j.carName) : '')+'</div>'
    + '<h1>'+esc(j.name ? j.name + w.sfx + ' ' : '')+esc(w.what)+'</h1>'
    + (offline ? '<div class="tk-warn">연결이 끊겼어요 — 다시 시도 중</div>' : '');
  document.getElementById('tk-mid').innerHTML = mid;
  document.getElementById('tk-bot').innerHTML = place + telHtml(j);
  const box = document.getElementById('tk-map');
  if(j.state === 'wait' || j.state === 'live') trackMap(j);
  else if(box) box.style.display = 'none';
}
/* 카카오 지도 — **이 화면에서만** SDK 를 부른다 · 지도는 하나 · 15초마다 차량 점만 옮긴다 ·
   못 띄우면 지도 칸을 숨기고 글로만(지점·도착 예정·전화). */
function trackMap(j){
  const box = document.getElementById('tk-map');
  if(!box) return;
  if(!KAKAO_MAP_KEY || !(j.place || j.car) || _tk.mapFailed){ box.style.display = 'none'; return; }
  box.style.display = '';
  const K = window.kakao && window.kakao.maps;
  if(!(K && K.Map)){
    if(_tk.mapTried) return;                        /* SDK 받는 중 — 받으면 마지막 응답으로 다시 그린다 */
    _tk.mapTried = true;
    const sc = document.createElement('script');
    sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=' + encodeURIComponent(KAKAO_MAP_KEY);
    sc.onload = function(){ try{ window.kakao.maps.load(function(){ if(_tk.last) trackMap(_tk.last); }); }catch(e){ _tk.mapFailed = true; box.style.display = 'none'; } };
    sc.onerror = function(){ _tk.mapFailed = true; const b2 = document.getElementById('tk-map'); if(b2) b2.style.display = 'none'; };
    document.head.appendChild(sc);
    return;
  }
  try{
    const pl = j.place ? new K.LatLng(j.place.lat, j.place.lon) : null;
    const cl = (j.state === 'live' && j.car) ? new K.LatLng(j.car.lat, j.car.lon) : null;
    if(!_tk.map){
      _tk.map = new K.Map(box, { center: cl || pl, level: 5 });
      _tk.fitted = false;
      if(pl) _tk.placeMk = new K.Marker({ map: _tk.map, position: pl, title: '📍' });
    }
    if(cl){
      if(!_tk.carMk) _tk.carMk = new K.Marker({ map: _tk.map, position: cl, title: '🚐' });
      else { _tk.carMk.setPosition(cl); _tk.carMk.setMap(_tk.map); }
    } else if(_tk.carMk){ _tk.carMk.setMap(null); }
    /* 확대는 **둘을 함께 담게** — 차량 점이 처음 생길 때 한 번(15초마다 다시 맞추지 않는다) */
    if(cl && pl && !_tk.fitted){ const bd = new K.LatLngBounds(); bd.extend(pl); bd.extend(cl); _tk.map.setBounds(bd); _tk.fitted = true; }
  }catch(e){ _tk.mapFailed = true; box.style.display = 'none'; }
}
function trackMain(){
  let t = '';
  try{ t = String(new URLSearchParams(location.search).get('t') || '').trim(); }catch(e){}
  /* ★ 주소에서 토큰을 **바로 지운다** — 화면 캡처·주소 복사·뒤로가기 기록에 남지 않게 */
  try{ if(location.search) history.replaceState(null, '', location.pathname); }catch(e){}
  if(!TRACK_TOKEN_OK.test(t)){ show('링크가 만료되었거나 주소가 올바르지 않아요', ['보내 드린 알림의 단추를 다시 눌러 주세요.']); return; }
  _tk.token = t;
  document.addEventListener('visibilitychange', function(){
    if(_tk.stopped) return;
    if(document.visibilityState === 'hidden'){ if(_tk.timer){ clearTimeout(_tk.timer); _tk.timer = null; } }
    else if(!_tk.timer && !_tk.busy){ trackPoll(); }
  });
  trackPoll();
}

/* 입구 가르기 — `track.html` 만 `data-kind="track"` 을 단다(나머지 넷은 종전 그대로 load()) */
if(document.body && typeof document.body.getAttribute === 'function' && document.body.getAttribute('data-kind') === 'track'){
  trackMain();
} else {
  load();
  // 같은 탭에서 토큰만 바뀌는 경우도 다시 그린다
  window.addEventListener('hashchange', function(){ location.reload(); });
}

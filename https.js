/* ★ 코스로드90-E(v366): http:// 로 열리면 https 로 — 아홉 화면(index·home·s·notice·invoice·payslip·track·terms·privacy)이
   <meta charset> 바로 뒤에서 이 한 벌을 부른다(복사본 0 · 공유 입구의 「인라인 script 0」 약속 그대로).
   까닭: http 화면은 보안 맥락이 아니라 crypto.subtle 이 없고, 출처 http://cosroad.com 이 서버 허용 목록 밖이라
   기사 로그인·공유 화면 창구가 브라우저에서 막혔다(카카오톡 안에서 「서버에 연결하지 못했어요」 · 12-08).
   cosroad.com·www 만 넘긴다(시험 주소·다른 곳 0) · 경로·?·#(공유 토큰) 그대로. */
(function () {
  try {
    var h = location.hostname;
    if (location.protocol === 'http:' && (h === 'cosroad.com' || h === 'www.cosroad.com')) {
      location.replace('https://cosroad.com' + location.pathname + location.search + location.hash);
    }
  } catch (e) {}
})();

#!/usr/bin/env bash
# 코스로드77-G2 측정 도구(묶음 아님 · 돌림판에 적지 않는다) — 안드로이드 에뮬레이터: 알림줄 「위치 공유 중 — 코스로드」 · 잠시 멈춤/다시 켜기 · 5초 주기 · 웹 다리 pauseLive
# 미리: 에뮬레이터(cosroad_test) 켜짐 · node tests/android/mock77e.js 8977 켜짐 · android/ 에서 assembleDebug 끝.
# 실서버 0 — 앱의 시작 주소·올리기 주소를 시험판 인텐트 값으로 10.0.2.2(이 컴퓨터)의 흉내 서버로 돌린다.
export MSYS_NO_PATHCONV=1
A=/d/Android/Sdk/platform-tools/adb.exe
PKG=com.cosroad.app
APK="$(cygpath -w "$(cd "$(dirname "$0")/../../android" && pwd)/app/build/outputs/apk/debug/app-debug.apk")"
M=http://127.0.0.1:8977
E=http://10.0.2.2:8977
PASS=0; FAIL=0
ok(){ if [ "$1" = "1" ]; then PASS=$((PASS+1)); echo "  o $2"; else FAIL=$((FAIL+1)); echo "  X $2"; fi; }
log(){ curl -s $M/log; }
q(){ log | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const L=JSON.parse(s);console.log(String(($1)(L)))})"; }
launch(){ $A shell input keyevent KEYCODE_HOME; $A shell am force-stop $PKG; curl -s "$M/reset?reply=${2:-200}" >/dev/null; $A shell am start -n $PKG/.MainActivity --es startUrl "$E/p/$1.html" --es liveApi "$E/api/live" >/dev/null; }
grant(){ for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do $A shell pm grant $PKG android.permission.$p 2>/dev/null; done; }
geo(){ $A emu geo fix "$1" "$2" >/dev/null 2>&1; }
svc(){ $A shell dumpsys activity services $PKG 2>/dev/null | grep -c "LiveLocationService"; }
noti(){ $A shell dumpsys notification --noredact 2>/dev/null | tr -d '\r'; }
uitext(){ $A shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; $A shell cat /sdcard/ui.xml 2>/dev/null; }
tapText(){ local xml b; xml="$(uitext)"; b=$(echo "$xml" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const re=new RegExp('text=\"'+process.argv[1]+'\"[^>]*bounds=\"\\\\[(\\\\d+),(\\\\d+)\\\\]\\\\[(\\\\d+),(\\\\d+)\\\\]','i');const m=re.exec(s);if(m)console.log(((+m[1]+ +m[3])>>1)+' '+((+m[2]+ +m[4])>>1));})" "$1"); [ -n "$b" ] && $A shell input tap $b; [ -n "$b" ]; }
pushes(){ q 'L=>L.live.filter(x=>x.action==="push").length'; }
# ★ 조용한(LOW) 알림은 알림 창에서 **접혀** 있어 작업 단추가 안 보인다 — 우리 알림(제목 「코스로드」) 줄의 「Expand」를 눌러 펼친다
shade(){ $A shell cmd statusbar expand-notifications; sleep 2; local b; b=$(uitext | node tests/android/expand77g2.js); [ -n "$b" ] && $A shell input tap $b; sleep 2; }
move(){ local s=$1; for i in $(seq 1 $2); do geo "126.6$((50+i))" "37.4$((50+i))"; sleep "$s"; done; }

$A shell locksettings set-disabled true >/dev/null 2>&1; $A shell svc power stayon true >/dev/null 2>&1
echo "■ 설치(0.3)"
$A install -r -t "$APK" | tail -1
ok "$($A shell dumpsys package $PKG 2>/dev/null | grep -q "versionName=0.3" && echo 1)" "앱 판 0.3"

echo; echo "■ 1. 알림줄 「📍 위치 공유 중 — 코스로드」 · 작업 단추 「잠시 멈춤」 · 5초 주기"
grant; geo 126.65 37.45
launch live; sleep 6
move 2 6                              # 데우기(웹·서비스가 뜨는 동안)
N0=$(pushes); move 2 15; N=$(($(pushes)-N0))
ok "$([ "$N" -ge 5 ] && echo 1)" "움직이는 30초에 push ${N}번(5초 주기면 5~7 · 15초 주기면 2~3)"
ok "$(noti | grep -q "위치 공유 중 — 코스로드" && echo 1)" "알림줄 글 「📍 위치 공유 중 — 코스로드」"
ok "$(noti | grep -q "잠시 멈춤" && echo 1)" "  작업 단추 「잠시 멈춤」"
# 멈춰 있기 — 같은 자리 40초 → 30초에 한 번꼴
B=$(pushes); sleep 40; C=$(pushes)
ok "$([ $((C-B)) -ge 1 ] && [ $((C-B)) -le 2 ] && echo 1)" "같은 자리 40초 — push $((C-B))번(30초에 한 번꼴)"

echo; echo "■ 2. 알림줄 「잠시 멈춤」 누르기 → 서버 pause · push 0 · 글 바뀜 · 웹에 paused"
shade
tapText "잠시 멈춤"; T=$?
ok "$([ "$T" = "0" ] && echo 1)" "알림줄 단추를 눌렀다"
sleep 3; $A shell cmd statusbar collapse
ok "$(q 'L=>L.live.some(x=>x.action==="pause"&&x.paused===true&&x.keyLen===32)?1:0')" "★ 앱이 서버에 pause(paused:true · 열쇠 32)"
ok "$(q 'L=>L.ev.some(x=>x.e==="paused")?1:0')" "  웹에 「paused」"
ok "$(noti | grep -q "잠시 멈춤 — 코스로드" && echo 1)" "  알림줄 글 「⏸ 위치 공유 잠시 멈춤 — 코스로드」"
ok "$(noti | grep -q "다시 켜기" && echo 1)" "  작업 단추 「다시 켜기」"
P1=$(pushes); move 3 8; P2=$(pushes)
ok "$([ "$P1" = "$P2" ] && echo 1)" "★ 멈춘 동안 움직여도 push 0 ($P1 = $P2)"
ok "$([ "$(svc)" -ge 1 ] && echo 1)" "  서비스는 살아 있음(운행은 그대로)"

echo; echo "■ 3. 「다시 켜기」 → 서버 pause false · push 다시 · 웹에 resumed"
shade
tapText "다시 켜기"; sleep 3; $A shell cmd statusbar collapse
ok "$(q 'L=>L.live.some(x=>x.action==="pause"&&x.paused===false)?1:0')" "★ 앱이 서버에 pause(paused:false)"
ok "$(q 'L=>L.ev.some(x=>x.e==="resumed")?1:0')" "  웹에 「resumed」"
R1=$(pushes); move 2 10; R2=$(pushes)
ok "$([ $((R2-R1)) -ge 2 ] && echo 1)" "다시 켠 뒤 push 다시($R1 → $R2)"
ok "$(noti | grep -q "위치 공유 중 — 코스로드" && echo 1)" "  알림줄 글 되돌아옴"

echo; echo "■ 4. 웹 ⚙ 설정 길 — 다리 pauseLive(true/false) · 앱은 서버에 다시 안 보낸다(웹이 보냄)"
launch webpause; sleep 6
move 2 8
sleep 8
W1=$(pushes); move 2 8; W2=$(pushes)
ok "$(q 'L=>L.ev.some(x=>x.e==="wp-ok")?1:0')" "다리 pauseLive(true) = ok"
ok "$([ "$W1" = "$W2" ] && echo 1)" "  멈춘 동안 push 0 ($W1 = $W2)"
ok "$(q 'L=>L.live.filter(x=>x.action==="pause").length===0?1:0')" "  앱이 서버 pause 를 또 보내지 않음(웹이 보낸다)"
ok "$(q 'L=>L.ev.some(x=>x.e==="paused")?1:0')" "  웹에 「paused」"
sleep 14; move 2 8
ok "$(q 'L=>L.ev.some(x=>x.e==="wr-ok")?1:0')" "다리 pauseLive(false) = ok"
W3=$(pushes)
ok "$([ "$W3" -gt "$W2" ] && echo 1)" "  다시 켠 뒤 push 다시 ($W2 → $W3)"

echo; echo "■ 5. 끝 — 웹 stopLive 뒤 알림줄 사라짐"
$A shell am force-stop $PKG; sleep 2
ok "$(noti | grep -q "위치 공유 중 — 코스로드" && echo 0 || echo 1)" "앱이 닫히면 알림줄 0"

echo
echo "■ 결과: 통과 $PASS · 실패 $FAIL"
[ "$FAIL" = "0" ]

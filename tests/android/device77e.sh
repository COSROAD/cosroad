#!/usr/bin/env bash
# 코스로드77-E 측정 도구(묶음 아님 · 돌림판에 적지 않는다) — 에뮬레이터에 시험판 APK 를 깔고 다리·위치·웹 기능을 잰다.
# 미리: 에뮬레이터(cosroad_test) 켜짐 · node tests/android/mock77e.js 8977 켜짐 · android/ 에서 assembleDebug 끝.
# 실서버 0 — 앱의 시작 주소·올리기 주소를 시험판 인텐트 값으로 10.0.2.2(이 컴퓨터)의 흉내 서버로 돌린다.
export MSYS_NO_PATHCONV=1   # Git Bash 가 /sdcard/… 를 윈도 경로로 바꾸지 않게
A=/d/Android/Sdk/platform-tools/adb.exe
PKG=com.cosroad.app
APK="$(cygpath -w "$(cd "$(dirname "$0")/../../android" && pwd)/app/build/outputs/apk/debug/app-debug.apk")"   # adb.exe 는 윈도 경로를 받는다
M=http://127.0.0.1:8977
E=http://10.0.2.2:8977
PASS=0; FAIL=0
ok(){ if [ "$1" = "1" ]; then PASS=$((PASS+1)); echo "  o $2"; else FAIL=$((FAIL+1)); echo "  X $2"; fi; }
log(){ curl -s $M/log; }
q(){ log | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const L=JSON.parse(s);console.log(String(($1)(L)))})"; }
launch(){ $A shell input keyevent KEYCODE_HOME; $A shell am force-stop $PKG; curl -s "$M/reset?reply=${2:-200}" >/dev/null; $A shell am start -n $PKG/.MainActivity --es startUrl "$E/p/$1.html" --es liveApi "$E/api/live" >/dev/null; }
grant(){ for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do $A shell pm grant $PKG android.permission.$p 2>/dev/null; done; }
revoke(){ for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do $A shell pm revoke $PKG android.permission.$p 2>/dev/null; done; }
geo(){ $A emu geo fix "$1" "$2" >/dev/null 2>&1; }
svc(){ $A shell dumpsys activity services $PKG 2>/dev/null | grep -c "LiveLocationService"; }
top(){ $A shell dumpsys activity activities 2>/dev/null | grep -m1 -E "mResumedActivity|topResumedActivity" | tr -d '\r'; }
uitext(){ $A shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; $A shell cat /sdcard/ui.xml 2>/dev/null; }
tapText(){ local xml b; xml="$(uitext)"; b=$(echo "$xml" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=new RegExp('text=\"'+process.argv[1]+'\"[^>]*bounds=\"\\\\[(\\\\d+),(\\\\d+)\\\\]\\\\[(\\\\d+),(\\\\d+)\\\\]').exec(s);if(m)console.log(((+m[1]+ +m[3])>>1)+' '+((+m[2]+ +m[4])>>1));})" "$1"); [ -n "$b" ] && $A shell input tap $b; }

# 시험 에뮬레이터만 — 잠금 화면 끄기·늘 깨어 있기(누르기·당기기가 잠금 화면에 먹히지 않게)
$A shell locksettings set-disabled true >/dev/null 2>&1; $A shell svc power stayon true >/dev/null 2>&1
echo "■ 설치"
$A install -r -t "$APK" | tail -1
$A shell appops set $PKG REQUEST_INSTALL_PACKAGES deny >/dev/null 2>&1

echo; echo "■ 1. 위치 올리기 — 권한 있음 · Fused 15초 · 포그라운드 서비스"
grant; geo 126.65 37.45
launch live
for i in 1 2 3 4 5 6; do sleep 10; geo "126.65$i" "37.45$i"; done
N=$(q 'L=>L.live.filter(x=>x.action==="push").length')
ok "$([ "$N" -ge 2 ] && echo 1)" "push ${N}번 (60초 · 15초 간격이면 3~5)"
ok "$(q 'L=>L.live.filter(x=>x.action==="push").every(x=>x.keyLen===32&&x.org==="o1"&&x.carId==="car1"&&x.hasLat&&x.hasLon)?1:0')" "push 칸 = action·org·carId·key(32)·lat·lon·acc"
ok "$(q 'L=>L.live.filter(x=>x.action==="push").map(x=>x.keys).every(k=>k==="acc,action,carId,key,lat,lon,org")?1:0')" "  더 보내는 칸 0"
ok "$([ "$(svc)" -ge 1 ] && echo 1)" "포그라운드 서비스 돌고 있음"
ok "$($A shell dumpsys notification --noredact 2>/dev/null | grep -q "위치 공유 중" && echo 1)" "알림줄 「위치 공유 중」"
ok "$($A shell dumpsys activity services $PKG 2>/dev/null | grep -q "foregroundServiceType=0x00000008\|types=0x00000008\|isForeground=true" && echo 1)" "  type=location 포그라운드"
# 화면 끄고도 계속
B=$(q 'L=>L.live.filter(x=>x.action==="push").length')
$A shell input keyevent KEYCODE_SLEEP; for i in 1 2 3; do sleep 12; geo "126.66$i" "37.46$i"; done
C=$(q 'L=>L.live.filter(x=>x.action==="push").length')
ok "$([ "$C" -gt "$B" ] && echo 1)" "화면 꺼도 계속 올림 ($B → $C)"
$A shell input keyevent KEYCODE_WAKEUP; $A shell wm dismiss-keyguard >/dev/null 2>&1; sleep 2

echo; echo "■ 2. 새로 받기(로그아웃 새로 받기와 같은 꼴) → 서비스 멈춤 · stop 보냄 · 열쇠 지움"
$A shell am start -n $PKG/.MainActivity >/dev/null
$A shell input swipe 500 600 500 1600 300; sleep 6
ok "$([ "$(svc)" = "0" ] && echo 1)" "당겨서 새로고침 뒤 서비스 0"
ok "$(q 'L=>L.live.some(x=>x.action==="stop")?1:0')" "  서버 stop 1"

echo; echo "■ 3. 웹이 stopLive → 서비스 멈춤"
launch livestop; sleep 48
ok "$([ "$(svc)" = "0" ] && echo 1)" "웹 stopLive 뒤 서비스 0"
P1=$(q 'L=>L.live.filter(x=>x.action==="push").length'); sleep 20; geo 126.70 37.50; sleep 5
P2=$(q 'L=>L.live.filter(x=>x.action==="push").length')
ok "$([ "$P1" = "$P2" ] && echo 1)" "  멈춘 뒤 push 0 ($P1 = $P2)"

echo; echo "■ 4. 서버가 410 → 앱이 스스로 끝 · 웹에 server"
launch live 410; sleep 30
ok "$([ "$(svc)" = "0" ] && echo 1)" "410 뒤 서비스 0"
ok "$(q 'L=>L.ev.some(x=>x.e==="server")?1:0')" "  웹에 「server」"

echo; echo "■ 5. 권한 없음 → 눈에 띄는 공개 창 먼저 · 「동의 안 함」 → 권한 요청 0 · 웹에 denied"
revoke; launch live; sleep 4
X="$(uitext)"
ok "$(echo "$X" | grep -q "위치 정보를 이렇게 써요" && echo 1)" "공개 창이 먼저 뜬다"
ok "$(echo "$X" | grep -q "permissioncontroller" && echo 0 || echo 1)" "  그때 시스템 권한 창은 아직 0"
tapText "동의 안 함"; sleep 3
ok "$(q 'L=>L.ev.some(x=>x.e==="denied")?1:0')" "「동의 안 함」 → 웹에 denied"
ok "$([ "$(svc)" = "0" ] && echo 1)" "  서비스 0"
ok "$($A shell dumpsys package $PKG 2>/dev/null | grep -q "ACCESS_BACKGROUND_LOCATION" && echo 0 || echo 1)" "배경 위치 권한 — 앱에 없음"
launch live; sleep 4; tapText "동의하고 계속"; sleep 3
X="$(uitext)"
ok "$(echo "$X" | grep -q "permissioncontroller" && echo 1)" "「동의하고 계속」 → 그다음에 시스템 권한 창"
$A shell input keyevent KEYCODE_BACK; sleep 2; grant

echo; echo "■ 6. 내려받기(blob) → 「다운로드」"
$A shell rm -f /sdcard/Download/cos_test_77e.csv
launch download; sleep 6
ok "$($A shell cat /sdcard/Download/cos_test_77e.csv 2>/dev/null | grep -q "1,2" && echo 1)" "엑셀 내보내기 꼴(blob a.download) → 파일 생김"

echo; echo "■ 7. tel: · intent:// · 바깥 주소 · 공유"
launch tel; sleep 5
ok "$(top | grep -qiE "dialer|contacts|telecom" && echo 1)" "tel: → 전화 앱 ($(top | sed 's/.* \([^ ]*\/[^ ]*\).*/\1/'))"
launch intent; sleep 8
ok "$(top | grep -q "$PKG" && echo 0 || echo 1)" "intent:// (없는 앱) → 앱 밖으로(fallback 브라우저)"
launch outside; sleep 6
ok "$(top | grep -q "$PKG" && echo 0 || echo 1)" "바깥 주소(example.com) → 바깥 브라우저"
launch share; sleep 8
ok "$(q 'L=>L.ev.some(x=>x.e==="share-function")?1:0')" "navigator.share 있음(앱이 받침)"
ok "$(top | grep -qiE "chooser|ResolverActivity|intentresolver" && echo 1)" "  공유 고르기 창"

echo; echo "■ 8. 뒤로 — 웹 뒤로 → 두 번 눌러 나감"
launch back; sleep 4
for t in 1 2 3; do                            # 웹앱처럼 **누를 때** 창을 연다(기록이 쌓인다)
  $A shell input tap 540 1200; sleep 2         # ★ 막 뜬 직후 첫 누름이 가끔 화면 준비 전에 들어간다 — 될 때까지(최대 3번)
  [ "$(q 'L=>L.ev.some(x=>x.e==="pushed")?1:0')" = "1" ] && break
done
ok "$(q 'L=>L.ev.some(x=>x.e==="pushed")?1:0')" "누르면 웹 창 열림(기록 한 칸)"
$A shell input keyevent KEYCODE_BACK; sleep 2
ok "$(q 'L=>L.ev.some(x=>x.e==="popstate")?1:0')" "첫 뒤로 = 웹 창 닫기(popstate)"
$A shell input keyevent KEYCODE_BACK; sleep 0.5; $A shell input keyevent KEYCODE_BACK; sleep 2
ok "$(top | grep -q "$PKG" && echo 0 || echo 1)" "끝에서 두 번 → 나감"

echo
echo "■ 결과: 통과 $PASS · 실패 $FAIL"
[ "$FAIL" = "0" ]

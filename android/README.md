# 코스로드 기사용 안드로이드 앱 (77-E)

화면은 **웹앱 그대로**(`https://cosroad.com/?app=android` 를 WebView 로 연다) · **위치만 앱이 올린다**(구글 Fused · 포그라운드 서비스).

## 깃발
- 위치는 **웹 `LIVE_APP_ON`** · **서버 `LIVE_ON`** 이 켜져야 움직인다. 앱에는 따로 깃발이 없다 —
  웹이 다리(`window.CosroadNative.startLive`)를 부를 때만 서비스가 시작된다.
- 배경 위치 권한(`ACCESS_BACKGROUND_LOCATION`)은 **묻지 않는다**(매니페스트에도 없다).

## 만들기 (이 컴퓨터 · D:\Android)
```
# JAVA_HOME = JDK 17 · ANDROID_HOME = D:\Android\Sdk · GRADLE_USER_HOME = D:\Android\.gradle (사용자 환경변수)
cd android
gradlew.bat assembleDebug        # → app\build\outputs\apk\debug\app-debug.apk (커밋하지 않는다 — 드라이브로)
```
- 판: compileSdk/targetSdk **36** · minSdk 26 · AGP 8.13.2 · Gradle 8.13(Wrapper · 체크섬 고정) · Kotlin 2.2.21
- 받는 곳: dl.google.com(google) · repo.maven.apache.org(mavenCentral) · services.gradle.org(Wrapper)

## 다리 (`window.CosroadNative` — 코스로드 주소에서 연 쪽만 받는다)
| 이름 | 하는 일 |
|---|---|
| `startLive(json)` | `{org, carId, leg, key, expiresAt}` → 공개 창 → 권한 → 포그라운드 서비스 · 열쇠는 **메모리에만** |
| `stopLive()` | 서비스 멈춤 · 열쇠 지움(서버 stop 은 웹이 보낸다) |
| `liveStatus()` | `{running, perm}` |
| `saveFile(name, mime, base64)` | blob 내려받기 → 「다운로드」 |
| `print(title)` | `window.print` 대신(WebView 는 인쇄가 없다) |
| `share(title, text, url)` | `navigator.share` 대신 |
| `setScrollUp(bool)` | 당겨서 새로고침 판정 |

앱 → 웹: `window.__cosNativeEvent('denied'|'stopped'|'server')`.

## 시험판에서만
- 인텐트 값 `startUrl`·`liveApi` 가 `http://10.0.2.2:` 로 시작하면 그 주소를 쓴다(에뮬레이터 → 이 컴퓨터의 흉내 서버 `tests/android/mock77e.js`).
  출시판은 그 값을 **무시**하고, `10.0.2.2` 평문 허용(`src/debug/res/xml`)도 출시판에는 안 들어간다.

## 서명
- 시험판 = debug 서명 · 출시판 = Play App Signing + 업로드 키(사장님만) → `KEYS.md`

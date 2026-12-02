# 코스로드 앱 서명 열쇠 — 만드는 법·보관 (77-E · 출시는 77-F)

★ **업로드 키는 사장님만 만들고 가진다.** 열쇠 파일·비밀번호는 저장소·보고문·채팅 어디에도 두지 않는다.
`.gitignore` 가 `*.jks` · `*.keystore` · `keystore.properties` 를 막는다.

## 1. 시험판(지금) — debug 서명
- 따로 할 일 없음. 빌드 도구가 이 컴퓨터에 시험용 열쇠를 스스로 만든다(Play 에 올릴 수 없다).
- 폰에 깔 때: 「설정 → 보안 → 출처를 알 수 없는 앱 설치」에서 파일을 연 앱(드라이브·파일)을 허용.

## 2. 출시판(77-F) — Play App Signing
- Play 는 **앱 서명 키를 구글이 보관**하고, 우리는 **업로드 키**로만 서명해 올린다(Play App Signing).
  업로드 키를 잃어도 Play 콘솔에서 **새 업로드 키로 바꿀 수 있다**(앱 서명 키는 구글에 있다).

### 업로드 키 만들기 (사장님 컴퓨터에서 한 번)
JDK 17 이 깔린 PowerShell 에서(비밀번호는 **물어볼 때 직접** 넣는다 — 명령줄에 적지 않는다):

```
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore D:\Android\keys\cosroad-upload.jks -alias cosroad-upload -keyalg RSA -keysize 4096 -validity 10000
```

- 이름·조직 칸은 `주식회사 프리존` 등 사실대로(앱 화면에는 안 보인다).
- 만든 파일 `cosroad-upload.jks` 와 비밀번호는 **두 곳**에 따로 보관(예: 사무실 금고의 USB + 비밀번호 관리자).
  **저장소 폴더(D:\projects\cosroad) 안에 두지 않는다.**

### 빌드에 쓰기 (사장님 컴퓨터에서만)
`android/keystore.properties` 를 **손으로** 만든다(저장소에 안 올라간다):

```
storeFile=D:/Android/keys/cosroad-upload.jks
storePassword=(직접 넣기)
keyAlias=cosroad-upload
keyPassword=(직접 넣기)
```

그 뒤 `gradlew.bat bundleRelease` → `app/build/outputs/bundle/release/app-release.aab` 를 Play 콘솔에 올린다.
그 파일이 없으면 출시판은 **서명 없이** 만들어진다(실수로 남의 열쇠로 서명되는 일이 없다).

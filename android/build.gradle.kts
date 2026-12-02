// 판 근거(77-E 보고문): compileSdk/targetSdk 36 → AGP 최소 8.9.1(공식 「API level」 표) ·
// AGP 8.13 → Gradle 8.13(공식 호환 표) · Kotlin Gradle 플러그인 2.2.21(Maven Central)
plugins {
    id("com.android.application") version "8.13.2" apply false
    id("org.jetbrains.kotlin.android") version "2.2.21" apply false
}

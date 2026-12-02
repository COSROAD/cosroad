// 코스로드 기사용 안드로이드 앱 (77-E) — 받는 곳은 공식 저장소 둘뿐(구글 · 메이븐 센트럴)
pluginManagement {
    repositories {
        google()
        mavenCentral()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "cosroad"
include(":app")

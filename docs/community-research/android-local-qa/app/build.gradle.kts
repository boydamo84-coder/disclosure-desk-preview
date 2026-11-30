plugins { id("com.android.application") }
android {
    namespace = "org.disclosuredesk.isolatedqa"
    compileSdk = 35
    defaultConfig {
        applicationId = "org.disclosuredesk.isolatedqa"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "QA-only"
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

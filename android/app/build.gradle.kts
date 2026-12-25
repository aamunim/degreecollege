plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.hkadc.app"
    compileSdk { version = release(37) { minorApiLevel = 1 } }
    defaultConfig {
        applicationId = "com.hkadc.app"
        minSdk = 24
        targetSdk = 37
        versionCode = 12
        versionName = "1.0.2"
        // Another site (-Psite=http://10.0.2.2:4190) is for trying the app on an emulator.
        manifestPlaceholders["plain"] = providers.gradleProperty("site").getOrElse("").startsWith("http://")
        // Public web config, the same as on the website: access is controlled by firestore.rules.
        buildConfigField("String", "SITE", "\"${providers.gradleProperty("site").getOrElse("https://degreecollege.vercel.app")}\"")
        // Firebase emulators in place of the real login and database (-Pfire=http://10.0.2.2); never set for a release.
        buildConfigField("String", "FIRE", "\"${providers.gradleProperty("fire").getOrElse("")}\"")
        buildConfigField("String", "API_KEY", "\"AIzaSyDebn2OWGgdzxYnPzHcYXjf2FIYK5vdMCI\"")
        buildConfigField("String", "PROJECT", "\"hkadc-c7210\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    // The college's own key, kept outside the project. Without it a release cannot be signed.
    signingConfigs { System.getenv("HKADC_KEYSTORE")?.let { key -> create("college") { storeFile = file(key); storePassword = System.getenv("HKADC_KEY_PASSWORD"); keyAlias = "hkadc"; keyPassword = storePassword } } }
    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("college")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
        // As fast as the real one, but installs beside it and needs no secret key.
        create("trial") {
            initWith(getByName("release"))
            applicationIdSuffix = ".test"
            versionNameSuffix = "-test"
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }
    androidResources { localeFilters += listOf("en", "bn") }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.systemProperty("roborazzi.test.record", "true"); it.maxHeapSize = "2g"; it.maxParallelForks = 2; System.getProperty("robo")?.let { d -> it.systemProperty("robolectric.dependency.repo.url", d) } } } }
    packaging { // One copy of the licence is in assets; the rest only tells build tools and reflection about the libraries.
        resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}", "/META-INF/**/LICENSE.txt", "/META-INF/*.version", "/kotlin/**", "/DebugProbesKt.bin") }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.navigation:navigation-compose:2.10.2")
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.core:core-splashscreen:1.2.0")
    implementation("androidx.exifinterface:exifinterface:1.4.2")
    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    implementation("io.coil-kt.coil3:coil-compose:3.7.0")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.7.0")
    implementation("io.coil-kt.coil3:coil-svg:3.7.0")
    implementation("com.google.zxing:core:3.6.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("androidx.test:core:1.7.0")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("io.github.takahirom.roborazzi:roborazzi:1.83.0")
    testImplementation("io.github.takahirom.roborazzi:roborazzi-compose:1.83.0")
    testImplementation("com.squareup.okhttp3:mockwebserver3:5.5.1")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}

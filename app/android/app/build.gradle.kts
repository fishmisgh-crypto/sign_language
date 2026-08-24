plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.example.sign_language_app"
    // permission_handler_android compiles against Android SDK 37, and Gradle requires the
    // app to compile against at least the highest SDK any dependency uses. flutter.compileSdkVersion
    // is 36 on Flutter 3.47, so it is overridden literally. compileSdk only affects which APIs
    // are visible at compile time — minSdk below is what determines device coverage, and it is
    // unchanged at 24.
    compileSdk = 37
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.example.sign_language_app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        //
        // MediaPipe `tasks-vision` / `tasks-core` 1.0.0 declare
        // `android:minSdkVersion="24"` in their AAR manifests, so the app floor
        // cannot be lower than 24 or the manifest merger fails.
        //
        // This is NOT a device-coverage regression: Flutter 3.47's own default
        // (`FlutterExtension.minSdkVersion`) is already 24, so `flutter.minSdkVersion`
        // resolves to exactly the same number. The value is pinned literally rather
        // than left implicit so that a future Flutter downgrade produces a readable
        // conflict here instead of an opaque manifest-merger error.
        minSdk = maxOf(flutter.minSdkVersion, 24)
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    // Skip debug-symbol stripping of prebuilt .so files.
    //
    // The NDK installed on this machine is BROKEN — ndk/28.2.13676358 contains 2 files and
    // 6 KB, just directory stubs from an aborted install, so llvm-strip does not exist and
    // AGP's StripDebugSymbols task fails. Nothing here needs native *compilation* any more
    // (path_provider/jni was removed); MediaPipe tasks-vision ships prebuilt .so files, and
    // stripping them is a size optimisation, not a correctness requirement.
    //
    // Consequence, stated plainly: the APK is LARGER than it should be, because the bundled
    // native libraries keep their debug symbols. Repair the NDK via Android Studio's SDK
    // Manager before cutting a release build, then delete this block.
    packaging {
        jniLibs {
            keepDebugSymbols.add("**/*.so")
        }
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    // Google's OFFICIAL MediaPipe Tasks Vision library. 1.0.0 is the current
    // stable release on Google's Maven (dl.google.com/dl/android/maven2),
    // published 2026-07-27 — verified against the artifact's maven-metadata.xml
    // rather than assumed.
    //
    // Supplies BOTH landmarkers the pipeline needs:
    //   * HandLandmarker — 21 points per hand PLUS the `handedness` classifier
    //     output that model_io_contract.md section 3.5 makes load-bearing.
    //     A source that returns only (x, y, z) cannot satisfy the contract.
    //   * PoseLandmarker — 33-point BlazePose topology, the same topology the
    //     MediaPipe Holistic pipeline that produced the training data used, so
    //     the 9-point upper-body subset transfers exactly.
    //
    // `tasks-core` arrives transitively and carries the native .so files for
    // arm64-v8a, armeabi-v7a, x86 and x86_64.
    implementation("com.google.mediapipe:tasks-vision:1.0.0")
}

flutter {
    source = "../.."
}

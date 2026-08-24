package com.example.sign_language_app

import com.example.sign_language_app.mediapipe.MediaPipeLandmarkerPlugin
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine

class MainActivity : FlutterActivity() {

    private var landmarkerPlugin: MediaPipeLandmarkerPlugin? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        landmarkerPlugin = MediaPipeLandmarkerPlugin(
            applicationContext,
            flutterEngine.dartExecutor.binaryMessenger,
        )
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {

        landmarkerPlugin?.tearDown()
        landmarkerPlugin = null
        super.cleanUpFlutterEngine(flutterEngine)
    }
}

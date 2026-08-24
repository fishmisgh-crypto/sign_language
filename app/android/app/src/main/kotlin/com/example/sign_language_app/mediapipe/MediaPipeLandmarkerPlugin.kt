package com.example.sign_language_app.mediapipe

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.google.mediapipe.framework.image.ByteBufferImageBuilder
import com.google.mediapipe.framework.image.MPImage
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult
import io.flutter.FlutterInjector
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.nio.ByteBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

class MediaPipeLandmarkerPlugin(
    private val context: Context,
    messenger: BinaryMessenger,
) : MethodChannel.MethodCallHandler, EventChannel.StreamHandler {

    companion object {
        const val METHOD_CHANNEL = "sign_language_app/mediapipe_landmarker"
        const val EVENT_CHANNEL = "sign_language_app/mediapipe_landmarker/events"

        private const val MAX_QUEUED_FRAMES = 2

        private const val TAG = "MediaPipeLandmarker"
    }

    private val methodChannel = MethodChannel(messenger, METHOD_CHANNEL).also {
        it.setMethodCallHandler(this)
    }
    private val eventChannel = EventChannel(messenger, EVENT_CHANNEL).also {
        it.setStreamHandler(this)
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var eventSink: EventChannel.EventSink? = null

    private var handLandmarker: HandLandmarker? = null
    private var poseLandmarker: PoseLandmarker? = null

    private var handModelBuffer: ByteBuffer? = null
    private var poseModelBuffer: ByteBuffer? = null

    private var executor: ExecutorService? = null
    private val queued = AtomicInteger(0)

    private var rgbaBuffer: ByteBuffer? = null
    private var rgbaScratch: ByteArray? = null
    private var rgbaWidth = 0
    private var rgbaHeight = 0

    private var lastHandTimestamp = 0L
    private var lastPoseTimestamp = 0L

    private var poseEveryNthFrame = 2
    private var frameCounter = 0L

    @Volatile
    private var latestPose: PoseSnapshot? = null

    private class PoseSnapshot(
        val timestampMs: Long,
        val landmarks: DoubleArray,
        val visibility: DoubleArray,
    )

    private class DetectRequest(
        val y: ByteArray,
        val u: ByteArray,
        val v: ByteArray,
        val yRowStride: Int,
        val uvRowStride: Int,
        val uvPixelStride: Int,
        val width: Int,
        val height: Int,
        val rotationDegrees: Int,
        val mirror: Boolean,
        val runPose: Boolean,
    )

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "initialize" -> handleInitialize(call, result)
            "detect" -> handleDetect(call, result)
            "dispose" -> {
                releaseAll()
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
        eventSink = events
    }

    override fun onCancel(arguments: Any?) {
        eventSink = null
    }

    fun tearDown() {
        releaseAll()
        methodChannel.setMethodCallHandler(null)
        eventChannel.setStreamHandler(null)
    }

    private fun handleInitialize(call: MethodCall, result: MethodChannel.Result) {
        releaseAll()
        try {
            val handAsset = call.argument<String>("handModelAsset")
                ?: "assets/models/hand_landmarker.task"
            val poseAsset = call.argument<String>("poseModelAsset")
            val numHands = call.argument<Int>("numHands") ?: 2
            val minHandDetection = floatArg(call, "minHandDetectionConfidence", 0.5f)
            val minHandPresence = floatArg(call, "minHandPresenceConfidence", 0.5f)
            val minHandTracking = floatArg(call, "minHandTrackingConfidence", 0.5f)
            val minPoseDetection = floatArg(call, "minPoseDetectionConfidence", 0.5f)
            val minPosePresence = floatArg(call, "minPosePresenceConfidence", 0.5f)
            val minPoseTracking = floatArg(call, "minPoseTrackingConfidence", 0.5f)
            poseEveryNthFrame = (call.argument<Int>("poseEveryNthFrame") ?: 2).coerceAtLeast(1)

            val delegate = if (call.argument<String>("delegate") == "gpu") {
                Delegate.GPU
            } else {
                Delegate.CPU
            }

            val handBuffer = loadModelBuffer(handAsset)
            handModelBuffer = handBuffer
            handLandmarker = HandLandmarker.createFromOptions(
                context,
                HandLandmarker.HandLandmarkerOptions.builder()
                    .setBaseOptions(
                        BaseOptions.builder()
                            .setModelAssetBuffer(handBuffer)
                            .setDelegate(delegate)
                            .build()
                    )
                    .setRunningMode(RunningMode.LIVE_STREAM)
                    .setNumHands(numHands)
                    .setMinHandDetectionConfidence(minHandDetection)
                    .setMinHandPresenceConfidence(minHandPresence)
                    .setMinTrackingConfidence(minHandTracking)
                    .setResultListener { handResult, image -> onHandResult(handResult, image) }
                    .setErrorListener { error -> emitError("hand_landmarker", error) }
                    .build()
            )

            if (poseAsset != null) {
                val poseBuffer = loadModelBuffer(poseAsset)
                poseModelBuffer = poseBuffer
                poseLandmarker = PoseLandmarker.createFromOptions(
                    context,
                    PoseLandmarker.PoseLandmarkerOptions.builder()
                        .setBaseOptions(
                            BaseOptions.builder()
                                .setModelAssetBuffer(poseBuffer)
                                .setDelegate(delegate)
                                .build()
                        )
                        .setRunningMode(RunningMode.LIVE_STREAM)
                        .setNumPoses(1)
                        .setMinPoseDetectionConfidence(minPoseDetection)
                        .setMinPosePresenceConfidence(minPosePresence)
                        .setMinTrackingConfidence(minPoseTracking)

                        .setOutputSegmentationMasks(false)
                        .setResultListener { poseResult, _ -> onPoseResult(poseResult) }
                        .setErrorListener { error -> emitError("pose_landmarker", error) }
                        .build()
                )
            }

            executor = Executors.newSingleThreadExecutor()
            queued.set(0)
            frameCounter = 0L
            lastHandTimestamp = 0L
            lastPoseTimestamp = 0L
            latestPose = null

            result.success(
                mapOf(
                    "hand" to true,
                    "pose" to (poseLandmarker != null),
                    "poseEveryNthFrame" to poseEveryNthFrame,
                    "delegate" to delegate.name.lowercase(),
                )
            )
        } catch (e: Exception) {
            releaseAll()
            result.error("initialize_failed", e.message, e.stackTraceToString())
        }
    }

    private fun loadModelBuffer(assetPath: String): ByteBuffer {
        val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset(assetPath)
        val bytes = context.assets.open(key).use { it.readBytes() }
        require(bytes.isNotEmpty()) { "Model asset '$assetPath' is empty." }
        val buffer = ByteBuffer.allocateDirect(bytes.size)
        buffer.put(bytes)
        buffer.rewind()
        return buffer
    }

    private fun floatArg(call: MethodCall, name: String, fallback: Float): Float =
        (call.argument<Double>(name))?.toFloat() ?: fallback

    private fun handleDetect(call: MethodCall, result: MethodChannel.Result) {
        val landmarker = handLandmarker
        val pool = executor
        if (landmarker == null || pool == null) {
            result.error("not_initialized", "initialize() has not completed.", null)
            return
        }

        if (queued.get() >= MAX_QUEUED_FRAMES) {
            result.success(false)
            return
        }

        val request = try {
            frameCounter += 1
            DetectRequest(
                y = call.argument<ByteArray>("y")!!,
                u = call.argument<ByteArray>("u")!!,
                v = call.argument<ByteArray>("v")!!,
                yRowStride = call.argument<Int>("yRowStride")!!,
                uvRowStride = call.argument<Int>("uvRowStride")!!,
                uvPixelStride = call.argument<Int>("uvPixelStride")!!,
                width = call.argument<Int>("width")!!,
                height = call.argument<Int>("height")!!,
                rotationDegrees = call.argument<Int>("rotationDegrees") ?: 0,
                mirror = call.argument<Boolean>("mirror") ?: true,
                runPose = poseLandmarker != null &&
                    (frameCounter % poseEveryNthFrame == 0L),
            )
        } catch (e: Exception) {
            result.error("bad_frame", "Malformed frame payload: ${e.message}", null)
            return
        }

        queued.incrementAndGet()

        result.success(true)

        pool.execute {
            try {
                process(request)
            } catch (e: Exception) {
                emitError("detect", e)
            } finally {
                queued.decrementAndGet()
            }
        }
    }

    private fun process(request: DetectRequest) {
        val rotation = YuvRgbaConverter.normalizeRotation(request.rotationDegrees)
        val outWidth = YuvRgbaConverter.rotatedWidth(request.width, request.height, rotation)
        val outHeight = YuvRgbaConverter.rotatedHeight(request.width, request.height, rotation)

        if (rgbaBuffer == null || rgbaWidth != outWidth || rgbaHeight != outHeight) {
            rgbaWidth = outWidth
            rgbaHeight = outHeight
            rgbaBuffer = ByteBuffer.allocateDirect(outWidth * outHeight * 4)
            rgbaScratch = ByteArray(outWidth * outHeight * 4)
        }
        val buffer = rgbaBuffer!!
        val scratch = rgbaScratch!!

        YuvRgbaConverter.convert(
            yPlane = request.y,
            uPlane = request.u,
            vPlane = request.v,
            yRowStride = request.yRowStride,
            uvRowStride = request.uvRowStride,
            uvPixelStride = request.uvPixelStride,
            srcWidth = request.width,
            srcHeight = request.height,
            rotationDegrees = rotation,
            mirror = request.mirror,
            scratch = scratch,
            dst = buffer,
        )

        val image: MPImage = ByteBufferImageBuilder(
            buffer,
            outWidth,
            outHeight,
            MPImage.IMAGE_FORMAT_RGBA,
        ).build()

        val now = System.currentTimeMillis()

        if (request.runPose) {
            poseLandmarker?.let { pose ->
                lastPoseTimestamp = maxOf(now, lastPoseTimestamp + 1)
                pose.detectAsync(image, lastPoseTimestamp)
            }
        }

        lastHandTimestamp = maxOf(now, lastHandTimestamp + 1)
        handLandmarker?.detectAsync(image, lastHandTimestamp)
    }

    private fun onPoseResult(result: PoseLandmarkerResult) {
        val poses = result.landmarks()
        if (poses.isEmpty() || poses[0].isEmpty()) {
            latestPose = null
            return
        }
        val points = poses[0]
        val coords = DoubleArray(points.size * 3)
        val visibility = DoubleArray(points.size)
        for (i in points.indices) {
            val p = points[i]
            coords[i * 3] = p.x().toDouble()
            coords[i * 3 + 1] = p.y().toDouble()
            coords[i * 3 + 2] = p.z().toDouble()
            visibility[i] = p.visibility().orElse(1.0f).toDouble()
        }
        latestPose = PoseSnapshot(result.timestampMs(), coords, visibility)
    }

    private fun onHandResult(result: HandLandmarkerResult, image: MPImage) {
        val allLandmarks = result.landmarks()
        val allHandedness = result.handedness()

        val hands = ArrayList<Map<String, Any>>(allLandmarks.size)
        for (i in allLandmarks.indices) {
            val points = allLandmarks[i]
            val coords = DoubleArray(points.size * 3)
            for (j in points.indices) {
                coords[j * 3] = points[j].x().toDouble()
                coords[j * 3 + 1] = points[j].y().toDouble()
                coords[j * 3 + 2] = points[j].z().toDouble()
            }

            val category = allHandedness.getOrNull(i)?.firstOrNull()
            hands.add(
                mapOf(
                    "handedness" to (category?.categoryName() ?: ""),
                    "handednessScore" to (category?.score()?.toDouble() ?: 0.0),
                    "landmarks" to coords,
                )
            )
        }

        val pose = latestPose
        val payload = mutableMapOf<String, Any?>(
            "timestampMs" to result.timestampMs(),
            "imageWidth" to image.width,
            "imageHeight" to image.height,
            "hands" to hands,
        )
        if (pose != null) {
            payload["pose"] = pose.landmarks
            payload["poseVisibility"] = pose.visibility
            payload["poseAgeMs"] = result.timestampMs() - pose.timestampMs
        }

        mainHandler.post { eventSink?.success(payload) }
    }

    private fun emitError(stage: String, error: Throwable) {
        android.util.Log.e(TAG, "[$stage] ${error.message}", error)
        mainHandler.post {
            eventSink?.error(stage, error.message ?: error.toString(), null)
        }
    }

    private fun releaseAll() {
        executor?.shutdown()
        executor = null
        queued.set(0)

        try {
            handLandmarker?.close()
        } catch (e: Exception) {
            android.util.Log.w(TAG, "hand landmarker close failed", e)
        }
        try {
            poseLandmarker?.close()
        } catch (e: Exception) {
            android.util.Log.w(TAG, "pose landmarker close failed", e)
        }
        handLandmarker = null
        poseLandmarker = null

        handModelBuffer = null
        poseModelBuffer = null

        rgbaBuffer = null
        rgbaScratch = null
        rgbaWidth = 0
        rgbaHeight = 0
        latestPose = null
    }
}

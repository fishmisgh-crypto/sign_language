package expo.modules.handlandmarks

import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.ImageProcessingOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult
import com.mrousavy.camera.frameprocessors.Frame
import com.mrousavy.camera.frameprocessors.FrameProcessorPlugin
import java.nio.ByteBuffer

/**
 * MediaPipe hand landmark detection, run on the camera's frame-processor thread.
 *
 * Returns the 21 landmarks as a flat array of 63 floats plus the detector's own
 * handedness label. Both matter downstream and for different reasons:
 *
 *   - the 63 floats are the exact shape `classifyLandmarks` was trained on;
 *   - handedness must come from the detector, never from screen x-position. The
 *     preview is mirrored on the front camera, so position-derived handedness
 *     works in one facing and silently inverts in the other.
 *
 * `isMirrored` is read from CameraX's sensor-to-buffer transform rather than
 * guessed from the facing, because the JS side XORs it with handedness to decide
 * whether to flip. Getting that XOR wrong does not throw — it returns confident,
 * consistently wrong letters.
 */
class HandLandmarksPlugin(private val context: Context) : FrameProcessorPlugin() {

  companion object {
    private const val TAG = "HandLandmarksPlugin"
    private const val MODEL_ASSET = "hand_landmarker.task"
    private const val NUM_LANDMARKS = 21
  }

  private var landmarker: HandLandmarker? = null
  private var initFailure: String? = null

  /**
   * MediaPipe's VIDEO mode rejects a timestamp that does not advance, and CameraX
   * can hand out two frames with the same millisecond. Tracking the last value and
   * forcing an increment costs nothing and avoids a hard throw mid-stream.
   */
  private var lastTimestampMs: Long = -1L

  /** Reused across frames so a 30 fps stream does not allocate a bitmap per frame. */
  private var reusableBitmap: Bitmap? = null

  private fun ensureLandmarker(): HandLandmarker? {
    landmarker?.let { return it }
    if (initFailure != null) return null

    return try {
      // Read the model into a direct buffer rather than using setModelAssetPath.
      // AssetManager.openFd — which the path variant uses — requires the asset to be
      // stored uncompressed, and AGP compresses library assets by default. Loading
      // the bytes ourselves sidesteps that packaging dependency entirely.
      val bytes = context.assets.open(MODEL_ASSET).use { it.readBytes() }
      val buffer = ByteBuffer.allocateDirect(bytes.size).apply {
        put(bytes)
        rewind()
      }

      val baseOptions = BaseOptions.builder()
        .setModelAssetBuffer(buffer)
        .setDelegate(Delegate.CPU)
        .build()

      val options = HandLandmarker.HandLandmarkerOptions.builder()
        .setBaseOptions(baseOptions)
        .setRunningMode(RunningMode.VIDEO)
        .setNumHands(1)
        .setMinHandDetectionConfidence(0.5f)
        .setMinHandPresenceConfidence(0.5f)
        .setMinTrackingConfidence(0.5f)
        .build()

      HandLandmarker.createFromOptions(context, options).also {
        landmarker = it
        Log.i(TAG, "HandLandmarker ready (VIDEO mode, 1 hand, CPU)")
      }
    } catch (t: Throwable) {
      // Catch Throwable, not Exception: MediaPipe's failure modes include
      // UnsatisfiedLinkError and other Error subclasses that would otherwise
      // escape as an opaque native crash.
      initFailure = t.message ?: t.javaClass.simpleName
      Log.e(TAG, "Failed to initialize HandLandmarker", t)
      null
    }
  }

  override fun callback(frame: Frame, params: Map<String, Any>?): Any? {
    val detector = ensureLandmarker()
    if (detector == null) {
      return mapOf("error" to (initFailure ?: "hand landmarker unavailable"))
    }

    return try {
      val imageProxy = frame.imageProxy
      val bitmap = frame.toArgbBitmap() ?: return null

      var timestampMs = frame.timestamp / 1_000_000L
      if (timestampMs <= lastTimestampMs) timestampMs = lastTimestampMs + 1
      lastTimestampMs = timestampMs

      // Let MediaPipe rotate. It returns landmarks in the upright, rotated frame,
      // normalised 0..1 — which is the space the preview and the classifier agree on.
      val processingOptions = ImageProcessingOptions.builder()
        .setRotationDegrees(imageProxy.imageInfo.rotationDegrees)
        .build()

      val result: HandLandmarkerResult = detector.detectForVideo(
        BitmapImageBuilder(bitmap).build(),
        processingOptions,
        timestampMs,
      )

      val hands = result.landmarks()
      if (hands.isEmpty()) return null

      val points = hands[0]
      if (points.size < NUM_LANDMARKS) return null

      // A flat list rather than 21 nested maps: this crosses the worklet boundary
      // every frame, and the nested form costs measurably more to marshal.
      //
      // Double, not Float. VisionCamera's JSI bridge converts Boolean, Integer,
      // Double, String, List and Map — a java.lang.Float throws
      // "Cannot convert Java type class java.lang.Float to jsi::Value!" at the
      // first frame, from inside the worklet where the stack trace points at the
      // JS file rather than at this line.
      val flat = ArrayList<Double>(NUM_LANDMARKS * 3)
      for (i in 0 until NUM_LANDMARKS) {
        val p = points[i]
        flat.add(p.x().toDouble())
        flat.add(p.y().toDouble())
        flat.add(p.z().toDouble())
      }

      val categories = result.handedness()
      val category = categories.getOrNull(0)?.getOrNull(0)

      mapOf(
        "landmarks" to flat,
        "handedness" to (category?.categoryName() ?: "Right"),
        "score" to (category?.score()?.toDouble() ?: 0.0),
        "mirrored" to frame.isMirrored,
      )
    } catch (t: Throwable) {
      Log.w(TAG, "Frame dropped: ${t.message}")
      null
    }
  }

  /**
   * CameraX RGBA_8888 output to an ARGB bitmap.
   *
   * The row stride is not always `width * 4` — the buffer can carry per-row padding,
   * and copying it straight into a width-sized bitmap shears the image diagonally.
   * That failure looks like a tracking bug rather than a stride bug, so the padding
   * is handled explicitly here.
   */
  private fun Frame.toArgbBitmap(): Bitmap? {
    val proxy = this.imageProxy
    val plane = proxy.planes.getOrNull(0) ?: return null

    val pixelStride = plane.pixelStride
    val rowPadding = plane.rowStride - pixelStride * proxy.width
    val paddedWidth = proxy.width + (if (pixelStride > 0) rowPadding / pixelStride else 0)

    val target = reusableBitmap
    val padded = if (target != null && target.width == paddedWidth && target.height == proxy.height) {
      target
    } else {
      Bitmap.createBitmap(paddedWidth, proxy.height, Bitmap.Config.ARGB_8888).also {
        reusableBitmap = it
      }
    }

    plane.buffer.rewind()
    padded.copyPixelsFromBuffer(plane.buffer)

    // Crop the padding off. When there is none this is a no-op reference.
    return if (paddedWidth == proxy.width) {
      padded
    } else {
      Bitmap.createBitmap(padded, 0, 0, proxy.width, proxy.height)
    }
  }
}

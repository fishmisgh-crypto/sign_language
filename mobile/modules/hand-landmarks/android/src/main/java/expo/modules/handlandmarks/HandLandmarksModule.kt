package expo.modules.handlandmarks

import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Registers the hand landmark frame processor with VisionCamera.
 *
 * Registration has to happen before any camera mounts, and it has to happen exactly
 * once — VisionCamera's registry asserts on a duplicate name. `OnCreate` runs at
 * module initialisation, which is early enough and only fires once per process, but
 * a Fast Refresh in development can re-create the module, hence the guard.
 *
 * Registration is deliberately reflective. This module must still load on a build
 * where VisionCamera is absent or failed to link; a hard reference would turn that
 * into a startup crash instead of a recognizer that reports itself unavailable.
 */
class HandLandmarksModule : Module() {

  companion object {
    private const val TAG = "HandLandmarksModule"
    private const val PLUGIN_NAME = "detectHands"

    @Volatile
    private var registered = false

    @Volatile
    var registrationError: String? = null
      private set
  }

  override fun definition() = ModuleDefinition {
    Name("HandLandmarks")

    OnCreate {
      registerPlugin()
    }

    /**
     * Lets JS distinguish "no hand in view" from "the detector never loaded".
     * Those look identical on screen and are the single most confusing failure
     * this pipeline has.
     */
    Function("isAvailable") {
      registered && registrationError == null
    }

    Function("getRegistrationError") {
      registrationError
    }
  }

  private fun registerPlugin() {
    if (registered) return

    val context = appContext.reactContext?.applicationContext
    if (context == null) {
      registrationError = "React context unavailable at module creation"
      Log.e(TAG, registrationError!!)
      return
    }

    try {
      val registryClass = Class.forName(
        "com.mrousavy.camera.frameprocessors.FrameProcessorPluginRegistry"
      )
      val initializerClass = Class.forName(
        "com.mrousavy.camera.frameprocessors.FrameProcessorPluginRegistry\$PluginInitializer"
      )

      val initializer = java.lang.reflect.Proxy.newProxyInstance(
        initializerClass.classLoader,
        arrayOf(initializerClass),
      ) { _, method, _ ->
        if (method.name == "initializePlugin") HandLandmarksPlugin(context) else null
      }

      registryClass
        .getMethod("addFrameProcessorPlugin", String::class.java, initializerClass)
        .invoke(null, PLUGIN_NAME, initializer)

      registered = true
      registrationError = null
      Log.i(TAG, "Registered frame processor plugin \"$PLUGIN_NAME\"")
    } catch (t: Throwable) {
      registrationError = t.message ?: t.javaClass.simpleName
      Log.e(TAG, "Could not register frame processor plugin", t)
    }
  }
}

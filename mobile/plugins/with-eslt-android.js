const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * Gradle settings that `expo-build-properties` has no option for, applied so a
 * `prebuild` cannot silently drop them.
 *
 * `android/` is generated and gitignored, so anything hand-edited there is one
 * `prebuild --clean` away from disappearing. Each of these was needed to get a build
 * off the ground on this project, and none is discoverable from the repository.
 */
const PROPERTIES = [
  {
    key: 'reactNativeArchitectures',
    // MediaPipe ships prebuilt .so files for four ABIs. Packaging all four produced a
    // 328 MB APK. arm64 covers every phone shipped in years; x86_64 keeps the Android
    // emulator usable.
    value: 'arm64-v8a,x86_64',
  },
  {
    key: 'android.experimental.disableJdkImageGeneration',
    // AGP's JdkImageTransform runs jlink over core-for-system-modules.jar and fails on
    // some JDK installs. It surfaces on an unrelated plugin module, so it reads like a
    // plugin problem rather than a toolchain one.
    value: 'true',
  },
];

/**
 * Every variant carries its own JavaScript bundle.
 *
 * By default the debug variant skips bundling and pulls from a development server,
 * which means the installed app needs a laptop on the same network before it will
 * start. Empty `debuggableVariants` makes it self-contained.
 *
 * It is the debug variant that ships, because the release one does not build on this
 * machine: `:react-native-vision-camera:buildCMakeRelWithDebInfo` fails every time
 * with "ninja: error: manifest 'build.ninja' still dirty after 100 tries",
 * independently of path length, OneDrive, parallel execution, the worklets-core
 * prefab patch and cache state. `ninja -d explain` points at a phony edge for
 * react-native-worklets-coreConfig.cmake under the RelWithDebInfo prefab tree; the
 * Debug native build is completely unaffected.
 *
 * The cost is an APK marked debuggable — identical to install and use, but a store
 * would reject it. Fixing that CMake convergence is the work before publishing.
 */
const BUNDLE_EVERY_VARIANT = '    debuggableVariants = []\n\n    /* Bundling */';

function withBundledJavaScript(config) {
  return withAppBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (contents.includes('debuggableVariants = []')) return cfg;
    if (!contents.includes('    /* Bundling */')) return cfg;

    cfg.modResults.contents = contents.replace('    /* Bundling */', BUNDLE_EVERY_VARIANT);
    return cfg;
  });
}

function withProperties(config) {
  return withGradleProperties(config, (cfg) => {
    for (const { key, value } of PROPERTIES) {
      const existing = cfg.modResults.find(
        (item) => item.type === 'property' && item.key === key,
      );
      if (existing) {
        existing.value = value;
      } else {
        cfg.modResults.push({ type: 'property', key, value });
      }
    }
    return cfg;
  });
}

module.exports = function withEsltAndroid(config) {
  return withProperties(withBundledJavaScript(config));
};

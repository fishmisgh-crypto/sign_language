const { withGradleProperties } = require('expo/config-plugins');

/**
 * Gradle properties that `expo-build-properties` has no option for, applied so a
 * `prebuild` cannot silently drop them.
 *
 * `android/` is generated and gitignored, so anything hand-edited there is one
 * `prebuild --clean` away from disappearing. Each of these was needed to get a
 * build off the ground on this project, and their absence fails in ways that do
 * not point at the cause.
 */
const PROPERTIES = [
  {
    key: 'reactNativeArchitectures',
    // MediaPipe ships prebuilt .so files for four ABIs. Packaging all four
    // produced a 328 MB debug APK. arm64 covers every phone shipped in years;
    // x86_64 keeps the Android emulator usable.
    value: 'arm64-v8a,x86_64',
  },
  {
    key: 'android.experimental.disableJdkImageGeneration',
    // AGP's JdkImageTransform runs jlink over core-for-system-modules.jar and
    // fails on some JDK installs. It surfaces on an unrelated plugin module, so
    // it reads like a plugin problem rather than a toolchain one.
    value: 'true',
  },
];

module.exports = function withHandSignAndroid(config) {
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
};

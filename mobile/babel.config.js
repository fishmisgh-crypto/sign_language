/**
 * VisionCamera 4.x compiles frame processors with `react-native-worklets-core`,
 * which needs its own Babel plugin. `babel-preset-expo` wires up Reanimated's
 * worklets plugin on its own, but knows nothing about worklets-core.
 *
 * Order matters: top-level `plugins` run before preset plugins, so worklets-core
 * transforms the `'worklet'` frame processors first and Reanimated's pass sees
 * already-compiled functions rather than fighting over the same directive.
 */
module.exports = function babelConfig(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-worklets-core/plugin'],
  };
};

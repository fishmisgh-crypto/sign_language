// Metro (via expo/metro-config) understands CSS imports; TypeScript does not.
// These declarations close that gap.
//
// The template uses CSS in exactly two narrow, web-only places:
//   * src/global.css       -- four CSS custom properties that the `web:` branch
//                             of `Fonts` in src/constants/theme.ts reads back as
//                             var(--font-display) etc. A no-op on native.
//   * *.module.css         -- used only from a .web.tsx sibling, for effects
//                             React Native cannot express (e.g. a gradient).
//
// This is NOT a general styling system. Everything else is StyleSheet plus the
// tokens in src/constants/theme.ts, and it should stay that way.

declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

// Side-effect imports, e.g. `import '@/global.css';`
declare module '*.css';

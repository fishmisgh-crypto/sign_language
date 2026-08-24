const hex = (h) => {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};

const lum = (h) =>
  hex(h)
    .map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    })
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);

const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const over = (fg, alpha, bg) => {
  const [f, b] = [hex(fg), hex(bg)];
  return (
    '#' +
    f
      .map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
};

const P = {
  bgBase: '#0B0D0F',
  bgSurface: '#171A1F',
  bgRaised: '#1F242B',
  primary: '#F4F6F8',
  secondary: '#CACCCE',
  tertiary: '#AEB0B2',
  muted: '#97999B',
  accent: '#5AA9FF',
  uncertain: '#FFB84D',
  error: '#FF6B5A',
  hairline: '#27292B',
  border: '#666E79',
};

const pairs = [

  ['content.primary on bg.base', P.primary, P.bgBase, 4.5, 'body + display text'],
  ['content.primary on bg.surface', P.primary, P.bgSurface, 4.5, 'card text'],
  ['content.primary on bg.raised', P.primary, P.bgRaised, 4.5, 'raised card text'],
  ['content.secondary on bg.base', P.secondary, P.bgBase, 4.5, 'body copy'],
  ['content.secondary on bg.surface', P.secondary, P.bgSurface, 4.5, 'card body copy'],
  ['content.secondary on bg.raised', P.secondary, P.bgRaised, 4.5, 'raised body copy'],
  ['content.tertiary on bg.base', P.tertiary, P.bgBase, 4.5, 'transliteration'],
  ['content.tertiary on bg.surface', P.tertiary, P.bgSurface, 4.5, 'transliteration in card'],
  ['content.tertiary on bg.raised', P.tertiary, P.bgRaised, 4.5, 'transliteration raised'],
  ['content.muted on bg.base', P.muted, P.bgBase, 4.5, 'captions, footer'],
  ['content.muted on bg.surface', P.muted, P.bgSurface, 4.5, 'captions in card'],
  ['accent on bg.base', P.accent, P.bgBase, 4.5, 'links, active state'],
  ['accent on bg.surface', P.accent, P.bgSurface, 4.5, 'links in card'],
  ['accent on bg.raised', P.accent, P.bgRaised, 4.5, 'links raised'],
  ['uncertain on bg.base', P.uncertain, P.bgBase, 4.5, 'uncertain label'],
  ['uncertain on bg.surface', P.uncertain, P.bgSurface, 4.5, 'uncertain chip text'],
  ['uncertain on bg.raised', P.uncertain, P.bgRaised, 4.5, 'uncertain chip raised'],
  ['error on bg.base', P.error, P.bgBase, 4.5, 'limit markers'],
  ['error on bg.surface', P.error, P.bgSurface, 4.5, 'limit markers in card'],
  ['bg.base on accent (filled button)', P.bgBase, P.accent, 4.5, 'primary button label'],
  ['bg.base on uncertain (filled chip)', P.bgBase, P.uncertain, 4.5, 'chip label'],

  ['accent on bg.base (focus ring)', P.accent, P.bgBase, 3, 'focus indicator [non-text]'],
  ['accent on bg.surface (focus ring)', P.accent, P.bgSurface, 3, 'focus indicator [non-text]'],
  ['border.control on bg.base', P.border, P.bgBase, 3, 'control border [non-text]'],
  ['border.control on bg.surface', P.border, P.bgSurface, 3, 'control border [non-text]'],
  ['border.control on bg.raised', P.border, P.bgRaised, 3, 'control border [non-text]'],
];

const scrimChrome = over(P.bgBase, 0.72, '#FFFFFF');
const scrimDisplay = over(P.bgBase, 0.85, '#FFFFFF');
pairs.push(
  ['content.primary over scrim.chrome (72% on white)', P.primary, scrimChrome, 4.5, 'sticky header worst case'],
  ['content.primary over scrim.display (85% on white)', P.primary, scrimDisplay, 4.5, 'display scrim worst case'],
);

let fails = 0;
let warn = 0;
const w = 52;
console.log('\nWCAG 2.x contrast — computed from sRGB relative luminance\n');
console.log('  ' + 'pair'.padEnd(w) + 'ratio    min    verdict');
console.log('  ' + '-'.repeat(w + 30));
for (const [label, fg, bg, min, note] of pairs) {
  const r = ratio(fg, bg);
  const pass = r >= min;
  if (!pass) fails++;
  const grade =
    min === 3
      ? r >= 3 ? 'PASS (1.4.11 non-text)' : 'FAIL'
      : r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA large only' : 'FAIL';
  if (grade === 'AA large only') warn++;
  console.log(
    '  ' + label.padEnd(w) + r.toFixed(2).padStart(5) + '  ' + String(min).padStart(5) + '    ' + grade + '   — ' + note,
  );
}
console.log('\n  scrim.chrome composite  = ' + scrimChrome + '  (bg.base 72% over #FFFFFF)');
console.log('  scrim.display composite = ' + scrimDisplay + '  (bg.base 85% over #FFFFFF)');
console.log('\n  ' + (fails === 0 ? 'All pairs meet their minimum.' : fails + ' PAIR(S) BELOW MINIMUM.'));
console.log('  large-text-only pairs: ' + warn + '\n');
process.exit(fails === 0 ? 0 : 1);

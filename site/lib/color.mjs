// Colour maths for the accent rules (docs/DESIGN.md › Accent rules). No dependencies.

export function isHex(s) {
  return typeof s === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s);
}

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

export function rgbToHex(rgb) {
  return '#' + rgb.map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function rgbToOklch(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}

function oklchToHex([L, C, H]) {
  const A = C * Math.cos(H);
  const B = C * Math.sin(H);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return rgbToHex([r, g, b].map(toGam));
}

// Moves the accent's OKLCH lightness (darker for a light ground, lighter for a dark one) until it
// reaches `target` contrast on `ground`. Chroma shrinks with it so the colour stays in gamut.
export function deepen(accent, ground, target = 4.5) {
  if (contrast(accent, ground) >= target) return accent.toUpperCase();
  const [L0, C0, H] = rgbToOklch(accent);
  const darker = luminance(ground) > 0.18;
  for (let i = 1; i <= 100; i++) {
    const L = darker ? L0 * (1 - i / 100) : L0 + (1 - L0) * (i / 100);
    const C = C0 * (darker ? 1 - i / 250 : 1 - i / 120);
    const hex = oklchToHex([L, Math.max(0, C), H]);
    if (contrast(hex, ground) >= target) return hex;
  }
  return darker ? '#000000' : '#FFFFFF';
}

// Ink or white on an accent fill, whichever contrasts more (fixed pair in both themes).
export function onAccent(accent) {
  return contrast('#18201E', accent) >= contrast('#FFFFFF', accent) ? '#18201E' : '#FFFFFF';
}

import { Color } from 'three';

// QR이 스캔되도록 색조는 유지하고 밝기만 조절하는 도구
const hsl = (hex) => { const o = {}; new Color(hex).getHSL(o); return o; };
const fromHsl = (h, s, l) => '#' + new Color().setHSL(h, s, Math.min(1, Math.max(0, l))).getHexString();
const lum = (hex) => { const c = new Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

export function ensureContrast(hex, bg, ratio) {
  if (contrast(hex, bg) >= ratio) return hex;
  const { h, s, l } = hsl(hex);
  const up = lum(bg) < 0.2;
  for (let L = l, i = 0; i < 60; i++) {
    L += up ? 0.02 : -0.02;
    const c = fromHsl(h, s, L);
    if (contrast(c, bg) >= ratio) return c;
    if (L <= 0 || L >= 1) break;
  }
  return up ? '#ffffff' : '#000000';
}

// 같은 색은 한 번만 계산
export function contrastMapper(bg, ratio) {
  const cache = new Map();
  return (hex) => {
    let v = cache.get(hex);
    if (!v) { v = ensureContrast(hex, bg, ratio); cache.set(hex, v); }
    return v;
  };
}

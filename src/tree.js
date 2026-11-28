import { ornamentVoxels, cardVoxels, ORNAMENTS } from './ornaments.js';

// 복셀 트리 생성. 각 점 = 큐브 하나
// { x, y, z, c, k: 'leaf'|'light'|'orn'|'star'|'trunk', shell, sz(크기 배율), deco?, card?, ph }
// 기본 트리 점의 순서(인덱스)는 항상 같다 → 장식 위치를 인덱스로 저장

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TOPPERS = {
  star: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + v * amt)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

export const MAX_DECOS = 30;
export const MAX_CARDS = 3;
export const CARD_LEN = 20;
const ORN_SCALE = 0.72; // 장식 도트 = 트리 도트의 0.72배

export const anchorable = (p) => !!p && (p.k === 'leaf' || p.k === 'light') && p.base;

// 위치마다 고정된 0~1 난수 (seed와 무관 → 모양·인덱스가 항상 같음)
function hash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const SNOW_CAP = '#eef5ff';
// 나무 밑 선물상자: [x, z, 가로, 높이, 세로, 상자색, 리본색]
// 화면에서는 앞쪽에 있을 때 나뭇잎보다 앞에 그려서 가리지 않음 (scene.js의 선물 전용 장면)
const GIFTS = [
  [-8, 12, 5, 4, 5, 0, 1],
  [7, 12.5, 4, 4, 4, 3, 2],
  [14, -3, 4, 5, 4, 1, 0],
];

// st: { pal, topper, lights, seed, decos: [[idx, kind]], cards: [[idx, text]] }
export function buildRaw(st, pal) {
  const r = mulberry32(st.seed); // 잎 색 얼룩만 seed를 씀
  const pts = [];
  const H = 31, base = 3, tiers = 5;
  for (let y = 0; y < base; y++)
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++)
        if (Math.abs(x) === 1 || Math.abs(z) === 1)
          pts.push({ x, y, z, c: (x + z + y) % 2 ? pal.trunk : shade(pal.trunk, -0.18), k: 'trunk' });

  const tierOf = (y) => Math.floor(((y - base) / (H - base)) * tiers);
  // 높이 y, 각도 a에서 트리 바깥 반지름 (층마다 처지는 모양 + 삐죽한 가지 끝)
  const outer = (y, a, jitter = true) => {
    const t = (y - base) / (H - base);
    const ti = tierOf(Math.floor(y));
    const tp = (t * tiers) % 1;
    const env = 13.2 * Math.pow(1 - t, 0.95) + 1.1;
    const rad = env * (0.52 + 0.48 * Math.pow(1 - tp, 1.4));
    const tips = Math.max(0, Math.sin(a * 7 + ti * 1.9)) * 1.3 * (1 - tp);
    return rad + tips + (jitter ? (hash(Math.round(a * 9), Math.floor(y), 7) - 0.5) * 1.1 : 0);
  };
  const leafStart = pts.length;
  for (let y = base; y < H; y++) {
    const t = (y - base) / (H - base);
    const ti = tierOf(y);
    const tp = (t * tiers) % 1; // 0 = 층 아래(넓음) → 1 = 층 위(좁음)
    const env = 13.2 * Math.pow(1 - t, 0.95) + 1.1;
    const rad = env * (0.52 + 0.48 * Math.pow(1 - tp, 1.4)); // 층 끝이 아래로 처지는 모양
    const R = Math.ceil(rad + 2);
    const bottom = y === base || ti !== tierOf(y - 1);
    for (let x = -R; x <= R; x++)
      for (let z = -R; z <= R; z++) {
        const d = Math.hypot(x, z);
        const a = Math.atan2(z, x);
        // 가지 끝이 삐죽 나온 자연스러운 실루엣
        const tips = Math.max(0, Math.sin(a * 7 + ti * 1.9)) * 1.3 * (1 - tp);
        const re = rad + tips + (hash(Math.round(a * 9), y, 7) - 0.5) * 1.1;
        if (d > re) continue;
        const shell = d > re - 1.7;
        if (!bottom && !shell) continue;
        // 층 윗부분은 밝게, 아랫면은 어둡게 + 얼룩
        const s = 0.7 + tp * 1.7 + (d / re) * 0.5 + (r() - 0.5) * 1.3 - (bottom && !shell ? 1.2 : bottom ? 0.6 : 0);
        const p = { x, y, z, c: pal.leaves[Math.max(0, Math.min(3, Math.round(s)))], k: 'leaf', shell, base: true };
        pts.push(p);
      }
  }

  // 위가 트인 겉면에 눈이 소복이 (전구는 제외)
  const filled = new Set();
  for (let i = leafStart; i < pts.length; i++) filled.add(`${pts[i].x},${pts[i].y},${pts[i].z}`);
  for (let i = leafStart; i < pts.length; i++) {
    const p = pts[i];
    if (p.shell && !filled.has(`${p.x},${p.y + 1},${p.z}`) && hash(p.x, p.y, p.z) < 0.26) {
      p.c = hash(p.z, p.x, p.y) < 0.5 ? SNOW_CAP : '#ffffff';
      p.snow = true;
    }
  }

  // 나무 밑 선물상자
  for (const [gx, gz, w, h, dd, bc, rc] of GIFTS) {
    const box = pal.orn[bc], rib = rc === 2 ? '#ffffff' : pal.orn[rc] === box ? '#ffd23f' : pal.orn[rc];
    const cx = Math.floor(w / 2), cz = Math.floor(dd / 2);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let z = 0; z < dd; z++) {
          const ribbon = x === cx || z === cz;
          pts.push({ x: gx + x - (w - 1) / 2, y, z: gz + z - (dd - 1) / 2, c: ribbon ? rib : (x + y + z) % 2 ? box : shade(box, -0.12), k: 'gift', gcx: gx, gcz: gz });
        }
    // 리본 매듭
    pts.push({ x: gx + cx - (w - 1) / 2 - 0.5, y: h, z: gz + cz - (dd - 1) / 2, c: rib, k: 'gift', gcx: gx, gcz: gz });
    pts.push({ x: gx + cx - (w - 1) / 2 + 0.5, y: h, z: gz + cz - (dd - 1) / 2, c: rib, k: 'gift', gcx: gx, gcz: gz });
  }
  pts.push({ x: 0, y: H, z: 0, c: pal.leaves[3], k: 'leaf', shell: true });

  // 반짝이는 전구 줄: 트리를 나선으로 감는 전선 + 전선을 따라 일정 간격으로 전구알
  // (기본 트리 점 뒤에 붙으므로 장식 위치 인덱스에 영향 없음)
  if (st.lights) {
    const wire = [];
    const turns = 4.6, y0 = base + 1.2, y1 = H - 2.5;
    const steps = 900;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const y = y0 + (y1 - y0) * u;
      const a = -u * turns * Math.PI * 2 + 0.4;
      // 층 사이에서 살짝 늘어지게: 바깥 반지름 + 약간 바깥
      const rr = outer(y, a, false) + 0.55;
      wire.push([Math.cos(a) * rr, y - 0.35 * Math.sin(u * turns * Math.PI * 2 * tiers / turns) ** 2, Math.sin(a) * rr]);
    }
    pts.wire = wire;
    // 전구알: 전선 길이를 따라 1.7칸마다
    let acc = 0, li = 0;
    for (let k = 1; k < wire.length; k++) {
      const [x0, ya, z0] = wire[k - 1], [x1, yb, z1] = wire[k];
      acc += Math.hypot(x1 - x0, yb - ya, z1 - z0);
      if (acc < 1.7) continue;
      acc = 0;
      pts.push({ x: x1, y: yb - 0.35, z: z1, c: pal.orn[li % pal.orn.length], k: 'light', sz: 0.62, ph: li++ * 1.3 });
    }
  }

  const pat = TOPPERS[st.topper];
  if (pat) {
    const w = pat[0].length;
    pat.forEach((row, ri) => {
      for (let ci = 0; ci < w; ci++) {
        if (row[ci] !== '#') continue;
        for (let z = 0; z < 2; z++)
          pts.push({ x: ci - (w - 1) / 2, y: H + 1 + (pat.length - 1 - ri), z: z - 0.5, c: st.topper === 'heart' ? pal.heart : pal.star, k: 'star', ph: ri * 0.4 });
      }
    });
  }

  // 장식을 붙인 잎의 바깥쪽 면에, 바깥을 바라보게 세운다
  // 장식이 잎에 파묻히지 않게: 장식이 차지하는 높이·폭 범위에서 가장 바깥 잎보다 더 바깥에 매단다
  // (아래로 처진 위층 가지 밑이면 가지 끝에 매달린 것처럼 바깥으로 나옴)
  const attach = (anchor, voxels, extra) => {
    const a = Math.atan2(anchor.z, anchor.x);
    const nx = Math.cos(a), nz = Math.sin(a);
    const rA = Math.hypot(anchor.x, anchor.z);
    let vMin = Infinity, vMax = -Infinity, uMax = 0;
    for (const o of voxels) { vMin = Math.min(vMin, o.v); vMax = Math.max(vMax, o.v); uMax = Math.max(uMax, Math.abs(o.u)); }
    const dA = (uMax * ORN_SCALE + 0.5) / Math.max(rA, 1.5);
    let clear = 0;
    const yLo = Math.max(base, Math.floor(anchor.y + vMin * ORN_SCALE - 0.5));
    const yHi = Math.min(H - 1, Math.ceil(anchor.y + vMax * ORN_SCALE + 0.5));
    for (let yy = yLo; yy <= yHi; yy++)
      for (const da of [-dA, -dA / 2, 0, dA / 2, dA]) clear = Math.max(clear, outer(yy, a + da) * Math.cos(da));
    const rPlace = Math.max(rA + 0.95, clear + 0.75);
    for (const o of voxels)
      pts.push({
        x: nx * rPlace + nz * o.u * ORN_SCALE,
        y: anchor.y + o.v * ORN_SCALE,
        z: nz * rPlace - nx * o.u * ORN_SCALE,
        c: o.c, sz: ORN_SCALE, ...extra,
      });
  };
  st.decos.forEach(([idx, kind], di) => {
    if (!anchorable(pts[idx])) return;
    const { voxels, twinkle } = ornamentVoxels(kind, pal);
    attach(pts[idx], voxels, { k: twinkle ? 'light' : 'orn', deco: di, ph: di * 1.7 });
  });
  st.cards.forEach(([idx], ci) => {
    if (!anchorable(pts[idx])) return;
    attach(pts[idx], cardVoxels(pal), { k: 'orn', card: ci });
  });
  return pts;
}

// 화면 좌표로 정규화 (높이 targetH, 중심 0,0). 순서 유지
export function normalize(raw, targetH = 36) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of raw) { if (p.sz) continue; minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const s = targetH / (maxY - minY + 1);
  const mid = (minY + maxY) / 2;
  const out = raw.map((p) => ({ ...p, x: p.x * s, y: (p.y - mid) * s, z: p.z * s, s: s * (p.sz ?? 1) }));
  if (raw.wire) out.wire = raw.wire.map(([x, y, z]) => [x * s, (y - mid) * s, z * s]);
  return out;
}

// 서로 떨어진 위치에 장식 n개 자동 배치
export function autoDecorate(raw, seed, n = 12, taken = []) {
  const r = mulberry32(seed * 7 + 3);
  const cand = [];
  raw.forEach((p, i) => { if (anchorable(p) && p.shell && p.y > 4 && p.y < 28) cand.push(i); });
  const used = taken.map((i) => raw[i]);
  const out = [];
  for (let tries = 0; out.length < n && tries < 600; tries++) {
    const i = cand[Math.floor(r() * cand.length)];
    const p = raw[i];
    if (used.some((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 6)) continue;
    used.push(p);
    out.push([i, Math.floor(r() * ORNAMENTS.length)]);
  }
  return out;
}

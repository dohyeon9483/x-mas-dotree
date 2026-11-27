// 트리 도트 → QR 모듈 짝짓기
// - 보이는 위치가 비슷한 곳끼리 짝지음 (트리 왼쪽 위 장식 → QR 왼쪽 위)
// - 장식·전구·별 도트가 맨 앞 층을 차지 → QR에 장식 색이 그대로 보임
// - 남는 도트는 같은 모듈 뒤쪽에 겹쳐 쌓음 (정면에서 가려짐, 색 깜빡임 없음)

// 위→아래 띠로 나누고, 띠 안에서 왼→오른쪽 정렬
function bandOrder(items) {
  const n = items.length;
  const sorted = [...items].sort((a, b) => b.y - a.y);
  const B = Math.max(1, Math.round(Math.sqrt(n)));
  const out = [];
  for (let b = 0; b < B; b++) {
    const seg = sorted.slice(Math.floor((b * n) / B), Math.floor(((b + 1) * n) / B));
    seg.sort((a, c) => a.x - c.x);
    out.push(...seg);
  }
  return out;
}

const PRIORITY = { orn: 4, light: 3, star: 3, gift: 3 };

// 반환: [{ ti: 트리 인덱스, qi: QR 모듈 인덱스, layer: 0=맨앞 }]
export function mapTreeToQR(tree, qr, angle = 0) {
  const T = tree.length, Q = qr.length;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const proj = tree.map((p, i) => {
    const z = -p.x * sa + p.z * ca;
    return { i, x: p.x * ca + p.z * sa, y: p.y, z, pr: PRIORITY[p.k] ?? (p.shell && z > 0 ? 2 : 1) };
  });
  proj.sort((a, b) => b.pr - a.pr || b.z - a.z);

  const F = Math.min(Q, T);
  const front = bandOrder(proj.slice(0, F));
  const rest = bandOrder(proj.slice(F));
  const mods = bandOrder(qr.map((p, i) => ({ i, x: p.x, y: p.y })));

  const out = [];
  const depth = new Int32Array(Q);
  // 모든 모듈을 앞 층으로 채움 (트리 도트가 모자라면 같은 도트를 복제)
  for (let j = 0; j < Q; j++) out.push({ ti: front[Math.floor((j * F) / Q)].i, qi: mods[j].i, layer: 0 });
  // 남은 도트 → 가까운 순서의 모듈 뒤에 쌓기
  const R = rest.length;
  for (let k = 0; k < R; k++) {
    const qi = mods[Math.floor((k * Q) / R)].i;
    out.push({ ti: rest[k].i, qi, layer: ++depth[qi] });
  }
  return out;
}

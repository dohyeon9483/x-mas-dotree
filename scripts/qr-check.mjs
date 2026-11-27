// QR 스캔 점검: 실제 트리(장식 최대치)의 색을 그대로 옮긴 QR을 렌더링해 jsQR로 디코딩
//  - screen: 어두운 배경 + 밝기 보정된 트리 색 (화면 속 QR)
//  - card:   밝은 종이 + 어둡게 보정된 트리 색 (저장 이미지)
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { PALETTES } from '../src/palettes.js';
import { buildRaw, normalize, autoDecorate, MAX_DECOS } from '../src/tree.js';
import { encodeState } from '../src/share.js';
import { mapTreeToQR } from '../src/qrmap.js';
import { contrastMapper } from '../src/color.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
let fail = 0;

for (const [key, pal] of Object.entries(PALETTES)) {
  const st = { pal: key, topper: 'star', lights: true, seed: 777, decos: [], cards: [], songs: [0, 1, 2, 3, 4, 5], to: '사랑하는지민이에게야', msg: '가'.repeat(60), from: '도현이가보내요' };
  st.decos = autoDecorate(buildRaw(st, pal), 5, MAX_DECOS);
  st.decos = st.decos.concat(Array.from({ length: MAX_DECOS - st.decos.length }, (_, i) => [st.decos[i % st.decos.length][0], i % 16]));
  st.cards = [[300, '메리크리스마스'.repeat(3).slice(0, 20)], [500, '나'.repeat(20)], [700, '다'.repeat(20)]];
  const text = 'https://dotree.vercel.app/?' + encodeState(st);
  const qr = qrcode(0, text.length > 300 ? 'L' : 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount();
  const mods = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) mods.push({ r, c, x: c - n / 2, y: n / 2 - r });
  const tree = normalize(buildRaw(st, pal));

  for (const mode of ['screen', 'card']) {
    // 화면은 회전 중 아무 각도에서나 변할 수 있으니 랜덤 각도로
    const pairs = mapTreeToQR(tree, mods, mode === 'screen' ? 2.1 : 0);
    const fix = mode === 'screen' ? contrastMapper(pal.bg, 7) : contrastMapper(pal.paper, 4.5);
    const col = [];
    for (const p of pairs) if (p.layer === 0 && !col[p.qi]) col[p.qi] = fix(tree[p.ti].c);
    const m = 8, pad = 4 * m, W = n * m + pad * 2;
    const data = new Uint8ClampedArray(W * W * 4);
    const bg = hex(mode === 'screen' ? pal.bg : '#ffffff');
    for (let i = 0; i < W * W; i++) data.set([...bg, 255], i * 4);
    mods.forEach((md, i) => {
      const cc = hex(col[i]);
      for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
        data.set([...cc, 255], ((pad + md.r * m + y) * W + pad + md.c * m + x) * 4);
      }
    });
    const res = jsQR(data, W, W, { inversionAttempts: 'attemptBoth' });
    const ok = res?.data === text;
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${key.padEnd(9)} ${mode.padEnd(6)} ${n}x${n}  url ${text.length}자`);
  }
}
process.exit(fail ? 1 : 0);

// 링크 미리보기 이미지 (1200×630): 밤하늘 + 장식 단 도트 트리 + 문구
import 'galmuri/dist/galmuri.css';
import { PALETTES } from '../src/palettes.js';
import { buildRaw, autoDecorate, mulberry32 } from '../src/tree.js';

const W = 1200, H = 630;
const cv = document.getElementById('og');
const ctx = cv.getContext('2d');
const pal = PALETTES.classic;

// 배경: 가운데가 밝은 밤하늘 + 가장자리 어둡게
const g = ctx.createRadialGradient(380, 300, 0, 380, 300, 900);
g.addColorStop(0, pal.bg2);
g.addColorStop(0.55, pal.bg);
g.addColorStop(1, '#000');
ctx.fillStyle = g;
ctx.fillRect(0, 0, W, H);

// 눈: 크고 작은 네모 도트
const r = mulberry32(7);
for (let i = 0; i < 170; i++) {
  const s = r() < 0.2 ? 6 : 3;
  ctx.globalAlpha = s > 3 ? 0.9 : 0.5;
  ctx.fillStyle = '#fff';
  ctx.fillRect(Math.floor(r() * W), Math.floor(r() * H), s, s);
}
ctx.globalAlpha = 1;

// 바닥 빛
const fg = ctx.createRadialGradient(380, 590, 0, 380, 590, 300);
fg.addColorStop(0, 'rgba(255,255,255,.16)');
fg.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = fg;
ctx.fillRect(0, 420, 760, 210);

// 트리: 장식을 단 정면 모습 (뒤→앞 순서, 장식·전구는 동그란 구슬)
const st = { pal: 'classic', topper: 'star', lights: true, seed: 2026, decos: [], cards: [] };
st.decos = autoDecorate(buildRaw(st, pal), 11, 14);
st.cards = [];
const raw = buildRaw(st, pal);
let maxY = -Infinity, minY = Infinity;
for (const p of raw) if (!p.sz) { maxY = Math.max(maxY, p.y); minY = Math.min(minY, p.y); }
const px = 520 / (maxY - minY + 2);
const cx = 380, top = 40;
// 빛 번짐 (전구·별)
for (const p of raw) {
  if (p.k !== 'light' && p.k !== 'star') continue;
  const x = cx + p.x * px, y = top + (maxY - p.y) * px;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, px * 2.2);
  glow.addColorStop(0, p.k === 'star' ? 'rgba(255,220,90,.35)' : 'rgba(255,240,200,.28)');
  glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - px * 2.2, y - px * 2.2, px * 4.4, px * 4.4);
}
[...raw].sort((a, b) => a.z - b.z).forEach((p) => {
  const x = cx + p.x * px, y = top + (maxY - p.y) * px + px / 2;
  ctx.fillStyle = p.c;
  if (p.sz != null || p.k === 'light') {
    const rr = (px * (p.sz ?? 1) * (p.sz != null ? 1.28 : 0.95)) / 2;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
  } else {
    const s = px * 0.92;
    ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.ceil(s), Math.ceil(s));
  }
});

// 문구
await document.fonts.load('bold 64px Galmuri11');
await document.fonts.load('30px Galmuri11');
ctx.textBaseline = 'alphabetic';
ctx.fillStyle = '#ffd23f';
ctx.font = 'bold 30px Galmuri11';
ctx.fillText('✦ 도트리', 700, 170);
ctx.fillStyle = '#ffffff';
ctx.font = 'bold 60px Galmuri11';
ctx.fillText('크리스마스', 700, 262);
ctx.fillText('트리 카드가', 700, 338);
ctx.fillText('도착했어요', 700, 414);
ctx.fillStyle = 'rgba(255,255,255,.72)';
ctx.font = '28px Galmuri11';
ctx.fillText('눌러서 트리와 편지를 열어보세요', 700, 486);
// 아래 포인트: 작은 편지 봉투 도트
const env = ['WWWWWWW', 'WRWWWRW', 'WWRWRWW', 'WWWRWWW', 'WWWWWWW'];
env.forEach((row, ri) => [...row].forEach((ch, ci) => {
  ctx.fillStyle = ch === 'R' ? '#e8312f' : '#fffdf5';
  ctx.fillRect(700 + ci * 7, 520 + ri * 7, 7, 7);
}));

document.title = 'ready';

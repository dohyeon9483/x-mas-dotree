import qrcode from 'qrcode-generator';
import { t } from './i18n.js';
import { mulberry32, MAX_DECOS, MAX_CARDS, CARD_LEN } from './tree.js';
import { PALETTES, PAL_KEYS } from './palettes.js';
import { ORNAMENTS } from './ornaments.js';
import { mapTreeToQR } from './qrmap.js';
import { contrastMapper } from './color.js';
import { SONGS } from './music.js';

export const TOPS = ['star', 'heart', 'none'];

// ---------- 상태 <-> URL ----------
// ?t= 기본 정보(JSON 배열)  &d= 장식(장식 1개 = 2바이트: 인덱스 12bit | 종류 4bit)
const toB64 = (bytes) => {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));

export function encodeState(st) {
  const bytes = [];
  for (const [idx, kind] of st.decos.slice(0, MAX_DECOS)) {
    const v = ((idx & 0xfff) << 4) | (kind & 15);
    bytes.push(v >> 8, v & 0xff);
  }
  const cards = st.cards.slice(0, MAX_CARDS).map(([i, text]) => [i, text.slice(0, CARD_LEN)]);
  const arr = [3, PAL_KEYS.indexOf(st.pal), TOPS.indexOf(st.topper), st.lights ? 1 : 0, st.seed, st.to, st.msg, st.from, cards.length ? cards : 0,
    (st.songs || []).reduce((m, i) => m | (1 << i), 0)]; // 고른 음악 (비트마스크)
  while (!arr[arr.length - 1]) arr.pop();
  const t = toB64(new TextEncoder().encode(JSON.stringify(arr)));
  return bytes.length ? `t=${t}&d=${toB64(bytes)}` : `t=${t}`;
}

export function decodeState(search) {
  try {
    const q = new URLSearchParams(search);
    const t = q.get('t');
    if (!t) return null;
    const a = JSON.parse(new TextDecoder().decode(fromB64(t)));
    if (!Array.isArray(a) || a[0] !== 3) return null;
    const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    const decos = [];
    if (q.get('d')) {
      const b = fromB64(q.get('d'));
      for (let i = 0; i + 1 < b.length && decos.length < MAX_DECOS; i += 2) {
        const v = (b[i] << 8) | b[i + 1];
        if ((v & 15) < ORNAMENTS.length) decos.push([v >> 4, v & 15]);
      }
    }
    const cards = Array.isArray(a[8])
      ? a[8].filter((c) => Array.isArray(c) && Number.isInteger(c[0])).slice(0, MAX_CARDS).map((c) => [c[0], str(c[1], CARD_LEN)])
      : [];
    return {
      pal: PAL_KEYS[a[1]] ?? 'classic', topper: TOPS[a[2]] ?? 'star', lights: !!a[3], seed: (a[4] | 0) || 1,
      to: str(a[5], 12), msg: str(a[6], 60), from: str(a[7], 12), decos, cards,
      songs: SONGS.map((_, i) => i).filter((i) => (a[9] | 0) & (1 << i)),
    };
  } catch {
    return null;
  }
}

export const shareUrl = (st) => `${location.origin}${location.pathname}?${encodeState(st)}`;

// ---------- QR ----------
export function makeQR(text) {
  const qr = qrcode(0, text.length > 300 ? 'L' : 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return { n, isDark: (r, c) => qr.isDark(r, c) };
}

// QR 모듈 위치 (색은 트리 도트에서 가져옴)
export function qrPoints(qr, size = 34) {
  const { n } = qr;
  const s = size / n;
  const pts = [];
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      if (qr.isDark(row, col)) pts.push({ x: (col - (n - 1) / 2) * s, y: ((n - 1) / 2 - row) * s, z: 0, s, row, col });
  return pts;
}

// ---------- 저장용 카드 PNG ----------
function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    lines.push(line);
  }
  return lines;
}

// 복셀 트리를 정면에서 본 그림 (뒤→앞 순서로 칠함)
function drawTreeFront(ctx, raw, cx, top, px) {
  let maxY = -Infinity;
  for (const p of raw) if (!p.sz) maxY = Math.max(maxY, p.y);
  [...raw].sort((a, b) => a.z - b.z).forEach((p) => {
    const x = cx + p.x * px, y = top + (maxY - p.y) * px + px / 2;
    ctx.fillStyle = p.c;
    if (p.sz != null || p.k === 'light') {
      // 장식·전구는 화면처럼 동그란 구슬
      const rr = (px * (p.sz ?? 1) * (p.sz != null ? 1.28 : 0.95)) / 2;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillRect(Math.round(x - px / 2), Math.round(y - px / 2), Math.ceil(px), Math.ceil(px));
    }
  });
}

// 편지지: 줄 그어진 종이 위에 To / 내용 / From (QR 아래에서 편지를 미리 보여줌)
function drawLetter(ctx, st, pal, x, y, w, h) {
  // 그림자 + 종이 + 도트 테두리
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.fillRect(x + 10, y + 10, w, h);
  ctx.fillStyle = '#fffdf5';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 5;
  ctx.strokeRect(x, y, w, h);
  // 오른쪽 위 우표: 테마 색 사각형 안에 작은 도트 트리
  const sx = x + w - 92, sy = y + 22;
  ctx.fillStyle = pal.accent;
  ctx.fillRect(sx, sy, 64, 76);
  ctx.fillStyle = '#fffdf5';
  [[3, 1], [2, 3], [1, 5], [0, 7]].forEach(([row, cells]) => ctx.fillRect(sx + 32 - cells * 4, sy + 12 + row * 12, cells * 8, 10));
  ctx.fillRect(sx + 28, sy + 60, 8, 8);

  const left = x + 56, right = x + w - 56;
  const lineGap = 60;
  let ty = y + 82;
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = 'bold 42px Galmuri11, monospace';
  ctx.fillText(st.to ? `To. ${st.to}` : 'Dear.', left, ty);

  // 줄 그어진 칸
  ctx.font = '34px Galmuri11, monospace';
  const lines = st.msg ? wrap(ctx, st.msg, right - left).slice(0, 4) : [];
  const rows = Math.max(3, lines.length);
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 2;
  for (let i = 0; i < rows; i++) {
    const ly = ty + 26 + (i + 1) * lineGap;
    ctx.beginPath(); ctx.moveTo(left, ly); ctx.lineTo(right, ly); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (lines.length) {
    lines.forEach((l, i) => ctx.fillText(l, left, ty + 14 + (i + 1) * lineGap));
  } else {
    ctx.globalAlpha = 0.45;
    ctx.fillText(t('export.scan'), left, ty + 14 + lineGap);
    ctx.globalAlpha = 1;
  }
  if (st.from) {
    ctx.textAlign = 'right';
    ctx.font = 'bold 36px Galmuri11, monospace';
    ctx.fillText(`From. ${st.from}`, right, y + h - 36);
  }
  ctx.textAlign = 'center';
}

export async function exportCard({ qr, st, raw, tree }) {
  const pal = PALETTES[st.pal];
  await Promise.all([document.fonts.load('bold 40px Galmuri11'), document.fonts.load('32px Galmuri11')]).catch(() => {});

  const W = 1080, H = 1620;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, W, H);

  const r = mulberry32(st.seed);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 140; i++) {
    const x = Math.floor((r() * W) / 12) * 12, y = Math.floor((r() * H) / 12) * 12;
    if (y > 380 && y < 1130 && x > 150 && x < 930) continue;
    ctx.fillRect(x, y, 12, 12);
  }
  ctx.globalAlpha = 1;

  drawTreeFront(ctx, raw, W / 2, 36, 6);

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.font = 'bold 60px Galmuri11, monospace';
  ctx.fillText('MERRY CHRISTMAS', W / 2, 345);

  // QR: 트리 도트 색을 그대로 옮기되, 종이 위에서 스캔되게 어둡게 보정
  const mods = qrPoints(qr);
  const pairs = mapTreeToQR(tree, mods, 0);
  const dark = contrastMapper(pal.paper, 4.5);
  const modColor = new Array(mods.length);
  for (const pr of pairs) if (pr.layer === 0 && !modColor[pr.qi]) modColor[pr.qi] = dark(tree[pr.ti].c);

  const { n } = qr;
  const box = 700;
  const m = Math.floor(box / (n + 4));
  const qrW = m * n;
  const ox = Math.round((W - qrW) / 2), oy = 400 + Math.round((box - qrW) / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox - m * 2, oy - m * 2, qrW + m * 4, qrW + m * 4);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(ox - m * 2 - 3, oy - m * 2 - 3, qrW + m * 4 + 6, qrW + m * 4 + 6);
  mods.forEach((p, i) => {
    ctx.fillStyle = modColor[i] || pal.ink;
    ctx.fillRect(ox + p.col * m, oy + p.row * m, m, m);
  });

  drawLetter(ctx, st, pal, 120, 1140, W - 240, 400);

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.5;
  ctx.font = '24px Galmuri11, monospace';
  ctx.fillText(t('export.made'), W / 2, H - 34);
  ctx.globalAlpha = 1;

  return new Promise((res) => cv.toBlob(res, 'image/png'));
}

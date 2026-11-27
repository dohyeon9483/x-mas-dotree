// leaves: dark → light
// orn: 테마 색 (방울·선물상자·전구 줄에 사용)
// qr: 화면 속 QR 모듈 색 (배경 대비 충분히 밝게)
// paper / ink / accent: 저장용 QR 카드 (밝은 종이 + 어두운 잉크)
export const PALETTES = {
  classic: {
    name: '클래식', bg: '#07120d', bg2: '#123524',
    leaves: ['#0f5a2c', '#1b7a3c', '#2b9a4c', '#4dbb62'],
    orn: ['#e8312f', '#ffd23f', '#ffffff', '#ff7ab6'],
    star: '#ffd23f', heart: '#ff3b3b', trunk: '#6b3f22', snow: '#ffffff',
    qr: ['#4dbb62', '#7fd88a', '#5fcb70', '#c9f5cf'], qrFinder: '#ff4b4b',
    paper: '#f7f1e1', ink: '#123524', accent: '#c62828', ui: '#ff4b4b',
  },
  blush: {
    name: '블러쉬', bg: '#170b11', bg2: '#3a1527',
    leaves: ['#3e7a5a', '#5fa078', '#8cc79d', '#cfe8d3'],
    orn: ['#ff5c8a', '#ffc2d4', '#ffffff', '#ff8fb1'],
    star: '#ffd6e2', heart: '#ff5c8a', trunk: '#7a4a3a', snow: '#ffe6ee',
    qr: ['#8cc79d', '#ffc2d4', '#cfe8d3', '#ff9fbe'], qrFinder: '#ff5c8a',
    paper: '#fff1f4', ink: '#5a1f35', accent: '#d63c72', ui: '#ff7aa5',
  },
  silver: {
    name: '실버', bg: '#0c0f14', bg2: '#232a35',
    leaves: ['#6f7a88', '#97a2b0', '#c2cad4', '#e6ebf0'],
    orn: ['#5b8fd6', '#9fd3ff', '#ffffff', '#d8c7ff'],
    star: '#ffffff', heart: '#d8c7ff', trunk: '#5a5f68', snow: '#ffffff',
    qr: ['#c2cad4', '#e6ebf0', '#a9b4c2', '#ffffff'], qrFinder: '#9fd3ff',
    paper: '#f3f5f8', ink: '#1d2430', accent: '#3b6ea8', ui: '#9fd3ff',
  },
  midnight: {
    name: '미드나잇', bg: '#050818', bg2: '#141c4a',
    leaves: ['#1b2a6b', '#2a3f94', '#3d57b8', '#6680d9'],
    orn: ['#ffb347', '#ffd23f', '#ffffff', '#ffe98a'],
    star: '#ffd23f', heart: '#ffb347', trunk: '#3a2a5a', snow: '#dfe6ff',
    qr: ['#6680d9', '#8fa5ff', '#7d93ec', '#c7d2ff'], qrFinder: '#ffd23f',
    paper: '#eef0fb', ink: '#141c4a', accent: '#a8760a', ui: '#ffd23f',
  },
  mint: {
    name: '민트', bg: '#051412', bg2: '#0f3a33',
    leaves: ['#1f8a7a', '#35b09a', '#6fd6bf', '#b8f2e2'],
    orn: ['#ff6f61', '#ffd166', '#ffffff', '#f7a1c4'],
    star: '#ffd166', heart: '#ff6f61', trunk: '#6b4a32', snow: '#ffffff',
    qr: ['#6fd6bf', '#b8f2e2', '#4cc2aa', '#ffffff'], qrFinder: '#ff6f61',
    paper: '#effaf6', ink: '#0f3a33', accent: '#cc4a3f', ui: '#6fd6bf',
  },
  neon: {
    name: '네온', bg: '#06020d', bg2: '#1d0a36',
    leaves: ['#00a86b', '#00e08a', '#39ff88', '#b6ff3a'],
    orn: ['#ff2bd6', '#00e5ff', '#fff200', '#ff6b00'],
    star: '#fff200', heart: '#ff2bd6', trunk: '#7a2bff', snow: '#c8f7ff',
    qr: ['#39ff88', '#00e5ff', '#b6ff3a', '#00e08a'], qrFinder: '#ff2bd6',
    paper: '#f4f0ff', ink: '#1d0a36', accent: '#b0108f', ui: '#ff2bd6',
  },
  snowy: {
    name: '스노우', bg: '#0a0f1e', bg2: '#1b2440',
    leaves: ['#b9c8de', '#d4e0ef', '#eaf1fa', '#ffffff'],
    orn: ['#ff4d6d', '#8ecae6', '#ffd166', '#b8c0ff'],
    star: '#ffd166', heart: '#ff4d6d', trunk: '#8a6a52', snow: '#ffffff',
    qr: ['#eaf1fa', '#ffffff', '#d4e0ef', '#c4d3e8'], qrFinder: '#ff4d6d',
    paper: '#f5f8fc', ink: '#1b2440', accent: '#c92a45', ui: '#ff4d6d',
  },
  retro: {
    name: '레트로', bg: '#0b150b', bg2: '#1f2f1a',
    leaves: ['#306230', '#4f7a28', '#8bac0f', '#9bbc0f'],
    orn: ['#c4e08a', '#e0f8d0', '#e0f8d0', '#9bbc0f'],
    star: '#e0f8d0', heart: '#e0f8d0', trunk: '#306230', snow: '#e0f8d0',
    qr: ['#8bac0f', '#9bbc0f', '#c4e08a', '#a8c84a'], qrFinder: '#e0f8d0',
    paper: '#e0f8d0', ink: '#0f380f', accent: '#306230', ui: '#9bbc0f',
  },
};

export const PAL_KEYS = Object.keys(PALETTES);

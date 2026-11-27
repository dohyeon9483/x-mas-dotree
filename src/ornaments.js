// 전통 트리 장식 16종 — 작은 도트 모델 (트리 도트의 절반 크기)
// 패턴: 위→아래 행, '.' = 빈칸
// A / C = 테마 색, 나머지는 고정 색
const FIXED = {
  R: '#d62828', r: '#8f1d1d', W: '#ffffff', w: '#dfe6ee', G: '#f4c430', g: '#a87912',
  B: '#c47a3a', b: '#7a4a1e', K: '#1c1c1c', N: '#2e8b3d', n: '#1b5e28', L: '#a8dcff',
  Y: '#ffe14d', O: '#ff8c1a', P: '#ff7ab6', S: '#c9d1db',
};

export const ORNAMENTS = [
  { id: 'bauble', name: '방울', pat: ['..g..', '.AAA.', 'AWAAA', 'AAAAA', 'AAAAA', '.AAA.'] },
  { id: 'bulb', name: '전구', twinkle: true, pat: ['.S.', 'CCC', 'CCC', 'CCC', '.C.'] },
  { id: 'ginger', name: '진저쿠키', pat: ['..BBB..', '..KBK..', '..BBB..', 'BBBRBBB', '..BWB..', '..BRB..', '.BB.BB.', '.B...B.'] },
  { id: 'bell', name: '종', pat: ['..R.R..', '...G...', '..GGG..', '.GGYGG.', '.GGGGG.', 'GGGGGGG', '...g...'] },
  { id: 'cane', name: '캔디케인', pat: ['.WRW.', 'R...R', 'W...W', '....R', '....W', '....R', '....W', '....R'] },
  { id: 'gift', name: '선물상자', pat: ['.G.G.', '..G..', 'AAGAA', 'AAGAA', 'GGGGG', 'AAGAA', 'AAGAA'] },
  { id: 'stocking', name: '양말', pat: ['WWWW..', 'WWWW..', 'RRRR..', 'RNRR..', 'RRRRR.', 'RRRRRR', '.RRRRR'] },
  { id: 'bow', name: '리본', pat: ['RR...RR', 'RRR.RRR', '.RRrRR.', 'RRR.RRR', 'RR.R.RR', '..R.R..'] },
  { id: 'snowman', name: '눈사람', pat: ['.KKK.', 'KKKKK', '.WWW.', 'WKWKW', '.WOW.', 'RRRRR', 'WWWWW', 'WWKWW', '.WWW.'] },
  { id: 'flake', name: '눈꽃', twinkle: true, pat: ['...L...', '.L.L.L.', '..LLL..', 'LLLWLLL', '..LLL..', '.L.L.L.', '...L...'] },
  { id: 'star', name: '별', twinkle: true, pat: ['..Y..', '.YYY.', 'YYYYY', '.YYY.', '.Y.Y.'] },
  { id: 'pinecone', name: '솔방울', pat: ['.N.N.', '..b..', '.bBb.', 'bBbBb', '.bBb.', 'bBbBb', '.bBb.', '..b..'] },
  { id: 'holly', name: '호랑가시', pat: ['N.....N', 'NN...NN', 'NNN.NNN', '.nNRNn.', '..RRR..'] },
  { id: 'candy', name: '사탕', pat: ['P.....P', 'PPWRWPP', 'PPRWRPP', 'PPWRWPP', 'P.....P'] },
  { id: 'hat', name: '산타모자', pat: ['.....W', '....RR', '...RRR', '..RRRR', '.RRRRR', 'WWWWWW'] },
  { id: 'deer', name: '루돌프', pat: ['b.b.b.b', '.bb.bb.', '.BBBBB.', '.BKBKB.', '.BBBBB.', '..BRB..'] },
];

const color = (ch, pal) => (ch === 'A' ? pal.orn[0] : ch === 'C' ? pal.orn[1] : FIXED[ch]);

// 중심이 (0,0)인 도트 목록. u = 오른쪽, v = 위
export function ornamentVoxels(kind, pal) {
  const o = ORNAMENTS[kind] ?? ORNAMENTS[0];
  const h = o.pat.length, w = Math.max(...o.pat.map((r) => r.length));
  const out = [];
  o.pat.forEach((row, ri) => {
    for (let ci = 0; ci < row.length; ci++) {
      const ch = row[ci];
      if (ch === '.') continue;
      out.push({ u: ci - (w - 1) / 2, v: (h - 1) / 2 - ri, c: color(ch, pal) });
    }
  });
  return { voxels: out, twinkle: !!o.twinkle };
}

// 패널용 아이콘 (캔버스)
export function ornamentIcon(kind, pal, px = 4) {
  const o = kind < 0 ? CARD : ORNAMENTS[kind];
  const h = o.pat.length, w = Math.max(...o.pat.map((r) => r.length));
  const size = 9 * px;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const ox = Math.floor((size - w * px) / 2), oy = Math.floor((size - h * px) / 2);
  o.pat.forEach((row, ri) => {
    for (let ci = 0; ci < row.length; ci++) {
      if (row[ci] === '.') continue;
      ctx.fillStyle = color(row[ci], pal);
      ctx.fillRect(ox + ci * px, oy + ri * px, px, px);
    }
  });
  return cv;
}

// 메시지 카드 (봉투 모양). 눌러서 메시지를 읽음
export const CARD = { id: 'card', name: '메시지 카드', pat: ['...g...', 'WWWWWWW', 'WAwwwAW', 'WwAwAwW', 'WwwAwwW', 'WWWWWWW'] };

export function cardVoxels(pal) {
  const h = CARD.pat.length, w = CARD.pat[0].length;
  const out = [];
  CARD.pat.forEach((row, ri) => {
    for (let ci = 0; ci < row.length; ci++) {
      if (row[ci] === '.') continue;
      out.push({ u: ci - (w - 1) / 2, v: (h - 1) / 2 - ri, c: color(row[ci], pal) });
    }
  });
  return out;
}

export function cardIcon(pal, px = 4) {
  return ornamentIcon(-1, pal, px);
}

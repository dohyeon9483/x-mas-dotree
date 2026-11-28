// 크리스마스 카운트다운 전광판
// 화면의 다른 카드와 같은 어두운 유리판 위에, 전구 도트로 그린 숫자만 빛나게 한 단정한 모양:
//   ✦ UNTIL        26  11 : 00 : 51
//     CHRISTMAS   DAYS HRS  MIN  SEC
//  - 위 테두리에 번갈아 깜빡이는 꼬마전구 줄 (CSS)
//  - 숫자는 7세그먼트 도트(LED), 0.25초마다만 다시 그림 → 폰에서도 가벼움
// 기준: 한국 시간 12월 25일 0시. 당일엔 "IT'S CHRISTMAS!"와 00 00:00:00 깜빡임

const DAY = 86400e3;
const LIT = '#fff1c4';
const DIM = 'rgba(255, 241, 196, .09)';

// 7세그먼트 숫자: 가로 5칸 × 세로 9칸 도트
const SEGS = {
  a: [[1, 0], [2, 0], [3, 0]], b: [[4, 1], [4, 2], [4, 3]], c: [[4, 5], [4, 6], [4, 7]],
  d: [[1, 8], [2, 8], [3, 8]], e: [[0, 5], [0, 6], [0, 7]], f: [[0, 1], [0, 2], [0, 3]],
  g: [[1, 4], [2, 4], [3, 4]],
};
const DIGIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const DW = 5, DH = 9, SEP = 3; // 숫자 폭 · 높이 · 묶음 사이 간격(칸)
const LABELS = ['DAYS', 'HRS', 'MIN', 'SEC'];

// 전광판 글자: 세로 7칸 도트 글꼴 (필요한 글자만)
const FONT = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
};
const FH = 7, LINE_GAP = 2;
const textCols = (s) => [...s].reduce((w, ch) => w + FONT[ch][0].length + 1, 0) - 1;
const groupCols = (g) => g.length * (DW + 1) - 1;

function target(now) {
  let y = new Date(now + 9 * 3600e3).getUTCFullYear();
  let start = Date.UTC(y, 11, 25) - 9 * 3600e3;
  if (now >= start + DAY) start = Date.UTC(++y, 11, 25) - 9 * 3600e3;
  return start;
}

export function mountCountdown(el) {
  el.innerHTML = `
    <div class="xc">
      <canvas class="xc-msg"></canvas>
      <div class="xc-clock"><canvas class="xc-led"></canvas><div class="xc-labels"></div></div>
    </div>`;
  const cv = el.querySelector('.xc-led');
  const ctx = cv.getContext('2d');
  const msg = el.querySelector('.xc-msg');
  const labels = el.querySelector('.xc-labels');
  let key = '';

  // 문구를 도트 전광판으로: 꺼진 도트가 판 전체에 은은히 깔리고, 글자 자리만 켜짐 (윗줄은 테마색, 아랫줄은 전구색)
  function drawMsg(lines, Q, accent) {
    const cols = Math.max(...lines.map(textCols)), rows = lines.length * FH + (lines.length - 1) * LINE_GAP;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    msg.width = cols * Q * dpr; msg.height = rows * Q * dpr;
    msg.style.width = `${cols * Q}px`; msg.style.height = `${rows * Q}px`;
    const c = msg.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lit = new Map();
    lines.forEach((line, li) => {
      let gx = Math.floor((cols - textCols(line)) / 2); // 가운데 정렬
      for (const ch of line) {
        FONT[ch].forEach((row, ry) => [...row].forEach((v, rx) => { if (v === '#') lit.set(`${gx + rx},${li * (FH + LINE_GAP) + ry}`, li ? LIT : accent); }));
        gx += FONT[ch][0].length + 1;
      }
    });
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const col = lit.get(`${x},${y}`);
        c.fillStyle = col || DIM;
        c.beginPath();
        c.arc(x * Q + Q / 2, y * Q + Q / 2, Q * (col ? 0.46 : 0.34), 0, Math.PI * 2);
        c.fill();
      }
  }

  function draw() {
    if (!el.offsetParent) return; // 숨겨져 있을 땐 쉼
    const now = Date.now();
    const left = target(now) - now;
    const xmas = left <= 0;
    const s = Math.max(0, Math.floor(left / 1000));
    const p2 = (n) => String(n).padStart(2, '0');
    const groups = [p2(Math.floor(s / 86400)), p2(Math.floor((s % 86400) / 3600)), p2(Math.floor((s % 3600) / 60)), p2(s % 60)];
    const half = now % 1000 < 500;

    const P = window.innerWidth > 860 ? 4 : 3; // 도트 한 칸 크기(px)
    const cols = groups.reduce((w, g) => w + groupCols(g), 0) + SEP * (groups.length - 1);
    const accent = getComputedStyle(el).getPropertyValue('--ui').trim() || '#ff4b4b';
    const k = `${P}:${groups.map((g) => g.length).join()}:${xmas}:${accent}`;
    if (k !== key) { // 크기·문구가 바뀔 때만 새로 맞춤
      key = k;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = cols * P * dpr; cv.height = DH * P * dpr;
      cv.style.width = `${cols * P}px`; cv.style.height = `${DH * P}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMsg(xmas ? ["IT'S", 'CHRISTMAS!'] : ['UNTIL', 'CHRISTMAS'], P - 1, accent);
      labels.innerHTML = '';
      groups.forEach((g, i) => {
        const sp = document.createElement('span');
        sp.textContent = LABELS[i];
        sp.style.width = `${groupCols(g) * P}px`;
        if (i) sp.style.marginLeft = `${SEP * P}px`;
        labels.append(sp);
      });
    }

    ctx.clearRect(0, 0, cols * P, DH * P);
    const dot = (gx, gy, on) => {
      ctx.fillStyle = on ? LIT : DIM;
      ctx.beginPath();
      ctx.arc(gx * P + P / 2, gy * P + P / 2, P * (on ? 0.44 : 0.36), 0, Math.PI * 2);
      ctx.fill();
    };
    const show = !xmas || half; // 당일엔 전체가 깜빡
    let gx = 0;
    groups.forEach((g, gi) => {
      if (gi) {
        if (gi > 1) for (const yy of [2.5, 5.5]) dot(gx + 1, yy, show && half); // 시:분:초 사이 콜론
        gx += SEP;
      }
      for (const ch of g) {
        const on = DIGIT[+ch];
        for (const [seg, pts] of Object.entries(SEGS)) for (const [sx, sy] of pts) dot(gx + sx, sy, show && on.includes(seg));
        gx += DW + 1;
      }
      gx -= 1;
    });
  }

  draw();
  setInterval(draw, 250);
  window.addEventListener('resize', draw);
}

// 저작권 걱정 없는 크리스마스 음악
// - 곡: 저작권이 만료된 전통 캐럴 (모두 100년 이상 된 퍼블릭 도메인)
// - 소리: 음원 파일 없이 Web Audio로 직접 합성 → 녹음물 저작권도 없음
// - 편성: 일렉트릭 피아노 멜로디 · 부드러운 베이스 · 현악 패드 · 피아노 화음 · 셰이커/썰매방울(살짝) · 끝부분 글로켄슈필 · 리버브
// - 스타일: upbeat(4박, 2·4박 방울), waltz(3박 쿵짝짝), calm(오르골 셀레스타 + 현악)

// 폰(터치 기기)에서는 소리가 끊기지 않게 가볍게: 큰 오디오 버퍼, 짧은 리버브, 적은 발진기, 넉넉한 예약 시간
const MOBILE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const LOOKAHEAD = MOBILE ? 1.0 : 0.5; // 이만큼 앞까지 미리 예약 → 화면이 잠깐 버벅여도 박자가 안 밀림

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'F#4' → MIDI 번호
function midi(n) {
  const m = n.match(/^([A-G])(#|b)?(\d)$/);
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// "B4:1 D5:.5 | -:1" → [[음, 박], ...]  ('-' = 쉼표, '|' = 마디 구분용)
const seq = (s) => s.replace(/\|/g, ' ').trim().split(/\s+/).map((t) => { const [n, b] = t.split(':'); return [n, Number(b)]; });

// 코드 기호 → { 근음 MIDI(베이스 음역), 구성음 간격 }
function chord(sym) {
  if (sym === '-') return null;
  const m = sym.match(/^([A-G])(#|b)?(m)?(7)?$/);
  const pc = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const iv = [0, m[3] ? 3 : 4, 7];
  if (m[4]) iv.push(10);
  let root = 36 + pc; // C2~B2
  if (root < 40) root += 12; // E2 아래는 너무 낮으니 한 옥타브 위로
  return { root, iv };
}

const RAW = [
  {
    id: 'jingle', name: '징글벨', bpm: 134, bpb: 4, style: 'upbeat',
    sec: {
      v: [`D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 |
           E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 |
           D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 |
           E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:2 -:2`,
          'G G G C C D D G G G G C C D D G'],
      c: [`B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
           C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
           B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
           C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4`,
          'G G G G C G A7 D G G G G C G D7 G'],
    },
    form: ['v', 'c', 'v', 'c'],
  },
  {
    id: 'wewish', name: 'We Wish You a Merry Christmas', bpm: 152, bpb: 3, style: 'waltz',
    sec: {
      i: ['-:2 D4:1', '-'],
      c: [`G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
           B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1`,
          'G C A7 D7 B7 Em C G'],
      r: [`G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 |
           B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1`,
          'G D Em D G C D7 G'],
      e: [`G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
           B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3`,
          'G C A7 D7 B7 Em C G'],
    },
    form: ['i', 'c', 'r', 'c', 'r', 'c', 'r', 'c', 'r', 'e'],
  },
  {
    id: 'deck', name: 'Deck the Halls', bpm: 126, bpb: 4, style: 'upbeat',
    sec: {
      a: [`D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2`, 'G G D G'],
      b: [`A4:1.5 B4:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:1 A4:1 | B4:.5 C#5:.5 D5:1 E5:.5 F#5:.5 G5:1 | F#5:1 E5:1 D5:2`, 'Am G A7 D'],
      c: [`D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | E5:.5 E5:.5 E5:.5 E5:.5 D5:1.5 C5:.5 | B4:1 A4:1 G4:2`, 'G G Am G'],
    },
    form: ['a', 'a', 'b', 'c', 'a', 'a', 'b', 'c', 'a', 'a', 'b', 'c'],
  },
  {
    id: 'silent', name: '고요한 밤 거룩한 밤', bpm: 82, bpb: 3, style: 'calm',
    sec: {
      s: [`G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
           A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
           D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1.5 G4:.5 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3`,
          'C C C C G G C C F F C C F F C C G G C C C G C'],
    },
    form: ['s', 's'],
  },
  {
    id: 'otree', name: '소나무야 소나무야', bpm: 100, bpb: 3, style: 'waltz',
    sec: {
      i: ['-:2 D4:1', '-'],
      a: [`G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:1 D4:1`, 'G G D G'],
      m: [`D5:1 D5:.5 B4:.5 E5:1 | D5:1 D5:.5 C5:.5 C5:1 | C5:1 C5:.5 A4:.5 D5:1 | C5:1 B4:1 D4:1`, 'G C D G'],
      e: [`G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:2`, 'G G D G'],
    },
    form: ['i', 'a', 'a', 'm', 'a', 'a', 'a', 'm', 'a', 'a', 'a', 'm', 'e'],
  },
  {
    id: 'joy', name: '기쁘다 구주 오셨네', bpm: 108, bpb: 4, style: 'upbeat',
    sec: {
      s: [`D5:2 C#5:1.5 B4:.5 | A4:3 G4:1 | F#4:2 E4:2 | D4:3 A4:1 | B4:3 B4:1 | C#5:3 C#5:1 | D5:3 D5:1 |
           D5:1 C#5:1 B4:1 A4:1 | A4:1.5 G4:.5 F#4:1 D5:1 | D5:1 C#5:1 B4:1 A4:1 | A4:1.5 G4:.5 F#4:1 F#4:1 |
           F#4:1 F#4:1 F#4:1 F#4:.5 G4:.5 | A4:3 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 E4:.5 F#4:.5 | G4:3 F#4:.5 E4:.5 |
           D4:1 D5:2 B4:1 | A4:1.5 G4:.5 F#4:1 G4:1 | F#4:2 E4:2 | D4:4`,
          'D G A D G A D D D D D D D A A G A A D'],
    },
    form: ['s', 's'],
  },
  // ↓ 새 곡은 항상 맨 뒤에 추가 (공유 링크가 곡 순번을 비트마스크로 저장함)
  {
    id: 'angels', name: '천사들의 노래가', bpm: 112, bpb: 4, style: 'upbeat',
    sec: {
      v: [`B4:1 B4:1 B4:1 D5:1 | D5:1.5 C5:.5 B4:2 | B4:1 A4:1 B4:1 D5:1 | B4:1.5 A4:.5 G4:2`, 'G G Em G'],
      g: [`D5:2 E5:.5 D5:.5 C5:.5 B4:.5 | C5:2 D5:.5 C5:.5 B4:.5 A4:.5 | B4:2 C5:.5 B4:.5 A4:.5 G4:.5 | A4:1.5 D4:.5 D4:2 |
           G4:1 A4:1 B4:1 C5:1 | B4:2 A4:2`,
          'G C G D G D'],
      h: [`D5:2 E5:.5 D5:.5 C5:.5 B4:.5 | C5:2 D5:.5 C5:.5 B4:.5 A4:.5 | B4:2 C5:.5 B4:.5 A4:.5 G4:.5 | A4:1.5 D4:.5 D4:2 |
           G4:1 A4:1 B4:1 C5:1 | B4:2 A4:2 | G4:4`,
          'G C G D G D G'],
    },
    form: ['v', 'v', 'g', 'h', 'v', 'v', 'g', 'h'],
  },
  {
    id: 'noel', name: '저 들 밖에 한밤중에', bpm: 96, bpb: 3, style: 'calm',
    sec: {
      i: ['-:2 F#4:.5 E4:.5', '-'],
      a: [`D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5:1 C#5:1 B4:1 | A4:2 B4:.5 C#5:.5 |
           D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:.5 E4:.5`,
          'D D G D G A D D'],
      p: [`D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 D5:.5 C#5:.5 | B4:2 B4:1 | A4:3 |
           D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:.5 E4:.5`,
          'D D G D G A D D'],
      r: [`D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 D5:.5 C#5:.5 | B4:2 B4:1 | A4:3 |
           D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:3`,
          'D D G D G A D D'],
    },
    form: ['i', 'a', 'a', 'p', 'a', 'a', 'r'],
  },
  {
    id: 'auld', name: '올드 랭 사인', bpm: 96, bpb: 4, style: 'calm',
    sec: {
      i: ['-:3 C4:1', '-'],
      a: [`F4:1.5 F4:.5 F4:1 A4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 F4:.5 A4:1 C5:1 | D5:3 D5:1 |
           C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 D4:.5 D4:1 C4:1 | F4:3 D5:1`,
          'F C F Bb F C Bb F'],
      p: [`C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 D5:1 | C5:1.5 A4:.5 A4:1 C5:1 | D5:3 D5:1 |
           C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 D4:.5 D4:1 C4:1 | F4:3 C4:1`,
          'F C F Bb F C Bb F'],
      b: [`C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 D5:1 | C5:1.5 A4:.5 A4:1 C5:1 | D5:3 D5:1 |
           C5:1.5 A4:.5 A4:1 F4:1 | G4:1.5 F4:.5 G4:1 A4:1 | F4:1.5 D4:.5 D4:1 C4:1 | F4:4`,
          'F C F Bb F C Bb F'],
    },
    form: ['i', 'a', 'p', 'a', 'b'],
  },
];


// 곡 조립
export const SONGS = RAW.map((s) => {
  const lead = [], bars = [], glock = [];
  s.form.forEach((key, i) => {
    const [mel, chords] = s.sec[key];
    const notes = seq(mel);
    lead.push(...notes);
    for (const sym of chords.trim().split(/\s+/)) bars.push(chord(sym));
    // 후반부는 글로켄슈필이 한 옥타브 위에서 멜로디를 반짝이며 따라감
    const sparkle = i === s.form.length - 1;
    glock.push(...notes.map(([n, b]) => [sparkle && b >= 1 ? n : '-', b]));
  });
  return { id: s.id, name: s.name, bpm: s.bpm, bpb: s.bpb, style: s.style, lead, bars, glock };
});

// 합성 리버브: 지수적으로 사라지는 스테레오 노이즈
function impulse(ctx, sec = 3) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

export class Music {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.playlist = [0];
    this.pos = 0;
    this.onChange = null;
    this.marks = []; // 예약된 곡들의 시작 시각·박 길이 → 화면이 박자에 맞춰 반짝이는 데 씀
  }

  // 지금 박자의 세기 0~1 (박이 떨어지는 순간 1 → 금방 사그라듦, 마디 첫 박이 가장 셈)
  beatPulse() {
    const ctx = this.ctx;
    if (!this.playing || !ctx || ctx.state !== 'running') return 0;
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    const mk = this.marks;
    while (mk.length > 1 && mk[1].t0 <= now) mk.shift();
    const m = mk[0];
    if (!m || now < m.t0 || now > m.end) return 0;
    const x = (now - m.t0) / m.beat;
    return Math.exp(-(x % 1) * 5) * (Math.floor(x) % m.bpb === 0 ? 1 : 0.55);
  }

  // 다음 곡으로 넘기기
  next() {
    if (this.playlist.length < 2) return;
    this.pos = (this.pos + 1) % this.playlist.length;
    if (this.playing) this.restart();
    else this.onChange?.();
  }

  // 효과음: 음악이 켜져 있을 때만, 지금 곡의 조에 맞는 음으로 (5음 음계라 뭘 눌러도 어울림)
  sfx(kind) {
    const ctx = this.ctx;
    if (!this.playing || !ctx || ctx.state !== 'running' || !this.fx) return;
    const tonic = (this.song?.bars.find(Boolean)?.root ?? 43) % 12;
    const scale = [0, 2, 4, 7, 9];
    const deg = (i) => 72 + tonic + 12 * Math.floor(i / 5) + scale[((i % 5) + 5) % 5];
    const t = ctx.currentTime + 0.01;
    const bell = (m, at, vel, len = 0.9) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(vel, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      g.connect(this.fx);
      for (const [mul, amp] of [[1, 1], [2, 0.3], [4.1, 0.07]]) {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.frequency.value = hz(m) * mul; og.gain.value = amp;
        o.connect(og).connect(g);
        o.start(at); o.stop(at + len + 0.05);
      }
    };
    if (kind === 'place') {
      const i = Math.floor(Math.random() * 5);
      bell(deg(i), t, 0.07); bell(deg(i + 2), t + 0.07, 0.045);
    } else if (kind === 'erase') {
      bell(deg(1) - 12, t, 0.05, 0.35); bell(deg(0) - 12, t + 0.08, 0.04, 0.35);
    } else if (kind === 'note') {
      bell(deg(2), t, 0.06); bell(deg(4), t + 0.1, 0.05); bell(deg(5), t + 0.2, 0.05, 1.4);
    } else if (kind === 'toQR' || kind === 'toTree') {
      // 도트가 날아가는 동안 반짝이는 글리산도 (QR로: 올라감 / 트리로: 내려옴)
      const n = 12;
      for (let k = 0; k < n; k++) {
        const i = kind === 'toQR' ? k - 2 : n - 3 - k;
        bell(deg(i), t + 0.15 + k * 0.085, 0.022 + 0.02 * Math.sin((k / (n - 1)) * Math.PI), 0.7);
      }
    }
  }

  get songIdx() { return this.playlist[this.pos % this.playlist.length]; }
  get songName() { return SONGS[this.songIdx]?.name ?? ''; }
  // 브라우저가 소리를 막고 있는 상태 (첫 터치 전)
  get blocked() { return !!this.ctx && this.ctx.state !== 'running'; }

  // 고른 곡들을 순서대로 반복
  setPlaylist(list) {
    const cur = this.playing ? this.songIdx : null;
    this.playlist = list.length ? [...list] : [];
    if (!this.playlist.length) { if (this.playing) this.stop(); return; }
    const keep = this.playlist.indexOf(cur);
    if (keep >= 0) this.pos = keep;
    else { this.pos = 0; if (this.playing) this.restart(); }
    this.onChange?.();
  }

  // 특정 곡을 바로 재생 (미리듣기)
  playSong(idx) {
    const at = this.playlist.indexOf(idx);
    if (at >= 0) this.pos = at;
    if (this.playing) this.restart();
    else this.start();
  }

  init() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: MOBILE ? 'playback' : 'interactive' }));
    ctx.addEventListener('statechange', () => this.onChange?.());
    // 마스터: 컴프레서로 음량을 고르게
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -18;
    this.comp.ratio.value = 3;
    this.comp.attack.value = 0.01;
    this.comp.release.value = 0.2;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    const warm = ctx.createBiquadFilter(); // 고음을 살짝 깎아 따뜻하게
    warm.type = 'highshelf'; warm.frequency.value = 5000; warm.gain.value = -5;
    this.comp.connect(warm).connect(this.out).connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, MOBILE ? 1.5 : 3);
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    this.reverb.connect(wet).connect(this.comp);
    // 효과음 버스 (곡이 바뀌어도 끊기지 않게 따로)
    this.fx = ctx.createGain();
    this.fx.connect(this.comp);
    const fxSend = ctx.createGain();
    fxSend.gain.value = 0.8;
    this.fx.connect(fxSend).connect(this.reverb);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // 곡마다 새 버스 → 곡을 바꿀 때 예약된 소리를 한 번에 끊을 수 있음
  newBus() {
    if (this.bus) {
      const old = this.bus;
      old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      setTimeout(() => old.disconnect(), 400);
    }
    this.bus = this.ctx.createGain();
    this.bus.connect(this.comp);
    const send = this.ctx.createGain();
    this.bus.connect(send).connect(this.reverb);
  }

  // 재생 시작. 브라우저가 막고 있으면 준비만 해두고, 첫 터치 때 unlock()으로 소리가 남
  start() {
    if (this.playing || !this.playlist.length) return;
    if (!this.ctx) this.init();
    this.playing = true;
    this.ctx.resume().catch(() => {});
    this.out.gain.cancelScheduledValues(this.ctx.currentTime);
    this.out.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.05);
    this.newBus();
    this.marks = [];
    this.loadSong(this.ctx.currentTime + 0.12);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.schedule(), 25);
    this.onChange?.();
  }

  unlock() {
    if (this.ctx && this.ctx.state !== 'running') {
      const wasBlocked = this.ctx.state === 'suspended' && this.playing;
      this.ctx.resume().then(() => { if (wasBlocked) this.restart(); }).catch(() => {});
    }
  }

  restart() {
    this.newBus();
    this.marks = [];
    this.loadSong(this.ctx.currentTime + 0.15);
    this.onChange?.();
  }

  stop() {
    this.playing = false;
    clearInterval(this.timer);
    if (this.ctx) {
      this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      setTimeout(() => { if (!this.playing) this.ctx.suspend(); }, 500);
    }
    this.onChange?.();
  }

  toggle() { return this.playing ? this.stop() : this.start(); }

  loadSong(t) {
    const s = (this.song = SONGS[this.songIdx]);
    this.beat = 60 / s.bpm;
    this.tracks = [
      { notes: s.lead, i: 0, t, voice: s.style === 'calm' ? 'celesta' : 'keys' },
      { notes: s.glock, i: 0, t, voice: 'glock' },
    ];
    this.bar = { i: 0, t }; // 마디 단위: 베이스 · 패드 · 드럼
    this.songEnd = t + s.lead.reduce((a, n) => a + n[1], 0) * this.beat;
    this.marks.push({ t0: t, beat: this.beat, bpb: s.bpb, end: this.songEnd });
  }

  // 0.3초 앞까지 미리 예약 (탭이 바빠도 박자가 밀리지 않게)
  schedule() {
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // 화면이 오래 멈춰서 예약이 늦었으면, 밀린 음을 한꺼번에 쏟아내지('뚜둑') 말고 곡 전체를 그만큼 뒤로 미룸
    const late = now + 0.06 - Math.min(this.bar.i < this.song.bars.length ? this.bar.t : Infinity, ...this.tracks.map((tr) => (tr.i < tr.notes.length ? tr.t : Infinity)));
    if (late > 0 && Number.isFinite(late)) {
      for (const tr of this.tracks) tr.t += late;
      this.bar.t += late;
      this.songEnd += late;
      const mk = this.marks[this.marks.length - 1];
      if (mk) { mk.t0 += late; mk.end += late; }
    }
    const ahead = now + LOOKAHEAD;
    for (const tr of this.tracks) {
      while (tr.i < tr.notes.length && tr.t < ahead) {
        const [n, b] = tr.notes[tr.i++];
        const dur = b * this.beat;
        if (n !== '-') this.note(tr.voice, midi(n), tr.t, dur);
        tr.t += dur;
      }
    }
    const s = this.song;
    while (this.bar.i < s.bars.length && this.bar.t < ahead) {
      this.playBar(s.bars[this.bar.i], this.bar.t, this.bar.i);
      this.bar.i++;
      this.bar.t += s.bpb * this.beat;
    }
    if (ahead >= this.songEnd + this.beat) {
      this.pos = (this.pos + 1) % this.playlist.length;
      this.loadSong(this.songEnd + this.beat * 2); // 곡 사이 두 박 쉼
      this.onChange?.();
    }
  }

  // 한 마디: 베이스 + 현악 패드 + (왈츠는 피아노 화음 '짝짝') + 은은한 리듬
  playBar(ch, t, idx) {
    const { bpb, style } = this.song;
    const b = this.beat;
    const last = idx === this.song.bars.length - 1;
    if (ch) {
      this.pad(ch, t, bpb * b, style === 'calm' ? 0.032 : 0.022);
      const { root, iv } = ch;
      if (style === 'calm' || last) {
        this.note('bass', root, t, bpb * b * 0.95, 0.7);
      } else if (bpb === 3) {
        // 왈츠: 쿵(베이스) - 짝 - 짝(부드러운 피아노 화음)
        this.note('bass', root, t, b * 0.95, 0.9);
        for (const k of [1, 2]) this.chordStab(ch, t + k * b, b * 0.5, 0.3);
      } else {
        // 4박: 베이스 1·3박 + 피아노 화음 2·4박 (스트라이드 느낌)
        const fifth = root + iv[2] - 12 >= 36 ? root + iv[2] - 12 : root + iv[2];
        this.note('bass', root, t, b * 0.95, 0.9);
        this.note('bass', fifth, t + 2 * b, b * 0.95, 0.75);
        for (const k of [1, 3]) this.chordStab(ch, t + k * b, b * 0.45, 0.26);
      }
    }
    if (style === 'upbeat') {
      for (const k of [1, 3]) this.jingle(t + k * b, 0.5); // 썰매 방울은 2·4박에만
      this.shaker(t, bpb, b);
    } else if (style === 'waltz') {
      this.jingle(t, 0.3);
    }
  }

  // 사람이 연주한 듯한 미세한 흔들림 (박자 ±7ms, 세기 ±10%)
  human(t, vel) { return [t + (Math.random() - 0.5) * 0.014, vel * (0.9 + Math.random() * 0.2)]; }

  // 음색별 한 음
  note(voice, m, t0, dur, vel0 = 1) {
    const ctx = this.ctx;
    const [t, vel] = this.human(t0, vel0);
    const f = hz(m);
    const g = ctx.createGain();
    if (voice === 'glock') { // 글로켄슈필만 살짝 오른쪽 (나머지는 가운데 → 노드 하나 절약)
      const pan = ctx.createStereoPanner();
      pan.pan.value = 0.3;
      g.connect(pan).connect(this.bus);
    } else g.connect(this.bus);
    const osc = (type, freq, amp, dest, stopAt) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = freq; og.gain.value = amp;
      o.connect(og).connect(dest);
      o.start(t); o.stop(stopAt);
      return o;
    };

    if (voice === 'keys') {
      // 일렉트릭 피아노(FM): 칠 때 살짝 맑고 금방 둥글어지는 소리
      const len = Math.max(dur, 0.22);
      const stopAt = t + len + 1.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17 * vel, t + 0.006);
      g.gain.setTargetAtTime(0.09 * vel, t + 0.01, 0.35);
      g.gain.setTargetAtTime(0.0001, t + len, 0.16);
      const car = osc('sine', f, 1, g, stopAt);
      const mod = ctx.createOscillator(), mg = ctx.createGain();
      mod.frequency.value = f; // 1:1 비율 → 따뜻한 로즈 피아노
      mg.gain.setValueAtTime(f * 1.5, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.1, t + 0.5);
      mod.connect(mg).connect(car.frequency);
      mod.start(t); mod.stop(stopAt);
      osc('sine', f * 2, 0.05, g, stopAt);
    } else if (voice === 'celesta') {
      // 셀레스타: 오르골처럼 맑게 사라짐
      const stopAt = t + dur + 1.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16 * vel, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, stopAt);
      for (const [mul, amp] of [[1, 1], [2, 0.3], [4, 0.06]]) osc('sine', f * mul, amp, g, stopAt);
    } else if (voice === 'glock') {
      // 글로켄슈필: 마지막 부분에서만 가끔 반짝
      const stopAt = t + 1.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.035 * vel, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, stopAt);
      for (const [mul, amp] of [[2, 1], [5.4, 0.15]]) osc('sine', f * mul, amp, g, stopAt);
    } else if (voice === 'bass') {
      // 부드러운 베이스: 사인 + 아주 약한 배음 (손가락으로 튕긴 느낌)
      const len = Math.max(dur, 0.2);
      const stopAt = t + len + 0.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.34 * vel, t + 0.012);
      g.gain.setTargetAtTime(0.18 * vel, t + 0.03, 0.25);
      g.gain.setTargetAtTime(0.0001, t + len - 0.04, 0.07);
      osc('sine', f, 1, g, stopAt);
      osc('triangle', f * 2, 0.1, g, stopAt);
    }
  }

  // 화음 '짝': 가운데 음역 화음을 짧고 작게 (근음 빼고 3·5음)
  chordStab(ch, t, dur, vel) {
    ch.iv.slice(1, 3).forEach((iv) => {
      let m = ch.root + 12 + iv;
      while (m < 55) m += 12;
      while (m > 67) m -= 12;
      this.note('keys', m, t, dur, vel);
    });
  }

  // 현악 패드: 천천히 차오르는 부드러운 화음, 좌우로 넓게
  pad(ch, t, dur, level) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 850; lp.Q.value = 0.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level * (MOBILE ? 1.6 : 1), t + Math.min(0.5, dur * 0.4));
    g.gain.setTargetAtTime(0.0001, t + dur - 0.05, 0.25);
    lp.connect(g).connect(this.bus);
    const stopAt = t + dur + 1.2;
    ch.iv.slice(0, 3).forEach((iv, k) => {
      let m = ch.root + 12 + iv;
      while (m < 52) m += 12; // E3~E4: 멜로디를 가리지 않게 낮게
      while (m > 64) m -= 12;
      const pan = ctx.createStereoPanner();
      pan.pan.value = [-0.45, 0, 0.45][k];
      pan.connect(lp);
      for (const det of MOBILE ? [0] : [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
        o.connect(pan);
        o.start(t); o.stop(stopAt);
      }
    });
  }

  // 셰이커: 뒷박에 아주 작게 (리듬감만 살짝)
  shaker(t, bpb, b) {
    const ctx = this.ctx;
    for (let k = 0; k < bpb; k++) {
      const tt = t + k * b + b / 2 + (Math.random() - 0.5) * 0.01;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.linearRampToValueAtTime(0.022, tt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, tt + 0.09);
      const pan = ctx.createStereoPanner();
      pan.pan.value = 0.4;
      src.connect(hp).connect(g).connect(pan).connect(this.bus);
      src.start(tt, Math.random() * 0.5); src.stop(tt + 0.1);
    }
  }

  // 썰매 방울: 맑은 고음이 찰랑
  jingle(t0, vel0 = 1) {
    const ctx = this.ctx;
    const [t, vel] = this.human(t0, vel0);
    for (const [dt, amp] of [[0, 1], [0.035, 0.5], [0.07, 0.25]]) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 8500; bp.Q.value = 2;
      const g = ctx.createGain();
      const pan = ctx.createStereoPanner();
      pan.pan.value = -0.35;
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.linearRampToValueAtTime(0.045 * vel * amp, t + dt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dt + 0.12);
      src.connect(bp).connect(g).connect(pan).connect(this.bus);
      src.start(t + dt, Math.random() * 0.5); src.stop(t + dt + 0.14);
    }
  }
}

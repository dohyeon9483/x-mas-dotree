import 'galmuri/dist/galmuri.css';
import './style.css';
import { PALETTES, PAL_KEYS } from './palettes.js';
import { ORNAMENTS, CARD, ornamentIcon } from './ornaments.js';
import { buildRaw, normalize, anchorable, autoDecorate, MAX_DECOS, MAX_CARDS } from './tree.js';
import { decodeState, shareUrl, makeQR, qrPoints, exportCard } from './share.js';
import { contrastMapper } from './color.js';
import { TreeScene } from './scene.js';
import { track } from './track.js';
import { Music, SONGS } from './music.js';

const $ = (id) => document.getElementById(id);
const DRAFT_KEY = 'dotree:v4'; // 트리 모양이 바뀌면 올림 (장식 위치가 인덱스라서)
const CARD_KIND = -1;
const newSeed = () => 1 + Math.floor(Math.random() * 99998);

const shared = decodeState(location.search);
const viewing = !!shared;
let st = shared || loadDraft() || makeDefault();
const ui = { tool: viewing ? 'rotate' : 'deco', kind: 2 }; // 기본 선택: 진저쿠키
const history = [];
let pal, raw, tree, currentQR;
let strokeFirst = false;
let previewing = false; // 받는 사람 화면 미리보기 중
const asViewer = () => viewing || previewing;

// 처음 온 사람마다 다른 트리: 컬러·꼭대기·장식 배치·장식 수·음악을 무작위로 (전구 줄은 항상 켬)
function makeDefault() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pal = pick(PAL_KEYS);
  const songs = SONGS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 2); // 무작위 2곡
  const s = {
    pal, topper: pick(['star', 'star', 'heart']), lights: true, seed: newSeed(),
    decos: [], cards: [], songs, to: '', msg: '', from: '',
  };
  s.decos = autoDecorate(buildRaw(s, PALETTES[pal]), s.seed, 10 + Math.floor(Math.random() * 7));
  return s;
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return d && PALETTES[d.pal] && Array.isArray(d.decos) && Array.isArray(d.cards) ? { songs: [0], ...d } : null;
  } catch { return null; }
}
function saveDraft() {
  if (viewing) return;
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(st)); } catch {}
}

// ---------- scene ----------
const scene = new TreeScene($('c'), {
  onTap,
  onStrokeStart: () => { pushHistory(); strokeFirst = true; },
  onPaint: (idx) => { paint(idx, strokeFirst); strokeFirst = false; },
  onStrokeEnd: () => refresh(),
});

function onTap(idx) {
  if (scene.showQR) return toggleQR();
  const p = idx >= 0 ? raw[idx] : null;
  if (p && p.card != null) return openNote(st.cards[p.card]?.[1]);
  if (asViewer() || ui.tool === 'rotate') toggleQR();
}

function refreshTree() {
  raw = buildRaw(st, pal);
  tree = normalize(raw);
  scene.setTree(tree);
  scene.rebuild();
}

function refresh() {
  pal = PALETTES[st.pal];
  const root = document.documentElement.style;
  root.setProperty('--bg', pal.bg);
  root.setProperty('--bg2', pal.bg2);
  root.setProperty('--ui', pal.ui);
  document.querySelector('meta[name=theme-color]').content = pal.bg;
  scene.setSnowColor(pal.snow);
  scene.setBackground(pal.bg, pal.bg2);
  scene.setWireColor(pal.star);
  scene.setBrush(pal.ui);
  scene.setQRColor(contrastMapper(pal.bg, 7));

  currentQR = makeQR(shareUrl(st));
  scene.setQR(qrPoints(currentQR));
  refreshTree();
  saveDraft();
  if (!viewing) syncUI();
  syncLetter();
  updateHint();
}

function toggleQR() {
  const on = scene.toggle();
  if (on) track('qr');
  music.sfx(on ? 'toQR' : 'toTree');
  $('qrBtn').textContent = on ? '트리로 돌아가기' : 'QR로 보기';
  $('cardQR').textContent = on ? '트리 보기' : 'QR 보기';
  $('stage').classList.toggle('qr', on);
  // 꾸미는 화면의 QR 보기: QR 아래에 내 편지를 미리 보여줌 (받는 사람 화면은 카드가 이미 있음)
  const showLetter = on && !asViewer();
  $('letter').hidden = !showLetter;
  if (!asViewer()) scene.setLift(showLetter ? 0.17 : 0);
  syncLetter();
  updateHint();
}

function syncLetter() {
  $('letterTo').textContent = st.to ? `To. ${st.to}` : 'Dear.';
  $('letterMsg').textContent = st.msg || '메시지를 쓰면 여기에 편지로 보여요';
  $('letterMsg').classList.toggle('empty', !st.msg);
  $('letterFrom').textContent = st.from ? `From. ${st.from}` : '';
}

function updateHint() {
  const h = $('hint');
  if (scene.showQR) h.textContent = '트리가 그대로 QR이 됐어요 · 스캔하면 이 트리가 열려요';
  else if (asViewer() || ui.tool === 'rotate')
    h.textContent = st.cards.length ? '봉투를 누르면 메시지가 열려요 · 트리를 탭하면 QR' : '트리를 탭하면 QR로 변해요';
  else if (ui.tool === 'erase') h.textContent = '떼고 싶은 장식을 눌러요';
  else h.textContent = ui.kind === CARD_KIND ? '카드에 쓸 말을 적고 트리를 눌러 붙여요' : '트리를 눌러 장식을 붙여요';
}

function openNote(text) {
  $('noteText').textContent = text || '(빈 카드)';
  $('notePop').hidden = false;
  music.sfx('note');
}
$('noteClose').addEventListener('click', () => ($('notePop').hidden = true));
$('notePop').addEventListener('click', (e) => { if (e.target === $('notePop')) $('notePop').hidden = true; });

// ---------- 장식 붙이기 ----------
function pushHistory() {
  history.push(JSON.stringify([st.decos, st.cards]));
  if (history.length > 60) history.shift();
}

// 드래그 중엔 이미 붙은 장식과 너무 가까우면 건너뜀
function tooClose(p) {
  return [...st.decos, ...st.cards].some(([i]) => {
    const q = raw[i];
    return q && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 5;
  });
}

function paint(idx, first) {
  const p = raw[idx];
  if (!p) return;
  if (ui.tool === 'erase') {
    if (p.deco != null) st.decos.splice(p.deco, 1);
    else if (p.card != null) st.cards.splice(p.card, 1);
    else return;
    music.sfx('erase');
    return refreshTree(), syncCount();
  }
  // 이미 붙은 장식을 누르면 → 지금 고른 것으로 바꿈
  if (p.deco != null || p.card != null) {
    if (!first) return;
    if (ui.kind === CARD_KIND) {
      if (p.card != null && cardText()) st.cards[p.card][1] = cardText();
      else return;
    } else if (p.deco != null) st.decos[p.deco][1] = ui.kind;
    else return;
    refreshTree();
    return celebrate(idx);
  }
  if (!anchorable(p) || (!first && tooClose(p))) return;
  if (ui.kind === CARD_KIND) {
    if (!first) return;
    if (!cardText()) { toast('카드에 쓸 말을 먼저 적어주세요'); $('cardText').focus(); return; }
    if (st.cards.length >= MAX_CARDS) return toast(`메시지 카드는 ${MAX_CARDS}장까지 붙일 수 있어요`);
    st.cards.push([idx, cardText()]);
    $('cardText').value = '';
  } else {
    if (st.decos.length >= MAX_DECOS) return toast(`장식은 ${MAX_DECOS}개까지 붙일 수 있어요`);
    st.decos.push([idx, ui.kind]);
  }
  refreshTree();
  syncCount();
  celebrate(idx);
}
// 장식을 붙인 자리에서 반짝이 가루 + 딸랑 소리
function celebrate(idx) {
  scene.burstAt(idx, [pal.star, pal.ui, '#ffffff']);
  music.sfx('place');
}
const cardText = () => $('cardText').value.trim();

// ---------- editor UI ----------
function buildPanel() {
  for (const key of PAL_KEYS) {
    const p = PALETTES[key];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw';
    b.dataset.pal = key;
    const icon = document.createElement('i');
    ['', p.star, '', p.leaves[1], p.orn[0], p.leaves[2], p.leaves[0], p.leaves[1], p.orn[1]].forEach((c) => {
      const d = document.createElement('b'); d.style.background = c || 'transparent'; icon.append(d);
    });
    b.append(icon, p.name);
    b.addEventListener('click', () => { st.pal = key; refresh(); });
    $('swatches').append(b);
  }
  renderOrnGrid();
}

function renderOrnGrid() {
  const grid = $('ornGrid');
  grid.innerHTML = '';
  const kinds = [...ORNAMENTS.map((o, i) => [i, o.name]), [CARD_KIND, CARD.name]];
  for (const [kind, name] of kinds) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'orn' + (kind === CARD_KIND ? ' card-tile' : '');
    b.dataset.kind = kind;
    b.title = name;
    b.append(ornamentIcon(kind, pal ?? PALETTES[st.pal], 4), Object.assign(document.createElement('span'), { textContent: name }));
    b.addEventListener('click', () => {
      ui.kind = kind;
      if (ui.tool !== 'deco') { ui.tool = 'deco'; scene.setTool('deco'); }
      if (scene.showQR) toggleQR();
      syncUI();
      if (kind === CARD_KIND) $('cardText').focus();
    });
    grid.append(b);
  }
  grid._pal = st.pal;
}

function syncCount() {
  $('decoCount').textContent = `장식 ${st.decos.length}/${MAX_DECOS} · 카드 ${st.cards.length}/${MAX_CARDS}`;
  $('undo').disabled = history.length === 0;
}

function syncUI() {
  if ($('ornGrid')._pal !== st.pal) renderOrnGrid(); // 테마 색이 들어간 아이콘 갱신
  document.querySelectorAll('.seg').forEach((seg) => {
    const key = seg.dataset.key;
    const val = String(key in ui ? ui[key] : st[key]);
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === val));
  });
  document.querySelectorAll('.sw').forEach((b) => b.classList.toggle('on', b.dataset.pal === st.pal));
  document.querySelectorAll('.orn').forEach((b) => b.classList.toggle('on', ui.tool === 'deco' && Number(b.dataset.kind) === ui.kind));
  $('cardOpts').hidden = !(ui.tool === 'deco' && ui.kind === CARD_KIND);
  $('lights').checked = st.lights;
  syncCount();
  const n = currentQR?.n ?? 0;
  $('qrInfo').textContent = `QR ${n}×${n}` + (n > 69 ? ' · 장식·메시지가 많을수록 QR이 촘촘해져요' : '');
  updateHint();
}

function bindEditor() {
  buildPanel();
  document.querySelectorAll('.seg').forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const key = seg.dataset.key;
      if (key === 'tool') { ui.tool = b.dataset.v; scene.setTool(ui.tool); if (scene.showQR) toggleQR(); syncUI(); return; }
      st[key] = b.dataset.v;
      refresh();
    });
  });
  $('lights').addEventListener('change', (e) => { st.lights = e.target.checked; refresh(); });
  $('undo').addEventListener('click', () => {
    if (!history.length) return;
    [st.decos, st.cards] = JSON.parse(history.pop());
    refresh();
  });
  $('autoDeco').addEventListener('click', () => {
    const room = MAX_DECOS - st.decos.length;
    if (room <= 0) return toast(`장식은 ${MAX_DECOS}개까지예요`);
    pushHistory();
    st.decos.push(...autoDecorate(raw, newSeed(), Math.min(10, room), [...st.decos, ...st.cards].map((d) => d[0])));
    refresh();
  });
  $('clearDecos').addEventListener('click', () => { pushHistory(); st.decos = []; st.cards = []; refresh(); });

  let timer;
  for (const id of ['to', 'msg', 'from']) {
    const el = $(id);
    el.value = st[id];
    el.addEventListener('input', () => {
      st[id] = el.value;
      clearTimeout(timer);
      timer = setTimeout(refresh, 300);
    });
  }

  $('qrBtn').addEventListener('click', toggleQR);
  $('save').addEventListener('click', async () => {
    const blob = await exportCard({ qr: currentQR, st, raw, tree: normalize(buildRaw(st, pal)) });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dotree-${st.to || 'xmas'}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('QR 이미지를 저장했어요 · 카톡엔 링크도 같이 보내면 바로 열려요', 3200);
    track('save', { once: false });
  });

  // 링크 공유: 폰에선 공유 창(카톡 등)이 바로 뜨고, 안 되는 곳에선 복사로
  $('shareBtn').addEventListener('click', async () => {
    const url = shareUrl(st);
    const text = `${st.to ? `${st.to}에게 ` : ''}크리스마스 트리 카드가 도착했어요 🎄${st.from ? `\nFrom. ${st.from}` : ''}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '도트리 크리스마스 카드', text, url });
        track('share', { once: false });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // 공유 창을 그냥 닫음
      }
    }
    if (await copyText(`${text}\n${url}`)) {
      toast('공유 문구와 링크를 복사했어요 · 카톡에 붙여넣기 하세요', 3000);
      track('copy', { once: false });
    }
  });
  $('copyBtn').addEventListener('click', async () => {
    if (await copyText(shareUrl(st))) {
      toast('링크를 복사했어요 · 카톡에 붙여넣기 하세요', 2600);
      track('copy', { once: false });
    }
  });
}

// 클립보드 복사 (권한이 없거나 오래된 브라우저면 예전 방식으로)
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) toast('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요', 3000);
    return ok;
  }
}

let toastTimer;
function toast(msg, ms = 1800) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- viewer ----------
function showViewerUI() {
  $('app').classList.add('viewing');
  scene.setLift(0.14); // 아래 메시지 카드에 링이 가리지 않게
  scene.setTool('rotate');
  $('card').hidden = false;
  $('cardTo').textContent = st.to ? `To. ${st.to}` : '메리 크리스마스!';
  $('cardMsg').textContent = st.msg || '트리를 탭해보세요 ✦';
  $('cardFrom').textContent = st.from ? `From. ${st.from}` : '';
}

function setupViewer() {
  showViewerUI();
  $('cardMake').href = location.pathname;
  document.title = st.from ? `${st.from}님의 크리스마스 트리 · 도트리` : '크리스마스 트리 · 도트리';
}
$('cardQR').addEventListener('click', toggleQR);

// ---------- 받는 사람 화면 미리보기 ----------
// 공유 링크를 연 사람이 보게 될 화면을 이 페이지 안에서 그대로 보여줌
function enterPreview() {
  track('preview');
  previewing = true;
  if (scene.showQR) toggleQR();
  $('notePop').hidden = true;
  showViewerUI();
  $('app').classList.add('previewing');
  $('previewBar').hidden = false;
  $('cardMake').textContent = '나도 트리 만들기';
  updateHint();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function exitPreview() {
  previewing = false;
  if (scene.showQR) toggleQR();
  $('notePop').hidden = true;
  $('app').classList.remove('viewing', 'previewing');
  $('previewBar').hidden = true;
  $('card').hidden = true;
  scene.setLift(0);
  scene.setTool(ui.tool);
  updateHint();
}
$('previewBtn')?.addEventListener('click', enterPreview);
$('previewExit').addEventListener('click', exitPreview);
// 미리보기 중 '나도 트리 만들기'는 실제로 이동하지 않음
$('cardMake').addEventListener('click', (e) => {
  if (viewing) track('make');
  if (!previewing) return;
  e.preventDefault();
  toast('받는 사람은 여기서 자기 트리를 만들러 가요');
});

pal = PALETTES[st.pal];
scene.setTool(ui.tool);
if (viewing) setupViewer();
else bindEditor();
track(viewing ? 'view' : 'open');
refresh();

// ---------- 키보드 ← → 로 돌리기 ----------
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  if (e.key === 'ArrowLeft') scene.nudge(-1);
  if (e.key === 'ArrowRight') scene.nudge(1);
});

// ---------- 음악 ----------
// 고른 곡(st.songs)이 공유 링크에 저장되고, 받는 사람 화면에서도 그 곡들이 순서대로 나옴
const music = new Music();
const MUSIC_KEY = 'dotree:music';
const musicBtn = $('musicBtn');
const nextBtn = $('nextBtn');
music.setPlaylist(st.songs);
scene.setBeat(() => music.beatPulse()); // 전구·별이 박자에 맞춰 반짝
nextBtn.addEventListener('click', () => music.next());

function syncMusic() {
  musicBtn.hidden = !st.songs.length;
  nextBtn.hidden = !(music.playing && !music.blocked && st.songs.length > 1);
  musicBtn.setAttribute('aria-pressed', String(music.playing));
  musicBtn.textContent = !music.playing ? '♪ 음악 켜기' : music.blocked ? '♪ 화면을 누르면 음악이 나와요' : `♪ ${music.songName}`;
  document.querySelectorAll('.song').forEach((b) => {
    const i = Number(b.dataset.i);
    const on = st.songs.includes(i);
    b.classList.toggle('on', on);
    b.classList.toggle('now', music.playing && music.songIdx === i);
    b.querySelector('.box').textContent = on ? String(st.songs.indexOf(i) + 1) : '';
    b.querySelector('.play').textContent = music.playing && music.songIdx === i ? '♪ 재생 중' : '';
  });
}
music.onChange = syncMusic;

musicBtn.addEventListener('click', () => {
  if (music.playing && music.blocked) return; // 첫 터치로 소리가 켜지는 중
  const turningOn = !music.playing;
  music.toggle();
  try { localStorage.setItem(MUSIC_KEY, turningOn ? 'on' : 'off'); } catch {}
});

if (!viewing) {
  // 곡 목록: 누르면 선택/해제 (선택한 순서대로 재생), 선택하면 바로 들어볼 수 있음
  SONGS.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'song';
    b.dataset.i = i;
    b.innerHTML = '<span class="box"></span><span class="title"></span><span class="play"></span>';
    b.querySelector('.title').textContent = s.name;
    b.addEventListener('click', () => {
      const at = st.songs.indexOf(i);
      if (at >= 0) st.songs.splice(at, 1);
      else st.songs.push(i);
      music.setPlaylist(st.songs);
      if (at < 0) music.playSong(i); // 새로 고른 곡은 바로 미리듣기
      refresh(); // 링크/QR에 반영
      syncMusic();
    });
    $('songs').append(b);
  });
}

// 들어오면 기본으로 음악이 흐름 (한 번 끈 사람은 제외)
// 브라우저는 첫 터치 전엔 소리를 막음 → 바로 재생을 시도하고, 막혀 있으면 첫 터치·클릭·키 입력 순간 소리가 남
let musicPref = null;
try { musicPref = localStorage.getItem(MUSIC_KEY); } catch {}
if (st.songs.length && musicPref !== 'off') music.start();
const unlockEvents = ['pointerdown', 'touchstart', 'keydown'];
const unlock = () => {
  music.unlock();
  if (music.ctx?.state === 'running') unlockEvents.forEach((ev) => window.removeEventListener(ev, unlock, true));
};
unlockEvents.forEach((ev) => window.addEventListener(ev, unlock, true));
syncMusic();

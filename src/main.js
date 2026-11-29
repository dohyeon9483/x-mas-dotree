import 'galmuri/dist/galmuri.css';
import './style.css';
import { PALETTES, PAL_KEYS } from './palettes.js';
import { ORNAMENTS, CARD, ornamentIcon } from './ornaments.js';
import { buildRaw, normalize, anchorable, autoDecorate, MAX_DECOS, MAX_CARDS } from './tree.js';
import { decodeState, shareUrl, encodeState, makeQR, qrPoints, exportCard } from './share.js';
import { contrastMapper } from './color.js';
import { TreeScene } from './scene.js';
import { track, trackDaily } from './track.js';
import { mountCountdown } from './countdown.js';
import { t, nameOf, applyStatic, onLang, setLang, getLang } from './i18n.js';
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
  const songs = [Math.floor(Math.random() * SONGS.length)]; // 무작위 1곡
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
    if (!(d && PALETTES[d.pal] && Array.isArray(d.decos) && Array.isArray(d.cards))) return null;
    const s = { songs: [0], ...d };
    s.songs = s.songs.slice(0, 1); // 예전 초안은 여러 곡일 수 있음 → 첫 곡만
    return s;
  } catch { return null; }
}
function saveDraft() {
  if (viewing) return;
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(st)); } catch {}
}

// ---------- scene ----------
const scene = new TreeScene($('c'), {
  onTap,
  onStrokeStart: () => { pushHistory(); strokeFirst = true; markHinted(); },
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

  currentQR = makeQR(shareUrl(st) + '&s=q'); // QR로 열면 s=q (사용 현황에서 QR/링크 구분)
  scene.setQR(qrPoints(currentQR));
  refreshTree();
  saveDraft();
  if (!viewing) syncUI();
  syncLetter();
  updateHint();
}

function toggleQR() {
  const on = scene.toggle();
  if (on) { track('qr'); if (!asViewer()) getShortUrl(); }
  music.sfx(on ? 'toQR' : 'toTree');
  syncViewSwitch();
  $('stage').classList.toggle('qr', on);
  // 꾸미는 화면의 QR 보기: QR 아래에 내 편지를 미리 보여줌 (받는 사람 화면은 카드가 이미 있음)
  const showLetter = on && !asViewer();
  $('letter').hidden = !showLetter;
  syncLetter();
  if (on) requestAnimationFrame(fitQR); // 카드가 그려진 뒤 크기를 재서 QR 자리 맞춤
  else requestAnimationFrame(fitTree); // 트리로 돌아오면 다시 빈 공간에 맞춤
  updateHint();
}

// QR 보기: 아래 카드(편지·메시지)와 위쪽 버튼 사이에 QR이 가리지 않고 들어가게
function fitQR() {
  if (!scene.showQR) return;
  const sr = $('stage').getBoundingClientRect();
  const shown = (el) => el && el.offsetParent && !el.hidden;
  // 아래: bottom-ui 안에서 보이는 것 중 가장 위쪽 끝
  let bottomTop = sr.bottom;
  for (const el of document.querySelectorAll('.bottom-ui > *')) {
    if (shown(el) && el.offsetHeight) bottomTop = Math.min(bottomTop, el.getBoundingClientRect().top);
  }
  // 위: 화면 위쪽 절반에 떠 있는 버튼들의 아래 끝
  let topBottom = sr.top;
  for (const el of [$('countdown'), $('langBtn'), $('musicBtn')]) { // 위: 전광판까지 비워둠
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.top < sr.top + sr.height / 2) topBottom = Math.max(topBottom, r.bottom);
  }
  scene.fitQRBetween(sr.bottom - bottomTop + 10, topBottom - sr.top + 8);
}
window.addEventListener('resize', () => { if (scene.showQR) fitQR(); });

// 트리 보기: 위의 전광판, 아래의 버튼·안내·카드가 차지한 자리를 빼고 남은 공간에 트리를 맞춤 (서로 가리지 않게)
function fitTree() {
  if (scene.showQR) return;
  const sr = $('stage').getBoundingClientRect();
  if (!sr.height) return;
  const mid = sr.top + sr.height / 2;
  let top = sr.top, bottom = sr.bottom;
  // 오른쪽 아래 모서리 버튼(.corner)은 옆에 비켜 있으니 자리를 빼지 않음 → 트리가 화면 바닥까지 커짐
  for (const el of [$('countdown'), ...document.querySelectorAll('.bottom-ui > :not(.corner)')]) {
    if (!el || el.hidden || !el.offsetParent || !el.offsetHeight) continue;
    // 올라오는 애니메이션 중이어도 최종 자리로 계산 (움직이는 중에 재면 트리가 두 번 줄어듦)
    const r = el.getBoundingClientRect();
    const tr = getComputedStyle(el).transform;
    const dy = tr && tr !== "none" ? new DOMMatrix(tr).m42 : 0;
    const rTop = r.top - dy, rBottom = r.bottom - dy;
    if (rTop + r.height / 2 < mid) top = Math.max(top, rBottom);
    else bottom = Math.min(bottom, rTop);
  }
  scene.setFrame(top - sr.top + 4, sr.bottom - bottom + 4);
}
// 안내 문구·카드·전광판이 나타나거나 크기가 바뀌면 다시 맞춤
const fitObserver = new ResizeObserver(() => requestAnimationFrame(fitTree));
for (const el of [$('stage'), $('countdown'), document.querySelector('.bottom-ui'), $('card')]) fitObserver.observe(el);

function syncLetter() {
  if (scene.showQR) requestAnimationFrame(fitQR);
  $('letterTo').textContent = st.to ? `To. ${st.to}` : 'Dear.';
  $('letterMsg').textContent = st.msg || t('letter.empty');
  $('letterMsg').classList.toggle('empty', !st.msg);
  $('letterFrom').textContent = st.from ? `From. ${st.from}` : '';
}

// 화면 위 안내는 꼭 필요할 때만:
//  - 꾸미는 사람: 처음 장식을 붙여보기 전까지만 한 줄
//  - 받는 사람: 트리에 메시지 봉투가 달려 있을 때만
const HINT_KEY = 'dotree:hinted';
let hinted = false;
try { hinted = !!localStorage.getItem(HINT_KEY); } catch {}
function markHinted() {
  if (hinted) return;
  hinted = true;
  try { localStorage.setItem(HINT_KEY, '1'); } catch {}
}
function updateHint() {
  let text = '';
  if (scene.showQR) text = '';
  else if (asViewer()) text = st.cards.length ? t('hint.envelope') : '';
  $('hint').textContent = text;
}

function openNote(text) {
  $('noteText').textContent = text || t('note.empty');
  $('notePop').hidden = false;
  music.sfx('note');
}
$('noteClose').addEventListener('click', () => ($('notePop').hidden = true));
$('notePop').addEventListener('click', (e) => { if (e.target === $('notePop')) $('notePop').hidden = true; });

// ---------- 장식 붙이기 ----------
function pushHistory() {
  history.push(JSON.stringify([st.decos, st.cards, st.pal, st.topper, st.seed]));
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
    if (!cardText()) { toast(t('toast.cardFirst')); $('cardText').focus(); return; }
    if (st.cards.length >= MAX_CARDS) return toast(t('toast.cardMax', { n: MAX_CARDS }));
    st.cards.push([idx, cardText()]);
    track('deco');
    $('cardText').value = '';
  } else {
    if (st.decos.length >= MAX_DECOS) return toast(t('toast.decoMax', { n: MAX_DECOS }));
    st.decos.push([idx, ui.kind]);
    track('deco');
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
    b.append(icon, Object.assign(document.createElement('span'), { className: 'sw-name', textContent: nameOf('pal', key, p.name) }));
    b.addEventListener('click', () => { st.pal = key; refresh(); });
    $('swatches').append(b);
  }
  renderOrnGrid();
}

function renderOrnGrid() {
  const grid = $('ornGrid');
  grid.innerHTML = '';
  const kinds = [...ORNAMENTS.map((o, i) => [i, nameOf('orn', o.id, o.name)]), [CARD_KIND, nameOf('orn', CARD.id, CARD.name)]];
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
  $('decoCount').textContent = t('decoCount', { d: st.decos.length, dm: MAX_DECOS, c: st.cards.length, cm: MAX_CARDS });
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
  syncCount();
  const n = currentQR?.n ?? 0;
  $('qrInfo').textContent = n > 69 ? t('qrDense') : ''; // 촘촘해졌을 때만 알려줌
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
  $('undo').addEventListener('click', () => {
    if (!history.length) return;
    const [decos, cards, pal0, top0, seed0] = JSON.parse(history.pop());
    Object.assign(st, { decos, cards }, pal0 ? { pal: pal0, topper: top0, seed: seed0 } : {});
    refresh();
  });
  // 맨 위 '자동 꾸미기': 컬러·꼭대기·장식 배치를 전부 새로 무작위로 (메시지 카드·편지·음악은 그대로, 되돌리기 가능)
  $('autoBtn').addEventListener('click', () => {
    pushHistory();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    st.pal = pick(PAL_KEYS.filter((k) => k !== st.pal)); // 매번 다른 컬러
    st.topper = pick(['star', 'star', 'heart']);
    st.seed = newSeed();
    const base = buildRaw({ ...st, decos: [], cards: [] }, PALETTES[st.pal]);
    st.decos = autoDecorate(base, st.seed, 10 + Math.floor(Math.random() * 7), st.cards.map((c) => c[0]));
    if (scene.showQR) toggleQR();
    refresh();
    track('auto', { once: false });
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

  $('save').addEventListener('click', async () => {
    const blob = await exportCard({ qr: currentQR, st, raw, tree: normalize(buildRaw(st, pal)) });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dotree-${st.to || 'xmas'}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t('toast.saved'), 3200);
    track('save', { once: false });
  });

  // 링크 공유: 폰에선 공유 창(카톡 등)이 바로 뜨고, 안 되는 곳에선 복사로
  // 손가락이 닿는 순간 짧은 링크를 만들기 시작 → 누름이 끝날 땐 거의 준비됨
  for (const ev of ['pointerdown', 'focus']) $('shareBtn').addEventListener(ev, () => getShortUrl());
  $('shareBtn').addEventListener('click', async () => {
    const url = await getShortUrl(); // 짧은 링크 (실패하면 긴 링크)
    const text = `${st.to ? t('share.to', { to: st.to }) : ''}${t('share.text')}${st.from ? `\nFrom. ${st.from}` : ''}`;
    // 폰(터치 화면)에서만 공유 창, PC는 공유 창 없이 문구+링크를 바로 복사
    const touch = matchMedia('(pointer: coarse)').matches;
    if (navigator.share && touch) {
      try {
        await navigator.share({ title: t('share.title'), text: `${text}\n${url}` });
        track('share', { once: false });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // 공유 창을 그냥 닫음
      }
    }
    if (await copyText(`${text}\n${url}`)) {
      toast(t('toast.copiedShare'), 3000);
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
    if (!ok) toast(t('toast.copyFail'), 3000);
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
// 음악·언어 버튼 묶음: 받는 사람 화면에선 메시지 카드 안(트리를 가리지 않게), 꾸미는 화면에선 원래 자리
const corner = document.querySelector('.corner');
const cornerHome = { parent: corner.parentNode, next: corner.nextSibling };
function showViewerUI() {
  $('app').classList.add('viewing');
  $('card').prepend(corner); // 카드 안 오른쪽 위: 작은 ♪ · EN 아이콘
  requestAnimationFrame(() => { syncLangBtn(); syncMusic(); }); // 음악 준비가 끝난 뒤 (처음 열 땐 아직 준비 전)
  scene.setTool('rotate');
  // 메시지 카드가 올라오는 애니메이션이 끝난 뒤 자리를 재서, 카드·전광판 사이에 트리를 맞춤
  requestAnimationFrame(fitTree);
  setTimeout(fitTree, 1000);
  $('card').hidden = !$('intro').hidden; // 봉투가 떠 있으면 카드는 연 뒤에
  $('cardTo').textContent = st.to ? `To. ${st.to}` : t('card.merry');
  $('cardTo').classList.toggle('no-to', !st.to); // 받는 사람 없으면 이미 '메리 크리스마스'라 머리글 생략
  $('cardMsg').textContent = st.msg || t('card.tap');
  $('cardFrom').textContent = st.from ? `From. ${st.from}` : '';
}

function setupViewer() {
  showViewerUI();
  const until = Number(new URLSearchParams(location.search).get('x'));
  if (until > Date.now()) {
    const show = () => { $('cardUntil').textContent = t('card.until'); };
    show();
    onLang(show);
  }
  $('cardMake').href = location.pathname;
  document.title = st.from ? t('title.from', { from: st.from }) : t('title.view');
}
// 받는 사람 화면·미리보기: [트리 | QR] 전환 스위치
function syncViewSwitch() {
  // 모서리 QR 버튼: 'QR' ↔ '🎄' (설명은 길게 눌렀을 때·스크린리더용)
  const qrLabel = scene.showQR ? t('qr.back') : t('qr.show');
  $('qrBtn').textContent = scene.showQR ? '🎄' : 'QR';
  $('qrBtn').title = qrLabel;
  $('qrBtn').setAttribute('aria-label', qrLabel);
  document.querySelectorAll('.view-switch button').forEach((b) => {
    const on = (b.dataset.v === 'qr') === scene.showQR;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
$('viewSwitch').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && (b.dataset.v === 'qr') !== scene.showQR) toggleQR();
});
// 꾸미는 화면: 트리 화면 아래 'QR로 보기' ↔ '트리로 돌아가기'
$('qrBtn').addEventListener('click', toggleQR);
syncViewSwitch();

// ---------- 받는 사람 화면 미리보기 ----------
// 공유 링크를 연 사람이 보게 될 화면을 이 페이지 안에서 그대로 보여줌
function enterPreview() {
  track('preview');
  getShortUrl();
  previewing = true;
  $('notePop').hidden = true;
  showViewerUI();
  startIntro(); // 받는 사람처럼 봉투부터
  $('app').classList.add('previewing');
  $('previewBar').hidden = false;
  $('cardMake').textContent = t('card.make');
  updateHint();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function exitPreview() {
  previewing = false;
  closeIntro();
  cornerHome.parent.insertBefore(corner, cornerHome.next); // 버튼 묶음을 원래 자리로
  requestAnimationFrame(() => { syncLangBtn(); syncMusic(); });
  if (scene.showQR) toggleQR();
  $('notePop').hidden = true;
  $('app').classList.remove('viewing', 'previewing');
  $('previewBar').hidden = true;
  $('card').hidden = true;
  requestAnimationFrame(fitTree);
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
  toast(t('toast.previewMake'));
});

// ---------- 카드 열기 (받는 사람 첫 화면) ----------
// 봉투가 먼저 보이고, 뒤에는 QR이 기다림. 누르면(이 터치로 브라우저가 소리를 허락) 음악이 시작되고
// QR이 흩어지며 트리로 변한 뒤 메시지 카드가 올라옴
let introTimers = [];
function startIntro() {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  const el = $("intro");
  const fill = () => {
    $("introTo").textContent = st.to ? t("intro.to", { to: st.to }) : t("intro.arrived");
    $("introFrom").textContent = st.from ? `From. ${st.from}` : "";
  };
  fill();
  if (!el.dataset.lang) { el.dataset.lang = "1"; onLang(fill); }
  el.classList.remove("opening");
  el.hidden = false;
  $("card").hidden = true;
  el.focus({ preventScroll: true }); // 키보드 Enter/Space로도 열림
  scene.snapToQR();
  $("stage").classList.add("qr");
  syncViewSwitch();
  requestAnimationFrame(fitQR);
  updateHint();
}
function openIntro() {
  const el = $("intro");
  if (el.hidden || el.classList.contains("opening")) return;
  el.classList.add("opening");
  music.unlock();
  if (st.songs.length && !music.playing) music.start();
  syncMusic();
  introTimers.push(
    setTimeout(() => { el.hidden = true; syncMusic(); }, 700),
    setTimeout(() => { if (scene.showQR) toggleQR(); }, 500),
    // QR → 트리 변신(약 1.6초)이 끝날 즈음 메시지 카드
    // 트리로 거의 다 모였을 때 카드가 천천히 올라오고, 트리는 남은 자리에 맞춰 부드럽게 작아짐
    setTimeout(() => {
      if (!el.hidden || scene.showQR) return;
      $("card").classList.add("card-in");
      $("card").hidden = false;
      requestAnimationFrame(fitTree);
      introTimers.push(setTimeout(fitTree, 1000)); // 올라오는 애니메이션이 끝난 실제 자리로 한 번 더
    }, 1800),
  );
}
function closeIntro() {
  introTimers.forEach(clearTimeout);
  introTimers = [];
  $("intro").hidden = true;
}
$("intro").addEventListener("click", openIntro);

pal = PALETTES[st.pal];
scene.setTool(ui.tool);
if (viewing) setupViewer();
else bindEditor();
track(viewing ? 'view' : 'open');
trackDaily(viewing ? 'view' : 'open');
if (viewing) {
  const src = new URLSearchParams(location.search).get('s');
  if (src === 'q') track('vqr');
  else if (src === 'l') track('vlink');
}
mountCountdown($('countdown'));
refresh();
if (viewing) startIntro();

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
music.setPlaylist(st.songs);
scene.setBeat(() => music.beatPulse()); // 전구·별이 박자에 맞춰 반짝

function syncMusic() {
  musicBtn.hidden = !st.songs.length;
  musicBtn.setAttribute('aria-pressed', String(music.playing));
  // 모서리 음악 버튼은 ♪ 하나만 보이고, 켜짐 여부는 색으로 (곡 이름은 설명으로)
  const musicLabel = !music.playing ? t('music.on') : music.blocked ? t('music.tap') : `♪ ${nameOf('song', SONGS[music.songIdx]?.id, music.songName)}`;
  musicBtn.textContent = '♪'; // 켜고 끄는 음표 (곡 이름은 설명으로)
  musicBtn.title = musicLabel;
  musicBtn.setAttribute('aria-label', musicLabel);
  document.querySelectorAll('.song').forEach((b) => {
    const i = Number(b.dataset.i);
    const on = st.songs.includes(i);
    b.classList.toggle('on', on);
    b.classList.toggle('now', music.playing && music.songIdx === i);
    b.querySelector('.box').textContent = on ? '✓' : '';
    b.querySelector('.play').textContent = music.playing && music.songIdx === i ? t('music.playing') : '';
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
    b.querySelector('.title').textContent = nameOf('song', s.id, s.name);
    b.addEventListener('click', () => {
      const picked = st.songs[0] === i;
      st.songs = picked ? [] : [i]; // 곡은 하나만 (고른 곡을 다시 누르면 음악 없음)
      music.setPlaylist(st.songs);
      if (!picked) music.playSong(i); // 새로 고른 곡은 바로 들어보기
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
if (st.songs.length && (viewing || musicPref !== 'off')) music.start(); // 받는 사람 화면은 항상 음악과 함께
const unlockEvents = ['pointerdown', 'touchstart', 'keydown'];
const unlock = () => {
  music.unlock();
  if (music.ctx?.state === 'running') unlockEvents.forEach((ev) => window.removeEventListener(ev, unlock, true));
};
unlockEvents.forEach((ev) => window.addEventListener(ev, unlock, true));
syncMusic();

// ---------- 폰: 글자를 입력하는 동안엔 트리 고정을 풀어 줌 ----------
// 트리가 화면 위에 붙어 있으면 키보드가 올라왔을 때 입력칸이 트리와 키보드 사이에 가려짐
$('panel').addEventListener('focusin', (e) => {
  if (!e.target.matches('input:not([type=checkbox]), textarea')) return;
  $('app').classList.add('typing');
  setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
});
$('panel').addEventListener('focusout', () => $('app').classList.remove('typing'));

// ---------- 언어 (한국어 / English) ----------
// 언어 버튼 글자: 꾸미는 화면은 짧게(EN/한), 받는 사람 화면은 길게(English/한국어)
function syncLangBtn() {
  $('langBtn').textContent = getLang() === 'ko' ? 'EN' : '한';
}
// 왼쪽 아래 버튼으로 전환. 새로고침 없이 문구·이름만 다시 그림 (꾸민 트리·음악은 그대로)
function refreshLang() {
  syncLangBtn();
  $('langBtn').title = t('lang.toggle');
  $('langBtn').setAttribute('aria-label', t('lang.aria'));
  if (!viewing) {
    document.title = t('meta.title');
    document.querySelectorAll('.sw').forEach((b) => { b.querySelector('.sw-name').textContent = nameOf('pal', b.dataset.pal, PALETTES[b.dataset.pal].name); });
    renderOrnGrid();
    document.querySelectorAll('.song').forEach((b) => { const s = SONGS[+b.dataset.i]; b.querySelector('.title').textContent = nameOf('song', s.id, s.name); });
    syncUI();
  }
  if (viewing || previewing) showViewerUI();
  if (viewing) document.title = st.from ? t('title.from', { from: st.from }) : t('title.view');
  if (previewing) $('cardMake').textContent = t('card.make');
  syncViewSwitch();
  syncLetter();
  syncMusic();
  updateHint();
}
$('langBtn').addEventListener('click', () => setLang(getLang() === 'ko' ? 'en' : 'ko'));
onLang(refreshLang);
applyStatic();
refreshLang();

// ---------- 짧은 링크 (안내는 크리스마스까지, 서버엔 12월 26일까지 보관) ----------
// 같은 내용이면 서버가 같은 주소를 줌 → 내용별로 한 번만 요청해 기억해 둠
const shortCache = new Map();
function getShortUrl() {
  const q = encodeState(st);
  if (!shortCache.has(q)) {
    const long = shareUrl(st) + '&s=l'; // 실패하면 예전처럼 긴 링크
    const p = (async () => {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        const r = await fetch('/api/short', { method: 'POST', body: q, headers: { 'Content-Type': 'text/plain' }, signal: ctrl.signal });
        clearTimeout(timer);
        if (r.ok) {
          const { id } = await r.json();
          if (/^[A-Za-z0-9]{7}$/.test(id)) return `${location.origin}/c/${id}`;
        }
      } catch {}
      shortCache.delete(q); // 실패는 기억하지 않음 → 다음에 다시 시도
      return long;
    })();
    shortCache.set(q, p);
  }
  return shortCache.get(q);
}

// 기간(12월 26일)이 지난 짧은 링크로 들어온 경우: 안내하고 주소창 정리
if (new URLSearchParams(location.search).has('expired')) {
  window.history.replaceState(null, '', location.pathname); // (history는 되돌리기 목록 변수라 window. 필수)
  setTimeout(() => openNote(t('expired')), 600);
}

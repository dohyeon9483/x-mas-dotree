import 'galmuri/dist/galmuri.css';
import './stats.css';

// /stats.json: { updated: ISO 문자열, days: { 'YYYY-MM-DD': { open, view, qr, save, preview, make } } }
const METRICS = [
  ['open', '트리 만들러 옴', '꾸미는 화면을 연 횟수'],
  ['view', '받은 트리 열어봄', '공유 링크·QR로 연 횟수'],
  ['share', '링크로 공유', '공유 창으로 링크를 보낸 횟수'],
  ['copy', '링크 복사', '링크를 복사한 횟수'],
  ['save', 'QR 이미지 저장', '공유용 QR을 저장한 횟수'],
  ['make', '받고 나서 만들러 감', "받은 사람이 '나도 만들기'를 누른 횟수"],
  ['qr', 'QR로 바꿔 봄', '트리를 QR로 바꿔 본 횟수'],
  ['preview', '미리보기', '받는 사람 미리보기를 누른 횟수'],
];
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n || 0).toLocaleString('ko-KR');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function todayKST() {
  return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
}

function render({ updated, days }) {
  const keys = Object.keys(days).sort();
  const total = {}, today = days[todayKST()] || {};
  for (const k of keys) for (const [m] of METRICS) total[m] = (total[m] || 0) + (days[k][m] || 0);

  $('updated').textContent = updated
    ? `마지막 집계 ${new Date(updated).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} · 10분마다 갱신`
    : '아직 집계 전이에요';

  // 요약 카드: 누적 + 오늘
  const tiles = $('tiles');
  tiles.innerHTML = '';
  for (const [m, label, desc] of METRICS) {
    const t = el('div', 'tile' + (m === 'open' || m === 'view' ? ' big' : ''));
    t.append(el('div', 'label', label), el('div', 'num', fmt(total[m])), el('div', 'today', `오늘 ${fmt(today[m])}`));
    t.title = desc;
    tiles.append(t);
  }
  const conv = total.view ? Math.round((100 * (total.make || 0)) / total.view) : 0;
  const c = el('div', 'tile accent');
  c.append(el('div', 'label', '받은 사람 중 만들러 간 비율'), el('div', 'num', `${conv}%`), el('div', 'today', '나도 만들기 ÷ 받은 트리 열어봄'));
  tiles.append(c);

  // 날짜별 막대 (최근 30일)
  const chart = $('chart');
  chart.innerHTML = '';
  const last = [];
  for (let i = 29; i >= 0; i--) last.push(new Date(Date.now() + 9 * 3600e3 - i * 86400e3).toISOString().slice(0, 10));
  const max = Math.max(1, ...last.map((d) => Math.max(days[d]?.open || 0, days[d]?.view || 0)));
  for (const d of last) {
    const col = el('div', 'col');
    col.title = `${d}\n트리 만들러 옴 ${fmt(days[d]?.open)} · 받은 트리 열어봄 ${fmt(days[d]?.view)}`;
    const bars = el('div', 'bars');
    for (const m of ['open', 'view']) {
      const b = el('div', `bar ${m}`);
      b.style.height = `${((days[d]?.[m] || 0) / max) * 100}%`;
      bars.append(b);
    }
    col.append(bars, el('div', 'day', d.slice(8) === '01' || d === last[0] || d === last[29] ? d.slice(5).replace('-', '/') : d.slice(8)));
    chart.append(col);
  }

  // 표 (최근 날짜가 위)
  const table = $('table');
  table.innerHTML = '';
  const head = el('tr');
  head.append(el('th', '', '날짜'), ...METRICS.map(([, label]) => el('th', '', label)));
  table.append(head);
  if (!keys.length) {
    const tr = el('tr');
    const td = el('td', 'empty', '아직 기록이 없어요. 누군가 사이트를 열면 10분 안에 여기에 보여요.');
    td.colSpan = METRICS.length + 1;
    tr.append(td);
    table.append(tr);
  }
  for (const d of [...keys].reverse()) {
    const tr = el('tr');
    tr.append(el('td', 'date', d));
    for (const [m] of METRICS) tr.append(el('td', days[d][m] ? '' : 'zero', fmt(days[d][m])));
    table.append(tr);
  }
}

fetch('/stats.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : { days: {} }))
  .catch(() => ({ days: {} }))
  .then(render);

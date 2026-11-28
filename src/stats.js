import 'galmuri/dist/galmuri.css';
import './stats.css';

// /stats.json: { updated: ISO 문자열, days: { 'YYYY-MM-DD': { 이벤트: 횟수 } } }
// 이벤트 설명은 src/track.js 참고
const TABLE = [
  ['uopen', '만들러 온 기기'],
  ['uview', '받은 트리 연 기기'],
  ['open', '만들기 화면 열림'],
  ['deco', '장식 붙임'],
  ['auto', '자동 꾸미기'],
  ['share', '링크 공유'],
  ['save', 'QR 저장'],
  ['view', '받은 트리 열림'],
  ['vqr', 'QR로 염'],
  ['vlink', '링크로 염'],
  ['make', '받고 만들러 감'],
  ['qr', 'QR로 바꿔 봄'],
  ['preview', '미리보기'],
];
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n || 0).toLocaleString('ko-KR');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
const kstDay = (offset = 0) => new Date(Date.now() + 9 * 3600e3 - offset * 86400e3).toISOString().slice(0, 10);

let data = { days: {} };
let period = 'all';
try { period = localStorage.getItem('dotree:statsPeriod') || 'all'; } catch {}

// 기간 안의 합계
function sum(p) {
  const from = p === 'all' ? '0000' : kstDay(Number(p) - 1);
  const t = {};
  for (const [d, c] of Object.entries(data.days)) {
    if (d < from) continue;
    for (const [k, v] of Object.entries(c)) t[k] = (t[k] || 0) + v;
  }
  t.shareAll = (t.share || 0) + (t.copy || 0) + (t.save || 0); // 공유·저장 (링크 공유 + 복사 + QR 저장)
  return t;
}

function render() {
  document.querySelectorAll('#period button').forEach((b) => b.classList.toggle('on', b.dataset.p === period));
  const t = sum(period);
  const label = { all: '전체', 7: '최근 7일', 1: '오늘' }[period];

  // 요약 카드
  const tiles = $('tiles');
  tiles.innerHTML = '';
  const tile = (cls, title, num, note) => {
    const e = el('div', `tile ${cls}`);
    e.append(el('div', 'label', title), el('div', 'num', num), el('div', 'today', note));
    tiles.append(e);
  };
  tile('open', '만들러 온 기기', fmt(t.uopen), `${label} · 화면 열림 ${fmt(t.open)}번`);
  tile('view', '받은 트리 연 기기', fmt(t.uview), `${label} · 열림 ${fmt(t.view)}번`);
  tile('', '공유·저장', fmt(t.shareAll), `링크 공유 ${fmt((t.share || 0) + (t.copy || 0))} · QR 저장 ${fmt(t.save)}`);
  tile('accent', '받고 나서 만들러 간 비율', pct(t.make || 0, t.view || 0), `나도 만들기 ${fmt(t.make)} ÷ 받은 트리 열림 ${fmt(t.view)}`);

  // 흐름 깔때기
  const steps = [
    ['만들러 온 기기', t.uopen, '기기'],
    ['장식을 붙임', t.deco, '번'],
    ['공유하거나 QR 저장', t.shareAll, '번'],
    ['받은 사람이 열어봄', t.view, '번'],
    ['받은 사람이 또 만들러 감', t.make, '번'],
  ];
  const max = Math.max(1, ...steps.map((s) => s[1] || 0));
  const funnel = $('funnel');
  funnel.innerHTML = '';
  steps.forEach(([name, n, unit], i) => {
    const row = el('div', 'step');
    const bar = el('div', 'bar-wrap');
    const fill = el('div', `fill s${i}`);
    fill.style.width = `${((n || 0) / max) * 100}%`;
    bar.append(fill);
    const conv = i ? el('div', 'conv', `← ${pct(n || 0, steps[i - 1][1] || 0)}`) : el('div', 'conv', '');
    row.append(el('div', 'name', name), bar, el('div', 'n', `${fmt(n)}${unit}`), conv);
    funnel.append(row);
  });

  // QR vs 링크
  const split = $('split');
  split.innerHTML = '';
  const known = (t.vqr || 0) + (t.vlink || 0);
  const other = Math.max(0, (t.view || 0) - known); // 예전 링크·QR (구분 표시가 붙기 전에 만든 것)
  const bar = el('div', 'split-bar');
  for (const [cls, n] of [['q', t.vqr], ['l', t.vlink], ['o', other]]) {
    if (!n) continue;
    const seg = el('div', `seg ${cls}`);
    seg.style.flexGrow = n;
    bar.append(seg);
  }
  if (!t.view) bar.append(el('div', 'seg empty', '아직 없어요'));
  const legend = el('div', 'split-legend');
  legend.append(
    el('span', 'k q', `QR로 열었음 ${fmt(t.vqr)} (${pct(t.vqr || 0, t.view || 0)})`),
    el('span', 'k l', `링크로 열었음 ${fmt(t.vlink)} (${pct(t.vlink || 0, t.view || 0)})`),
  );
  if (other) legend.append(el('span', 'k o', `구분 전 ${fmt(other)}`));
  split.append(bar, legend);

  // 최근 30일 방문 기기 막대
  const chart = $('chart');
  chart.innerHTML = '';
  const days = Array.from({ length: 30 }, (_, i) => kstDay(29 - i));
  const cmax = Math.max(1, ...days.map((d) => Math.max(data.days[d]?.uopen || 0, data.days[d]?.uview || 0)));
  days.forEach((d, i) => {
    const c = data.days[d] || {};
    const col = el('div', 'col');
    col.title = `${d}\n만들러 온 기기 ${fmt(c.uopen)} · 받은 트리 연 기기 ${fmt(c.uview)}`;
    const bars = el('div', 'bars');
    for (const m of ['uopen', 'uview']) {
      const b = el('div', `bar ${m === 'uopen' ? 'open' : 'view'}`);
      b.style.height = `${((c[m] || 0) / cmax) * 100}%`;
      bars.append(b);
    }
    col.append(bars, el('div', 'day', i === 0 || i === 29 || d.endsWith('-01') || d.endsWith('-25') ? d.slice(5).replace('-', '/') : d.slice(8)));
    chart.append(col);
  });

  // 날짜별 표 (최근 날짜가 위)
  const table = $('table');
  table.innerHTML = '';
  const head = el('tr');
  head.append(el('th', '', '날짜'), ...TABLE.map(([, l]) => el('th', '', l)));
  table.append(head);
  const keys = Object.keys(data.days).sort().reverse();
  if (!keys.length) {
    const tr = el('tr');
    const td = el('td', 'empty', '아직 기록이 없어요. 누군가 사이트를 열면 10분 안에 여기에 보여요.');
    td.colSpan = TABLE.length + 1;
    tr.append(td);
    table.append(tr);
  }
  for (const d of keys) {
    const tr = el('tr');
    tr.append(el('td', 'date', d));
    for (const [k] of TABLE) tr.append(el('td', data.days[d][k] ? '' : 'zero', fmt(data.days[d][k])));
    table.append(tr);
  }
}

$('period').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  period = b.dataset.p;
  try { localStorage.setItem('dotree:statsPeriod', period); } catch {}
  render();
});

fetch('/stats.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : { days: {} }))
  .catch(() => ({ days: {} }))
  .then((d) => {
    data = d;
    $('updated').textContent = d.updated
      ? `마지막 집계 ${new Date(d.updated).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} · 10분마다 갱신`
      : '아직 집계 전이에요';
    render();
  });

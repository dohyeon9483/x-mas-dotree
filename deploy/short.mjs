// 짧은 링크 서버: 긴 공유 주소(?t=…&d=…)를 /c/Ab3xK9 같은 짧은 주소로
// - 서버 메모리가 아니라 파일로 저장: /var/lib/dotree/links/<id>.json  { q, created }
// - 안내는 '크리스마스까지', 실제로는 한국 시간 12월 26일 밤 12시(=27일 0시)까지 열리고 그 뒤 지움
//   (크리스마스 당일 늦게 열어보는 사람을 위해 하루 여유). 1시간마다 지난 파일을 지움
// - 같은 내용이면 같은 주소
// - 남용 막기: 크기 2KB 제한, 주소 형식 검사, IP(앞자리만 저장 안 함)별 10분에 30번까지
// 외부 라이브러리 없이 Node 기본 모듈만 사용. Caddy가 /api/short, /c/* 만 이쪽으로 넘겨줌.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PORT = Number(process.env.PORT || 3100);
const DIR = process.env.DOTREE_LINKS_DIR || '/var/lib/dotree/links';
// 만든 시각 기준, 다가오는 12월 27일 0시(한국 시간)까지 보관
function deadline(created) {
  const y = new Date(created + 9 * 3600e3).getUTCFullYear();
  const d = Date.UTC(y, 11, 26, 15); // 12/27 00:00 KST = 12/26 15:00 UTC
  return created < d ? d : Date.UTC(y + 1, 11, 26, 15);
}
const MAX_BODY = 2048;
const QUERY_RE = /^t=[A-Za-z0-9_-]{8,1500}(&d=[A-Za-z0-9_-]{1,400})?$/;
const ID_RE = /^[A-Za-z0-9]{7}$/;
mkdirSync(DIR, { recursive: true });

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
// 내용으로 정해지는 7글자 주소 (같은 카드 = 같은 주소)
function idFor(q) {
  const h = createHash('sha256').update(q).digest();
  let id = '';
  for (let i = 0; i < 7; i++) id += B62[h[i] % 62];
  return id;
}

// 아주 단순한 요청 제한 (IP는 메모리에만, 저장 안 함)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 30;
}

function cleanup() {
  const now = Date.now();
  for (const f of readdirSync(DIR)) {
    if (!f.endsWith('.json')) continue;
    try {
      const { created } = JSON.parse(readFileSync(join(DIR, f), 'utf8'));
      if (now >= deadline(created)) unlinkSync(join(DIR, f));
    } catch {
      try { if (now >= deadline(statSync(join(DIR, f)).mtimeMs)) unlinkSync(join(DIR, f)); } catch {}
    }
  }
  for (const [ip, arr] of hits) if (!arr.some((t) => now - t < 10 * 60e3)) hits.delete(ip);
}
cleanup();
setInterval(cleanup, 3600e3);

const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');

  // 짧은 주소 만들기
  if (req.method === 'POST' && url.pathname === '/api/short') {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (limited(ip)) return send(res, 429, JSON.stringify({ error: 'too many' }), { 'Content-Type': 'application/json' });
    let body = '';
    let tooBig = false;
    req.on('data', (c) => { body += c; if (body.length > MAX_BODY) { tooBig = true; req.destroy(); } });
    req.on('end', () => {
      if (tooBig) return;
      const q = body.trim();
      if (!QUERY_RE.test(q)) return send(res, 400, JSON.stringify({ error: 'bad' }), { 'Content-Type': 'application/json' });
      const id = idFor(q);
      const created = Date.now();
      const file = join(DIR, `${id}.json`);
      writeFileSync(file + '.tmp', JSON.stringify({ q, created }));
      renameSync(file + '.tmp', file);
      send(res, 200, JSON.stringify({ id, expires: deadline(created) }), { 'Content-Type': 'application/json' });
    });
    return;
  }

  // 짧은 주소 열기 → 원래 카드로 (x=만료 시각: 받는 사람에게 '○일까지 열 수 있어요' 안내용)
  const m = /^\/c\/([A-Za-z0-9]+)$/.exec(url.pathname);
  if (req.method === 'GET' && m) {
    const id = m[1];
    const file = join(DIR, `${id}.json`);
    if (ID_RE.test(id) && existsSync(file)) {
      try {
        const { q, created } = JSON.parse(readFileSync(file, 'utf8'));
        if (Date.now() < deadline(created)) return send(res, 302, '', { Location: `/?${q}&s=l&x=${deadline(created)}` });
      } catch {}
    }
    return send(res, 302, '', { Location: '/?expired=1' });
  }

  send(res, 404, 'not found');
}).listen(PORT, '127.0.0.1', () => console.log(`dotree short links on 127.0.0.1:${PORT}`));

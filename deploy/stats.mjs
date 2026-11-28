// 서버에서 10분마다 실행 (dotree-stats.timer): Caddy 접속 기록에서 이벤트 횟수만 세어 /var/lib/dotree/stats.json 에 저장
// 접속 기록은 14일 뒤 지워지지만, 날짜별 숫자는 daily.json 에 계속 쌓입니다.
import { readFileSync, writeFileSync, readdirSync, renameSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const LOG_DIR = process.env.DOTREE_LOG_DIR || '/var/log/caddy';
const OUT_DIR = process.env.DOTREE_STATS_DIR || '/var/lib/dotree';
const EVENTS = new Set(['open', 'view', 'uopen', 'uview', 'vqr', 'vlink', 'deco', 'auto', 'qr', 'save', 'share', 'copy', 'preview', 'make']);

const kstDay = (ts) => new Date(ts * 1000 + 9 * 3600e3).toISOString().slice(0, 10);

// 로그 파일들(현재 + 압축된 지난 파일) 읽기
const counted = {};
for (const f of readdirSync(LOG_DIR)) {
  if (!/^dotree.*\.log(\.gz)?$/.test(f)) continue;
  let text;
  try {
    const buf = readFileSync(join(LOG_DIR, f));
    text = (f.endsWith('.gz') ? gunzipSync(buf) : buf).toString('utf8');
  } catch { continue; }
  for (const line of text.split('\n')) {
    if (!line.includes('/e/')) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    const m = /^\/e\/([a-z]+)$/.exec(e.request?.uri || '');
    if (!m || !EVENTS.has(m[1]) || e.status !== 204) continue;
    const day = kstDay(e.ts);
    (counted[day] ||= {})[m[1]] = (counted[day]?.[m[1]] || 0) + 1;
  }
}

// 기존 누적과 합치기: 같은 날은 큰 값을 씀 (로그가 지워진 옛날 날짜는 그대로 유지)
const dailyPath = join(OUT_DIR, 'daily.json');
const days = existsSync(dailyPath) ? JSON.parse(readFileSync(dailyPath, 'utf8')) : {};
for (const [day, c] of Object.entries(counted)) {
  const prev = days[day] || {};
  for (const ev of EVENTS) {
    const v = Math.max(prev[ev] || 0, c[ev] || 0);
    if (v) prev[ev] = v;
  }
  days[day] = prev;
}

const write = (path, data) => { writeFileSync(path + '.tmp', JSON.stringify(data)); renameSync(path + '.tmp', path); };
write(dailyPath, days);
write(join(OUT_DIR, 'stats.json'), { updated: new Date().toISOString(), days });

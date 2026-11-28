// 사용량 세기 — 숫자만 셉니다.
// - 보내는 것: 이벤트 이름 하나뿐 (예: /e/view). 편지·트리 내용·이름은 절대 보내지 않음
// - 쿠키나 기기 식별값은 서버로 보내지 않음.
//   하루 방문자 수는 이 브라우저에 "오늘 이미 셌음" 날짜만 적어 두고, 그날 처음일 때만 u… 이벤트를 한 번 보냄
// - 서버(Caddy)는 204만 돌려주고, 접속 기록에서 이벤트 수를 모아 /stats 에 보여줌
//
// 이벤트
//   open    꾸미는 화면을 열었음            uopen  그날 처음 꾸미는 화면을 연 기기
//   view    받은 트리를 열었음              uview  그날 처음 받은 트리를 연 기기
//   vqr     QR을 찍어서 열었음              vlink  공유 링크를 눌러서 열었음
//   deco    장식을 처음 붙였음 (화면을 열 때마다 한 번)
//   auto    맨 위 자동 꾸미기를 눌렀음 (누를 때마다)
//   qr      트리를 QR로 바꿔 봤음           save   QR 이미지를 저장했음
//   share   링크로 공유하기(공유 창)        copy   링크를 복사했음
//   preview 받는 사람 미리보기              make   받은 사람이 '나도 트리 만들기'를 눌렀음
//
// 내 기기 빼기: 주소 끝에 ?nostat 을 붙여 한 번 열면 이 브라우저는 계속 세지 않음 (?stat 으로 다시 셈)

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const NOSTAT_KEY = 'dotree:nostat';
const SEEN_KEY = 'dotree:seen'; // { open: 'YYYY-MM-DD', view: 'YYYY-MM-DD' } (한국 날짜)
const sent = new Set();

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// ?nostat / ?stat 처리 후 주소창에서는 그 표시를 지움
(() => {
  const q = new URLSearchParams(location.search);
  let changed = false;
  if (q.has('nostat')) { store.set(NOSTAT_KEY, '1'); q.delete('nostat'); changed = true; }
  if (q.has('stat')) { store.del(NOSTAT_KEY); q.delete('stat'); changed = true; }
  if (changed) {
    const s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? `?${s}` : '') + location.hash);
  }
})();

export const excluded = () => store.get(NOSTAT_KEY) === '1';

function send(name) {
  try {
    const url = `/e/${name}`;
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
  } catch {}
}

export function track(name, { once = true } = {}) {
  if (LOCAL || excluded()) return; // 개발 중이거나 내 기기면 세지 않음
  if (once && sent.has(name)) return; // 한 번 연 화면에서 같은 행동은 한 번만
  sent.add(name);
  send(name);
}

// 그날(한국 날짜) 처음이면 u… 이벤트를 한 번 보냄 → 하루 방문 기기 수
export function trackDaily(role) {
  if (LOCAL || excluded()) return;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let seen = {};
  try { seen = JSON.parse(store.get(SEEN_KEY)) || {}; } catch {}
  if (seen[role] === today) return;
  seen[role] = today;
  store.set(SEEN_KEY, JSON.stringify(seen));
  send(`u${role}`);
}

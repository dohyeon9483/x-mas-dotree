// 사용량 세기 — 숫자만 셉니다.
// - 보내는 것: 이벤트 이름 하나뿐 (예: /e/view). 편지·트리 내용·이름은 절대 보내지 않음
// - 쿠키나 기기 식별값도 만들지 않음 → 같은 사람이 여러 번 열면 여러 번으로 셈
// - 서버(Caddy)는 204만 돌려주고, 접속 기록에서 이벤트 수를 모아 /stats 에 보여줌
//
// 이벤트
//   open    꾸미는 화면을 열었음 (새로 만들러 온 사람)
//   view    공유 링크/QR로 받은 트리를 열었음
//   qr      트리를 QR로 바꿔 봤음
//   save    QR 이미지를 저장했음
//   share   링크로 공유하기(공유 창)를 마쳤음
//   copy    링크를 복사했음
//   preview 받는 사람 미리보기를 눌렀음
//   make    받은 사람이 '나도 트리 만들기'를 눌렀음

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const sent = new Set();

export function track(name, { once = true } = {}) {
  if (LOCAL) return; // 개발 중엔 세지 않음
  if (once && sent.has(name)) return; // 한 번 연 화면에서 같은 행동은 한 번만
  sent.add(name);
  const url = `/e/${name}`;
  try {
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
  } catch {}
}

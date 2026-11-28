#!/usr/bin/env bash
# 도트리 배포: QR 검사 → 빌드 → 서버로 파일 복사 (Caddy 설정은 건드리지 않음)
#   npm run deploy
# 처음 한 번의 서버 설정(Caddy 블록, 집계 타이머)은 README의 '서버 처음 설정' 참고
set -euo pipefail

KEY="${DOTREE_KEY:-$HOME/.ssh/LightsailDefaultKey-ap-southeast-2.pem}"
HOST="${DOTREE_HOST:-ubuntu@54.252.151.207}"
SSH=(ssh -i "$KEY" -o ConnectTimeout=15 "$HOST")

cd "$(dirname "$0")/.."
npm run -s check:qr > /dev/null
npm run -s build

echo "→ 서버로 올리는 중…"
tar -czf - -C dist . | "${SSH[@]}" '
  set -e
  rm -rf /tmp/dotree-new && mkdir -p /tmp/dotree-new
  tar -xzf - -C /tmp/dotree-new
  sudo mkdir -p /var/www/dotree
  sudo rsync -a --delete /tmp/dotree-new/ /var/www/dotree/
  rm -rf /tmp/dotree-new
'
# 집계 스크립트도 최신으로
"${SSH[@]}" 'sudo mkdir -p /opt/dotree && sudo tee /opt/dotree/stats.mjs > /dev/null' < deploy/stats.mjs
# 짧은 링크 서버도 최신으로 (켜져 있으면 다시 시작)
"${SSH[@]}" 'sudo tee /opt/dotree/short.mjs > /dev/null && (systemctl is-enabled --quiet dotree-short && sudo systemctl restart dotree-short || true)' < deploy/short.mjs

echo "✓ 배포 완료: https://x-mas-dotree.duckdns.org"

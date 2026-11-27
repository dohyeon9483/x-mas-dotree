# 도트리 (dotree)

도트로 나만의 크리스마스 트리를 꾸미고 → 탭하면 같은 도트들이 QR 코드로 재배열 → 링크/QR 이미지로 공유.

## 실행

```bash
npm install
npm run dev
```

## 배포 (Vercel)

정적 사이트라 서버/DB가 필요 없습니다. 트리 설정과 메시지는 전부 `?t=` 링크 안에 들어 있어요.

```bash
npx vercel
```

## 구조

- `src/tree.js` — 복셀 3D / 픽셀 2D 트리 모양 + 장식 생성 (seed 기반이라 같은 링크 = 같은 트리)
- `src/scene.js` — three.js InstancedMesh. 도트 하나하나가 트리 위치 ↔ QR 위치 사이를 날아다님
- `src/share.js` — 상태 ↔ URL 인코딩, QR 생성, 저장용 카드 PNG
- `src/palettes.js` — 컬러 테마

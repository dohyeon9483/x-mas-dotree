import { defineConfig } from 'vite';

// 페이지 두 개: 트리(index.html) + 사용 현황(stats.html → /stats)
export default defineConfig({
  // 로컬 테스트용: 짧은 링크 서버(node deploy/short.mjs)로 넘김
  preview: { proxy: { '/api/short': 'http://127.0.0.1:3100', '/c/': 'http://127.0.0.1:3100' } },
  build: {
    rollupOptions: {
      input: { main: 'index.html', stats: 'stats.html' },
    },
  },
});

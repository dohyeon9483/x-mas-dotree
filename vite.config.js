import { defineConfig } from 'vite';

// 페이지 두 개: 트리(index.html) + 사용 현황(stats.html → /stats)
export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: 'index.html', stats: 'stats.html' },
    },
  },
});

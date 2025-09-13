import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
  plugins: [sveltekit()],
  define: {
    'process.env': {} // 仅做常量替换；不是注入运行时代码
  },
  resolve: {
    alias: {
      buffer: 'buffer' // 明确走浏览器 ponyfill
    }
  },
  optimizeDeps: {
    include: ['buffer'] // 预打包一下，避免冷启奇怪报错
  }
});

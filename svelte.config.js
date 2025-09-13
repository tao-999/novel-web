// svelte.config.js
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      pages: 'build',
      assets: 'build',
      fallback: 'index.html', // 👈 未预渲染的路由走客户端渲染
      precompress: false
    }),
    prerender: {
      entries: ['*'] // 能静态预渲染的都生成
    }
    // 如果你部署在子路径（比如 /novel-web），加上：
    // paths: { base: process.env.VITE_BASE_PATH || '' }
  }
};

export default config;

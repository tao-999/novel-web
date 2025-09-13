<script lang="ts">
  import '../app.css';
  import ConnectButton from '$lib/components/ConnectButton.svelte';
  import { page } from '$app/stores';
</script>

<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/">📚 Nebula Novel</a>

    <nav class="nav">
      <a href="/#categories">Categories</a>
      <a href="/#trending">Trending</a>
      <a href="/#free">Free</a>
      <!-- ✅ 作者专区入口（导航中） -->
      <a href="/creator" class:active={$page.url.pathname.startsWith('/creator')}>Creator</a>
    </nav>

    <div class="header-actions">
      <!-- ✅ 更显眼的创作入口（和连接按钮并排，可选保留/删除其一） -->
      <a href="/creator" class="create-btn" aria-label="作者专区">✍️ 创作</a>
      <ConnectButton />
    </div>
  </div>
</header>

<main class="container">
  <slot />
</main>

<footer class="site-footer">
  <div class="container">© {new Date().getFullYear()} Nebula Novel — Read. Support. Own.</div>
</footer>

<style>
  /* 只补最小样式，沿用你的全局变量与布局 */
  .header-actions{ display:flex; align-items:center; gap:10px; }

  .nav a.active{
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .create-btn{
    padding:8px 12px;
    border-radius:10px;
    background:var(--brand);
    color:#fff;
    border:1px solid color-mix(in lab, var(--brand) 35%, transparent);
    font-weight:700;
    text-decoration:none;
  }
  .create-btn:hover{ filter:saturate(108%) brightness(1.03); }
</style>

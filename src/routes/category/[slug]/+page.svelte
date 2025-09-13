<script lang="ts">
  import { account } from '$lib/web3/account';
  import type { BookMeta } from '$lib/creator/pipeline';
  import { goto } from '$app/navigation';

  // —— 本地持久化 —— //
  type BooksState = Record<string, BookMeta>;
  const LSK_BOOKS = 'nn:books';

  const load = <T>(k: string, def: T) =>
    typeof localStorage === 'undefined'
      ? def
      : (JSON.parse(localStorage.getItem(k) || 'null') ?? def);
  const save = (k: string, v: unknown) =>
    typeof localStorage === 'undefined'
      ? void 0
      : localStorage.setItem(k, JSON.stringify(v));

  let books: BooksState = load<BooksState>(LSK_BOOKS, {});
  $: addr = $account?.address ?? ''; // 仅作状态展示（不要在本页放连接按钮）

  // —— 新建作品 —— //
  let newBookTitle = '';
  let newBookTags = '';
  function createBook() {
    const title = newBookTitle.trim();
    if (!title) return;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const meta: BookMeta = {
      id,
      title,
      author: addr || '0x',
      tags: newBookTags.split(',').map(s => s.trim()).filter(Boolean),
      createdAt: now,
      updatedAt: now,
      hot: 0,
    };
    books = { ...books, [id]: meta };
    save(LSK_BOOKS, books);
    newBookTitle = ''; newBookTags = '';
  }

  // —— 列表 / 导航 —— //
  const bookList = () =>
    Object.values(books).sort((a, b) =>
      (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt),
    );

  function openBook(b: BookMeta) {
    // 留好后续的作品后台路由（你到时替换即可）
    goto(`/creator/books/${b.id}`);
  }
</script>

<section class="studio-hero">
  <div class="title">
    <h1>Creator Studio</h1>
    <p class="muted">写你想写的，作品统一在此管理与进入后台。</p>
  </div>
  <div class="actions">
    {#if addr}
      <div class="addr">✍️ {addr}</div>
    {:else}
      <div class="addr muted">未连接 · 右上角全局 Connect Wallet 🔌</div>
    {/if}
  </div>
</section>

<!-- 两列：左侧创建，右侧作品墙（占两倍宽度） -->
<div class="grid cols-2-1">
  <!-- 左：新建作品 -->
  <div class="card">
    <div class="card-h">新建作品</div>
    <div class="body vstack">
      <input placeholder="作品标题" bind:value={newBookTitle} />
      <input placeholder="标签（逗号分隔）" bind:value={newBookTags} />
      <button class="btn primary" on:click={createBook}>创建</button>
      <div class="muted">创建后在“我的作品”中管理章节与发布。</div>
    </div>
  </div>

  <!-- 右：已有作品展示（卡片网格） -->
  <div class="card">
    <div class="card-h">我的作品</div>
    <div class="body">
      {#if bookList().length === 0}
        <div class="muted">暂无作品，先在左侧创建一个吧。</div>
      {:else}
        <div class="cards">
          {#each bookList() as b}
            <div class="book-card" role="button" on:click={() => openBook(b)}>
              <div class="cover">{b.title.slice(0,1)}</div>
              <div class="meta">
                <div class="name" title={b.title}>{b.title}</div>
                <div class="muted small">标签：{b.tags?.join('、') || '无'}</div>
                <div class="muted small">更新：{(b.updatedAt ?? b.createdAt).slice(0,10)}</div>
              </div>
              <button class="btn tiny" on:click|stopPropagation={() => openBook(b)}>进入后台</button>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .studio-hero{ display:flex; align-items:end; justify-content:space-between; margin:10px 0 16px; }
  .title h1{ margin:0; font-size:28px; }
  .muted{ color:var(--muted); font-size:13px; }
  .muted.small{ font-size:12px; }
  .addr{
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    background:var(--card);
    border:1px solid color-mix(in lab, var(--text) 12%, transparent);
    padding:6px 10px; border-radius:10px;
  }

  .grid{ display:grid; gap:16px; }
  /* 左 1 份宽，右 2 份宽 */
  .cols-2-1{ grid-template-columns: 360px 1fr; }
  @media (max-width: 960px){ .cols-2-1{ grid-template-columns: 1fr; } }

  .card{ background:var(--card); border:1px solid color-mix(in lab, var(--text) 10%, transparent);
         border-radius:14px; overflow:hidden; }
  .card-h{ padding:12px 14px; border-bottom:1px solid color-mix(in lab, var(--text) 8%, transparent); font-weight:800; }
  .body{ padding:12px; }
  .vstack{ display:grid; gap:10px; }

  input{
    width:100%; padding:10px 12px; border-radius:10px; background:var(--panel);
    border:1px solid color-mix(in lab, var(--text) 12%, transparent); color:var(--text); outline:none;
  }
  input:focus{ box-shadow:0 0 0 6px var(--ring); border-color:var(--brand); }

  .btn{
    padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text);
    border:1px solid color-mix(in lab, var(--text) 12%, transparent); cursor:pointer; font-weight:700;
  }
  .btn.primary{ background:var(--brand); color:#fff; border-color: color-mix(in lab, var(--brand) 35%, transparent); }
  .btn.tiny{ padding:6px 8px; font-size:12px; border-radius:8px; }
  .btn:hover{ filter:saturate(108%) brightness(1.03); }

  /* 作品卡片网格 */
  .cards{ display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:12px; }
  @media (min-width: 1280px){ .cards{ grid-template-columns: repeat(3, minmax(0,1fr)); } }
  .book-card{
    display:grid; grid-template-columns: 60px 1fr auto; align-items:center; gap:10px;
    border:1px solid color-mix(in lab, var(--text) 12%, transparent); border-radius:12px; padding:10px;
    background:var(--panel);
  }
  .cover{
    width:60px; height:60px; border-radius:10px; display:grid; place-items:center; font-weight:900;
    background:linear-gradient(135deg, color-mix(in lab, var(--brand) 30%, transparent), transparent);
    border:1px solid color-mix(in lab, var(--brand) 40%, transparent);
  }
  .meta{ overflow:hidden; }
  .meta .name{ white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
</style>

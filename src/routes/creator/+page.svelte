<script lang="ts">
  import { account } from '$lib/web3/account';
  import { goto } from '$app/navigation';
  import { get } from 'svelte/store';

  import NewBookDialog from '$lib/components/NewBookDialog.svelte';
  import type { NewBookPayload } from '$lib/components/NewBookDialog.svelte';
  import type { BookMeta } from '$lib/creator/pipeline';

  import { estimateNewBookCost, publishNewBook } from '$lib/upload/bookPipeline';

  const CATEGORIES = ['玄幻','修真','科幻','都市','历史','游戏','二次元','悬疑','轻小说'];

  type BooksState = Record<string, BookMeta & { metaCid?: string; metaUrl?: string }>;
  const LSK_BOOKS = 'nn:books';
  const load = <T>(k:string, def:T) =>
    typeof localStorage==='undefined'? def : (JSON.parse(localStorage.getItem(k) || 'null') ?? def);
  const save = (k:string, v:unknown) =>
    typeof localStorage==='undefined'? void 0 : localStorage.setItem(k, JSON.stringify(v));

  let books: BooksState = load<BooksState>(LSK_BOOKS, {});
  $: isConnected = $account?.isConnected ?? false;

  let newOpen = false;
  const openNew = () => (newOpen = true);

  // 弹框用的整本“总价/总字节”估算
  async function estimateForDialog(file?: File) {
    const addr = get(account)?.address || '0x';
    const draft = { id: crypto.randomUUID(), author: addr }; // 仅用于 JSON 体积估算
    const est = await estimateNewBookCost({ coverFile: file, metaDraft: draft as any });
    return { bytes: est.bytesTotal, cost: est.cost, token: est.token, free: Number(est.cost) === 0 };
  }

  // 真正发布：封面+JSON 一起上链
  async function handleCreate(e: CustomEvent<NewBookPayload>) {
    const d = e.detail;
    const addr = get(account)?.address || '0x';
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const res = await publishNewBook({
      coverFile: d.coverFile,
      meta: { id, title: d.title, category: d.category, intro: d.intro, author: addr }
    });

    const meta: BookMeta & { metaCid?: string; metaUrl?: string } = {
      id,
      title: d.title,
      author: addr,
      tags: [],
      createdAt: now,
      updatedAt: now,
      hot: 0,
      cover: res.coverUrl,
      category: d.category,
      intro: d.intro,
      metaCid: res.metaCid,
      metaUrl: res.metaUrl
    };
    books = { ...books, [id]: meta };
    save(LSK_BOOKS, books);
    // goto(`/creator/books/${id}`);
  }

  const bookList = () =>
    Object.values(books).sort((a,b)=>(b.updatedAt??b.createdAt).localeCompare(a.updatedAt??a.createdAt));
  const openBook = (b: BookMeta) => goto(`/creator/books/${b.id}`);
</script>

<section class="studio-hero">
  <div class="title">
    <h1>Creator Studio</h1>
    <p class="muted">作者主页：统一管理你的作品；发布在独立页面处理。</p>
  </div>
  <div class="actions">
    {#if isConnected}<span class="pill ok">🟢 已连接</span>{:else}<span class="pill">⚪ 未连接</span>{/if}
  </div>
</section>

<div class="card">
  <div class="card-h row">
    <div class="left">我的作品</div>
    <div class="right toolbar">
      <button class="btn primary" on:click={openNew}>新建作品</button>
    </div>
  </div>

  <div class="body">
    {#if bookList().length === 0}
      <div class="muted">暂无作品，点击上方「新建作品」开始你的宇宙📚</div>
    {:else}
      <div class="cards">
        {#each bookList() as b}
          <div class="book-card" role="button" on:click={() => openBook(b)}>
            <div class="cover">
              {#if b.cover}<img src={b.cover} alt={b.title}/>
              {:else}<div class="cover-fallback">{b.title.slice(0,1)}</div>{/if}
            </div>
            <div class="meta">
              <div class="name" title={b.title}>{b.title}</div>
              <div class="muted small">
                {b.category ? `分类：${b.category} · ` : ''}更新：{(b.updatedAt ?? b.createdAt).slice(0,10)}
              </div>
              {#if b.intro}<div class="intro">{b.intro}</div>{/if}
            </div>
            <button class="btn tiny" on:click|stopPropagation={() => openBook(b)}>进入后台</button>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<NewBookDialog
  bind:open={newOpen}
  categories={CATEGORIES}
  estimateCost={estimateForDialog}
  on:create={handleCreate}
  create={async ({ title, category, intro, coverFile }) => {
    // 这里执行真正的 publishNewBook，上链成功 resolve，失败 throw
    const addr = $account?.address || '0x';
    const id = crypto.randomUUID();
    const res = await publishNewBook({ coverFile, meta: { id, title, category, intro, author: addr } });
    // ...保存到本地 / 状态
  }}
/>

<style>
  .studio-hero{ display:flex; align-items:end; justify-content:space-between; margin:10px 0 16px; }
  .title h1{ margin:0; font-size:28px; }
  .muted{ color:var(--muted); font-size:13px; }
  .muted.small{ font-size:12px; }
  .pill{ padding:6px 10px; border-radius:999px; background:var(--card);
    border:1px solid color-mix(in lab,var(--text) 12%, transparent); }
  .pill.ok{ border-color: color-mix(in lab,#22c55e 50%, transparent); }

  .card{ background:var(--card); border:1px solid color-mix(in lab,var(--text) 10%,transparent);
         border-radius:14px; overflow:hidden; }
  .card-h{ padding:12px 14px; border-bottom:1px solid color-mix(in lab,var(--text) 8%,transparent); font-weight:800; }
  .card-h.row{ display:flex; align-items:center; justify-content:space-between; gap:12px; }
  .toolbar{ display:flex; gap:10px; align-items:center; }

  .body{ padding:12px; }
  .btn{ padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text);
        border:1px solid color-mix(in lab,var(--text) 12%,transparent); cursor:pointer; font-weight:700; }
  .btn.primary{ background:var(--brand); color:#fff; border-color: color-mix(in lab,var(--brand) 35%, transparent); }
  .btn.tiny{ padding:6px 8px; font-size:12px; border-radius:8px; }
  .btn:hover{ filter:saturate(108%) brightness(1.03); }

  .cards{ display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:12px; }
  @media (min-width:1280px){ .cards{ grid-template-columns: repeat(3, minmax(0,1fr)); } }
  .book-card{
    display:grid; grid-template-columns: 70px 1fr auto; align-items:center; gap:10px;
    border:1px solid color-mix(in lab,var(--text) 12%,transparent); border-radius:12px; padding:10px; background:var(--panel);
  }
  .cover{ width:70px; height:70px; border-radius:10px; overflow:hidden; display:grid; place-items:center; }
  .cover img{ width:100%; height:100%; object-fit:cover; }
  .cover-fallback{
    width:100%; height:100%; display:grid; place-items:center; font-weight:900;
    background:linear-gradient(135deg, color-mix(in lab,var(--brand) 30%, transparent), transparent);
    border:1px solid color-mix(in lab,var(--brand) 40%, transparent); border-radius:10px;
  }
  .meta{ overflow:hidden; }
  .meta .name{ white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .intro{ margin-top:4px; font-size:12px; color:var(--muted); height:32px; overflow:hidden; }
</style>

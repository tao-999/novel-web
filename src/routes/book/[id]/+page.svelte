<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { readable } from 'svelte/store';
  import {
    BehaviorSubject,
    catchError,
    map,
    of,
    shareReplay,
    startWith,
    switchMap,
    type Observable
  } from 'rxjs';

  // ✅ 仅保留前端“数据源”API（不再安装任何 fetch 拦截）
  import { getBook$, type Book } from '$lib/api/book';

  // ---------- 路由参数 ----------
  export let params: { id: string };
  const id$ = new BehaviorSubject<string>(params.id);
  afterNavigate((nav) => {
    const nid = (nav.to as unknown as { params?: { id?: string } })?.params?.id;
    if (nid && nid !== id$.value) id$.next(nid);
  });

  // ---------- 类型 ----------
  type StateLoaded  = { status: 'loaded'; data: Book };
  type StateLoading = { status: 'loading' };
  type StateError   = { status: 'error'; error: string };
  type State = StateLoaded | StateLoading | StateError;

  // ---------- 数据流 ----------
  const state$ = id$.pipe(
    switchMap((id): Observable<State> =>
      getBook$(id).pipe(
        map((data): State => ({ status: 'loaded', data })),
        startWith<State>({ status: 'loading' }),
        catchError((err): Observable<State> =>
          of({ status: 'error', error: String(err?.message ?? err) })
        )
      )
    ),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  const state = readable<State>({ status: 'loading' }, (set) => {
    const sub = state$.subscribe(set);
    return () => sub.unsubscribe();
  });

  // ---------- UI 工具 ----------
  const fmtWords = (n?: number) => !n ? '' : n >= 10000 ? (n/10000).toFixed(1) + '万字' : `${n}字`;
  function fmtDate(iso?: string){
    if(!iso) return '';
    const d = new Date(iso);
    const m = String(d.getMonth()+1).padStart(2,'0');
    const day = String(d.getDate()).padStart(2,'0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
</script>

<!-- 下面模板和样式保持你之前的极简风，原样可用 -->
<div class="container">
  {#if $state.status === 'loading'}
    <div class="skeleton">
      <div class="sk-cover"></div>
      <div class="sk-lines">
        <div class="sk-line w60"></div>
        <div class="sk-line w40"></div>
        <div class="sk-line w90"></div>
      </div>
    </div>

  {:else if $state.status === 'error'}
    <div class="error">加载失败：{$state.error}</div>

  {:else}
    {@const book = $state.data}
    {#key book.id}
      <section class="book-hero">
        <div class="cover">
          <div class="ph"><span class="ini">{book.title[0] ?? '书'}</span></div>
        </div>
        <div class="info">
          <h1 class="title">{book.title}</h1>
          <div class="meta-row">
            <span>✍️ {book.author}</span>
            {#if book.words}<span class="badge">{fmtWords(book.words)}</span>{/if}
            {#if book.status}<span class="badge">{book.status === 'end' ? '完结' : '连载中'}</span>{/if}
            {#if book.updatedAt}<span class="badge">更新于 {fmtDate(book.updatedAt)}</span>{/if}
            {#if book.hot}<span class="badge">热度 {book.hot}</span>{/if}
            {#if book.score}<span class="badge">评分 {book.score}</span>{/if}
          </div>
          <p class="intro">{book.intro}</p>
          {#if book.tags?.length}
            <div class="tags">
              {#each book.tags as t}<span class="badge">#{t}</span>{/each}
            </div>
          {/if}
          <div class="actions">
            <a class="bbtn primary" data-sveltekit-preload-data href={`/book/${book.id}/1`}>▶ 开始阅读</a>
            <a class="bbtn" data-sveltekit-preload-data href={`/book/${book.id}/2`}>继续下一章</a>
          </div>
        </div>
      </section>

      <section class="section">
        <h2>目录</h2>
        <ol class="toc">
          {#each book.chapters as ch}
            <li>
              <a data-sveltekit-preload-data href={`/book/${book.id}/${ch.no}`}>
                <span class="no">第{ch.no}章</span>
                <span class="ctitle">{ch.title}</span>
              </a>
            </li>
          {/each}
        </ol>
      </section>
    {/key}
  {/if}
</div>

<style>
  .book-hero{ display:grid; grid-template-columns:160px 1fr; gap:16px; align-items:start; margin:10px 0 18px; }
  .cover{ width:160px; }
  .cover .ph{ width:100%; aspect-ratio:3/4; border-radius:14px; display:grid; place-items:center; background: var(--card);
    border:1px solid color-mix(in lab, var(--text) 10%, transparent); }
  .ini{ font-size:48px; font-weight:800; color:#fff; text-shadow:0 6px 24px rgba(0,0,0,.25); }
  .info{ display:flex; flex-direction:column; gap:8px; }
  .title{ margin:0; font-size:28px; line-height:1.2; }
  .meta-row{ display:flex; gap:10px; align-items:center; flex-wrap:wrap; font-size:13px; }
  .intro{ margin:6px 0 0; color:var(--muted); }
  .tags{ display:flex; gap:8px; flex-wrap:wrap; }

  .actions{ display:flex; gap:10px; margin-top:6px; }
  .bbtn{ padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text);
    border:1px solid color-mix(in lab, var(--text) 12%, transparent); cursor:pointer; font-weight:700;
    text-decoration:none; display:inline-flex; align-items:center; }
  .bbtn.primary{ background:var(--brand); color:#fff; border-color: color-mix(in lab, var(--brand) 35%, transparent); }
  .bbtn:hover{ filter:saturate(108%) brightness(1.03); }

  .toc{ list-style:none; margin:0; padding:0; border:1px solid color-mix(in lab, var(--text) 10%, transparent);
    border-radius:14px; background:var(--card); }
  .toc li + li{ border-top:1px solid color-mix(in lab, var(--text) 8%, transparent); }
  .toc a{ display:flex; gap:10px; padding:12px 14px; color:inherit; text-decoration:none; }
  .toc a:hover{ background: color-mix(in lab, var(--text) 6%, transparent); }
  .no{ color:var(--muted); width:88px; flex:0 0 88px; }
  .ctitle{ flex:1; }

  .skeleton{ display:flex; gap:16px; align-items:flex-start; padding:12px 0; }
  .sk-cover{ width:160px; aspect-ratio:3/4; border-radius:14px; background: color-mix(in lab, var(--text) 6%, transparent); }
  .sk-lines{ flex:1; display:grid; gap:8px; }
  .sk-line{ height:16px; background: color-mix(in lab, var(--text) 6%, transparent); border-radius:8px; }
  .sk-line.w60{ width:60%; } .sk-line.w40{ width:40%; } .sk-line.w90{ width:90%; }

  .error{ padding:16px; border:1px solid color-mix(in lab, var(--text) 18%, transparent); border-radius:12px; background:var(--card); }
  @media (max-width: 720px){ .book-hero{ grid-template-columns:1fr; } .cover{ width:180px; } }
</style>

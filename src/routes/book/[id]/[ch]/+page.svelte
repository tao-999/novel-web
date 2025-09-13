<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { readable } from 'svelte/store';
  import {
    BehaviorSubject, catchError, map, of, shareReplay, startWith, switchMap, type Observable
  } from 'rxjs';
  import { getChapter$, type ChapterDetail } from '$lib/api/chapter';

  export let params: { id: string; ch: string };

  // —— 路由流 —— //
  type SLoading = { status: 'loading' };
  type SError   = { status: 'error'; error: string };
  type SLoaded  = { status: 'loaded'; data: ChapterDetail };
  type State = SLoading | SError | SLoaded;

  const key$ = new BehaviorSubject<{ id: string; no: number }>({
    id: params.id,
    no: Number(params.ch) || 1
  });
  afterNavigate((nav) => {
    const p = (nav.to as unknown as { params?: { id?: string; ch?: string } })?.params;
    if (!p) return;
    const next = { id: p.id ?? params.id, no: Number(p.ch ?? params.ch) || 1 };
    const cur = key$.value;
    if (next.id !== cur.id || next.no !== cur.no) key$.next(next);
  });

  // —— 阅读设置（滑块 + 持久化） —— //
  const FS_KEY = 'reader:fontSize';
  const LH_KEY = 'reader:lineHeight';
  const FS_MIN = 10, FS_MAX = 16, FS_DEF = 12;
  const LH_MIN = 1.4, LH_MAX = 2.2, LH_DEF = 1.8;
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

  let fontSize = (() => {
    if (typeof localStorage === 'undefined') return FS_DEF;
    const v = Number(localStorage.getItem(FS_KEY));
    return Number.isFinite(v) ? clamp(v, FS_MIN, FS_MAX) : FS_DEF;
  })();
  let lineHeight = (() => {
    if (typeof localStorage === 'undefined') return LH_DEF;
    const v = Number(localStorage.getItem(LH_KEY));
    return Number.isFinite(v) ? clamp(v, LH_MIN, LH_MAX) : LH_DEF;
  })();

  function setFontSize(n: number) {
    fontSize = clamp(Math.round(n), FS_MIN, FS_MAX);
    if (typeof localStorage !== 'undefined') localStorage.setItem(FS_KEY, String(fontSize));
  }
  function setLineHeight(n: number) {
    lineHeight = clamp(Number(n.toFixed(1)), LH_MIN, LH_MAX);
    if (typeof localStorage !== 'undefined') localStorage.setItem(LH_KEY, String(lineHeight));
  }

  type ReaderTheme = 'default' | 'paper' | 'sepia' | 'gray' | 'mint' | 'night';
  const themes: { id: ReaderTheme; label: string }[] = [
    { id: 'default', label: '默认' },
    { id: 'paper',   label: '米白' },
    { id: 'sepia',   label: '仿古' },
    { id: 'gray',    label: '薄雾' },
    { id: 'mint',    label: '护眼' },
    { id: 'night',   label: '夜间' }
  ];
  let theme: ReaderTheme =
    (typeof localStorage !== 'undefined'
      ? (localStorage.getItem('readerTheme') as ReaderTheme | null)
      : null) ?? 'default';
  function setTheme(t: ReaderTheme){
    theme = t;
    if (typeof localStorage !== 'undefined') localStorage.setItem('readerTheme', t);
  }

  // —— 数据流 —— //
  const state$ = key$.pipe(
    switchMap(({ id, no }): Observable<State> =>
      getChapter$(id, no).pipe(
        map((data): State => ({ status: 'loaded', data })),
        startWith<State>({ status: 'loading' }),
        catchError((e): Observable<State> => of({ status: 'error', error: String(e?.message ?? e) }))
      )
    ),
    shareReplay({ bufferSize: 1, refCount: true })
  );
  const state = readable<State>({ status: 'loading' }, (set) => {
    const sub = state$.subscribe(set);
    return () => sub.unsubscribe();
  });

  // —— 导航 —— //
  const link = (id: string, n: number) => `/book/${id}/${n}`;
  const prevHref = (id: string, n: number) => (n > 1 ? link(id, n - 1) : undefined);
  const nextHref = (id: string, n: number) => link(id, n + 1);
  function onKey(e: KeyboardEvent) {
    if ($state.status !== 'loaded') return;
    if (e.key === 'ArrowLeft'  && $state.data.no > 1) location.href = link(params.id, $state.data.no - 1);
    if (e.key === 'ArrowRight') location.href = link(params.id, $state.data.no + 1);
  }
  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  };
</script>

<svelte:window on:keydown={onKey} />

<div class="container">
  <header class="reader-bar">
    <div class="left">
      <a class="btn" href={`/book/${params.id}`}>目录</a>
    </div>

    <div class="right tools">
      <!-- ✅ 滑块：字号 -->
      <label class="slider" title="字号">
        <span>字号</span>
        <input
          type="range" min={FS_MIN} max={FS_MAX} step="1"
          value={fontSize}
          on:input={(e) => setFontSize((e.target as HTMLInputElement).valueAsNumber)}
          aria-label="调整字号"
        />
        <output>{fontSize}px</output>
      </label>

      <!-- ✅ 滑块：行距 -->
      <label class="slider" title="行距">
        <span>行距</span>
        <input
          type="range" min={LH_MIN} max={LH_MAX} step="0.1"
          value={lineHeight}
          on:input={(e) => setLineHeight(Number((e.target as HTMLInputElement).value))}
          aria-label="调整行距"
        />
        <output>{lineHeight.toFixed(1)}</output>
      </label>

      <!-- 主题选择 -->
      <div class="theme-pick">
        {#each themes as t}
          <button
            class="swatch"
            class:active={theme === t.id}
            aria-label={`背景：${t.label}`}
            title={`背景：${t.label}`}
            on:click={() => setTheme(t.id)}
            data-variant={t.id}
          />
        {/each}
      </div>
    </div>
  </header>

  {#if $state.status === 'loading'}
    <div class="skeleton">
      <div class="sk-title"></div>
      <div class="sk-line"></div>
      <div class="sk-line"></div>
      <div class="sk-line"></div>
    </div>

  {:else if $state.status === 'error'}
    <div class="error">加载失败：{$state.error}</div>

  {:else}
    {@const ch = $state.data}

    <h1 class="chapter-title">{ch.title}</h1>
    <div class="title-sub">字数 {ch.words} · 更新于 {fmtDate(ch.updatedAt)}</div>

    <article
      class={`reader no-copy theme-${theme}`}
      style={`--fs:${fontSize}px; --lh:${lineHeight}`}
      on:copy|preventDefault
      on:cut|preventDefault
      on:contextmenu|preventDefault
      on:selectstart|preventDefault
      on:dragstart|preventDefault
    >
      <div class="content" aria-label="小说正文">
        {@html ch.content
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .split(/\n{2,}/)
          .map(s => s.trim())
          .filter(Boolean)
          .map(p => `<p>${p}</p>`)
          .join('')}
      </div>
    </article>

    <nav class="pager">
      <a class="bbtn" aria-disabled={!prevHref(params.id, ch.no)} class:disabled={!prevHref(params.id, ch.no)} href={prevHref(params.id, ch.no)}>← 上一章</a>
      <a class="bbtn" href={nextHref(params.id, ch.no)}>下一章 →</a>
    </nav>
  {/if}
</div>

<style>
.reader-bar{
  position: sticky; top: 0; z-index: 5;
  display:flex; align-items:center; justify-content:space-between;
  gap:12px; padding:10px 14px; margin:0 0 12px;
  background: color-mix(in oklab, var(--bg) 72%, transparent);
  border:1px solid color-mix(in lab, var(--text) 10%, transparent);
  border-radius:12px; backdrop-filter:saturate(140%) blur(8px);
}
.btn{
  padding:8px 12px; border-radius:10px;
  border:1px solid color-mix(in lab, var(--text) 12%, transparent);
  background:var(--panel); color:var(--text);
  cursor:pointer; text-decoration:none; font-weight:700;
}

/* —— 滑块样式 —— */
.slider{ display:flex; align-items:center; gap:8px; padding:6px 8px; background:var(--panel);
  border:1px solid color-mix(in lab, var(--text) 12%, transparent); border-radius:10px; }
.slider span{ color:var(--muted); font-size:12px; }
.slider output{ width:42px; text-align:right; font-size:12px; color:var(--muted); }

.slider input[type="range"]{
  width:140px; height:6px; border-radius:8px; outline: none; cursor:pointer;
  background: color-mix(in lab, var(--text) 12%, transparent);
  -webkit-appearance:none; appearance:none;
}
.slider input[type="range"]::-webkit-slider-thumb{
  -webkit-appearance:none; appearance:none;
  width:16px; height:16px; border-radius:50%;
  background: var(--brand);
  border:1px solid color-mix(in lab, var(--brand) 35%, transparent);
}
.slider input[type="range"]::-moz-range-thumb{
  width:16px; height:16px; border-radius:50%;
  background: var(--brand);
  border:1px solid color-mix(in lab, var(--brand) 35%, transparent);
}
.slider input[type="range"]::-moz-range-track{
  height:6px; border-radius:8px; background: color-mix(in lab, var(--text) 12%, transparent);
}

/* 主题选择 */
.theme-pick{ display:flex; gap:8px; margin-left:8px; }
.swatch{
  width:28px; height:20px; border-radius:6px; cursor:pointer;
  border:1px solid color-mix(in lab, var(--text) 16%, transparent);
  background: var(--panel);
}
.swatch.active{ outline: 2px solid var(--brand); }
.swatch[data-variant="default"]{ background: var(--card); }
.swatch[data-variant="paper"]  { background: #fbfaf7; }
.swatch[data-variant="sepia"]  { background: #f7f1e3; }
.swatch[data-variant="gray"]   { background: #f5f7fb; }
.swatch[data-variant="mint"]   { background: #f0fbf5; }
.swatch[data-variant="night"]  { background: #0f1117; }

/* 标题与 meta（纯文本） */
.chapter-title{ margin: 8px 0 6px; text-align: center; font-size: 24px; line-height: 1.25; font-weight: 800; }
.title-sub{ text-align: center; color: var(--muted); font-size: 12px; margin: 0 0 12px; }

/* 正文（纯色背景） */
.reader{
  border:1px solid color-mix(in lab, var(--text) 10%, transparent);
  border-radius:14px; padding:18px; overflow: hidden;
  line-height: var(--lh, 1.8);
  font-size: var(--fs, 12px);
  background: var(--reader-bg, var(--card)); color: var(--text);
}
.reader.theme-default{ --reader-bg: var(--card); }
.reader.theme-paper { --reader-bg: #fbfaf7; }
.reader.theme-sepia { --reader-bg: #f7f1e3; }
.reader.theme-gray  { --reader-bg: #f5f7fb; }
.reader.theme-mint  { --reader-bg: #f0fbf5; }
.reader.theme-night { --reader-bg: #0f1117; }

.reader .content p{ margin: 0 0 1em; text-indent: 2em; }

/* 翻页按钮 */
.pager{ display:flex; gap:10px; justify-content:center; margin:14px 0 0; }
.bbtn{
  padding:10px 14px; border-radius:10px; background:var(--panel);
  color:var(--text); border:1px solid color-mix(in lab, var(--text) 12%, transparent);
  text-decoration:none; font-weight:700;
}
.bbtn.disabled, .bbtn[aria-disabled="true"]{ opacity:.5; pointer-events:none; }

/* Skeleton / 错误 */
.skeleton{
  background:var(--card); border:1px solid color-mix(in lab, var(--text) 10%, transparent);
  border-radius:14px; padding:18px; display:grid; gap:10px;
}
.sk-title{ height:22px; width:40%; background: color-mix(in lab, var(--text) 6%, transparent); border-radius:8px; }
.sk-line{ height:14px; background: color-mix(in lab, var(--text) 6%, transparent); border-radius:8px; }
.error{ padding:16px; border:1px solid color-mix(in lab, var(--text) 18%, transparent); border-radius:12px; background:var(--card); }

/* 不可复制 */
.no-copy{ -webkit-user-select: none; user-select: none; }
</style>

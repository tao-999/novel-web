<script lang="ts">
  export let id: string;
  export let title: string;
  export let author: string;
  export let tag: string = '';
  export let gradient: string = 'linear-gradient(135deg,#7c8cff,#4bd1c5)';
  export let cover: string | null = null;

  // ✅ 关键修正：别用 `?`；改成联合类型并给默认值
  export let chainId: number | undefined = undefined;

  const isAddr = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s || '');
  const short = (s: string) => (isAddr(s) ? `${s.slice(0,6)}…${s.slice(-4)}` : s);

  let imgError = false;
  $: showImg = !!cover && !imgError;
</script>

<a class="card" href={`/book/${id}`} aria-label={title}>
  <div class="cover">
    {#if showImg}
      <img src={cover!} alt={title} on:error={() => (imgError = true)} />
    {:else}
      <div class="cover-fallback" style={`background:${gradient}`} aria-hidden="true">
        {title?.slice(0,1) || '书'}
      </div>
    {/if}
  </div>

  <div class="body">
    <div class="title" title={title}>{title}</div>
    <div class="meta">
      <span class="author">by {short(author)}</span>
      {#if tag}<span class="badge">{tag}</span>{/if}
      {#if chainId !== undefined}<span class="chip">#{chainId}</span>{/if}
    </div>
  </div>
</a>

<style>
  .card{
    display:grid; grid-template-columns: 70px 1fr; align-items:center; gap:10px;
    padding:10px; border-radius:12px; text-decoration:none;
    background:var(--panel);
    border:1px solid color-mix(in lab,var(--text) 12%,transparent);
    color:var(--text);
  }
  .card:hover{ filter:saturate(108%) brightness(1.03); }

  .cover{ width:70px; height:70px; border-radius:10px; overflow:hidden; position:relative; }
  .cover img{ width:100%; height:100%; object-fit:cover; display:block; }
  .cover-fallback{
    width:100%; height:100%; display:grid; place-items:center; font-weight:900;
    color:rgba(255,255,255,.96);
    text-shadow:0 1px 2px rgba(0,0,0,.35);
    border:1px solid color-mix(in lab,var(--brand) 40%, transparent);
    border-radius:10px;
  }

  .body{ overflow:hidden; }
  .title{ font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .meta{ margin-top:4px; display:flex; align-items:center; gap:8px; }
  .author{ color:var(--muted); font-size:12px; }

  .badge{
    padding:2px 6px; font-size:11px; font-weight:800;
    border-radius:999px; color:#fff; background:var(--brand);
    border:1px solid color-mix(in lab,var(--brand) 35%, transparent);
  }
  .chip{
    padding:2px 6px; font-size:11px; border-radius:999px;
    border:1px solid color-mix(in lab,var(--text) 25%, transparent);
    color:var(--muted);
  }
</style>

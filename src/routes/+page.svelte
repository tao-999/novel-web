<script lang="ts">
  import { onMount } from 'svelte';
  import { REGISTRY, getRegistryEntries } from '$lib/novel/registryClient';

  type Any = any;
  let entries: Any[] = [];
  let logText = '';
  let loading = true;
  let err = '';

  const log = (...args: Any[]) => {
    console.log(...args);
    logText += args
      .map((a) => (typeof a === 'string' ? a : JSON.stringify(a, null, 2)))
      .join(' ') + '\n';
  };

  onMount(async () => {
    try {
      log('🧾 REGISTRY', REGISTRY);

      // 1) 拉取目录（你在 registryClient 里实现的 getRegistryEntries）
      const list = await getRegistryEntries(); // 支持 { start, limit } 可选参数的话也能传
      log('📦 raw entries:', list);

      // 2) 逐条拉元数据（uri 通常是 https://gateway.../txid 或 ipfs://...）
      const withMeta = await Promise.all(
        list.map(async (e: Any) => {
          let meta: Any = null;
          try {
            const url = e.uri?.startsWith('ipfs://')
              ? `https://ipfs.io/ipfs/${e.uri.slice('ipfs://'.length)}`
              : e.uri;
            if (url) {
              const r = await fetch(url, { cache: 'no-store' });
              if (r.ok) meta = await r.json();
            }
          } catch {}
          return { ...e, meta };
        })
      );

      entries = withMeta;

      // 3) 控制台更好看：表格 + 关键字段
      console.table(
        withMeta.map((m) => ({
          id: (m.id ?? '').toString(),
          chainId: m.chainId,
          hubOrBook: m.hubOrBook,
          title: m.meta?.title,
          author: m.meta?.author,
          createdAt: m.createdAt ? new Date(Number(m.createdAt) * 1000).toISOString() : ''
        }))
      );

      log('✅ merged entries with meta:', withMeta);
    } catch (e: any) {
      err = e?.message ?? String(e);
      console.error('[registry fetch]', e);
      log('❌ error:', err);
    } finally {
      loading = false;
    }
  });
</script>

{#if loading}
  <div class="muted">⏳ 正在从链上拉取 Registry 数据…</div>
{:else if err}
  <div class="err">❌ {err}</div>
{:else}
  <details open>
    <summary>🪵 调试打印（{entries.length} 条）</summary>
    <pre style="white-space:pre-wrap; overflow:auto; max-height:320px">{logText}</pre>
  </details>

  <details>
    <summary>🧰 合并后的数据（含 meta）</summary>
    <pre style="white-space:pre; overflow:auto; max-height:480px">{JSON.stringify(entries, null, 2)}</pre>
  </details>
{/if}

<style>
  .muted{ color:var(--muted); font-size:13px; }
  .err{ color:#ef4444; border:1px solid color-mix(in lab,#ef4444 35%,transparent);
        padding:10px; border-radius:10px; }
  details{ margin:10px 0; }
  pre{ background:var(--panel); border:1px solid color-mix(in lab,var(--text) 12%,transparent);
       border-radius:10px; padding:10px; }
</style>

<script lang="ts" context="module">
  export type NewBookPayload = {
    title: string;
    category?: string;
    intro?: string;
    coverFile?: File;
  };
</script>

<script lang="ts">
  import { createEventDispatcher, onDestroy } from 'svelte';
  import PayConfirm from '$lib/components/PayConfirm.svelte';

  const TITLE_MAX = 20;
  const INTRO_MAX = 300;

  export let open = false;
  export let categories: string[] = [];

  // 估价（父组件注入）
  export let estimateCost: (file?: File) =>
    Promise<{ bytes: number; cost: string; token: string; free: boolean }> =
    async (file) => ({ bytes: file?.size ?? 0, cost: '0', token: 'ETH', free: true });

  // ✅ 真正的“创建/上链”异步回调（父组件注入；完成后我才关闭弹窗）
  export let create: (payload: NewBookPayload) => Promise<void> = async () => {};

  const dispatch = createEventDispatcher<{ close: void }>();

  let title = '';
  let category = '';
  let intro = '';

  let coverFile: File | undefined;
  let coverPreviewUrl: string | undefined;

  let loading = false;     // 估价中/准备打开支付框
  let creating = false;    // 确认后真正上链中
  let errMsg = '';

  let payOpen = false;
  let pendingEst: { bytes: number; cost: string; token: string; free: boolean } | null = null;

  let fileInput: HTMLInputElement | null = null;
  let firstField: HTMLInputElement | null = null;

  const cpLen = (s: string) => Array.from(s.trim()).length;
  const clampCP = (s: string, max: number) => {
    const arr = Array.from(s);
    return arr.length > max ? arr.slice(0, max).join('') : s;
  };
  $: titleCount = cpLen(title);
  $: introCount = cpLen(intro);
  $: if (open && firstField) queueMicrotask(() => firstField?.focus());

  async function toWebp(file: File, maxW = 1024, maxH = 1365, quality = 0.85): Promise<File> {
    if (file.type === 'image/webp') return file;
    const bmp = await createImageBitmap(file);
    const ratio = Math.min(maxW / bmp.width, maxH / bmp.height, 1);
    const w = Math.round(bmp.width * ratio), h = Math.round(bmp.height * ratio);
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!; ctx.drawImage(bmp, 0, 0, w, h);
    const blob: Blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b || new Blob()), 'image/webp', quality));
    const finalBlob = blob.size > 0 ? blob : await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', quality));
    const ext = finalBlob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([finalBlob], (file.name?.replace(/\.[^.]+$/, '') || 'cover') + '.' + ext, { type: finalBlob.type });
  }

  async function onPickCover(e: Event) {
    const raw = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!raw) return;
    const webp = await toWebp(raw, 1024, 1365, 0.85);
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    coverFile = webp;
    coverPreviewUrl = URL.createObjectURL(webp);
  }

  function tryClose() { if (!creating) { open = false; dispatch('close'); } }

  async function submit() {
    if (!title.trim() || loading || creating) return;
    errMsg = '';
    try {
      loading = true;
      pendingEst = await estimateCost(coverFile);
      payOpen = true;           // 打开支付确认
    } catch (e: any) {
      errMsg = e?.message ?? String(e);
    } finally {
      loading = false;
    }
  }

  // ✅ 关键：确认后等待父组件的 create() 完成，再关闭弹窗
    async function confirmAndPublish() {
    if (creating) return;
    payOpen = false;
    creating = true;
    errMsg = '';
    try {
        await create({
        title: title.trim(),
        category: category || undefined,
        intro: intro || undefined,
        coverFile
        });
        open = false;   // 成功再关闭
    } catch (e: any) {
        // 友好提示：按错误码分类
        const code = e?.code as string | undefined;
        const token = e?.details?.token ? String(e.details.token) : 'ETH';
        if (code === 'USER_REJECTED') {
        errMsg = '已取消支付/签名，未创建。';
        } else if (code === 'INSUFFICIENT_FUNDS') {
        const need = e?.details?.need ?? '?';
        const have = e?.details?.have ?? '0';
        errMsg = `钱包余额不足：需要约 ${need} ${token}，当前 ${have} ${token}。请充值后重试。`;
        // 也可以在这里把 payOpen=true 重新弹出确认
        // payOpen = true;
        } else if (code === 'FUNDING_FAILED') {
        errMsg = '充值失败：' + (e?.message || '未知错误');
        } else if (code === 'UPLOAD_FAILED') {
        errMsg = e?.message || '上传失败，请重试';
        } else {
        errMsg = '上链失败：' + (e?.message || String(e));
        }
        // 失败不关闭弹窗，允许用户修正后重试
    } finally {
        creating = false;
    }
    }

  function onKeydown(ev: KeyboardEvent) {
    if (!open) return;
    if (ev.key === 'Escape' && !creating) { ev.preventDefault(); tryClose(); }
  }

  onDestroy(() => { if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl); });
</script>

<svelte:window on:keydown={onKeydown} />

{#if open}
  <div class="mask" on:click={tryClose}/>
  <div class="wrap" role="dialog" aria-modal="true" aria-labelledby="dlg-title" on:click|stopPropagation>
    <div class="dlg">
      <div class="dlg-h" id="dlg-title">新建作品</div>

      <div class="dlg-b">
        <div class="cover-col">
          <div class="cover-uploader" on:click={() => fileInput?.click()}>
            {#if coverPreviewUrl}
              <img class="preview" src={coverPreviewUrl} alt="cover" />
            {:else}
              <div class="placeholder">点击选择图片</div>
            {/if}
          </div>
          <input bind:this={fileInput} class="file-hidden" type="file" accept="image/*" on:change={onPickCover}/>
          <div class="hint">统一转 WebP · 质量 85%（仅本地预览；创建时才上链）</div>
        </div>

        <div class="form-col">
          <div class="form-row">
            <label for="title">书名 <span class="count">{titleCount}/{TITLE_MAX}</span></label>
            <input id="title" placeholder="作品标题（≤20字）" bind:value={title} bind:this={firstField}
                   on:input={() => (title = clampCP(title, TITLE_MAX))} disabled={creating}/>
            {#if !title.trim()}<div class="help error">必填：20 字以内</div>{/if}
          </div>

          <div class="form-row">
            <label for="category">分类</label>
            <select id="category" bind:value={category} disabled={creating}>
              <option value="" disabled selected>选择分类</option>
              {#each categories as c}<option value={c}>{c}</option>{/each}
            </select>
          </div>

          <div class="form-row">
            <label for="intro">简介 <span class="count">{introCount}/{INTRO_MAX}</span></label>
            <textarea id="intro" rows="6" placeholder="一句话介绍 / 内容摘要（≤300字）"
                      bind:value={intro} on:input={() => (intro = clampCP(intro, INTRO_MAX))} disabled={creating}/>
          </div>

          {#if errMsg}<div class="help error">{errMsg}</div>{/if}
          {#if creating}<div class="help">⛓️ 上链中，请在钱包完成签署…</div>{/if}
        </div>
      </div>

      <div class="dlg-f">
        <button class="btn" on:click={tryClose} disabled={loading || creating}>取消</button>
        <button class="btn primary" disabled={!title.trim() || loading || creating} on:click={submit}>
          {loading ? '计算费用…' : creating ? '上链中…' : '创建'}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- 支付确认：确认后不会关主弹窗，等待父 create() resolve 再关 -->
<PayConfirm
  bind:open={payOpen}
  token={pendingEst?.token ?? 'ETH'}
  cost={pendingEst?.cost ?? '0'}
  bytes={pendingEst?.bytes ?? 0}
  on:confirm={confirmAndPublish}
  on:cancel={() => (payOpen = false)}
/>

<style>
  .mask{ position:fixed; inset:0; background:color-mix(in lab,#000 30%,transparent); backdrop-filter:blur(2px); z-index:50; }
  .wrap{ position:fixed; inset:0; display:grid; place-items:center; z-index:51; }
  .dlg{ width:min(780px,96vw); background:var(--card); border:1px solid color-mix(in lab,var(--text) 10%,transparent);
        border-radius:14px; overflow:hidden; box-shadow:0 20px 60px color-mix(in lab,#000 26%,transparent); }
  .dlg-h{ padding:12px 14px; font-weight:800; border-bottom:1px solid color-mix(in lab,var(--text) 10%,transparent); }
  .dlg-b{ padding:14px; display:grid; grid-template-columns:240px 1fr; gap:16px; align-items:start; }
  .dlg-f{ padding:12px; display:flex; justify-content:flex-end; gap:10px; border-top:1px solid color-mix(in lab,var(--text) 10%,transparent); }

  .cover-col .hint{ margin-top:8px; font-size:12px; color:var(--muted); }
  .cover-uploader{ width:240px; height:320px; border-radius:12px; overflow:hidden;
                   border:1px dashed color-mix(in lab,var(--text) 22%,transparent); background:var(--panel);
                   display:grid; place-items:center; cursor:pointer; }
  .file-hidden{ display:none; }
  .preview{ width:100%; height:100%; object-fit:cover; }
  .placeholder{ color:var(--muted); }

  .form-col{ display:grid; gap:12px; }
  .form-row{ display:grid; gap:6px; }
  .form-row label{ font-weight:700; display:flex; align-items:center; justify-content:space-between; }
  .count{ font-size:12px; color:var(--muted); font-weight:500; }
  .help{ font-size:12px; color:var(--muted); }
  .help.error{ color:#ff5a54; }

  input, select, textarea{
    width:100%; padding:10px 12px; border-radius:10px; background:var(--panel);
    border:1px solid color-mix(in lab,var(--text) 12%,transparent); color:var(--text); outline:none;
  }
  textarea{ resize:vertical; }
  input:focus, select:focus, textarea:focus{ box-shadow:0 0 0 6px var(--ring); border-color:var(--brand); }

  .btn{ padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text);
        border:1px solid color-mix(in lab,var(--text) 12%,transparent); cursor:pointer; font-weight:700; }
  .btn.primary{ background:var(--brand); color:#fff; border-color:color-mix(in lab,var(--brand) 35%,transparent); }
  .btn:hover{ filter:saturate(108%) brightness(1.03); }
  @media (max-width:640px){
    .dlg-b{ grid-template-columns:1fr; }
    .cover-uploader{ width:100%; height:220px; }
  }
</style>

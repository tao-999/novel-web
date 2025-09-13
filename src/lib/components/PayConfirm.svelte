<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  export let open = false;
  export let token = 'ETH';
  export let cost = '0';
  export let bytes = 0;

  const dispatch = createEventDispatcher<{ confirm: void; cancel: void }>();

  const prettyBytes = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KiB`);
  const tokenMap: Record<string, string> = { ETHEREUM: 'ETH', ETH: 'ETH', MATIC: 'MATIC', POLYGON: 'MATIC', BASE: 'ETH', ARBITRUM: 'ETH' };
  $: symbol = tokenMap[token?.toUpperCase?.()] || (token?.toUpperCase?.() || 'ETH');

  function prettyCost(x: string) {
    const n = Number(x);
    if (!isFinite(n)) return x;
    if (n === 0) return '0';
    if (n < 1e-8) return n.toExponential(2);
    const s = (n < 1e-4 ? n.toFixed(8) : n.toFixed(6));
    return s.replace(/0+$/, '').replace(/\.$/, '');
  }

  function onCancel()  { dispatch('cancel'); }
  function onConfirm() { dispatch('confirm'); }

  function onKey(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
    if (e.key === 'Enter')  { e.preventDefault(); onConfirm(); }
  }
</script>

<svelte:window on:keydown={onKey} />

{#if open}
  <div class="mask" on:click={onCancel}/>
  <div class="wrap" on:click|stopPropagation>
    <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="pay-title">
      <div class="dlg-h" id="pay-title">上链成本确认</div>
      <div class="dlg-b">
        <div class="row"><span>文件大小</span><span>{bytes} B · {prettyBytes(bytes)}</span></div>
        <div class="row"><span>支付币种</span><span>{symbol}</span></div>
        <div class="row total"><span>预计费用</span><span>{prettyCost(cost)} {symbol}</span></div>
        {#if Number(cost) === 0}<div class="tip">当前网络对该体积暂不计费（可能为测试网/补贴费率）。</div>{/if}
        <div class="tip">确认后将唤起钱包完成充值/支付，并上传到 Irys / Arweave。</div>
      </div>
      <div class="dlg-f">
        <button class="btn" on:click={onCancel}>取消</button>
        <button class="btn primary" on:click={onConfirm}>确认并上链</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .mask{ position:fixed; inset:0; background:color-mix(in lab,#000 30%,transparent); z-index:98; }
  .wrap{ position:fixed; inset:0; display:grid; place-items:center; z-index:99; }
  .dlg{ width:min(480px,96vw); background:var(--card); border:1px solid color-mix(in lab,var(--text) 10%,transparent); border-radius:12px; overflow:hidden; }
  .dlg-h{ padding:12px 14px; font-weight:800; border-bottom:1px solid color-mix(in lab,var(--text) 10%,transparent); }
  .dlg-b{ padding:14px; display:grid; gap:10px; }
  .row{ display:flex; justify-content:space-between; }
  .row.total{ font-weight:800; }
  .tip{ font-size:12px; color:var(--muted); }
  .dlg-f{ padding:12px; display:flex; justify-content:flex-end; gap:10px; border-top:1px solid color-mix(in lab,var(--text) 10%,transparent); }
  .btn{ padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text); border:1px solid color-mix(in lab,var(--text) 12%,transparent); cursor:pointer; font-weight:700; }
  .btn.primary{ background:var(--brand); color:#fff; border-color:color-mix(in lab,var(--brand) 35%,transparent); }
</style>

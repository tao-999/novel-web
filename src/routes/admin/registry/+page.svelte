<script lang="ts">
  import ConnectButton from '$lib/components/ConnectButton.svelte';
  import { account, short } from '$lib/web3/account';
  import { REGISTRY, deployRegistryAdmin } from '$lib/novel/registryClient';
  import type { Address } from 'viem';

  let deploying = false;
  let deployedAddr: Address | '' = '';
  let txHash: `0x${string}` | '' = '';
  let err = '';

  // 链名 & 浏览器
  const LABELS: Record<number, string> = {
    8453: 'Base 主网',
    84532: 'Base Sepolia'
  };
  const EXPLORERS: Record<number, string> = {
    8453: 'https://basescan.org',
    84532: 'https://sepolia.basescan.org',
  };
  $: chainName = LABELS[REGISTRY.chainId] ?? `链 ${REGISTRY.chainId}`;
  $: explorer  = EXPLORERS[REGISTRY.chainId] ?? '';
  const url = (kind: 'tx' | 'address', v: string) => (explorer ? `${explorer}/${kind}/${v}` : '');

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); } catch {}
  }

  async function doDeploy() {
    err = ''; deployedAddr = ''; txHash = '';
    // 既兼容 wagmi 的 status，也兼容你的 store 上的 isConnected
    const isConnected = $account?.status === 'connected' || $account?.isConnected;
    if (!isConnected || !$account?.address) { err = '请先连接钱包'; return; }
    try {
      deploying = true;
      const { address, hash } = await deployRegistryAdmin($account.address as Address);
      deployedAddr = address;
      txHash = hash;
    } catch (e: any) {
      err = e?.message ?? String(e);
      console.error('[deploy registry]', e);
    } finally {
      deploying = false;
    }
  }
</script>

<section class="card" style="margin:16px auto; max-width:720px;">
  <div class="card-h row">
    <div class="left">Registry 部署（{chainName} · {REGISTRY.chainId}）</div>
    <div class="right"><ConnectButton /></div>
  </div>

  <div class="body">
    <p class="muted">
      用当前账户作为管理员（Ownable）。部署成功后会给出合约地址，复制到
      <code>.env.production</code> 的 <code>VITE_REGISTRY_ADDRESS</code>。
    </p>

    {#if $account?.address}
      <p>当前账号：<b>{short($account.address as `0x${string}`)}</b></p>
    {/if}

    <button class="btn primary" on:click={doDeploy} disabled={deploying || !$account?.address}>
      {deploying ? '部署中…' : `部署 Registry 到 ${chainName}`}
    </button>

    {#if deployedAddr}
      <div class="ok">
        ✅ 部署成功
        <div>
          地址：
          {#if explorer}
            <a href={url('address', deployedAddr)} target="_blank" rel="noopener"><code>{deployedAddr}</code></a>
          {:else}
            <code>{deployedAddr}</code>
          {/if}
        </div>
        <div>
          交易：
          {#if explorer}
            <a href={url('tx', txHash)} target="_blank" rel="noopener"><code>{txHash}</code></a>
          {:else}
            <code>{txHash}</code>
          {/if}
        </div>
        <p class="muted">把这一行写进 <code>.env.production</code>：</p>
        <pre>VITE_REGISTRY_ADDRESS={deployedAddr}</pre>
        <div style="margin-top:8px;">
          <button class="btn tiny" on:click={() => copy(`VITE_REGISTRY_ADDRESS=${deployedAddr}`)}>复制到剪贴板</button>
        </div>
      </div>
    {/if}

    {#if err}<div class="err">❌ {err}</div>{/if}
  </div>
</section>

<style>
  .card{ background:var(--card); border:1px solid color-mix(in lab,var(--text) 10%,transparent);
         border-radius:14px; overflow:hidden; }
  .card-h{ padding:12px 14px; border-bottom:1px solid color-mix(in lab,var(--text) 8%,transparent);
           font-weight:800; display:flex; justify-content:space-between; align-items:center; }
  .body{ padding:12px; }
  .btn{ padding:10px 14px; border-radius:10px; background:var(--panel); color:var(--text);
        border:1px solid color-mix(in lab,var(--text) 12%,transparent); cursor:pointer; font-weight:700; }
  .btn.primary{ background:var(--brand); color:#fff; border-color: color-mix(in lab,var(--brand) 35%, transparent); }
  .btn.tiny{ padding:6px 10px; font-size:12px; border-radius:8px; }
  .ok{ margin-top:12px; border:1px solid color-mix(in lab,#22c55e 35%,transparent); border-radius:10px; padding:10px; }
  .err{ margin-top:12px; border:1px solid color-mix(in lab,#ef4444 35%,transparent); border-radius:10px; padding:10px; color:#ef4444; }
  .muted{ color:var(--muted); font-size:13px; }
  .row{ display:flex; align-items:center; gap:12px; }
  a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
</style>

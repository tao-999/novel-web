<script lang="ts">
  import { account, disconnectWallet, short } from '$lib/web3/account';
  import { connect, reconnect } from '@wagmi/core';
  import { wagmiConfig } from '$lib/web3/config';
  import { onMount } from 'svelte';

  type Key = 'metaMask' | 'walletConnect';

  let openSelect = false;
  let openAccount = false;
  let err = '';
  let busyKey: Key | null = null; // 仅行内按钮使用；外层大按钮永不禁用 ✅

  // 直接用 config 里注册的 connectors
  const CONNECTORS: any[] = (wagmiConfig as any).connectors ?? [];
  function getConnector(key: Key) {
    if (key === 'metaMask')
      return CONNECTORS.find(c => c.id === 'metaMask') || CONNECTORS.find(c => /meta\s*mask/i.test(c.name));
    if (key === 'walletConnect')
      return CONNECTORS.find(c => c.id === 'walletConnect') || CONNECTORS.find(c => /wallet\s*connect/i.test(c.name));
  }

  // 页面加载：恢复历史会话
  onMount(() => { reconnect(wagmiConfig).catch(() => {}); });

  // 仅用于“去安装”提示，不拦交互
  const isEdge =
    typeof navigator !== 'undefined' &&
    (/\bEdg\//.test(navigator.userAgent) ||
      (navigator as any).userAgentData?.brands?.some((b: any) => /Edg|Edge/i.test(b.brand)));
  const MM_STORE = {
    chrome: 'https://chromewebstore.google.com/detail/metamask/nkbihfbeogaeaoehlefnkodbefgpgknn',
    edge:   'https://microsoftedge.microsoft.com/addons/detail/metamask/ejbalbakoplchlghecdalmeeeajnimhm',
  } as const;
  const hasMM =
    typeof window !== 'undefined' &&
    !!(window as any).ethereum &&
    (((window as any).ethereum.isMetaMask) ||
     (((window as any).ethereum.providers || []).some((p: any) => p?.isMetaMask)));
  function goInstallMM() { window.open(isEdge ? MM_STORE.edge : MM_STORE.chrome, '_blank', 'noopener'); }

  // —— 关键复位逻辑：无论什么错都要把“忙碌状态”清掉 —— //
  async function resetConnector(c: any) {
    try { await c?.disconnect?.(); } catch {}
    try {
      const p = await c?.getProvider?.();
      await p?.disconnect?.();
      await p?.close?.();
      await p?.reset?.();
    } catch {}
    try { await c?.reset?.(); } catch {}
  }
  function isUserCancel(msg: string) {
    return /rejected|denied|user|canceled|cancelled|qr.+closed|modal.+closed|request rejected|already pending/i.test(msg);
  }

  async function doConnect(key: Key) {
    if (busyKey) return;
    err = '';
    busyKey = key;
    const c = getConnector(key);

    try {
      // 已连就直接用数据，不重连
      if ($account?.status === 'connected' && $account?.address) { openSelect = false; return; }
      if (!c) {
        if (key === 'walletConnect') throw new Error('WalletConnect 未配置（缺 VITE_WC_PROJECT_ID）');
        throw new Error('MetaMask 连接器未注册');
      }
      // 直接唤起
      await connect(wagmiConfig, { connector: c });
      openSelect = false;
    } catch (e: any) {
      const msg = String(e?.message || e);
      if (isUserCancel(msg)) {
        // 用户取消/二维码关闭/已在连接中 → 复位即可，不留脏状态
        err = '已取消';
        await resetConnector(c);
      } else {
        err = /extension not found|not detected/i.test(msg)
          ? '未检测到 MetaMask：请在扩展里允许本站点访问，或点击“去安装”。'
          : msg;
      }
      console.error('[connect]', e);
    } finally {
      busyKey = null; // ✅ 一定复位，外层按钮永远可点
    }
  }

  // 断开：wagmi 断开 + 清 WC 残留 + 关弹框 + 清错误
  async function purgeWalletConnectSessions() {
    const c = getConnector('walletConnect');
    try { await c?.disconnect?.(); } catch {}
    try {
      const prov = await c?.getProvider?.();
      await prov?.disconnect?.();
    } catch {}
    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('wc@') || k.startsWith('walletconnect')) localStorage.removeItem(k);
      }
    } catch {}
  }
  async function doDisconnect() {
    try { await disconnectWallet(); } catch {}
    await purgeWalletConnectSessions();
    err = '';
    busyKey = null;
    openAccount = false;
    openSelect = false;
  }
</script>

<style>
.btn{
  padding:8px 12px; border-radius:10px;
  border:1px solid color-mix(in lab, var(--text) 14%, transparent);
  background:var(--panel); color:var(--text); cursor:pointer; font-weight:600;
}
.btn:hover{ box-shadow:0 0 0 6px var(--ring); border-color:var(--brand); }

.modal-backdrop{ position:fixed; inset:0; background:rgba(0,0,0,.45); display:grid; place-items:center; z-index:50; }
.modal{
  width:min(520px, 92vw); background:var(--card);
  border:1px solid color-mix(in lab, var(--text) 12%, transparent);
  border-radius:16px; padding:16px;
}
.row{
  display:flex; align-items:center; gap:12px;
  padding:12px; border:1px solid color-mix(in lab, var(--text) 10%, transparent);
  border-radius:12px; margin-top:12px; background:var(--panel);
  cursor:pointer;
}
.row:hover{ border-color: color-mix(in lab, var(--brand) 30%, transparent); }
.row .emoji{ font-size:22px; width:26px; text-align:center; }
.row .label{ flex:1; }
.action{
  padding:6px 12px; border-radius:10px; border:1px solid color-mix(in lab, var(--text) 14%, transparent);
  background:var(--brand); color:#fff; font-weight:700; cursor:pointer;
}
.ghost{
  padding:6px 12px; border-radius:10px; border:1px dashed color-mix(in lab, var(--text) 30%, transparent);
  background:transparent; color:var(--text); cursor:pointer;
}
.close{ float:right; cursor:pointer; color:var(--muted); }
.addr{ font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace; }
.help.error{ color:#ff5a54; font-size:12px; white-space:pre-line; }
.hint{ color:var(--muted); font-size:12px; margin-top:8px; }
</style>

{#if $account?.status === 'connected' && $account?.address}
  <!-- 已连接：显示短地址 -->
  <button class="btn" on:click={() => openAccount = true}>
    {short($account.address as `0x${string}`)}
  </button>

  {#if openAccount}
    <div class="modal-backdrop" on:click={() => openAccount=false}>
      <div class="modal" on:click|stopPropagation>
        <div class="close" on:click={() => openAccount=false}>✖</div>
        <h3>账户</h3>
        <p class="addr" style="margin-top:6px">{$account.address}</p>
        <div style="display:flex; gap:8px; margin-top:12px">
          <button class="btn" on:click={() => navigator.clipboard.writeText($account.address!)}>复制地址</button>
          <button class="btn" on:click={doDisconnect}>断开连接</button>
        </div>
      </div>
    </div>
  {/if}
{:else}
  <!-- 未连接：外层按钮永远可点，不再被 busy 锁死 -->
  <button class="btn" on:click={() => openSelect = true}>Connect Wallet</button>

  {#if openSelect}
    <div class="modal-backdrop" on:click={() => openSelect=false}>
      <div class="modal" on:click|stopPropagation>
        <div class="close" on:click={() => openSelect=false}>✖</div>
        <h3>选择你的钱包</h3>

        <!-- 🦊 MetaMask -->
        <div class="row" on:click={() => doConnect('metaMask')} role="button" tabindex="0">
          <div class="emoji">🦊</div>
          <div class="label">MetaMask</div>
          {#if !hasMM}
            <button class="ghost" on:click|stopPropagation={goInstallMM}>去安装</button>
          {/if}
          <button
            class="action"
            disabled={busyKey==='metaMask'}
            on:click|stopPropagation={() => doConnect('metaMask')}
          >{busyKey==='metaMask' ? '处理中…' : '连接'}</button>
        </div>

        <!-- 🔗 WalletConnect -->
        <div class="row" on:click={() => doConnect('walletConnect')} role="button" tabindex="0">
          <div class="emoji">🔗</div>
          <div class="label">WalletConnect</div>
          <button
            class="action"
            disabled={busyKey==='walletConnect'}
            on:click|stopPropagation={() => doConnect('walletConnect')}
          >{busyKey==='walletConnect' ? '处理中…' : '连接'}</button>
        </div>

        {#if err}<div class="help error" style="margin-top:8px">{err}</div>{/if}
        <p class="hint">取消 / 关二维码都能立即再点；断开会清会话并关闭弹框。🦊🔗</p>
      </div>
    </div>
  {/if}
{/if}

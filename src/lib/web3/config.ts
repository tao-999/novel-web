// src/lib/web3/config.ts
import { createConfig, http, createStorage } from '@wagmi/core';
import { metaMask, walletConnect } from '@wagmi/connectors';
// 👇 多引一个 baseSepolia
import { polygon, sepolia, mainnet, base, baseSepolia, arbitrum, optimism, bsc, avalanche } from 'viem/chains';
import type { Chain } from 'viem';
import { browser } from '$app/environment';

// 👇 把 baseSepolia 放进来（建议放到最前，方便优先）
export const chains = [
  baseSepolia, // 84532
  polygon, sepolia, mainnet, base, arbitrum, optimism, bsc, avalanche
] as const satisfies readonly [Chain, ...Chain[]];

const appMeta = {
  name: 'Nebula Novel',
  description: 'Nebula Novel dApp',
  url: browser ? location.origin : 'http://localhost',
  icons: ['https://fav.farm/🪐'],
};

const rpc = (k: string) => (import.meta.env[k] as string | undefined);
const wcProjectId = import.meta.env.VITE_WC_PROJECT_ID as string | undefined;
if (browser && !wcProjectId) console.warn('[wagmi] VITE_WC_PROJECT_ID 未配置，WalletConnect 将被禁用');

export const wagmiConfig = createConfig({
  ssr: false, // 你是 SSG，保持 false
  chains,
  transports: {
    [mainnet.id]:      http(rpc('VITE_RPC_MAINNET')      || undefined),
    [sepolia.id]:      http(rpc('VITE_RPC_SEPOLIA')      || undefined),
    [polygon.id]:      http(rpc('VITE_RPC_POLYGON')      || undefined),
    [base.id]:         http(rpc('VITE_RPC_BASE')         || undefined),
    [baseSepolia.id]:  http(rpc('VITE_RPC_BASE_SEPOLIA') || undefined), // 👈 新增！
    [arbitrum.id]:     http(rpc('VITE_RPC_ARBITRUM')     || undefined),
    [optimism.id]:     http(rpc('VITE_RPC_OPTIMISM')     || undefined),
    [bsc.id]:          http(rpc('VITE_RPC_BSC')          || undefined),
    [avalanche.id]:    http(rpc('VITE_RPC_AVALANCHE')    || undefined),
  },
  storage: createStorage({ storage: typeof window !== 'undefined' ? localStorage : undefined }),
  connectors: [
    metaMask({ dappMetadata: { name: appMeta.name, url: appMeta.url, iconUrl: appMeta.icons[0] } }),
    ...(wcProjectId ? [walletConnect({ projectId: wcProjectId, showQrModal: true, metadata: appMeta })] : []),
  ],
});

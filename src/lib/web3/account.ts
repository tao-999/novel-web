// src/lib/web3/account.ts
import { writable } from 'svelte/store'
import {
  connect,
  disconnect,
  getAccount,
  getConnectors,
  watchAccount,
  type Connector,
} from '@wagmi/core'
import type { Address } from 'viem'
import { wagmiConfig } from './config'
import { browser } from '$app/environment'

/* ---------------------- store ---------------------- */
export const account = writable(getAccount(wagmiConfig))
if (browser) {
  watchAccount(wagmiConfig, {
    onChange(a) {
      account.set(a)
    },
  })
}

/* ---------------------- utils ---------------------- */
export const short = (addr?: Address) =>
  addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : ''

const ALIASES: Record<string, string[]> = {
  injected: ['injected'],
  coinbaseWallet: ['coinbaseWallet', 'coinbaseWalletSDK'],
  walletConnect: ['walletConnect'],
}

function resolveConnector(id: string): Connector | undefined {
  const wanted = ALIASES[id] ?? [id]
  return getConnectors(wagmiConfig).find((c) => wanted.includes(c.id))
}

/** 把 unknown 错误安全地转成可读字符串 */
function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  try {
    return JSON.stringify(err)
  } catch {
    return String(err)
  }
}

function isResetLike(msg: string): boolean {
  return /reset|rejected|modal|closed/i.test(msg)
}

/* ---------------------- actions ---------------------- */
export async function connectById(id: keyof typeof ALIASES | string) {
  if (!browser) throw new Error('connectById 只能在浏览器端调用')

  const connector = resolveConnector(id)
  if (!connector) {
    const available = getConnectors(wagmiConfig).map((x) => x.id).join(', ')
    throw new Error(`connector not found: ${id} (available: ${available})`)
  }

  try {
    return await connect(wagmiConfig, { connector })
  } catch (err: unknown) {
    const msg = errorMessage(err)

    // WalletConnect 常见异常：残留会话 / 二维码未弹即被重置
    if (connector.id === 'walletConnect' && isResetLike(msg)) {
      resetWalletConnectCache()
      await new Promise((r) => setTimeout(r, 80))
      return await connect(wagmiConfig, { connector })
    }

    throw new Error(msg)
  }
}

export async function disconnectWallet() {
  try {
    await disconnect(wagmiConfig)
  } catch {
    /* noop */
  }
}

/** 彻底清理 WalletConnect v2 残留，解决“点了就报错、二维码不弹” */
export function resetWalletConnectCache() {
  if (!browser) return
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith('wc@') || k.startsWith('walletconnect')) {
      localStorage.removeItem(k)
    }
  }
}

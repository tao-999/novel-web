// src/lib/upload/bookPipeline.ts
import { browser } from '$app/environment';

/* =============================================================================
 * 环境变量
 * ========================================================================== */
const W3S_TOKEN   = (import.meta.env.VITE_WEB3STORAGE_TOKEN ?? '').toString();
const IPFS_GATEWAY = (import.meta.env.VITE_IPFS_GATEWAY ?? 'https://w3s.link/ipfs').toString();

if (browser && !W3S_TOKEN) {
  console.warn('[bookPipeline] 缺少 VITE_WEB3STORAGE_TOKEN（IPFS 上传会失败）');
}

/* =============================================================================
 * 图片：任意格式 -> WebP(85%)，最大 1024x1365
 * ========================================================================== */
export async function toWebp(
  file: File,
  maxW = 1024,
  maxH = 1365,
  quality = 0.85
): Promise<File> {
  if (file.type === 'image/webp') return file;

  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = url;
      });
      const cvs = document.createElement('canvas');
      cvs.width = img.naturalWidth;
      cvs.height = img.naturalHeight;
      const ctx = cvs.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      bmp = await createImageBitmap(cvs);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const ratio = Math.min(maxW / bmp.width, maxH / bmp.height, 1);
  const w = Math.max(1, Math.round(bmp.width * ratio));
  const h = Math.max(1, Math.round(bmp.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, w, h);

  const webpBlob: Blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b || new Blob()), 'image/webp', quality)
  );

  const finalBlob =
    webpBlob.size > 0
      ? webpBlob
      : await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), 'image/jpeg', quality)
        );

  const ext = finalBlob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = (file.name?.replace(/\.[^.]+$/, '') || 'cover') + '.' + ext;
  return new File([finalBlob], name, { type: finalBlob.type });
}

/* =============================================================================
 * 错误码定义（保留你原来的类型以兼容外层调用）
 * ========================================================================== */
export type UploadErrorCode =
  | 'USER_REJECTED'
  | 'INSUFFICIENT_FUNDS'
  | 'FUNDING_FAILED'
  | 'UPLOAD_FAILED';

export class UploadError extends Error {
  code: UploadErrorCode;
  details?: Record<string, unknown>;
  constructor(code: UploadErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'UploadError';
    this.code = code;
    this.details = details;
  }
}

/* =============================================================================
 * 工具：上传到 Web3.Storage（IPFS）
 * ========================================================================== */
async function uploadViaW3S(file: File): Promise<{ cid: string; url: string }> {
  if (!browser) throw new Error('仅浏览器端可用');
  if (!W3S_TOKEN) throw new UploadError('UPLOAD_FAILED', '缺少 VITE_WEB3STORAGE_TOKEN');

  // 动态导入，避免构建/SSR 时解析报错
  const { Web3Storage } = await import('web3.storage');
  const client = new Web3Storage({ token: W3S_TOKEN });

  // 直接单文件存储（不包目录），这样 CID 就是文件本身的 CID
  const cid = await client.put([file], { wrapWithDirectory: false });
  const url = `${IPFS_GATEWAY}/${cid}`;
  return { cid, url };
}

/* =============================================================================
 * 估价：封面(WebP) + 元数据(JSON) —— IPFS 不计费，恒为 0
 * ========================================================================== */
export type EstimateResult = {
  bytesCover: number;
  bytesMeta: number;
  bytesTotal: number;
  cost: string;  // 恒为 '0'
  token: string; // 恒为 'IPFS'
};

export async function estimateNewBookCost(params: {
  coverFile?: File;
  metaDraft: { id: string; title?: string; category?: string; intro?: string; author: string; cover?: string | null };
}): Promise<EstimateResult> {
  let coverBytes = 0;
  if (params.coverFile) {
    const webp = await toWebp(params.coverFile);
    coverBytes = webp.size;
  }

  // 仅计算 JSON 体积
  const metaObj = {
    id: params.metaDraft.id,
    title: params.metaDraft.title ?? '',
    category: params.metaDraft.category ?? null,
    intro: params.metaDraft.intro ?? null,
    cover: params.metaDraft.cover ?? null,
    author: params.metaDraft.author,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1
  };
  const metaBlob = new Blob([JSON.stringify(metaObj)], { type: 'application/json;charset=utf-8' });
  const metaFile = new File([metaBlob], `${params.metaDraft.id}.json`, { type: 'application/json' });

  const metaBytes = metaFile.size;
  const total = (coverBytes || 0) + metaBytes;

  return {
    bytesCover: coverBytes,
    bytesMeta: metaBytes,
    bytesTotal: total,
    cost: '0',
    token: 'IPFS',
  };
}

/* =============================================================================
 * 发布：封面 → JSON（全走 IPFS）
 * ========================================================================== */
export type PublishResult = {
  coverUrl?: string;
  coverTxId?: string;      // IPFS 无“交易”，这里恒为 undefined（保持兼容）
  metaCid: string;
  metaUrl: string;
  bytes: { cover: number; meta: number; total: number };
};

export async function publishNewBook(params: {
  coverFile?: File;
  meta: { id: string; title: string; category?: string; intro?: string; author: string };
}): Promise<PublishResult> {
  if (!browser) throw new Error('仅浏览器端可用');

  // 1) 预处理封面（转 WebP 压缩）
  let coverFileFinal: File | undefined;
  let coverBytes = 0;
  if (params.coverFile) {
    coverFileFinal = await toWebp(params.coverFile);
    coverBytes = coverFileFinal.size;
  }

  // 2) 先传封面（可选）
  let coverUrl: string | undefined;
  if (coverFileFinal) {
    try {
      const up = await uploadViaW3S(coverFileFinal);
      coverUrl = up.url; // https://w3s.link/ipfs/<cid>
    } catch (err: any) {
      const msg = err?.message?.toString?.() ?? String(err);
      throw new UploadError('UPLOAD_FAILED', '封面上传失败：' + msg);
    }
  }

  // 3) 组装元数据，并上传
  const metaObj = {
    id: params.meta.id,
    title: params.meta.title,
    category: params.meta.category ?? null,
    intro: params.meta.intro ?? null,
    cover: coverUrl ?? null,
    author: params.meta.author,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1
  };
  const metaBlob = new Blob([JSON.stringify(metaObj)], { type: 'application/json;charset=utf-8' });
  const metaFile = new File([metaBlob], `${params.meta.id}.json`, { type: 'application/json' });

  let metaCid = '';
  let metaUrl = '';
  try {
    const up2 = await uploadViaW3S(metaFile);
    metaCid = up2.cid;
    metaUrl = up2.url;
  } catch (err: any) {
    const msg = err?.message?.toString?.() ?? String(err);
    throw new UploadError('UPLOAD_FAILED', '元数据上传失败：' + msg);
  }

  return {
    coverUrl,
    coverTxId: undefined,
    metaCid,
    metaUrl,
    bytes: { cover: coverBytes, meta: metaFile.size, total: (coverBytes || 0) + metaFile.size },
  };
}

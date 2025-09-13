export type BookMeta = {
  id: string;
  title: string;
  author: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
  hot?: number;

  // ✅ 新增：主页弹窗里填写
  cover?: string;     // DataURL（或未来换成 IPFS 链接）
  category?: string;  // 分类
  intro?: string;     // 简介
};

export type ChapterDraft = {
  bookId: string;
  chapterNo: number;
  title: string;
  content: string;
  encrypt: boolean;
};

export type PublishResult = {
  metaCid: string;      // 假 CID（演示用）
  txHash: string;       // 假交易哈希
  sha256: string;       // 正文指纹
  words: number;
};

// 浏览器 / Node 18+ 通用；避免 SAB：复制到“新建 ArrayBuffer”
export async function sha256Hex(
  input: string | ArrayBuffer | ArrayBufferView
): Promise<string> {
  let view: Uint8Array;
  if (typeof input === 'string') {
    view = new TextEncoder().encode(input);
  } else if (input instanceof ArrayBuffer) {
    view = new Uint8Array(input);
  } else {
    view = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  const ab = new ArrayBuffer(view.byteLength);
  new Uint8Array(ab).set(view);

  const digest = await crypto.subtle.digest('SHA-256', ab);
  return '0x' + Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2,'0')).join('');
}

export function fakeCidFromSha(hex: string): string {
  const stub = hex.replace(/^0x/, '').slice(0, 46);
  return 'ipfs://bafy' + stub;
}

export async function publishChapterMock(draft: ChapterDraft, author: string): Promise<PublishResult> {
  const words = draft.content.replace(/\s+/g, '').length;
  const sha = await sha256Hex(new TextEncoder().encode(draft.content));
  const metaCid = fakeCidFromSha(sha);
  await new Promise(r => setTimeout(r, 600));
  return {
    metaCid,
    txHash: '0x' + sha.slice(2, 10) + Math.random().toString(16).slice(2, 10),
    sha256: sha,
    words
  };
}

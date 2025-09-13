// src/lib/api/book.ts
// 纯前端模型：写死数据 + RxJS 查询（不改全局 fetch，不依赖后端）

import { defer, delay, of, throwError, type Observable } from 'rxjs';

export type Chapter = { no: number; title: string };
export type Book = {
  id: string;
  title: string;
  author: string;
  intro: string;
  words?: number;
  status?: 'serial' | 'end';
  updatedAt?: string;
  tags?: string[];
  hot?: number;
  score?: number;
  chapters: Chapter[];
};

// —— 写死数据 —— //
const DB: Record<string, Book> = {
  '1': {
    id: '1',
    title: '凡人修仙传',
    author: '忘语',
    intro: '一个普通山村小子，偶然踏入修仙门派，从此开启波澜壮阔的修仙之路……',
    words: 4100000,
    status: 'end',
    updatedAt: '2025-08-01',
    tags: ['xianxia', '冒险'],
    hot: 99,
    score: 9.4,
    chapters: [
      { no: 1, title: '第一章 灵根测试' },
      { no: 2, title: '第二章 进入七玄门' }
    ]
  },
  '2': {
    id: '2',
    title: '仙逆',
    author: '耳根',
    intro: '少年王林，以凡骨逆天修道，一念成魔，一念成仙。',
    words: 3200000,
    status: 'end',
    updatedAt: '2025-07-12',
    tags: ['xianxia', '热血'],
    hot: 95,
    score: 9.2,
    chapters: [
      { no: 1, title: '第一章 离乡' },
      { no: 2, title: '第二章 修行启程' }
    ]
  }
};

/**
 * 返回 Observable<Book> 的“假请求”：
 * - 命中返回 DB[id]（带少许 delay 模拟网络）
 * - miss 时抛错（not found）
 */
export function getBook$(id: string): Observable<Book> {
  return defer(() => {
    const book = DB[id];
    if (!book) return throwError(() => new Error('not found'));
    return of(book).pipe(delay(60)); // 模拟网络延迟；不需要就改成 0
  });
}

/** Promise 版本（有时不想用 RxJS 也可直接拿） */
export async function fetchBook(id: string): Promise<Book> {
  const book = DB[id];
  if (!book) throw new Error('not found');
  await new Promise((r) => setTimeout(r, 60));
  return book;
}

// 导出只读 DB 供调试/单测
export const __BOOK_DB: Readonly<Record<string, Book>> = DB;

import { Buffer as NodeBuffer } from 'buffer';

// 给 globalThis 做类型增强（避免 any）
type G = typeof globalThis & { Buffer?: typeof NodeBuffer; global?: typeof globalThis };
const g = globalThis as G;

if (g.Buffer === undefined) g.Buffer = NodeBuffer;
if (g.global === undefined) g.global = g; // 少数组件会读取 global

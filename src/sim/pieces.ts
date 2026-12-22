// The parts of build-a-castle mode. A castle is a list of parts dropped onto a 2 m grid; each lands on whatever is below it.
import type { Castle } from './castle.ts';
import { tower, type Level } from './levels.ts';

export interface Piece { k: string; x: number; z: number; r: number }
export interface PieceKind { id: string; name: string; note: string; cost: number; w: number; d: number; h: number; make: (c: Castle, x: number, y: number, z: number, r: number) => void; icon: string }
export const GRID = 12, CELL = 2, PURSE = 420, MAX_PIECES = 90;
const wall = (c: Castle, x: number, y: number, z: number, r: number, t: number, mat: 'stone' | 'fine'): void => { if (r) c.wall(x, z - 2, x, z + 2, y, 4, t, { mat, len: 1.4 }); else c.wall(x - 2, z, x + 2, z, y, 4, t, { mat, len: 1.4 }); };
export const PIECES: PieceKind[] = [
  { id: 'w', name: 'Wall', note: 'Quick and cheap', cost: 12, w: 4, d: 2, h: 4, make: (c, x, y, z, r) => wall(c, x, y, z, r, 1.2, 'stone'), icon: '<path d="M2 10h28v14H2zM2 17h28M11 10v7M21 10v7M7 17v7M16 17v7M25 17v7"/>' },
  { id: 'W', name: 'Thick wall', note: 'Dressed stone, 2 m deep', cost: 26, w: 4, d: 2, h: 4, make: (c, x, y, z, r) => wall(c, x, y, z, r, 2, 'fine'), icon: '<path d="M2 12l6-5h22v13l-6 5H2zM2 12h22v13M24 12l6-5M2 18h22M12 12v6M17 18v7"/>' },
  { id: 't', name: 'Tower', note: 'Hollow, 4 m wide', cost: 24, w: 4, d: 4, h: 4, make: (c, x, y, z) => tower(c, x, z, 4, 4, y, 4, 0.9, { len: 1.6 }), icon: '<path d="M8 4h4v4h3V4h3v4h3V4h4v24H8zM8 14h17M8 21h17"/>' },
  { id: 'T', name: 'Strong tower', note: 'Thick dressed walls', cost: 44, w: 4, d: 4, h: 4, make: (c, x, y, z) => tower(c, x, z, 4, 4, y, 4, 1.35, { len: 1.6, mat: 'fine' }), icon: '<path d="M5 3h5v4h4V3h5v4h4V3h5v26H5zM5 13h23M5 21h23M12 13v8M20 21v8"/>' },
  { id: 'a', name: 'Archway', note: 'A wall with a way through', cost: 16, w: 4, d: 2, h: 4, make: (c, x, y, z, r) => { const q = r ? [[x, z - 2], [x, z + 2]] : [[x - 2, z], [x + 2, z]], [a, b] = q, u = r ? [0, 1] : [1, 0], at = (s: number): [number, number] => [a[0] + u[0] * s, a[1] + u[1] * s]; void b; c.wall(...at(0), ...at(0.9), y, 1.9, 1.4, { len: 0.9 }); c.wall(...at(3.1), ...at(4), y, 1.9, 1.4, { len: 0.9 }); c.arch(...at(0.9), ...at(3.1), y + 1.9, 1.0, 0.7, 1.4, 5, 'fine', 'stone', y + 4); }, icon: '<path d="M3 5h26v23h-7V18a6 6 0 0 0-12 0v10H3z"/>' },
  { id: 'b', name: 'Buttress', note: 'Leans on the wall beside it', cost: 7, w: 2, d: 2, h: 4, make: (c, x, y, z, r) => { const s = [[1, 0], [0, 1], [-1, 0], [0, -1]][r & 3]; for (let i = 0; i < 4; i++) { const L = 2 - i * 0.35, ox = x + s[0] * (1 - L / 2), oz = z + s[1] * (1 - L / 2), sx = s[0] ? L : 1, sz = s[0] ? 1 : L; c.box(ox - sx / 2, y + i, oz - sz / 2, sx, 1, sz, 'stone'); } }, icon: '<path d="M26 4v24H6l4-8h4l3-8h4l2-8z"/>' },
  { id: 'f', name: 'Timber floor', note: 'Ties walls together', cost: 6, w: 4, d: 4, h: 0.4, make: (c, x, y, z, r) => c.floor(x - 2, z - 2, x + 2, z + 2, y, 0.4, 'timber', 2, r ? 'z' : 'x'), icon: '<path d="M2 13l14-6 14 6-14 7zM2 13v3l14 7 14-7v-3M7 11l14 7M12 9l14 6"/>' },
  { id: 'm', name: 'Battlements', note: 'A low crown', cost: 4, w: 4, d: 2, h: 0.8, make: (c, x, y, z, r) => { for (const s of [-1.6, 0, 1.6]) { const a = r ? x : x + s, b = r ? z + s : z; c.box(a - (r ? 0.45 : 0.4), y, b - (r ? 0.4 : 0.45), r ? 0.9 : 0.8, 0.8, r ? 0.8 : 0.9, 'stone'); } }, icon: '<path d="M3 12h6v6h4v-6h6v6h4v-6h6v14H3z"/>' },
  { id: 'r', name: 'Spire', note: 'Slate roof for a tower', cost: 6, w: 4, d: 4, h: 4, make: (c, x, y, z) => c.spire(x, z, 1.95, y, 4, 'slate', 3), icon: '<path d="M16 2l11 26H5zM10 17h12M7.500 23h17"/>' },
  { id: 'B', name: 'Banner', note: 'What you must protect', cost: 0, w: 2, d: 2, h: 2.4, make: (c, x, y, z) => { c.banner(x, y, z); }, icon: '<path d="M8 3v26M8 4h17l-5 5 5 5H8z" fill="#b3263a"/>' },
];
export const kind = (k: string): PieceKind | undefined => PIECES.find(p => p.id === k);
/** Footprint in cells: [x0, z0, width, depth]. */
export function foot(p: Piece): [number, number, number, number] { const K = kind(p.k)!, turn = p.k !== 'b' && p.r & 1, w = (turn ? K.d : K.w) / CELL, d = (turn ? K.w : K.d) / CELL; return [p.x, p.z, w, d]; }
export function fits(p: Piece): boolean { const [x, z, w, d] = foot(p); return x >= 0 && z >= 0 && x + w <= GRID && z + d <= GRID; }
/** Height each part rests at, in order. */
export function heights(ps: Piece[]): { y: number[]; map: Float32Array } { const map = new Float32Array(GRID * GRID), y = ps.map(p => { const [x, z, w, d] = foot(p); let h = 0; for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) h = Math.max(h, map[i * GRID + j]); for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) map[i * GRID + j] = h + kind(p.k)!.h; return h; }); return { y, map }; }
export function centre(p: Piece): [number, number] { const [x, z, w, d] = foot(p); return [(x + w / 2 - GRID / 2) * CELL, (z + d / 2 - GRID / 2) * CELL]; }
export function assemble(c: Castle, ps: Piece[]): void { c.box(-24, -1.5, -24, 48, 1.5, 48, 'earth'); const { y } = heights(ps); ps.forEach((p, i) => { let [x, z] = centre(p);
  if (p.k === 'B') { const T = ps.findIndex((q, j) => { const [a, b, w, d] = foot(q); return j < i && (q.k === 't' || q.k === 'T') && Math.abs(y[j] + 4 - y[i]) < 0.01 && p.x >= a && p.x < a + w && p.z >= b && p.z < b + d; }); if (T >= 0) { [x, z] = centre(ps[T]); c.tagged(`p${i}`, () => c.floor(x - 2, z - 2, x + 2, z + 2, y[i], 0.25, 'timber', 2, 'x')); y[i] += 0.25; } } // a hollow tower gets a deck to stand the flag on
  c.tagged(`p${i}`, () => kind(p.k)!.make(c, x, y[i], z, p.r)); }); }
export const price = (ps: Piece[]): number => ps.reduce((s, p) => s + (kind(p.k)?.cost ?? 0), 0);
const A = 'abcdefghijkl';
export const encode = (ps: Piece[]): string => ps.map(p => p.k + A[p.x] + A[p.z] + p.r).join('');
export function decode(s: string): Piece[] { const out: Piece[] = []; for (let i = 0; i + 3 < s.length && out.length < MAX_PIECES; i += 4) { const p = { k: s[i], x: A.indexOf(s[i + 1]), z: A.indexOf(s[i + 2]), r: +s[i + 3] }; if (kind(p.k) && p.r >= 0 && p.r < 4 && fits(p)) out.push(p); } return out; }
export function ownLevel(name: string, ps: Piece[]): Level { return { id: 'own', region: 'barley', name, ask: 'Where is this one weak?', hint: 'Turn on the stress view and look for the stones doing the most work.', build: c => assemble(c, ps), goals: [{ kind: 'banner', tag: 'banner', amount: 1, text: 'Bring down the banner' }], engines: ['trebuchet', 'mangonel', 'ballista', 'ram'], ammo: ['granite', 'iron', 'rubble', 'fire'], budget: 9999, shots: 10, dist: [35, 160], side: 14, sky: 'barley-noon', start: { engine: 'trebuchet', dist: 110 }, par: { shots: 3, cost: 400 }, view: { r: 42, h: 15 } }; }
/** Something to start from. */
export const STARTERS: { name: string; code: string }[] = [
  { name: 'Small tower', code: 'tfe0tfe0ffe0Bfe0' },
  { name: 'Walled yard', code: 'wde1wdg1tdc0tdi0tdc0tdi0' + 'Tgf0Tgf0fgf0Bgf0' },
];

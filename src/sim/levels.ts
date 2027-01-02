// The fortresses. Each one asks a different question about how buildings stand up.
import { Castle, type Block, type MatId } from './castle.ts';
import type { EngineType, Params } from './engines.ts';
import type { Siege } from './world.ts';
import type { GunSpec } from './battery.ts';

export type RegionId = 'barley' | 'fells' | 'mere' | 'cut' | 'cinder';
export type SkyId = 'barley-dawn' | 'barley-gold' | 'barley-noon' | 'fells-snow' | 'fells-storm' | 'fells-clear' | 'mere-mist' | 'mere-dusk' | 'mere-rain' | 'cut-noon' | 'cut-gold' | 'cut-dust' | 'cut-dusk' | 'cinder-day' | 'cinder-storm' | 'cinder-night' | 'cinder-red';
/** The campaign's five regions, in the order they are played. */
export const REGIONS: { id: RegionId; name: string; about: string }[] = [
  { id: 'barley', name: 'The Barley Marches', about: 'Farmland, pale limestone and old timber' },
  { id: 'fells', name: 'Whitefell', about: 'Blue slate, deep snow and long climbs' },
  { id: 'mere', name: 'Saltmere', about: 'Brick and thatch standing in the water' },
  { id: 'cut', name: 'The Red Cut', about: 'Banded sandstone at the bottom of a canyon' },
  { id: 'cinder', name: 'The Cinderlands', about: 'Black basalt under a burning mountain' },
];
export interface Goal { kind: 'banner' | 'clear' | 'spare'; tag: string; amount: number; text: string; /** A stone only counts once it has lost this share of its height, so a tower that sinks but still stands is not down. */ lost?: number }
export interface Level {
  id: string; region: RegionId; name: string; ask: string; hint: string; build: (c: Castle) => void; goals: Goal[];
  engines: EngineType[]; ammo: string[]; budget: number; shots: number; dist: [number, number]; side: number; sky: SkyId;
  start: { engine: EngineType; params?: Params; dist: number }; par: { shots: number; cost: number }; water?: [number, number, number, number]; view?: { r: number; h: number; /** How far the castle camera looks down, in radians. */ pitch?: number };
  /** For the solver: nearest x worth aiming at, when a wall stands in front of the real target. */
  behind?: number;
  /** Said on arrival in place of the question, where something new needs explaining. */ warn?: string;
  /** Catapults that shoot back. */ guns?: GunSpec[];
  /** Goes up when a castle is rebuilt harder, so an older result can be told apart. */ rev?: number;
}
/** Nobody can run away from a castle that stands in water or on a cliff. */
export const isIsland = (l: Level): boolean => !!l.water || l.id === 'crag';
const MEN: Record<string, number> = { watch: 10, palisade: 12, props: 10, keep: 12, curtain: 20, crag: 12, bridge: 14, chapel: 9, stilts: 9, twins: 11, gate: 16, buttress: 14, stones: 9, ram: 16, miser: 12, patch: 18, core: 14, crown: 26 };
export const menOf = (l: Level): number => MEN[l.id] ?? 10;

const base = (c: Castle, x = 24, z = 24): void => { c.box(-x, -1.5, -z, x * 2, 1.5, z * 2, 'earth'); };
/** Hollow rectangular tower: four walls with keyed corners. */
export function tower(c: Castle, x: number, z: number, w: number, d: number, y: number, h: number, t: number, o: { mat?: MatId; merlons?: boolean; matAt?: (x: number, y: number, z: number) => MatId | undefined; skip?: (x: number, y: number, z: number) => boolean; course?: number; len?: number; /** How far each course steps in, per side. */ batter?: number; each?: (b: Block, course: number) => void } = {}): void {
  const W0 = w, D0 = d, n = Math.max(1, Math.round(h / (o.course ?? 1))), ch = h / n, bl = o.len ?? 1.5;
  for (let r = 0; r < n; r++) {
    const yy = y + r * ch, flip = r % 2 === 1;
    const put = (x0: number, z0: number, sx: number, sz: number): void => { const long = sx > sz, L = long ? sx : sz, k = Math.max(1, Math.round(L / bl)); for (let i = 0; i < k; i++) { const bx = long ? x0 + L * i / k : x0, bz = long ? z0 : z0 + L * i / k, ax = long ? L / k : sx, az = long ? sz : L / k, cx = bx + ax / 2, cz = bz + az / 2, cy = yy + ch / 2; if (o.skip?.(cx, cy, cz)) continue; const b = c.box(bx, yy, bz, ax, ch, az, o.matAt?.(cx, cy, cz) ?? o.mat ?? 'stone'), mid = long ? Math.abs(cx - x) < ax * 0.51 && cx < x + 0.01 : Math.abs(cz - z) < az * 0.51 && cz < z + 0.01; if (mid && r % 4 === 2 && ch > 0.8 && b.mat !== 'rubble') b.slit = long ? Math.PI / 2 : 0; o.each?.(b, r); } };
    w = W0 - 2 * r * (o.batter ?? 0); d = D0 - 2 * r * (o.batter ?? 0); const X = x - w / 2, Z = z - d / 2;
    if (flip) { put(X, Z, w, t); put(X, Z + d - t, w, t); put(X, Z + t, t, d - 2 * t); put(X + w - t, Z + t, t, d - 2 * t); }
    else { put(X, Z, t, d); put(X + w - t, Z, t, d); put(X + t, Z, w - 2 * t, t); put(X + t, Z + d - t, w - 2 * t, t); }
  }
  if (o.merlons) { const X = x - w / 2, Z = z - d / 2, top = y + h, m = o.mat ?? 'stone', p = 0.8; for (const [ax, az, sx, sz] of [[X, Z, p, t], [X + w - p, Z, p, t], [X, Z + d - t, p, t], [X + w - p, Z + d - t, p, t]]) c.box(ax, top, az, sx, p, sz, m); if (w > 4) { c.box(x - p / 2, top, Z, p, p, t, m); c.box(x - p / 2, top, Z + d - t, p, p, t, m); } if (d > 4) { c.box(X, top, z - p / 2, t, p, p, m); c.box(X + w - t, top, z - p / 2, t, p, p, m); } }
}
// ---
const banner = (text = 'Bring down the banner'): Goal => ({ kind: 'banner', tag: 'banner', amount: 1, text });

type Wall4 = [number, number, number, number];
/** Overhanging top storey carried on stone brackets: x, z, inner width and depth of the tower below, wall thickness, overhang. */
function head(c: Castle, x: number, z: number, w: number, d: number, y: number, h: number, t: number, over: number, mat: MatId = 'fine'): Wall4 {
  tower(c, x, z, w + over * 2, d + over * 2, y, h, t + over, { mat, len: 1.7, each: (b, r) => { if (r) return; const X = Math.abs(b.c[0] - x) > w / 2 - t - 0.1, Z = Math.abs(b.c[2] - z) > d / 2 - t - 0.1, sx = Math.sign(b.c[0] - x), sz = Math.sign(b.c[2] - z);
    if (X) for (let q = b.lo[2] + 0.3; q < b.hi[2] - 0.1; q += 0.75) c.trim(b, 'box', 'same', x + sx * (w / 2 + over * 0.45), y - 0.22, q, over * 0.9, 0.46, 0.3);
    if (Z) for (let q = b.lo[0] + 0.3; q < b.hi[0] - 0.1; q += 0.75) c.trim(b, 'box', 'same', q, y - 0.22, z + sz * (d / 2 + over * 0.45), 0.3, 0.46, over * 0.9); } });
  return [x, z, w + over * 2, d + over * 2];
}
/** Low battlements standing on a deck or wall top. */
function crest(c: Castle, [x, z, w, d]: Wall4, y: number, mat: MatId, t = 0.45, h = 0.8): void {
  const X = x - w / 2, Z = z - d / 2, p = 0.8; for (const [ax, az, sx, sz] of [[X, Z, p, t], [X + w - p, Z, p, t], [X, Z + d - t, p, t], [X + w - p, Z + d - t, p, t]]) c.box(ax, y, az, sx, h, sz, mat);
  for (const q of [X, X + w - t]) c.box(q, y, z - p / 2, t, h, p, mat); for (const q of [Z, Z + d - t]) c.box(x - p / 2, y, q, p, h, t, mat);
}
const deck = (c: Castle, x: number, z: number, w: number, d: number, y: number): void => c.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, 0.35, 'timber', 1.8, 'x');
/** A lit window on the side facing out from (x, z). Each stone carries its own piece, so it breaks with the wall. */
const pane = (c: Castle, b: Block, x: number, z: number, look: 'glow' | 'dark' = 'glow', w = 0.42, h = 0.7): void => { const dx = b.c[0] - x, dz = b.c[2] - z, side = b.hi[2] - b.lo[2] > b.hi[0] - b.lo[0]; if (side) c.trim(b, 'pane', look, dx > 0 ? b.hi[0] : b.lo[0], b.c[1], b.c[2], 0.1, h, w); else c.trim(b, 'pane', look, b.c[0], b.c[1], dz > 0 ? b.hi[2] : b.lo[2], w, h, 0.1); };
/** A squat tower of its own, with room on top for a catapult. */
/** A bed of heavy stone for a catapult to stand on. */
const bed = (c: Castle, x: number, z: number, w: number, d: number, y: number, core = 0): void => { c.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, 0.35, 'fine', 2.5, 'x'); if (core) { const n = Math.round(y / 1.5); for (let q = 0; q < n; q++) for (const s of [-1, 0]) c.box(x - core / 2, q * y / n, z + s * core / 2, core, y / n, core / 2, 'fine'); } /* filled in solid */ };
const battery = (c: Castle, x: number, z: number, h: number, mat: MatId = 'fine'): void => c.tagged('gun', () => { tower(c, x, z, 5.2, 5.2, 0, h, 1.5, { mat }); bed(c, x, z, 5.4, 5.4, h, 2.2); });
const last = (c: Castle): Block => c.blocks[c.blocks.length - 1];
/** Long cloth hung down a wall face that looks toward -x. */
const drape = (c: Castle, x: number, y: number, z: number, w: number, h: number): void => { let best: Block | null = null; for (const b of c.blocks) if (!b.fixed && b.lo[1] <= y && b.hi[1] >= y - 0.01 && b.lo[2] <= z && b.hi[2] >= z && Math.abs(b.lo[0] - x) < 0.3) best = b; if (best) { c.trim(best, 'box', 'cloth', x - 0.06, y - h / 2, z, 0.05, h, w); c.trim(best, 'cyl', 'iron', x - 0.1, y, z, 0.07, 0.07, w + 0.3); } };

export const LEVELS: Level[] = [
  // ---- The Barley Marches
  { id: 'watch', region: 'barley', name: 'The Watchtower', ask: 'Can you land a stone where you want it?', hint: 'Click or tap the foot of the tower to aim there, then fire.', sky: 'barley-dawn',
    build: c => { let f!: Block; base(c); c.tagged('tower', () => { tower(c, 0, 0, 4.8, 4.8, 0, 10, 0.9, { batter: 0.03 }); const H = head(c, 0, 0, 4.2, 4.2, 10, 2, 0.8, 0.55); deck(c, 0, 0, H[2], H[3], 12); f = last(c); crest(c, H, 12.35, 'stone'); }); c.banner(0, 12.35, 0);
      for (const s of [-1, 1]) { c.trim(f, 'cyl', 'iron', 1.6, 12.9, s * 1.6, 0.12, 1.1, 0.12); c.trim(f, 'cone', 'iron', 1.6, 13.5, s * 1.6, 0.7, -0.5, 0.7); c.trim(f, 'ball', 'glow', 1.6, 13.85, s * 1.6, 0.5, 0.6, 0.5); }
      c.wall(-1, 5, -1, 13, 0, 2, 1, { mat: 'rubble' }); c.wall(-1, -13, -1, -5, 0, 2, 1, { mat: 'rubble' }); },
    goals: [{ kind: 'clear', tag: 'tower', amount: 0.5, lost: 0.5, text: 'Bring down the tower' }], engines: ['trebuchet'], ammo: ['granite'], budget: 450, shots: 8, dist: [55, 150], side: 5, start: { engine: 'trebuchet', dist: 146 } /* a little short, so the first miss teaches Distance */, par: { shots: 3, cost: 380 } },

  { id: 'palisade', region: 'barley', name: 'Palisade', ask: 'What is timber afraid of?', hint: 'Stone bounces off springy timber. Try a fire pot, then wait. Each tower needs its own.', sky: 'barley-gold',
    build: c => { base(c); const lookout = (ox: number, oz: number): void => { 
      for (const z of [-3.2, 3.2]) for (const x of [-3.2, 3.2]) for (let y = 0; y < 3; y++) c.box(ox + x - 0.3, y * 2.4, oz + z - 0.3, 0.6, 2.4, 0.6, 'timber');
      for (const y of [2.4, 5.0]) { for (const z of [-3.2, 3.2]) c.box(ox - 2.9, y - 0.2, oz + z - 0.2, 5.8, 0.4, 0.4, 'timber'); for (const x of [-3.2, 3.2]) c.box(ox + x - 0.2, y - 0.2, oz - 2.9, 0.4, 0.4, 5.8, 'timber'); }
      c.floor(ox - 3.7, oz - 3.7, ox + 3.7, oz + 3.7, 7.2, 0.4, 'timber', 2.4, 'both'); for (const b of c.blocks.slice(-9)) { const ex = Math.abs(b.c[0] - ox) > 2, ez = Math.abs(b.c[2] - oz) > 2; if (ex) { const X = ox + Math.sign(b.c[0] - ox) * 3.62; for (let q = b.lo[2] + 0.2; q < b.hi[2]; q += 0.41) c.trim(b, 'box', 'wood', X, 8.05, q, 0.09, 1.1, 0.34); } if (ez) { const Z = oz + Math.sign(b.c[2] - oz) * 3.62; for (let q = b.lo[0] + 0.2; q < b.hi[0]; q += 0.41) c.trim(b, 'box', 'wood', q, 8.05, Z, 0.34, 1.1, 0.09); } }
      for (const z of [-3.4, 3.4]) for (const x of [-3.4, 3.4]) c.box(ox + x - 0.2, 7.6, oz + z - 0.2, 0.4, 2.2, 0.4, 'timber'); c.roof4(ox, oz, [[4.3, 9.8], [2.1, 11.5], [0.25, 14]], 'thatch'); c.banner(ox, 14, oz); }; lookout(-1, -6.4); lookout(2.4, 6.4);
      for (let i = 0; i < 26; i++) { const b = c.box(-9.3, 0, -13 + i, 0.6, 3.2, 0.96, 'timber'); for (const k of [-0.24, 0.24]) c.trim(b, 'cone', 'wood', -9, 3.55 + ((i * 7) % 5) * 0.04, -12.52 + i + k, 0.52, 0.8, 0.46); } for (const y of [1, 2.4]) c.box(-8.7, y, -13, 0.3, 0.3, 26, 'timber'); },
    goals: [banner('Bring down both banners')], engines: ['mangonel', 'trebuchet'], ammo: ['granite', 'fire'], budget: 420, shots: 7, dist: [35, 120], side: 9, start: { engine: 'mangonel', dist: 58 }, par: { shots: 3, cost: 260 }, view: { r: 42, h: 15 } },

  { id: 'props', region: 'barley', name: 'The Propped Granary', ask: 'How little can you break and still win?', hint: 'Someone propped it up with old timber. A bolt is cheap and exact.', sky: 'barley-noon',
    build: c => { base(c); for (const [x, z] of [[-2.4, -2.6], [-2.4, 0], [-2.4, 2.6], [0, -2.6], [0, 2.6], [2.4, -2.6], [2.4, 0], [2.4, 2.6]]) { const m: MatId = x < 0 && z === 0 ? 'rotten' : 'timber'; c.box(x - 0.3, 0, z - 0.3, 0.6, 1.7, 0.6, m); const b = c.box(x - 0.3, 1.7, z - 0.3, 0.6, 1.7, 0.6, m); c.trim(b, 'cyl', 'pale', x, 3.3, z, 1.15, 0.18, 1.15); } for (const x of [-2.4, 0, 2.4]) c.box(x - 0.45, 3.4, -3.4, 0.9, 0.6, 6.8, 'timber'); c.floor(-3, -3.4, 3, 3.4, 4, 0.5, 'timber', 2, 'x');
      tower(c, -0.2, 0, 5.4, 6.4, 4.5, 6, 0.8, { mat: 'stone', each: (b, r) => { if (b.lo[0] < -2.8) { const X = -2.93; c.trim(b, 'box', 'wood', X, b.lo[1] + (r % 3 === 0 ? 0.12 : 0.5), b.lo[2] < -3 ? -3.05 : b.hi[2] > 3 ? 3.05 : b.c[2], 0.1, r % 3 === 0 ? 0.24 : 1, r % 3 === 0 ? b.hi[2] - b.lo[2] : 0.24); } } });
      c.floor(-2.9, -3.2, 2.5, 3.2, 10.5, 0.35, 'timber', 1.8, 'x'); const R = c.gable(-3.4, 3, -3.8, 3.8, 10.85, 3, 'thatch', 3, 0.6); c.trim(R[0], 'box', 'wood', -4, 12.6, 0, 1.8, 0.22, 0.22); c.trim(R[0], 'cyl', 'wood', -4.7, 11.1, 0, 0.05, 2.8, 0.05); c.trim(R[0], 'ball', 'pale', -4.7, 9.5, 0, 0.7, 0.9, 0.7); c.banner(-0.2, 13.85, 0); },
    goals: [banner()], engines: ['ballista'], ammo: ['granite', 'iron'], budget: 260, shots: 7, dist: [30, 90], side: 5, start: { engine: 'ballista', dist: 55 }, par: { shots: 2, cost: 150 } },

  // ---- Whitefell
  { id: 'keep', region: 'fells', name: 'The Round Keep', ask: 'Batter it, or undermine it?', hint: 'Round walls shrug off single hits. Keep striking the same foot and let its own weight do the work.', sky: 'fells-snow',
    build: c => { base(c); c.ring(0, 0, 4.7, 1.8, 0, 4, 13, { matAt: (_a, y) => y < 2 ? 'stone' : 'fine' }); c.ring(0, 0, 4.3, 1.5, 4, 7, 13, { mat: 'fine' }); const n0 = c.blocks.length; c.ring(0, 0, 4.8, 1.9, 11, 2, 13, { mat: 'stone' }); for (const b of c.blocks.slice(n0, n0 + 13)) { const a = Math.atan2(b.c[2], b.c[0]); for (const q of [-0.15, 0.15]) c.trim(b, 'box', 'same', Math.cos(a + q) * 4.45, 10.7, Math.sin(a + q) * 4.45, 0.55, 0.6, 0.34, -a - q); }
      for (let i = 0; i < 13; i += 2) { const a = (i + 0.5) / 13 * 2 * Math.PI, m = c.box(Math.cos(a) * 4.45 - 0.25, 13, Math.sin(a) * 4.45 - 0.5, 0.5, 0.9, 1, 'stone', -a); void m; } c.cone(0, 0, 4.05, 13, 6, 13, 'lead', 0.6); c.box(-0.5, 19, -0.5, 1, 0.3, 1, 'lead'); c.banner(0, 19.3, 0); battery(c, -2, 10, 6); },
    goals: [banner()], engines: ['trebuchet', 'ram'], ammo: ['granite', 'iron', 'rubble'], budget: 620, shots: 10, dist: [7.6, 205], side: 11, guns: [{ at: [-2, 6.35, 10], reach: 175 }], rev: 2, warn: 'This castle shoots back. After every second shot, its catapult can smash your engine, and repairs cost a shot. Hit it twice, stand beyond its reach, or win first.', start: { engine: 'trebuchet', dist: 90 }, par: { shots: 5, cost: 400 }, view: { r: 47, h: 19 } },

  { id: 'curtain', region: 'fells', name: 'Behind the Curtain', ask: 'How do you hit what you cannot see?', hint: 'The front wall is far too thick. Lob over it: let go earlier so the stone climbs.', sky: 'fells-storm',
    build: c => { base(c, 26, 26); c.wall(-12, -14.5, -12, 14.5, 0, 10, 3, { mat: 'fine', len: 2.2, course: 1.25, merlons: true }); for (const s of [-1, 1]) { tower(c, -12, s * 17, 5, 5, 0, 13, 1.2, { mat: 'fine', len: 1.8, batter: 0.02 }); crest(c, [-12, s * 17, 4.52, 4.52], 13, 'fine'); c.roof4(-12, s * 17, [[1.75, 13], [0.3, 17.5]]); }
      for (const z of [-9, 0, 9]) drape(c, -13.5, 9, z, 2, 4.6); tower(c, 3, 0, 6.2, 6.2, 0, 4, 1.5, { mat: 'fine', len: 1.8 }); tower(c, 3, 0, 5.4, 5.4, 4, 7, 1.15, { mat: 'fine' }); deck(c, 3, 0, 5.4, 5.4, 11); c.roof4(3, 0, [[2.5, 11.35], [1.7, 12.7], [0.45, 16]], 'lead'); c.banner(3, 16, 0); c.wall(3, -10, 3, -3, 0, 4, 1, { mat: 'rubble' }); c.wall(3, 3, 3, 10, 0, 4, 1, { mat: 'rubble' }); },
    goals: [banner('Bring down the banner behind the wall')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'iron'], budget: 520, shots: 8, dist: [50, 150], side: 5, start: { engine: 'trebuchet', dist: 105 }, par: { shots: 4, cost: 420 }, rev: 2, behind: 0, view: { r: 48, h: 20, pitch: 0.24 } },

  { id: 'crag', region: 'fells', name: 'Crag Castle', ask: 'What does height cost you?', hint: 'It stands 14 m up and a long way off. More weight, longer sling, and a frame that can take it.', sky: 'fells-clear',
    build: c => { base(c); for (const [r, y, h] of [[13, 0, 5], [10.5, 5, 5], [8, 10, 4]]) c.box(-r + (13 - r) * 0.5, y, -r, r * 2, h, r * 2, 'earth'); tower(c, 3, 0, 5, 5, 14, 9, 0.9, { batter: 0.02, each: (b, r) => { if (r === 6 && Math.abs(b.c[2]) < 1) pane(c, b, 3, 0); } }); const H = head(c, 3, 0, 4.68, 4.68, 23, 1, 0.9, 0.4, 'stone'); deck(c, 3, 0, H[2], H[3], 24); c.roof4(3, 0, [[2.7, 24.35], [1.35, 26.6], [0.45, 31]], 'lead'); c.banner(3, 31, 0);
      c.ring(-2.2, 5.6, 1.9, 0.7, 14, 6, 9, { mat: 'fine' }); c.cone(-2.2, 5.6, 1.9, 20, 3.6, 9, 'shingle', 0.2); c.wall(-3.5, -6, -3.5, 3.6, 14, 3.5, 1.1, { merlons: true }); },
    goals: [banner()], engines: ['trebuchet'], ammo: ['granite', 'iron'], budget: 640, shots: 8, dist: [95, 170], side: 5, start: { engine: 'trebuchet', dist: 120 }, par: { shots: 3, cost: 500 }, rev: 2, view: { r: 62, h: 34, pitch: 0.08 } },

  // ---- Saltmere
  { id: 'bridge', region: 'mere', name: 'Three Arches', ask: 'Why do bridges fall in a row?', hint: 'Each arch pushes sideways on the next. Take one away and the pier between them has nothing to push back.', sky: 'mere-mist', water: [-26, -26, 26, 26],
    build: c => { for (const s of [-1, 1]) c.box(-6, -1.5, s > 0 ? 13.5 : -25.5, 12, 7, 12, 'earth'); for (const z of [-4.5, 4.5]) { c.box(-3.4, -1.5, z - 1.4, 6.8, 1.5, 2.8, 'earth'); c.wall(-0.8, z - 0.8, -0.8, z + 0.8, 0, 5.5, 1.6, { len: 1.6, course: 1.1, mat: 'fine' }); c.wall(0.8, z - 0.8, 0.8, z + 0.8, 0, 5.5, 1.6, { len: 1.6, course: 1.1, mat: 'fine' });
        for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const y = k * 2, q = (yy: number, r: number): [number, number, number][] => [[s * 1.6, yy, z + 0.8 * r], [s * (1.6 + 1.3 * r), yy, z + 0.12 * r], [s * (1.6 + 1.3 * r), yy, z - 0.12 * r], [s * 1.6, yy, z - 0.8 * r]]; c.hexa([...q(y, 1), ...q(y + 2, k ? 0.35 : 1)], 'fine'); } }
      c.tagged('span', () => { for (const [a, b] of [[-13.5, -5.3], [-3.7, 3.7], [5.3, 13.5]]) c.arch(0, a, 0, b, 5.5, 2.4, 0.7, 2.4, 9, 'stone', 'rubble', 9.15); for (const z of [-4.5, 4.5]) for (let y = 0; y < 3; y++) c.box(-1.2, 5.5 + y * 1.21, z - 0.8, 2.4, 1.21, 1.6, 'stone'); });
      for (const s of [-1, 1]) { tower(c, 0, s * 17.2, 5, 5, 5.5, 8, 1, { mat: 'stone', each: (b, r) => { if (r === 5 && Math.abs(b.c[0]) + Math.abs(b.c[2] - s * 17.2) < 2.7) pane(c, b, 0, s * 17.2); } }); deck(c, 0, s * 17.2, 5, 5, 13.5); c.roof4(0, s * 17.2, [[2.7, 13.85], [1.7, 15.2], [0.3, 18.5]]); } c.banner(0, 9.15, 0); },
    goals: [{ kind: 'clear', tag: 'span', amount: 0.75, text: 'Bring down three quarters of the bridge' }], engines: ['trebuchet', 'ballista'], ammo: ['granite', 'iron'], budget: 480, shots: 6, dist: [45, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 2, cost: 380 }, view: { r: 42, h: 19, pitch: 0.16 } },

  { id: 'chapel', region: 'mere', name: 'Spare the Chapel', ask: 'Which way will it fall?', hint: 'A tower falls toward the side that was knocked out from under it, and here that is where the chapel is. Hit high to push it backward, or come at it from one side.', sky: 'mere-dusk', water: [-26, -26, 26, 26],
    build: c => { base(c, 16, 14); const Z = -3.4, open = (x: number, y: number, z: number): boolean => y > 11 && y < 14 && (Math.abs(x) < 0.8 || Math.abs(z - Z) < 0.8); c.tagged('tower', () => { tower(c, 0, Z, 4.8, 4.8, 0, 4, 1.3, {}); tower(c, 0, Z, 4.4, 4.4, 4, 10, 1.05, { skip: open, matAt: (_x, y) => y > 10 && y < 11 ? 'fine' : undefined }); }); deck(c, 0, Z, 4.4, 4.4, 14); const f = c.blocks[c.blocks.length - 2]; c.trim(f, 'cone', 'gilt', 0, 12.8, Z, 1.5, 1.3, 1.5); c.trim(f, 'ball', 'iron', 0, 12.1, Z, 0.3, 0.3, 0.3); c.trim(f, 'cyl', 'iron', 0, 13.7, Z, 0.12, 0.7, 0.12); c.roof4(0, Z, [[2.4, 14.35], [1.4, 15.6], [0.32, 19]]); c.banner(0, 19, Z);
      c.tagged('chapel', () => { tower(c, -7.5, Z, 8, 5, 0, 3, 0.8, { mat: 'fine', skip: (x, y, z) => y < 2.2 && z > -1.8 && Math.abs(x + 7.5) < 0.8, each: (b, r) => { if (r === 1 && Math.abs(b.c[2] - Z) > 1.9 && Math.abs(b.c[0] + 7.5) > 1) pane(c, b, -7.5, Z); } }); c.floor(-11.5, -5.9, -3.5, -0.9, 3, 0.3, 'timber', 1.6, 'x'); const R = c.gable(-11.5, -3.5, -6, -0.8, 3.3, 3.2, 'shingle', 4, 0.3); c.trim(R[0], 'box', 'pale', -10.9, 6.9, Z, 0.7, 1, 0.7); c.trim(R[0], 'cone', 'same', -10.9, 7.9, Z, 1, 1.1, 1); }); },
    goals: [{ kind: 'clear', tag: 'tower', amount: 0.6, text: 'Bring down the bell tower' }, { kind: 'spare', tag: 'chapel', amount: 0.03, text: 'Keep the chapel standing' }], engines: ['trebuchet', 'ballista', 'mangonel'], ammo: ['granite', 'iron'], budget: 480, shots: 8, dist: [40, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 400 }, rev: 2, view: { r: 44, h: 19 } },

  { id: 'stilts', region: 'mere', name: 'The Fen Village', ask: 'What if everything stands on sticks?', hint: 'Bolts snap posts one at a time. Fire is slower but spreads.', sky: 'mere-rain', water: [-26, -26, 26, 26],
    build: c => { base(c, 14, 16); const hut = (x: number, z: number, y: number): void => { for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const m: MatId = i < 0 ? 'rotten' : 'timber'; for (let q = 0; q < y / 1.6; q++) c.box(x + i * 1.5 - 0.22, q * 1.6, z + k * 1.5 - 0.22, 0.44, 1.6, 0.44, m); } const Y = Math.ceil(y / 1.6) * 1.6; c.floor(x - 2, z - 2, x + 2, z + 2, Y, 0.3, 'timber', 2, 'z'); const f = last(c); c.trim(f, 'cyl', 'wood', x + 1.95, Y - 1.4, z + 0.4, 0.09, 3.2, 0.09); c.trim(f, 'cyl', 'wood', x + 1.95, Y - 1.4, z + 1, 0.09, 3.2, 0.09); for (let q = 0; q < 6; q++) c.trim(f, 'box', 'wood', x + 1.95, Y - 2.7 + q * 0.5, z + 0.7, 0.07, 0.07, 0.6);
        for (const [ax, az, sx, sz] of [[-1.8, -1.8, 3.6, 0.25], [-1.8, 1.55, 3.6, 0.25], [-1.8, -1.55, 0.25, 3.1], [1.55, -1.55, 0.25, 3.1]]) { const b = c.box(x + ax, Y + 0.3, z + az, sx, 1.7, sz, 'timber'); if (sx > 1) c.trim(b, 'pane', 'glow', x, Y + 1.25, az < 0 ? z + az : z + az + sz, 0.6, 0.7, 0.1); else c.trim(b, 'pane', ax < 0 ? 'glow' : 'dark', ax < 0 ? x + ax : x + ax + sx, Y + 1.1, z, 0.1, ax < 0 ? 0.6 : 1.3, 0.7); } c.gable(x - 2.4, x + 2.4, z - 2.5, z + 2.5, Y + 2, 2.3, 'thatch', 2, 0.6); c.banner(x, Y + 4.3, z); };
      hut(0, -7, 4.8); hut(3, 0, 6.4); hut(0, 7, 4.8); c.box(-0.6, 4.8, -5, 1.2, 0.3, 3, 'timber'); c.box(-0.6, 4.8, 2, 1.2, 0.3, 3, 'timber'); },
    goals: [{ kind: 'banner', tag: 'banner', amount: 2 / 3, text: 'Bring down two of the three banners' }], engines: ['ballista', 'mangonel', 'trebuchet'], ammo: ['granite', 'fire'], budget: 420, shots: 7, dist: [35, 110], side: 10, start: { engine: 'ballista', dist: 60 }, par: { shots: 4, cost: 200 } },

  // ---- The Red Cut
  { id: 'twins', region: 'cut', name: 'The Twins', ask: 'Can one tower bring down the other?', hint: 'The walkway ties them together. A tower falling sideways makes a very large hammer.', sky: 'cut-noon',
    build: c => { base(c); for (const z of [-5.2, 5.2]) { tower(c, 0, z, 4.2, 4.2, 0, 14, 0.85, { batter: 0.03, each: (b, r) => { if (r === 12 && (Math.abs(b.c[0]) < 0.9 || Math.abs(b.c[2] - z) < 0.9)) pane(c, b, 0, z, 'dark', 0.5, 0.8); } }); deck(c, 0, z, 3.4, 3.4, 14); if (z < 0) c.roof4(0, z, [[1.8, 14.35], [2.05, 15.1], [1.5, 16.2], [0.7, 17], [0.35, 18.2]]); else c.roof4(0, z, [[1.8, 14.35], [1.1, 15.6], [0.32, 18.2]]); c.banner(0, 18.2, z); }
      c.box(-0.8, 10.0, -3.4, 1.6, 0.6, 6.8, 'timber'); const w = last(c); for (const s of [-0.75, 0.75]) { c.trim(w, 'box', 'wood', s, 11.5, 0, 0.09, 0.1, 6.8); for (let q = -3; q <= 3; q++) c.trim(w, 'box', 'wood', s, 11.05, q * 1.05, 0.08, 0.95, 0.08); } },
    goals: [banner('Bring down both banners')], engines: ['trebuchet', 'mangonel', 'ballista'], ammo: ['granite', 'iron'], budget: 500, shots: 7, dist: [45, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 3, cost: 380 }, view: { r: 42, h: 18 } },

  { id: 'gate', region: 'cut', name: 'Keystone', ask: 'What holds up a gatehouse?', hint: 'The arch carries everything above it. Break the ring of the arch and the rest follows.', sky: 'cut-gold',
    build: c => { base(c); for (const s of [-1, 1]) { tower(c, 0, s * 6.2, 5, 5, 0, 11, 1.2, { mat: 'fine' }); if (s < 0) bed(c, 0, s * 6.2, 5, 5, 11, 2.6); else { crest(c, [0, s * 6.2, 5, 5], 11, 'fine'); c.roof4(0, s * 6.2, [[2, 11], [2.15, 12.2], [1.4, 13.6], [0.2, 16]]); } drape(c, -2.5, 10, s * 6.2, 2, 5.4); }
      c.tagged('arch', () => { c.wall(0, -3.7, 0, -2.4, 0, 4, 2.6, { len: 1.3 }); c.wall(0, 2.4, 0, 3.7, 0, 4, 2.6, { len: 1.3 }); const n0 = c.blocks.length; c.arch(0, -2.4, 0, 2.4, 4, 2.2, 0.8, 2.6, 7, 'stone', 'stone', 7.4); const k = c.blocks.slice(n0).find(b => Math.abs(b.c[2]) < 0.05 && b.c[1] < 7)!; c.trim(k, 'ball', 'gilt', -1.35, 6.6, 0, 0.35, 0.7, 0.7); for (let q = -4; q <= 4; q++) c.trim(k, 'box', 'iron', 0.5, 5, q * 0.5, 0.1, 3, 0.1); for (const y of [3.7, 4.5, 5.3]) c.trim(k, 'box', 'iron', 0.5, y, 0, 0.12, 0.12, 4.4); }); c.wall(0, -3.7, 0, 3.7, 7.4, 3, 1.6, { len: 1.5 }); for (let i = 0; i < 5; i++) c.box(-0.8, 10.4, -3.7 + i * 1.48, 1.6, 0.4, 1.48, 'stone'); c.banner(0, 10.8, 0);
      c.wall(0, -20, 0, -8.7, 0, 6, 1.6, { merlons: true }); c.wall(0, 8.7, 0, 20, 0, 6, 1.6, { merlons: true }); },
    goals: [banner('Bring down the gatehouse banner')], engines: ['trebuchet', 'ballista'], ammo: ['granite', 'iron'], budget: 480, shots: 8, dist: [40, 140], side: 8, guns: [{ at: [0, 11.35, -6.2], reach: 150 }], rev: 2, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 400 }, view: { r: 42, h: 16 } },

  { id: 'buttress', region: 'cut', name: 'The Great Hall', ask: 'What do buttresses do?', hint: 'One wall is left of the old hall. It is tall and thin, and it only stands because something leans on it.', sky: 'cut-dust',
    build: c => { base(c); c.wall(0, -10, 0, 10, 0, 11, 0.7, { len: 2 }); for (const b of c.blocks) if (!b.fixed && b.c[1] > 3 && b.c[1] < 9) for (const z of [-5.35, 0, 5.35]) { const a = Math.max(b.lo[2], z - (b.c[1] > 8 ? 0.55 : 1)), e = Math.min(b.hi[2], z + (b.c[1] > 8 ? 0.55 : 1)); if (e - a > 0.15) for (const s of [-0.35, 0.35]) { c.trim(b, 'box', 'glow', s, b.c[1], (a + e) / 2, 0.06, 0.94, e - a - 0.12); } }
      for (const z of [-8, -2.7, 2.7, 8]) { for (let y = 0; y < 6; y++) c.box(-0.35 - (3.2 - y * 0.42), y * 1.4, z - 0.5, 3.2 - y * 0.42, 1.4, 1, 'stone'); c.roof4(-0.95, z, [[0.42, 8.4], [0.1, 10.2]], 'stone'); } c.box(-0.5, 11, -10, 1, 0.4, 20, 'timber'); c.banner(0, 11.4, -4.5); c.banner(0, 11.4, 4.5); for (const z of [-9.4, 0, 9.4]) c.roof4(0, z, [[0.4, 11.4], [0.08, 13.6]], 'stone'); },
    goals: [banner('Bring down both banners')], engines: ['trebuchet', 'ballista', 'mangonel'], ammo: ['granite', 'iron', 'rubble'], budget: 500, shots: 8, dist: [40, 140], side: 10, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 420 } },

  { id: 'stones', region: 'cut', name: 'The Standing Stones', ask: 'How far does one push go?', hint: 'Do not break them. Tip the first one over, high up, with something heavy.', sky: 'cut-dusk',
    build: c => { base(c, 34, 10); const face = (b: Block, h: number): void => { const X = b.lo[0] - 0.02, w = 1.8; for (const s of [-1, 1]) { c.trim(b, 'box', 'dark', X, h - 1.15, s * 0.36, 0.08, 0.22, 0.42); c.trim(b, 'box', 'same', X - 0.1, h - 0.9, s * 0.38, 0.24, 0.22, 0.6); } c.trim(b, 'box', 'same', X - 0.12, h - 1.45, 0, 0.3, 0.75, 0.26); c.trim(b, 'box', 'dark', X, h - 2.1, 0, 0.08, 0.14, 0.8); for (let q = h - 3; q > 0.8; q -= 0.8) c.trim(b, 'box', 'dark', X, q, 0, 0.05, 0.08, w * 0.8); };
      for (let i = 0; i < 6; i++) { const h = 5 + i * 1.2, b = c.box(-14 + i * 3.6, 0, -0.9, 0.5 + i * 0.06, h, 1.8, 'fine'); face(b, h); c.trim(b, 'box', 'same', b.c[0], h + 0.12, 0, b.hi[0] - b.lo[0] + 0.24, 0.26, 2.05); } face(c.box(8.4, 0, -0.9, 0.9, 12, 1.8, 'fine'), 12); c.banner(8.85, 12, 0); },
    goals: [banner('Bring down the banner on the last stone')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'iron'], budget: 560, shots: 6, dist: [45, 130], side: 5, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 2, cost: 440 } },

  // ---- The Cinderlands
  { id: 'ram', region: 'cinder', name: 'The Foot of the Tower', ask: 'Where should a ram strike?', hint: 'Low hits meet the most weight. Look for the joint between two kinds of stone.', sky: 'cinder-day',
    build: c => { base(c); tower(c, 0, 0, 6, 6, 0, 11, 1.1, { matAt: (x, y) => y < 1 ? 'fine' : y < 3 && x < -1 ? 'rubble' : 'stone', each: (b, r) => { if (r === 8 && (Math.abs(b.c[0]) < 0.9 || Math.abs(b.c[2]) < 0.9)) pane(c, b, 0, 0); } }); const H = head(c, 0, 0, 6, 6, 11, 2, 1.1, 0.6); deck(c, 0, 0, H[2], H[3], 13); for (const s of [-1, 1]) for (const k of [-1, 1]) { const q = (x: number, y: number, z: number, r: number): [number, number, number][] => [[x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r]]; c.hexa([...q(s * 3.05, 13.35, k * 3.05, 0.5), ...q(s * 3.5, 16.4, k * 3.5, 0.1)], 'fine'); } c.roof4(0, 0, [[2.4, 13.35], [1.6, 14.6], [0.4, 17.6]]); c.banner(0, 17.6, 0);
      c.wall(0, 3, 0, 16, 0, 7, 1.4, { merlons: true }); c.wall(0, -16, 0, -3, 0, 7, 1.4, { merlons: true }); },
    goals: [banner()], engines: ['ram'], ammo: ['granite'], budget: 420, shots: 5, dist: [6.6, 12], side: 3, start: { engine: 'ram', dist: 7.2 }, par: { shots: 2, cost: 300 }, view: { r: 40, h: 17 } },

  { id: 'miser', region: 'cinder', name: 'The Empty Purse', ask: 'What is the least that works?', hint: 'You can afford one small engine. A cheap one that hits the right place beats a strong one that misses.', sky: 'cinder-storm',
    build: c => { base(c); tower(c, 0, 0, 4.6, 4.6, 0, 10, 0.9, { matAt: (x, y, z) => y < 2 ? z > 1.2 ? 'rubble' : 'fine' : 'stone', each: (b, r) => { if (r === 7 && (Math.abs(b.c[0]) < 0.9 || Math.abs(b.c[2]) < 0.9)) pane(c, b, 0, 0); } }); deck(c, 0, 0, 5.6, 5.6, 10); const f = c.blocks[c.blocks.length - 2]; const R = c.roof4(0, 0, [[3.1, 10.35], [1.5, 12], [0.95, 15], [0.35, 16.6]]); c.trim(R[0], 'box', 'pale', 1.9, 12, -1.6, 0.8, 2.6, 0.8); c.trim(f, 'cyl', 'iron', -2.7, 9.3, 0, 0.06, 1.4, 0.06); c.trim(f, 'ball', 'gilt', -2.7, 8.4, 0, 0.7, 0.75, 0.7); c.banner(0, 16.6, 0); c.wall(0, 2.3, 0, 12, 0, 4, 1, { merlons: true }); c.wall(0, -12, 0, -2.3, 0, 4, 1, { merlons: true }); },
    goals: [banner()], engines: ['mangonel', 'ballista', 'trebuchet'], ammo: ['granite'], budget: 215, shots: 9, dist: [35, 100], side: 6, start: { engine: 'mangonel', params: { brace: 1, twist: 45, timber: 0.18, arm: 0.26 }, dist: 48 }, par: { shots: 5, cost: 180 }, view: { r: 40, h: 16 } },

  { id: 'patch', region: 'cinder', name: 'The Mended Wall', ask: 'Where is a wall weakest?', hint: 'The rust-red patch is loose rubble under the bell. Open it up, then keep taking away what the wall above rests on.', sky: 'cinder-day',
    build: c => { base(c, 24, 26); const weak = (s: number, y: number): MatId => Math.abs(s - 18) < 3 && y < 6 ? 'rubble' : 'fine'; c.wall(0, -14, 0, 14, 0, 8, 2, { len: 1.8, matAt: weak }); c.wall(0, 0.8, 0, 7.2, 8, 3, 1.2, { len: 1.6, skip: (s, y) => y < 9 && Math.abs(s - 3.2) < 1 || y > 9 && y < 10 && Math.abs(s - 3.2) < 0.5 }); for (let i = 0; i < 5; i++) { const b = c.box(-0.9, 11, 0.8 + i * 1.28, 1.8, 0.5, 1.28, 'fine'); if (i === 2) { c.trim(b, 'cone', 'gilt', 0, 9.1, 4, 1.3, 1.2, 1.3); c.trim(b, 'ball', 'iron', 0, 8.45, 4, 0.28, 0.28, 0.28); c.trim(b, 'cyl', 'iron', 0, 10.2, 4, 0.12, 1.5, 0.12); } } for (const z of [1.5, 6.5]) c.roof4(0, z, [[0.6, 11.5], [0.1, 13.4]], 'fine'); c.banner(0, 11.5, 4); c.wall(0, -14, 0, 0.4, 8, 0.9, 0.8, {}); c.wall(0, 7.6, 0, 14, 8, 0.9, 0.8, {});
      for (const s of [-1, 1]) { tower(c, 0, s * 16.5, 5, 5, 0, 11, 1.1, { mat: 'fine' }); if (s < 0) bed(c, 0, s * 16.5, 5, 5, 11, 2.8); else { crest(c, [0, s * 16.5, 5, 5], 11, 'fine'); c.roof4(0, s * 16.5, [[2, 11], [1.2, 12.4], [0.2, 16]]); } } },
    goals: [banner('Bring down the banner above the patch')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'rubble'], budget: 480, shots: 9, dist: [50, 150], side: 17, guns: [{ at: [0, 11.35, -16.5], reach: 160 }], rev: 2, start: { engine: 'trebuchet', dist: 95 }, par: { shots: 6, cost: 400 }, view: { r: 42, h: 15 } },

  { id: 'core', region: 'cinder', name: 'The Hollow Keep', ask: 'What is it built on inside?', hint: 'The front has a wide opening, and a timber frame carries the lantern tower.', sky: 'cinder-night',
    build: c => { base(c); tower(c, 0, 0, 10, 10, 0, 7, 1.4, { mat: 'fine', skip: (x, y, z) => x < -3 && Math.abs(z) < 1.9 && y > 1 && y < 5 , len: 1.8 }); crest(c, [0, 0, 10, 10], 7, 'fine', 0.6, 1); for (const s of [-1, 1]) for (const k of [-1, 1]) c.roof4(s * 4.6, k * 4.7, [[0.3, 8], [0.06, 9.8]], 'fine');
      for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) for (let q = 0; q < 4; q++) c.box(x - 0.35, q * 1.9, z - 0.35, 0.7, 1.9, 0.7, 'timber'); for (const z of [-1.7, 1.7]) c.box(-1.35, 3.5, z - 0.2, 2.7, 0.4, 0.4, 'timber'); for (let q = 0; q < 5; q++) for (const s of [-1, 1]) c.box(-1.25, q * 1.52, s > 0 ? 0 : -1.25, 2.5, 1.52, 1.25, 'fine'); /* a pier between the posts shares the load */ c.floor(-2.4, -2.4, 2.4, 2.4, 7.6, 0.5, 'fine', 2.4, 'x'); tower(c, 0, 0, 4.4, 4.4, 8.1, 6, 1.05, { mat: 'fine', each: (b, r) => { if (r > 1 && r < 5 && (Math.abs(b.c[0]) < 0.9 || Math.abs(b.c[2]) < 0.9)) pane(c, b, 0, 0, 'glow', 0.75, 0.96); } }); deck(c, 0, 0, 4.6, 4.6, 14.1); c.roof4(0, 0, [[2.3, 14.45], [2.5, 15.2], [1.7, 16.5], [0.9, 17.3], [0.5, 18.6]], 'lead'); c.banner(0, 18.6, 0); },
    goals: [banner('Bring down the lantern tower')], engines: ['ballista', 'trebuchet', 'mangonel'], ammo: ['granite', 'iron', 'fire'], budget: 480, shots: 8, dist: [35, 130], side: 6, start: { engine: 'trebuchet', dist: 85 }, par: { shots: 4, cost: 400 }, rev: 2, view: { r: 42, h: 18 } },

  { id: 'crown', region: 'cinder', name: 'The Crown Fortress', ask: 'Everything you know, at once.', hint: 'Two rings of wall and a tall keep. You do not have to break all of it.', sky: 'cinder-red',
    build: c => { base(c, 28, 28); const g = (s: number, y: number): boolean => Math.abs(s - 15) < 1.6 && y < 4; c.wall(-15, -15, -15, 15, 0, 6, 1.8, { len: 2.2, course: 1.2, mat: 'fine', skip: g, merlons: true }); for (const s of [-1, 1]) { c.ring(-15, s * 17.55, 2.8, 1.2, 0, 9, 9, { mat: 'fine' }); bed(c, -15, s * 17.55, 5, 5, 9, 2.1); } for (const z of [-9, 9]) drape(c, -15.9, 5.4, z, 1.8, 3.6);
      c.wall(-5, -9, -5, 9, 0, 9, 1.5, { len: 2, merlons: true }); for (const s of [-1, 1]) { tower(c, -5, s * 10.8, 3.6, 3.6, 0, 12, 0.9, { mat: 'fine' }); deck(c, -5, s * 10.8, 3.6, 3.6, 12); c.roof4(-5, s * 10.8, [[2.1, 12.35], [1.2, 13.8], [0.2, 17.4]]); }
      tower(c, 4, 0, 7.4, 7.4, 0, 5, 1.5, { mat: 'fine', len: 1.8 }); tower(c, 4, 0, 7, 7, 5, 11, 1.12, { mat: 'fine', len: 1.75, each: (b, r) => { if ((r === 4 || r === 8) && (Math.abs(b.c[0] - 4) < 2 || Math.abs(b.c[2]) < 2)) pane(c, b, 4, 0); } }); const H = head(c, 4, 0, 7, 7, 16, 1, 1.1, 0.5); deck(c, 4, 0, H[2], H[3], 17); for (const s of [-1, 1]) for (const k of [-1, 1]) { c.box(4 + s * 3.2 - 0.75, 17.35, k * 3.2 - 0.75, 1.5, 2.2, 1.5, 'stone'); c.roof4(4 + s * 3.2, k * 3.2, [[0.95, 19.55], [0.1, 23]]); } c.roof4(4, 0, [[2.3, 17.35], [2.3, 18.4], [1.3, 20.6], [0.45, 25]], 'lead'); c.banner(4, 25, 0); },
    goals: [banner('Bring down the crown banner')], engines: ['trebuchet', 'mangonel', 'ballista', 'ram'], ammo: ['granite', 'iron', 'rubble', 'fire'], budget: 720, shots: 14, dist: [7, 160], side: 18, guns: [{ at: [-15, 9.35, -17.55], reach: 170 }, { at: [-15, 9.35, 17.55], reach: 170 }], rev: 2, start: { engine: 'trebuchet', dist: 110 }, par: { shots: 8, cost: 560 }, view: { r: 66, h: 25, pitch: 0.2 }, behind: 0 },
];

export function makeCastle(l: Level): Castle { const c = new Castle(); l.build(c); return c.join(); }

export interface GoalState { goal: Goal; value: number; met: boolean; failed: boolean }
export function judgeGoals(s: Siege, goals: Goal[]): GoalState[] {
  return goals.map(goal => {
    const ids = s.castle.blocks.filter(b => b.tag === goal.tag).map(b => b.id);
    if (goal.kind === 'banner') { const down = ids.filter(i => s.fell(i)).length; return { goal, value: down / ids.length, met: down >= ids.length * goal.amount - 0.01, failed: false }; }
    const moved = ids.filter(i => s.drop(i) > (goal.kind === 'spare' ? 0.5 : Math.max(1.5, (goal.lost ?? 0) * s.castle.blocks[i].c[1])) || s.owner[i] === -2 || s.tilt(i) > (goal.kind === 'spare' ? 30 : 60)).length / Math.max(1, ids.length);
    return goal.kind === 'clear' ? { goal, value: moved, met: moved >= goal.amount, failed: false } : { goal, value: moved, met: moved <= goal.amount, failed: moved > goal.amount };
  });
}

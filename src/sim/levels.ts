// The fortresses. Each one asks a different question about how buildings stand up.
import { Castle, type MatId } from './castle.ts';
import type { EngineType, Params } from './engines.ts';
import type { Siege } from './world.ts';

export type SkyId = 'dawn' | 'noon' | 'gold' | 'dusk' | 'storm' | 'snow';
export interface Goal { kind: 'banner' | 'clear' | 'spare'; tag: string; amount: number; text: string }
export interface Level {
  id: string; name: string; ask: string; hint: string; build: (c: Castle) => void; goals: Goal[];
  engines: EngineType[]; ammo: string[]; budget: number; shots: number; dist: [number, number]; side: number; sky: SkyId;
  start: { engine: EngineType; params?: Params; dist: number }; par: { shots: number; cost: number }; water?: [number, number, number, number]; view?: { r: number; h: number };
  /** For the solver: nearest x worth aiming at, when a wall stands in front of the real target. */
  behind?: number;
}

const base = (c: Castle, x = 24, z = 24): void => { c.box(-x, -1.5, -z, x * 2, 1.5, z * 2, 'earth'); };
/** Hollow rectangular tower: four walls with keyed corners. */
export function tower(c: Castle, x: number, z: number, w: number, d: number, y: number, h: number, t: number, o: { mat?: MatId; merlons?: boolean; matAt?: (x: number, y: number, z: number) => MatId | undefined; skip?: (x: number, y: number, z: number) => boolean; course?: number; len?: number } = {}): void {
  const n = Math.max(1, Math.round(h / (o.course ?? 1))), ch = h / n, bl = o.len ?? 1.5;
  for (let r = 0; r < n; r++) {
    const yy = y + r * ch, flip = r % 2 === 1;
    const put = (x0: number, z0: number, sx: number, sz: number): void => { const long = sx > sz, L = long ? sx : sz, k = Math.max(1, Math.round(L / bl)); for (let i = 0; i < k; i++) { const bx = long ? x0 + L * i / k : x0, bz = long ? z0 : z0 + L * i / k, ax = long ? L / k : sx, az = long ? sz : L / k, cx = bx + ax / 2, cz = bz + az / 2, cy = yy + ch / 2; if (o.skip?.(cx, cy, cz)) continue; const b = c.box(bx, yy, bz, ax, ch, az, o.matAt?.(cx, cy, cz) ?? o.mat ?? 'stone'), mid = long ? Math.abs(cx - x) < ax * 0.51 && cx < x + 0.01 : Math.abs(cz - z) < az * 0.51 && cz < z + 0.01; if (mid && r % 4 === 2 && ch > 0.8 && b.mat !== 'rubble') b.slit = long ? Math.PI / 2 : 0; } };
    const X = x - w / 2, Z = z - d / 2;
    if (flip) { put(X, Z, w, t); put(X, Z + d - t, w, t); put(X, Z + t, t, d - 2 * t); put(X + w - t, Z + t, t, d - 2 * t); }
    else { put(X, Z, t, d); put(X + w - t, Z, t, d); put(X + t, Z, w - 2 * t, t); put(X + t, Z + d - t, w - 2 * t, t); }
  }
  if (o.merlons) { const X = x - w / 2, Z = z - d / 2, top = y + h, m = o.mat ?? 'stone', p = 0.8; for (const [ax, az, sx, sz] of [[X, Z, p, t], [X + w - p, Z, p, t], [X, Z + d - t, p, t], [X + w - p, Z + d - t, p, t]]) c.box(ax, top, az, sx, p, sz, m); if (w > 4) { c.box(x - p / 2, top, Z, p, p, t, m); c.box(x - p / 2, top, Z + d - t, p, p, t, m); } if (d > 4) { c.box(X, top, z - p / 2, t, p, p, m); c.box(X + w - t, top, z - p / 2, t, p, p, m); } }
}
/** Timber floor resting on the tower's walls, and a banner on top. */
const cap = (c: Castle, x: number, z: number, w: number, d: number, y: number, tag = 'banner'): void => { c.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, 0.35, 'timber', 1.8, 'x'); c.banner(x, y + 0.35, z, tag); };
const banner = (text = 'Bring down the banner'): Goal => ({ kind: 'banner', tag: 'banner', amount: 1, text });
const roof = (c: Castle, x0: number, x1: number, z0: number, z1: number, y: number, h: number): void => { const n = Math.round((x1 - x0) / 2), m = (z0 + z1) / 2; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; c.hexa([[a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0], [a, y + h, m + 0.15], [b, y + h, m + 0.15], [b, y + h, m - 0.15], [a, y + h, m - 0.15]], 'slate'); } };

export const LEVELS: Level[] = [
  { id: 'watch', name: 'The Watchtower', ask: 'Can you land a stone where you want it?', hint: 'Take a test shot, then move Distance until the dotted path meets the foot of the tower.', sky: 'dawn',
    build: c => { base(c); tower(c, 0, 0, 4.4, 4.4, 0, 12, 0.9, {}); cap(c, 0, 0, 4.4, 4.4, 12); c.wall(-1, 5, -1, 13, 0, 2, 1, { mat: 'rubble' }); c.wall(-1, -13, -1, -5, 0, 2, 1, { mat: 'rubble' }); },
    goals: [banner()], engines: ['trebuchet'], ammo: ['granite'], budget: 450, shots: 8, dist: [55, 150], side: 5, start: { engine: 'trebuchet', dist: 129 }, par: { shots: 3, cost: 380 } },

  { id: 'palisade', name: 'Palisade', ask: 'What is timber afraid of?', hint: 'Stone bounces off springy timber. Try a fire pot, then wait.', sky: 'gold',
    build: c => { base(c); for (const z of [-3.2, 3.2]) for (const x of [-3.2, 3.2]) for (let y = 0; y < 3; y++) c.box(x - 0.3, y * 2.4, z - 0.3, 0.6, 2.4, 0.6, 'timber');
      for (const y of [2.4, 5.0]) { for (const z of [-3.2, 3.2]) c.box(-2.9, y - 0.2, z - 0.2, 5.8, 0.4, 0.4, 'timber'); for (const x of [-3.2, 3.2]) c.box(x - 0.2, y - 0.2, -2.9, 0.4, 0.4, 5.8, 'timber'); }
      c.floor(-3.7, -3.7, 3.7, 3.7, 7.2, 0.4, 'timber', 2.4, 'both'); for (const z of [-3.4, 3.4]) for (const x of [-3.4, 3.4]) c.box(x - 0.2, 7.6, z - 0.2, 0.4, 2.2, 0.4, 'timber'); c.spire(0, 0, 3.8, 9.8, 2.4, 'timber', 2); c.banner(0, 7.6, 0);
      for (let i = 0; i < 26; i++) c.box(-9.3, 0, -13 + i, 0.6, 3.2, 0.96, 'timber'); for (const y of [1, 2.4]) c.box(-8.7, y, -13, 0.3, 0.3, 26, 'timber'); },
    goals: [banner()], engines: ['mangonel', 'trebuchet'], ammo: ['granite', 'fire'], budget: 420, shots: 6, dist: [35, 120], side: 5, start: { engine: 'mangonel', dist: 58 }, par: { shots: 2, cost: 260 } },

  { id: 'props', name: 'The Leaning Granary', ask: 'How little can you break and still win?', hint: 'Someone propped it up with old timber. A bolt is cheap and exact.', sky: 'dawn',
    build: c => { base(c); for (const [x, z] of [[-2.4, -2.6], [-2.4, 0], [-2.4, 2.6], [2.4, -2.6], [2.4, 2.6]]) { c.box(x - 0.3, 0, z - 0.3, 0.6, 1.7, 0.6, x < 0 ? 'rotten' : 'timber'); c.box(x - 0.3, 1.7, z - 0.3, 0.6, 1.7, 0.6, x < 0 ? 'rotten' : 'timber'); } for (const x of [-2.4, 2.4]) c.box(x - 0.45, 3.4, -3.4, 0.9, 0.6, 6.8, 'timber'); c.floor(-3, -3.4, 3, 3.4, 4, 0.5, 'timber', 2, 'x'); tower(c, -0.2, 0, 5.4, 6.4, 4.5, 6, 0.8, { mat: 'stone' }); c.floor(-2.9, -3.2, 2.5, 3.2, 10.5, 0.35, 'timber', 1.8, 'x'); c.banner(-0.4, 10.85, 0); },
    goals: [banner()], engines: ['ballista'], ammo: ['granite', 'iron'], budget: 260, shots: 6, dist: [30, 90], side: 5, start: { engine: 'ballista', dist: 55 }, par: { shots: 2, cost: 150 } },

  { id: 'bridge', name: 'Three Arches', ask: 'Why do bridges fall in a row?', hint: 'Each arch pushes sideways on the next. Take one away and the pier between them has nothing to push back.', sky: 'gold', water: [-26, -26, 26, 26],
    build: c => { for (const s of [-1, 1]) c.box(-6, -1.5, s > 0 ? 13.5 : -25.5, 12, 7, 12, 'earth'); for (const z of [-4.5, 4.5]) { c.box(-2.5, -1.5, z - 1.4, 5, 1.5, 2.8, 'earth'); c.wall(-0.8, z - 0.8, -0.8, z + 0.8, 0, 5.5, 1.6, { len: 1.6, course: 1.1, mat: 'fine' }); c.wall(0.8, z - 0.8, 0.8, z + 0.8, 0, 5.5, 1.6, { len: 1.6, course: 1.1, mat: 'fine' }); }
      c.tagged('span', () => { for (const [a, b] of [[-13.5, -5.3], [-3.7, 3.7], [5.3, 13.5]]) c.arch(0, a, 0, b, 5.5, 2.4, 0.7, 2.4, 9, 'stone', 'rubble', 9.15); for (const z of [-4.5, 4.5]) for (let y = 0; y < 3; y++) c.box(-1.2, 5.5 + y * 1.21, z - 0.8, 2.4, 1.21, 1.6, 'stone'); }); c.banner(0, 9.15, 0); },
    goals: [{ kind: 'clear', tag: 'span', amount: 0.75, text: 'Bring down three quarters of the bridge' }], engines: ['trebuchet', 'ballista'], ammo: ['granite', 'iron'], budget: 480, shots: 6, dist: [45, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 2, cost: 380 } },

  { id: 'curtain', name: 'Behind the Curtain', ask: 'How do you hit what you cannot see?', hint: 'The front wall is far too thick. Lob over it: let go earlier so the stone climbs.', sky: 'storm',
    build: c => { base(c, 26, 26); c.wall(-12, -16, -12, 16, 0, 10, 3, { mat: 'fine', len: 2.2, course: 1.25, merlons: true }); tower(c, 3, 0, 5, 5, 0, 11, 0.9, { mat: 'stone' }); cap(c, 3, 0, 5, 5, 11); c.wall(3, -10, 3, -3, 0, 4, 1, { mat: 'rubble' }); c.wall(3, 3, 3, 10, 0, 4, 1, { mat: 'rubble' }); },
    goals: [banner('Bring down the banner behind the wall')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'iron'], budget: 520, shots: 8, dist: [50, 150], side: 5, start: { engine: 'trebuchet', dist: 105 }, par: { shots: 3, cost: 420 }, behind: 0 },

  { id: 'keep', name: 'The Round Keep', ask: 'Batter it, or undermine it?', hint: 'Round walls shrug off single hits. Keep striking the same foot and let its own weight do the work.', sky: 'snow',
    build: c => { base(c); c.ring(0, 0, 4.2, 1.3, 0, 13, 13, { merlons: true, matAt: (_a, y) => y < 2 ? 'stone' : 'fine' }); c.box(-4, 13, -0.5, 8, 0.4, 0.99, 'timber'); c.banner(0, 13.4, 0); },
    goals: [banner()], engines: ['trebuchet', 'ram'], ammo: ['granite', 'iron', 'rubble'], budget: 620, shots: 9, dist: [7.6, 150], side: 4, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 480 } },

  { id: 'crag', name: 'Crag Castle', ask: 'What does height cost you?', hint: 'It stands 14 m up and a long way off. More weight, longer sling, and a frame that can take it.', sky: 'snow',
    build: c => { base(c); for (const [r, y, h] of [[13, 0, 5], [10.5, 5, 5], [8, 10, 4]]) c.box(-r + (13 - r) * 0.5, y, -r, r * 2, h, r * 2, 'earth'); tower(c, 3, 0, 5, 5, 14, 9, 0.9, { merlons: false }); cap(c, 3, 0, 5, 5, 23); c.wall(-3.5, -6, -3.5, 6, 14, 3.5, 1.1, { merlons: true }); },
    goals: [banner()], engines: ['trebuchet'], ammo: ['granite', 'iron'], budget: 640, shots: 8, dist: [95, 170], side: 5, start: { engine: 'trebuchet', dist: 120 }, par: { shots: 3, cost: 500 }, view: { r: 60, h: 26 } },

  { id: 'chapel', name: 'Spare the Chapel', ask: 'Which way will it fall?', hint: 'A tower falls toward the side that was knocked out from under it, and here that is where the chapel is. Hit high to push it backward, or come at it from one side.', sky: 'dusk',
    build: c => { base(c); c.tagged('tower', () => tower(c, 0, -3.4, 4.4, 4.4, 0, 14, 0.9, {})); cap(c, 0, -3.4, 4.4, 4.4, 14);
      c.tagged('chapel', () => { tower(c, -7.5, -3.4, 8, 5, 0, 3, 0.8, { mat: 'fine', skip: (x, y, z) => y < 2.2 && z > -1.8 && Math.abs(x + 7.5) < 0.8 }); c.floor(-11.5, -5.9, -3.5, -0.9, 3, 0.3, 'timber', 1.6, 'x'); roof(c, -11.5, -3.5, -5.9, -0.9, 3.3, 2); }); },
    goals: [{ kind: 'clear', tag: 'tower', amount: 0.6, text: 'Bring down the tower' }, { kind: 'spare', tag: 'chapel', amount: 0.03, text: 'Keep the chapel standing' }], engines: ['trebuchet', 'ballista', 'mangonel'], ammo: ['granite', 'iron'], budget: 480, shots: 8, dist: [40, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 400 }, view: { r: 44, h: 18 } },

  { id: 'twins', name: 'The Twins', ask: 'Can one tower bring down the other?', hint: 'The walkway ties them together. A tower falling sideways makes a very large hammer.', sky: 'dawn',
    build: c => { base(c); for (const z of [-5.2, 5.2]) { tower(c, 0, z, 4, 4, 0, 14, 0.85, {}); cap(c, 0, z, 4, 4, 14); } c.box(-0.8, 10.0, -3.2, 1.6, 0.6, 6.4, 'timber'); },
    goals: [banner('Bring down both banners')], engines: ['trebuchet', 'mangonel', 'ballista'], ammo: ['granite', 'iron'], budget: 500, shots: 7, dist: [45, 140], side: 14, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 3, cost: 380 } },

  { id: 'gate', name: 'Keystone', ask: 'What holds up a gatehouse?', hint: 'The arch carries everything above it. Break the ring of the arch and the rest follows.', sky: 'gold',
    build: c => { base(c); tower(c, 0, -6.2, 5, 5, 0, 11, 1.2, { merlons: true, mat: 'fine' }); tower(c, 0, 6.2, 5, 5, 0, 11, 1.2, { merlons: true, mat: 'fine' });
      c.tagged('arch', () => { c.wall(0, -3.7, 0, -2.4, 0, 4, 2.6, { len: 1.3 }); c.wall(0, 2.4, 0, 3.7, 0, 4, 2.6, { len: 1.3 }); c.arch(0, -2.4, 0, 2.4, 4, 2.2, 0.8, 2.6, 7, 'stone', 'stone', 7.4); }); c.wall(0, -3.7, 0, 3.7, 7.4, 3, 1.6, { len: 1.5 }); for (let i = 0; i < 5; i++) c.box(-0.8, 10.4, -3.7 + i * 1.48, 1.6, 0.4, 1.48, 'stone'); c.banner(0, 10.8, 0);
      c.wall(0, -20, 0, -8.7, 0, 6, 1.6, { merlons: true }); c.wall(0, 8.7, 0, 20, 0, 6, 1.6, { merlons: true }); },
    goals: [banner('Bring down the gatehouse banner')], engines: ['trebuchet', 'ballista'], ammo: ['granite', 'iron'], budget: 480, shots: 8, dist: [40, 140], side: 5, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 400 } },

  { id: 'ram', name: 'The Foot of the Tower', ask: 'Where should a ram strike?', hint: 'Low hits meet the most weight. Look for the joint between two kinds of stone.', sky: 'storm',
    build: c => { base(c); tower(c, 0, 0, 6, 6, 0, 13, 1.1, { matAt: (x, y) => y < 1 ? 'fine' : y < 3 && x < -1 ? 'rubble' : 'stone' }); cap(c, 0, 0, 6, 6, 13); c.wall(0, 3, 0, 16, 0, 7, 1.4, { merlons: true }); c.wall(0, -16, 0, -3, 0, 7, 1.4, { merlons: true }); },
    goals: [banner()], engines: ['ram'], ammo: ['granite'], budget: 420, shots: 5, dist: [6.6, 12], side: 3, start: { engine: 'ram', dist: 7.2 }, par: { shots: 2, cost: 300 } },

  { id: 'stilts', name: 'The Fen Village', ask: 'What if everything stands on sticks?', hint: 'Bolts snap posts one at a time. Fire is slower but spreads.', sky: 'dusk', water: [-26, -26, 26, 26],
    build: c => { base(c, 14, 16); const hut = (x: number, z: number, y: number): void => { for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const m: MatId = i < 0 ? 'rotten' : 'timber'; for (let q = 0; q < y / 1.6; q++) c.box(x + i * 1.5 - 0.22, q * 1.6, z + k * 1.5 - 0.22, 0.44, 1.6, 0.44, m); } const Y = Math.ceil(y / 1.6) * 1.6; c.floor(x - 2, z - 2, x + 2, z + 2, Y, 0.3, 'timber', 2, 'z'); for (const [ax, az, sx, sz] of [[-1.8, -1.8, 3.6, 0.25], [-1.8, 1.55, 3.6, 0.25], [-1.8, -1.55, 0.25, 3.1], [1.55, -1.55, 0.25, 3.1]]) c.box(x + ax, Y + 0.3, z + az, sx, 1.7, sz, 'timber'); c.floor(x - 1.9, z - 1.9, x + 1.9, z + 1.9, Y + 2, 0.25, 'timber', 1.9, 'z'); c.banner(x, Y + 2.25, z); };
      hut(0, -7, 4.8); hut(3, 0, 6.4); hut(0, 7, 4.8); c.box(-0.6, 4.8, -5, 1.2, 0.3, 3, 'timber'); c.box(-0.6, 4.8, 2, 1.2, 0.3, 3, 'timber'); },
    goals: [{ kind: 'banner', tag: 'banner', amount: 2 / 3, text: 'Bring down two of the three banners' }], engines: ['ballista', 'mangonel', 'trebuchet'], ammo: ['granite', 'fire'], budget: 420, shots: 7, dist: [35, 110], side: 10, start: { engine: 'ballista', dist: 60 }, par: { shots: 4, cost: 200 } },

  { id: 'buttress', name: 'The Great Hall', ask: 'What do buttresses do?', hint: 'The hall wall is tall and thin. It only stands because something leans on it.', sky: 'noon',
    build: c => { base(c); c.wall(0, -10, 0, 10, 0, 11, 0.7, { len: 2 }); for (const z of [-8, -2.7, 2.7, 8]) { for (let y = 0; y < 6; y++) c.box(-0.35 - (3.2 - y * 0.42), y * 1.4, z - 0.5, 3.2 - y * 0.42, 1.4, 1, 'stone'); } c.box(-0.5, 11, -10, 1, 0.4, 20, 'timber'); c.banner(0, 11.4, -4.5); c.banner(0, 11.4, 4.5); },
    goals: [banner('Bring down both banners')], engines: ['trebuchet', 'ballista', 'mangonel'], ammo: ['granite', 'iron', 'rubble'], budget: 500, shots: 8, dist: [40, 140], side: 10, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 4, cost: 420 } },

  { id: 'patch', name: 'The Mended Wall', ask: 'Where is a wall weakest?', hint: 'The darker patch is loose rubble under the banner. Open it up, then keep taking away what the wall above rests on.', sky: 'noon',
    build: c => { base(c, 24, 26); const weak = (s: number, y: number): MatId => Math.abs(s - 18) < 3 && y < 6 ? 'rubble' : 'fine'; c.wall(0, -14, 0, 14, 0, 8, 2, { len: 1.8, matAt: weak }); c.wall(0, 0.8, 0, 7.2, 8, 3, 1.2, { len: 1.6 }); for (let i = 0; i < 5; i++) c.box(-0.9, 11, 0.8 + i * 1.28, 1.8, 0.5, 1.28, 'fine'); c.banner(0, 11.5, 4); c.wall(0, -14, 0, 0.4, 8, 0.9, 0.8, {}); c.wall(0, 7.6, 0, 14, 8, 0.9, 0.8, {}); tower(c, 0, -16.5, 5, 5, 0, 11, 1.1, { mat: 'fine', merlons: true }); tower(c, 0, 16.5, 5, 5, 0, 11, 1.1, { mat: 'fine', merlons: true }); },
    goals: [banner('Bring down the banner above the patch')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'rubble'], budget: 480, shots: 9, dist: [50, 150], side: 5, start: { engine: 'trebuchet', dist: 95 }, par: { shots: 6, cost: 400 } },

  { id: 'core', name: 'The Hollow Keep', ask: 'What is it built on inside?', hint: 'The front has a wide opening, and a timber frame carries the lantern tower.', sky: 'dusk',
    build: c => { base(c); tower(c, 0, 0, 10, 10, 0, 7, 1.4, { mat: 'fine', skip: (x, y, z) => x < -3 && Math.abs(z) < 2.4 && y > 1 && y < 5 , len: 1.8 });
      for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) for (let q = 0; q < 4; q++) c.box(x - 0.35, q * 1.9, z - 0.35, 0.7, 1.9, 0.7, 'timber'); for (const z of [-1.7, 1.7]) c.box(-1.35, 3.5, z - 0.2, 2.7, 0.4, 0.4, 'timber'); c.floor(-2.4, -2.4, 2.4, 2.4, 7.6, 0.5, 'timber', 2.4, 'x'); tower(c, 0, 0, 4.2, 4.2, 8.1, 6, 0.8, {}); cap(c, 0, 0, 4.2, 4.2, 14.1); },
    goals: [banner('Bring down the lantern tower')], engines: ['ballista', 'trebuchet', 'mangonel'], ammo: ['granite', 'iron', 'fire'], budget: 480, shots: 7, dist: [35, 130], side: 6, start: { engine: 'trebuchet', dist: 85 }, par: { shots: 4, cost: 400 } },

  { id: 'stones', name: 'The Standing Stones', ask: 'How far does one push go?', hint: 'Do not break them. Tip the first one over, high up, with something heavy.', sky: 'gold',
    build: c => { base(c, 34, 10); for (let i = 0; i < 6; i++) { const h = 5 + i * 1.2; c.box(-14 + i * 3.6, 0, -0.9, 0.5 + i * 0.06, h, 1.8, 'fine'); } c.box(8.4, 0, -0.9, 0.9, 12, 1.8, 'fine'); c.banner(8.85, 12, 0); },
    goals: [banner('Bring down the banner on the last stone')], engines: ['trebuchet', 'mangonel'], ammo: ['granite', 'iron'], budget: 560, shots: 6, dist: [45, 130], side: 5, start: { engine: 'trebuchet', dist: 90 }, par: { shots: 2, cost: 440 } },

  { id: 'miser', name: 'The Empty Purse', ask: 'What is the least that works?', hint: 'You can afford one small engine. A cheap one that hits the right place beats a strong one that misses.', sky: 'storm',
    build: c => { base(c); tower(c, 0, 0, 4.6, 4.6, 0, 10, 0.9, { matAt: (x, y, z) => y < 2 ? z > 1.2 ? 'rubble' : 'fine' : 'stone' }); cap(c, 0, 0, 4.6, 4.6, 10); c.wall(0, 2.3, 0, 12, 0, 4, 1, {}); c.wall(0, -12, 0, -2.3, 0, 4, 1, {}); },
    goals: [banner()], engines: ['mangonel', 'ballista', 'trebuchet'], ammo: ['granite'], budget: 215, shots: 9, dist: [35, 100], side: 6, start: { engine: 'mangonel', params: { brace: 1, twist: 45, timber: 0.18, arm: 0.26 }, dist: 48 }, par: { shots: 5, cost: 180 } },

  { id: 'crown', name: 'The Crown Fortress', ask: 'Everything you know, at once.', hint: 'Two rings of wall and a tall keep. You do not have to break all of it.', sky: 'gold',
    build: c => { base(c, 28, 28); const g = (s: number, y: number): boolean => Math.abs(s - 15) < 1.6 && y < 4; c.wall(-15, -15, -15, 15, 0, 6, 1.8, { len: 2.2, course: 1.2, mat: 'fine', skip: g, merlons: true }); for (const z of [-15, 15]) c.ring(-15, z * 1.17, 2.7, 0.9, 0, 9, 9, { merlons: true });
      c.wall(-5, -9, -5, 9, 0, 9, 1.5, { len: 2, merlons: true }); tower(c, 4, 0, 7, 7, 0, 16, 1.1, { mat: 'stone', len: 1.75, matAt: (_x, y) => y < 2 ? 'fine' : undefined }); cap(c, 4, 0, 7, 7, 16); c.tagged('well', () => { c.wall(4, 7, 4, 9, 0, 2, 1.2, {}); }); },
    goals: [banner('Bring down the crown banner')], engines: ['trebuchet', 'mangonel', 'ballista', 'ram'], ammo: ['granite', 'iron', 'rubble', 'fire'], budget: 720, shots: 10, dist: [7, 160], side: 12, start: { engine: 'trebuchet', dist: 110 }, par: { shots: 5, cost: 560 }, view: { r: 52, h: 22 }, behind: 0 },
];

export function makeCastle(l: Level): Castle { const c = new Castle(); l.build(c); return c.join(); }

export interface GoalState { goal: Goal; value: number; met: boolean; failed: boolean }
export function judgeGoals(s: Siege, goals: Goal[]): GoalState[] {
  return goals.map(goal => {
    const ids = s.castle.blocks.filter(b => b.tag === goal.tag).map(b => b.id);
    if (goal.kind === 'banner') { const down = ids.filter(i => s.fell(i)).length; return { goal, value: down / ids.length, met: down >= ids.length * goal.amount - 0.01, failed: false }; }
    const moved = ids.filter(i => s.drop(i) > (goal.kind === 'spare' ? 0.5 : 1.5) || s.owner[i] === -2 || s.tilt(i) > (goal.kind === 'spare' ? 30 : 60)).length / Math.max(1, ids.length);
    return goal.kind === 'clear' ? { goal, value: moved, met: moved >= goal.amount, failed: false } : { goal, value: moved, met: moved <= goal.amount, failed: moved > goal.amount };
  });
}

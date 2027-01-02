// Proves each fortress can be beaten: tries many engine designs and aim points, repeating the same aim like a patient player.
// node tools/solve.ts [level ids or all] [sloppiness in metres]
import { LEVELS, makeCastle, judgeGoals, type Level } from '../src/sim/levels.ts'; import { Siege, initPhysics, tune } from '../src/sim/world.ts';
import { AMMO, buildEngine, dragFactor, flight, type EngineType, type Params, type Release } from '../src/sim/engines.ts';
await initPhysics();
const DES: Record<EngineType, Params[]> = {
  trebuchet: [{}, { cw: 6.5, ball: 130, timber: .25, arm: .36 }, { pin: 22 }, { pin: 52 }, { cw: 8, ball: 90, timber: .28, arm: .38, long: 9.5, sling: 8 }, { cw: 3, ball: 50, timber: .16, arm: .27, brace: 1 }],
  mangonel: [{}, { stop: 50 }, { twist: 100, ball: 50, arm: .36 }, { twist: 110, ball: 30, arm: .36, stop: 70 }, { twist: 45, timber: .18, arm: .26, brace: 1 }],
  ballista: [{}, { twist: 24, arm: .2, ball: 20 }, { elev: 4 }, { elev: 20 }], ram: [{}, { log: 2200, timber: .22, draw: 48 }, { aim: 2 }, { aim: 0.8 }],
};
const cache = new Map<string, { r: Release; cost: number; ok: boolean; mass: number } | null>();
function shoot(type: EngineType, p: Params): { r: Release; cost: number; ok: boolean; mass: number } | null { const k = type + JSON.stringify(p); if (!cache.has(k)) { const e = buildEngine(type, p); e.fire(); while (!e.done && !e.released) e.step(); for (let i = 0; i < 9000 && !e.done; i++) e.step(); cache.set(k, e.released && e.released.speed > 8 ? { r: e.released, cost: e.cost, ok: !e.truss.broke.length, mass: e.shotMass } : null); } return cache.get(k)!; }
let seed = 7; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
const CAP = Number(process.argv[4] ?? 1e9); if (process.argv[5]) tune.blow = Number(process.argv[5]); if (process.argv[6]) tune.load = Number(process.argv[6]);
const slop = Number(process.argv[3] ?? 0.6), want = process.argv[2] ?? 'all';
export interface Win { type: EngineType; design: number; ammo: string; ty: number; tz: number; dist: number; shots: number; cost: number }
function play(l: Level, fireOne: (s: Siege, n: number) => void): number {
  const s = new Siege(makeCastle(l)); let won = 0; for (let n = 1; n <= l.shots && !won; n++) { fireOne(s, n); let k = 0; do { s.step(); k++; } while ((!s.calm || k < 40) && k < 60 * 30); const g = judgeGoals(s, l.goals); if (g.some(q => q.failed)) break; if (g.every(q => q.met)) won = n; } s.free(); return won;
}
for (const l of LEVELS) {
  if (want !== 'all' && !want.split(',').includes(l.id)) continue; const t0 = performance.now(), wins: Win[] = []; let tried = 0; const jobs: (() => void)[] = [];
  const c = makeCastle(l), solid = c.blocks.filter(b => !b.fixed && b.tag !== 'chapel' && b.c[0] > (l.behind ?? -99)), gy = l.id === 'crag' ? 14 : 0;
  for (const type of l.engines) for (const [di, d] of DES[type].entries()) {
    if (type === 'ram') { const e = buildEngine('ram', d); if (e.cost > l.budget) continue; for (const z of [0, 1.5]) { jobs.push(() => { tried++; const n = play(l, s => { const front = Math.min(...c.blocks.filter(b => !b.fixed && b.lo[1] < d.aim! + 2 && b.lo[2] < z + .5 && b.hi[2] > z - .5).map(b => b.lo[0])); const q = buildEngine('ram', d); s.setEngine(q, { x: front - 4.2, y: 0, z, yaw: 0 }); s.fire(); }); if (n) wins.push({ type, design: di, ammo: '-', ty: d.aim ?? 1.2, tz: z, dist: 0, shots: n, cost: e.cost }); }); } continue; }
    const f = shoot(type, d); if (!f || !f.ok || f.cost > l.budget) continue;
    for (const am of l.ammo) { const A = AMMO[am], k = dragFactor(f.mass, A.density, type === 'ballista'), path = flight(f.r, k, -2).path;
      // with several banners, a sensible player works on whichever tower still stands
      const flags = c.blocks.filter(b => b.tag === 'banner' && b.mat === 'gold'); if (flags.length > 1) for (const h of [0.12, 0.4, 0.6, 0.8]) jobs.push(() => { tried++; let d0 = 0; const ty = gy + (Math.max(...solid.map(b => b.hi[1])) - gy) * h, n = play(l, s => { const f0 = flags.find(b => !s.fell(b.id)) ?? flags[0], tz = Math.max(-l.side, Math.min(l.side, f0.c[2])), col = s.castle.blocks.filter(b => !b.fixed && b.mat !== 'gold' && s.owner[b.id] === -1 && b.lo[1] < ty && b.hi[1] > ty && Math.abs(b.c[2] - tz) < 3.6 && b.lo[0] > f0.c[0] - 5), tx = Math.min(...col.map(b => b.lo[0]), f0.c[0]); let best = 0; for (let i = path.length - 4; i >= 2; i -= 2) { const dd = path[i] - tx; if ((path[i + 1] - ty) * (path[i + 3] - ty) <= 0) { best = Math.max(l.dist[0], Math.min(l.dist[1], dd)); break; } } d0 = best || l.dist[0]; const e = f.r; s.launch([-d0 + e.x + rnd() * slop, e.y, tz + rnd() * slop], [e.vx, e.vy, 0], f.mass, A, type === 'ballista'); }); if (n) wins.push({ type, design: di, ammo: am, ty, tz: 0, dist: d0, shots: n, cost: f.cost }); });
      for (const h of [0.12, 0.4, 0.8]) for (const zz of [-1, 0, 1, 9]) {
        const hi = Math.max(...solid.map(b => b.hi[1])), ty = gy + (hi - gy) * h, sweep = zz === 9, tz = sweep ? 0 : zz * Math.min(6, l.side * .6), col = solid.filter(b => b.lo[1] < ty && b.hi[1] > ty && b.lo[2] < tz + .4 && b.hi[2] > tz - .4); if (!col.length && !sweep) continue; const use = col.length ? col : solid.filter(b => b.lo[1] < ty && b.hi[1] > ty); const tx = Math.min(...use.map(b => b.lo[0]));
        let best = -1; for (let i = path.length - 4; i >= 2; i -= 2) { const dd = path[i] - tx; if ((path[i + 1] - ty) * (path[i + 3] - ty) <= 0 && dd >= l.dist[0] && dd <= l.dist[1]) { best = dd; break; } } if (best < 0) continue;
        jobs.push(() => { tried++; const fronts = [...new Set(solid.filter(b => b.lo[1] < ty && b.hi[1] > ty && b.lo[0] < tx + 1.5 && Math.abs(b.c[2]) < l.side + 1).map(b => Math.round(b.c[2] * 2) / 2))].sort((a, b) => a - b); const n = play(l, (s, i) => { const e = f.r, c1 = (sweep ? fronts[(i * 2 - 2) % fronts.length] : tz) + rnd() * slop; s.launch([-best + e.x + rnd() * slop, e.y, c1], [e.vx, e.vy, 0], f.mass, A, type === 'ballista'); }); if (n) wins.push({ type, design: di, ammo: am, ty, tz, dist: best, shots: n, cost: f.cost }); });
      } }
  }
  const step = Math.max(1, jobs.length / CAP); for (let i = 0; i < jobs.length; i += step) { jobs[Math.floor(i)](); if (performance.now() - t0 > 900000) break; }
  wins.sort((a, b) => a.shots - b.shots || a.cost - b.cost); const kinds = new Set(wins.map(w => w.type + w.design));
  console.log(l.id.padEnd(9), `won ${wins.length}/${tried}`, 'designs', kinds.size, 'fastest', wins[0] ? `${wins[0].shots} ${wins[0].type}#${wins[0].design} ${wins[0].ammo} y${wins[0].ty.toFixed(0)} z${wins[0].tz.toFixed(0)} d${wins[0].dist.toFixed(0)}` : '-', 'median', wins[wins.length >> 1]?.shots ?? '-', 'cheapest', wins.length ? Math.min(...wins.map(w => w.cost)).toFixed(0) : '-', 'three-star', wins.filter(w => w.shots <= l.par.shots && w.cost <= l.par.cost).length, ((performance.now() - t0) / 1000).toFixed(0) + 's');
}

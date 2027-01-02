// The castle's own catapults. They load during one of your shots and answer the next one, and a hit costs you a shot.
// Like the defenders, they ride on the stones without ever pushing them, so a castle falls the same with or without them.
import type { V3 } from './castle.ts';
import { buildEngine, type Engine, type Params } from './engines.ts';
import { TRUSS_DT } from './truss.ts';
import { rot, STEP, type Siege } from './world.ts';

/** Where the feet stand, and how far the stones carry, in metres of Distance. */
export interface GunSpec { at: V3; reach: number }
/** Drawn at this size, and too near for its stones to come down on below this distance. */
export const GUN = { scale: 0.62, near: 20, high: 1.1, wide: 1.35 };
const MAKE: Params = { twist: 60, len: 4.2, ball: 40, stop: 62, arm: 0.3, timber: 0.24, brace: 2 };
const fresh = (): Engine => buildEngine('mangonel', MAKE);
const pivot = (e: Engine): number => (e as unknown as { pivot: number }).pivot * 3;
let spent: number[] | null = null;
/** How the frame stands with its arm thrown forward. */
function thrown(): number[] { if (!spent) { const e = fresh(); e.fire(); for (let i = 0; i < 40000 && !e.done; i++) e.step(); spent = e.truss.x.slice(); } return spent; }

export interface Gun { id: number; p: V3; q: [number, number, number, number]; reach: number; host: number; /** The stones under its frame. It comes down when most of them have. */ under: number[]; alive: boolean; loaded: boolean; /** 0 to 1 while the crew winds the arm down. */ wind: number; engine: Engine; from: number[]; to: number[]; lost: '' | 'hit' | 'fell' | 'burnt'; /** Direct hits it can still take. The first only breaks it up; the next one ends it. */ hp: number; /** Being patched up, so it misses a turn. */ mend: boolean; by: unknown }

export class Battery {
  guns: Gun[]; private s: Siege; /** A catapult has just been put out of action. */ onLost: (g: Gun) => void = () => {};
  constructor(s: Siege, list: GunSpec[]) {
    this.s = s; this.guns = list.map(({ at, reach }, id) => {
      const on = (x: number, z: number): number => { let host = -1, top = at[1] - 0.4; for (const b of s.castle.blocks) if (b.mat !== 'gold' && b.lo[0] <= x && b.hi[0] >= x && b.lo[2] <= z && b.hi[2] >= z && b.hi[1] <= at[1] + 0.05 && b.hi[1] > top) { top = b.hi[1]; host = b.id; } return host; }, host = on(at[0], at[2]);
      const engine = fresh(), to = engine.truss.x.slice(), from = thrown(), under = [[0, 0], [1, 0.8], [1, -0.8], [-1, 0.8], [-1, -0.8]].map(([x, z]) => on(at[0] + x, at[2] + z)).filter(i => i >= 0); engine.truss.x.splice(0, 1e6, ...from);
      return { id, p: [...at] as V3, q: [0, 0, 0, 1], reach, host, under, alive: true, loaded: false, wind: 0, engine, from, to, lost: '', hp: 2, mend: false, by: null };
    });
  }
  /** The part worth hitting. */
  heart(g: Gun): V3 { return [g.p[0], g.p[1] + GUN.high, g.p[2]]; }
  get left(): Gun[] { return this.guns.filter(g => g.alive); }
  reaches(g: Gun, dist: number): boolean { return dist >= GUN.near && dist <= g.reach; }
  /** After each of your shots: one loaded catapult that can reach you answers, and the empty ones load. */
  turn(dist: number): Gun | null { const g = this.left.find(q => q.loaded && this.reaches(q, dist)) ?? null; for (const q of this.left) if (q !== g && !q.loaded) { if (q.mend) q.mend = false; else { q.loaded = true; q.wind = 0; } } if (g) g.loaded = false; return g; }
  /** Let the arm go. Returns where the stone leaves it. */
  loose(g: Gun): void { g.wind = 1; this.pose(g); g.engine = fresh(); g.to = g.engine.truss.x.slice(); g.engine.fire(); }
  /** From the frame's own measure to the world. It faces the attacker. */
  world(g: Gun, x: number, y: number, z: number): V3 { const v = rot(g.q, [-x * GUN.scale, y * GUN.scale, -z * GUN.scale]); return [g.p[0] + v[0], g.p[1] + v[1], g.p[2] + v[2]]; }
  /** Arm part-way down: turned about its axle, so it never stretches. */
  private pose(g: Gun): void { const k = g.wind * g.wind * (3 - 2 * g.wind), x = g.engine.truss.x, P = pivot(g.engine); for (let i = 0; i < x.length; i += 3) { const ax = g.from[i] - g.from[P], ay = g.from[i + 1] - g.from[P + 1], bx = g.to[i] - g.to[P], by = g.to[i + 1] - g.to[P + 1], r0 = Math.hypot(ax, ay), r1 = Math.hypot(bx, by); let a = Math.atan2(ay, ax), d = Math.atan2(by, bx) - a; while (d > Math.PI) d -= 6.283185; while (d < -Math.PI) d += 6.283185; a += d * k; const r = r0 + (r1 - r0) * k; x[i] = g.to[P] + Math.cos(a) * r; x[i + 1] = g.to[P + 1] + Math.sin(a) * r; x[i + 2] = g.from[i + 2] + (g.to[i + 2] - g.from[i + 2]) * k; } }
  private lose(g: Gun, how: Gun['lost'], v: V3 = [0, 0, 0]): void {
    g.alive = g.loaded = false; g.lost = how; const s = this.s, h = this.heart(g); s.fx.push({ kind: 'wreck', x: h[0], y: h[1], z: h[2], size: how === 'hit' ? 1.5 : 1, dir: [v[0] * 0.3, v[1] * 0.1, v[2] * 0.3] }, { kind: 'snap', x: h[0], y: h[1], z: h[2], size: 1 });
    for (const m of s.garrison?.men ?? []) { const dx = m.at[0] - g.p[0], dz = m.at[2] - g.p[2], d = Math.hypot(dx, dz); if (d < 2.6 && Math.abs(m.at[1] - g.p[1]) < 1.5 && (m.mood === 'guard' || m.mood === 'duck')) s.garrison!.knock(m, [dx / (d + 0.2) * 3 + v[0] * 0.18, 4.5, dz / (d + 0.2) * 3.4]); }
    this.onLost(g);
  }
  /** A first hit: it must load all over again, and loses a turn. */
  private hurt(g: Gun, v: V3, by: unknown): void { g.hp--; g.by = by; g.loaded = false; g.mend = true; g.wind = 0; g.from = thrown(); g.engine = fresh(); g.to = g.engine.truss.x.slice(); g.engine.truss.x.splice(0, 1e6, ...g.from); const h = this.heart(g); this.s.fx.push({ kind: 'wreck', x: h[0], y: h[1], z: h[2], size: 0.7, dir: [v[0] * 0.25, v[1] * 0.1, v[2] * 0.25] }, { kind: 'snap', x: h[0], y: h[1], z: h[2], size: 0.8 }); }
  step(): void {
    const s = this.s; for (const g of this.guns) { if (!g.alive) continue;
      if (g.engine.fired) { if (!g.engine.done) { for (let i = Math.round(STEP / TRUSS_DT); i > 0; i--) g.engine.step(); } else { const old = g.engine.truss.x.slice(); g.engine = fresh(); g.to = g.engine.truss.x.slice(); g.from = old; g.wind = 0; g.engine.truss.x.splice(0, 1e6, ...old); } }
      else if (g.loaded && g.wind < 1) { g.wind = Math.min(1, g.wind + STEP / 1.6); this.pose(g); }
      if (g.host >= 0) { if (g.under.filter(i => s.owner[i] === -1).length < 2) { this.lose(g, 'fell'); continue; } if ((s.burning.get(g.host) ?? 0) > 3) { this.lose(g, 'burnt'); continue; } }
      const h = this.heart(g); for (const q of s.shots) { if (q.done || q.practice) continue; const p = q.rb.translation(), sp = Math.hypot(...q.v); if (sp < 7) continue; if (q !== g.by && this.passes(g, q.was, [p.x, p.y, p.z], q.r)) { if (g.hp > 1) { this.hurt(g, q.v, q); if (q.ammo.fire) s.ignite(g.host, 0.5); break; } this.lose(g, 'hit', q.v); if (q.ammo.fire) s.ignite(g.host, 0.5); break; } void h; }
    }
  }
  /** Whether a ball of this size going from a to b touches the frame. */
  passes(g: Gun, a: V3, b: V3, r: number): boolean { const h = this.heart(g), d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = l ? Math.max(0, Math.min(1, ((h[0] - a[0]) * d[0] + (h[1] - a[1]) * d[1] + (h[2] - a[2]) * d[2]) / l)) : 0; return Math.hypot(a[0] + d[0] * t - h[0], a[1] + d[1] * t - h[1], a[2] + d[2] * t - h[2]) < GUN.wide + r; }
}

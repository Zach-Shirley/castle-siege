// The attacker in build-a-castle mode: ten shots, each stronger than the last, aimed at what looks weakest.
import { AMMO, buildEngine, dragFactor, flight, type Engine, type EngineType, type Params, type Release } from './sim/engines.ts';
import { STEP, type Shot, type Siege } from './sim/world.ts';

export const WAVES: { type: EngineType; p: Params; ammo: string; say: string }[] = [
  { type: 'mangonel', p: { twist: 45, ball: 20 }, ammo: 'granite', say: 'A small catapult' }, { type: 'ballista', p: {}, ammo: 'iron', say: 'A giant crossbow' },
  { type: 'mangonel', p: {}, ammo: 'granite', say: 'A catapult' }, { type: 'trebuchet', p: { cw: 3, ball: 50 }, ammo: 'granite', say: 'A light trebuchet' },
  { type: 'mangonel', p: { twist: 90, ball: 45, arm: .36 }, ammo: 'fire', say: 'Fire' }, { type: 'trebuchet', p: {}, ammo: 'granite', say: 'A trebuchet' },
  { type: 'ballista', p: { twist: 24, arm: .2, ball: 20 }, ammo: 'iron', say: 'A stronger crossbow' }, { type: 'trebuchet', p: {}, ammo: 'rubble', say: 'A net of rubble' },
  { type: 'trebuchet', p: { cw: 6.5, ball: 130, timber: .25, arm: .36 }, ammo: 'granite', say: 'A heavy trebuchet' }, { type: 'trebuchet', p: { cw: 8, ball: 160, timber: .3, arm: .4 }, ammo: 'iron', say: 'The largest stone they have' },
];
const known = new Map<number, { r: Release; mass: number }>();
function release(i: number): { r: Release; mass: number } { let k = known.get(i); if (!k) { const e = buildEngine(WAVES[i].type, WAVES[i].p); e.fire(); while (!e.done && !e.released) e.step(); k = { r: e.released!, mass: e.shotMass }; known.set(i, k); } return k; }

export class Defence {
  siege: Siege; wave = 0; phase: 'wait' | 'fire' | 'over' = 'wait'; engine: Engine | null = null; t = 0; held = 0; lastShot: Shot | null = null; private seen = 0; private seed: number; banners: number[];
  onWave: () => void = () => {}; onLaunch: (s: Shot) => void = () => {}; onOver: () => void = () => {};
  constructor(s: Siege, seed = 7) { this.siege = s; this.seed = seed; this.banners = s.castle.blocks.filter(b => b.mat === 'gold').map(b => b.id); }
  private rnd(): number { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  get lost(): boolean { return this.banners.some(i => this.siege.drop(i) > 1.5 || this.siege.tilt(i) > 55); }
  private aim(): void {
    const s = this.siege, w = WAVES[this.wave], { r, mass } = release(this.wave), path = flight(r, dragFactor(mass, AMMO[w.ammo].density, w.type === 'ballista'), -1).path, home = this.siege.castle.blocks[this.banners[0]], strain = new Float32Array(s.castle.blocks.length); for (let i = 0; i < s.stress.m; i++) if (s.stress.alive[i] && s.standing(i)) { const q = s.stress.ratio[i]; strain[s.stress.A[i]] = Math.max(strain[s.stress.A[i]], q); strain[s.stress.B[i]] = Math.max(strain[s.stress.B[i]], q); }
    let best: { v: number; x: number; z: number } | null = null; const up = s.castle.blocks.filter(b => !b.fixed && b.mat !== 'gold' && s.owner[b.id] === -1);
    for (let i = 0; i < 60 && up.length; i++) { const b = up[Math.floor(this.rnd() * up.length)], y = b.c[1], z = b.c[2], front = Math.min(...up.filter(q => q.lo[1] < y && q.hi[1] > y && q.lo[2] < z + 0.3 && q.hi[2] > z - 0.3).map(q => q.lo[0])); if (front < b.lo[0] - 3) continue;
      for (let j = path.length - 4; j >= 2; j -= 2) if ((path[j + 1] - y) * (path[j + 3] - y) <= 0) { const d = path[j] - front; if (d < 26 || d > 175) continue; const v = 3 * Math.exp(-Math.abs(z - home.c[2]) / 3.5) + 1.6 * Math.exp(-Math.abs(b.c[0] - home.c[0]) / 5) + strain[b.id] * 1.8 - y * 0.1 + this.rnd() * 1.2; if (!best || v > best.v) best = { v, x: d, z }; break; } }
    const e = this.engine = buildEngine(w.type, w.p); s.setEngine(e, { x: -(best?.x ?? 90) + (this.rnd() - 0.5) * 2, y: 0, z: (best?.z ?? 0) + (this.rnd() - 0.5) * 1.4, yaw: 0 }); s.ammo = AMMO[w.ammo];
  }
  private next(): void { this.aim(); this.phase = 'wait'; this.t = 0; this.onWave(); }
  begin(): void { this.next(); }
  step(): void {
    const s = this.siege; s.step(); this.t += STEP; while (this.seen < s.shots.length) { this.lastShot = s.shots[this.seen++]; this.onLaunch(this.lastShot); } if (this.phase === 'over') return;
    if (this.lost) { this.phase = 'over'; this.onOver(); return; }
    if (this.phase === 'wait') { if (this.t > 2.2) { this.phase = 'fire'; this.t = 0; s.fire(); } return; }
    if (s.calm && this.t > 1.5 || this.t > 40) { this.held++; this.wave++; while (s.shots.length > 4) { s.forget(s.shots[0]); this.seen--; } if (this.wave >= WAVES.length) { this.phase = 'over'; this.onOver(); } else this.next(); }
  }
}

// The rules of a siege: designs, shots, tests and results. No drawing here.
import { AMMO, SPECS, buildEngine, clampParams, type Engine, type EngineType, type Params } from './sim/engines.ts';
import { judgeGoals, type GoalState, type Level } from './sim/levels.ts';
import { STEP, Siege, type Place, type Shot } from './sim/world.ts';
import type { Castle } from './sim/castle.ts';

export type Phase = 'setup' | 'test' | 'fire' | 'won' | 'lost';
export interface Trial { id: number; name: string; type: EngineType; params: Params; ammo: string; cost: number; speed: number; range: number; apex: number; energy: number; strain: number; broke: number; path: number[]; notes: string[]; real: boolean }

export class Game {
  level: Level; siege: Siege; free: boolean; phase: Phase = 'setup'; type: EngineType; params: Partial<Record<EngineType, Params>> = {}; ammo: string; dist: number; side = 0; used = 0; engine!: Engine; trials: Trial[] = []; goals: GoalState[]; lastShot: Shot | null = null; private t = 0; private wonAt = -1; private serial = 0; stars = [false, false, false]; reason = ''; spent = 0; private seenShots = 0; tests = 0;
  onEngine: () => void = () => {}; onPhase: () => void = () => {}; onLaunch: (s: Shot) => void = () => {}; onTrial: (t: Trial) => void = () => {};
  constructor(level: Level, castle: Castle, free: boolean, saved: Partial<Record<EngineType, Params>>) {
    this.level = level; this.free = free; this.siege = new Siege(castle); for (const e of level.engines) this.params[e] = clampParams(e, { ...(free ? saved[e] : {}) }); this.type = level.start.engine; if (level.start.params) this.params[this.type] = clampParams(this.type, level.start.params); this.ammo = level.ammo[0]; this.dist = level.start.dist; this.goals = judgeGoals(this.siege, level.goals); this.rebuild();
  }
  get now(): Params { return this.params[this.type]!; }
  get overBudget(): boolean { return !this.free && this.engine.cost > this.level.budget; }
  get left(): number { return this.free ? Infinity : this.level.shots - this.used; }
  get place(): Place {
    if (this.type === 'ram') return { x: this.front() - this.dist, y: 0, z: this.side, yaw: 0 };
    return { x: -this.dist, y: 0, z: this.side, yaw: 0 };
  }
  /** Face of whatever stands in front of the ram. */
  front(): number { const y = this.params.ram?.aim ?? 1.2; let f = 1e9; for (const b of this.siege.castle.blocks) if (!b.fixed && this.siege.owner[b.id] === -1 && b.lo[1] < y + 0.3 && b.hi[1] > y - 0.3 && b.lo[2] < this.side + 0.4 && b.hi[2] > this.side - 0.4) f = Math.min(f, b.lo[0]); return f > 1e8 ? 0 : f; }
  range(): [number, number] { return this.type === 'ram' ? [4.2, 4.2] : [Math.max(30, this.level.dist[0]), this.level.dist[1]]; }
  rebuild(): void { if (this.phase === 'test' || this.phase === 'fire') return; const [a, b] = this.range(); this.dist = this.type === 'ram' ? 4.2 : Math.max(a, Math.min(b, this.dist < 30 ? this.level.start.dist < 30 ? (a + b) / 2 : this.level.start.dist : this.dist)); this.engine = buildEngine(this.type, this.now); this.siege.setEngine(this.engine, this.place); this.siege.ammo = AMMO[this.type === 'ram' ? 'granite' : this.ammo]; this.onEngine(); }
  move(): void { this.siege.place = this.place; }
  setType(t: EngineType): void { this.type = t; if (t === 'ballista' && this.ammo === 'rubble') this.ammo = 'granite'; this.rebuild(); }
  setParam(k: string, v: number): void { this.params[this.type] = clampParams(this.type, { ...this.now, [k]: v }); this.rebuild(); }
  setAmmo(a: string): void { this.ammo = a; this.rebuild(); }
  key(): string { return this.type + JSON.stringify(this.now) + this.ammo; }
  trialNow(): Trial | undefined { const k = this.key(); return this.trials.find(t => t.type + JSON.stringify(t.params) + t.ammo === k); }

  shoot(test: boolean): boolean {
    if (this.phase !== 'setup' || !test && (this.overBudget || this.left <= 0)) return false; if (this.type === 'ram' && test) return false;
    this.rebuild(); this.phase = test ? 'test' : 'fire'; if (test) this.tests++; else { this.used++; this.spent = Math.max(this.spent, this.engine.cost); } this.t = 0; this.lastShot = null; this.seenShots = this.siege.shots.length; this.siege.fire(test); this.onPhase(); return true;
  }
  /** Advance one fixed step. */
  step(): void {
    const s = this.siege; s.step(); this.t += STEP;
    while (this.seenShots < s.shots.length) { const q = s.shots[this.seenShots++]; this.lastShot = q; this.onLaunch(q); }
    if (this.phase === 'test') { const q = this.lastShot; if ((q && (q.done || q.hits > 0 && q.age > 0.8 && this.t > 2)) && (this.engine.done || this.t > 5) || this.t > 16 || this.engine.done && !q) { this.record(false); if (q) s.forget(q); this.phase = 'setup'; this.rebuild(); this.onPhase(); } return; }
    if (this.phase !== 'fire') return;
    if (Math.round(this.t * 60) % 10 === 0) this.goals = judgeGoals(s, this.level.goals);
    const met = this.goals.every(g => g.met), spare = this.goals.some(g => g.goal.kind === 'spare');
    if (!this.free && met && !spare) { if (this.wonAt < 0) this.wonAt = this.t; } else this.wonAt = -1;
    const calm = s.calm && this.t > 1.5 || this.t > 45;
    if (this.wonAt >= 0 && (this.t - this.wonAt > 2.4 || calm)) { this.record(true); this.finish(true); return; }
    if (calm) { this.goals = judgeGoals(s, this.level.goals); this.record(true); const lost = this.goals.find(g => g.failed); if (!this.free && lost) { this.reason = lost.goal.kind === 'spare' ? 'You were asked to leave that standing.' : ''; this.finish(false); } else if (!this.free && this.goals.every(g => g.met)) this.finish(true); else if (this.left <= 0) { this.reason = 'Out of shots.'; this.finish(false); } else { this.phase = 'setup'; this.tidy(); this.rebuild(); this.onPhase(); } }
  }
  /** Old shot stays where it fell; only the last few are kept. */
  private tidy(): void { const s = this.siege; while (s.shots.length > 5) s.forget(s.shots[0]); this.seenShots = s.shots.length; }
  private finish(won: boolean): void { this.phase = won ? 'won' : 'lost'; if (won) this.stars = [true, this.used <= this.level.par.shots, this.spent <= this.level.par.cost]; this.onPhase(); }
  private record(real: boolean): void {
    const e = this.engine, r = e.released, loads = e.truss.loads(true), k = this.key(); let peak = 0; e.truss.members.forEach((m, i) => { if (m.kind !== 'link') peak = Math.max(peak, loads[i]); });
    const q = this.lastShot, path = q ? q.path.slice() : [], p = this.siege.place; for (let i = 0; i < path.length; i += 3) { path[i] -= p.x; path[i + 1] -= p.y; path[i + 2] -= p.z; } let apex = 0; for (let i = 1; i < path.length; i += 3) apex = Math.max(apex, path[i]);
    const old = this.trials.find(t => t.type + JSON.stringify(t.params) + t.ammo === k), hit = e.type === 'ram' ? Math.max(0, ...e.hits.map(h => h.speed)) : r?.speed ?? 0; if (old && real && old.path.length) { old.real = true; this.onTrial(old); return; }
    const t: Trial = { id: old?.id ?? ++this.serial, name: old?.name ?? `${SPECS[e.type].name} ${String.fromCharCode(64 + (this.serial - 1) % 26 + 1)}`, type: e.type, params: { ...e.params }, ammo: this.ammo, cost: e.cost, speed: hit, range: path.length ? path[path.length - 3] : 0, apex, energy: (e.type === 'ram' ? e.params.log : e.shotMass) * hit * hit / 2000, strain: peak, broke: e.truss.broke.length, path, notes: [...e.notes], real };
    if (old) Object.assign(old, t); else { this.trials.push(t); if (this.trials.length > 12) this.trials.shift(); } this.onTrial(t);
  }
  use(t: Trial): void { if (this.phase !== 'setup') return; this.type = t.type; this.params[t.type] = { ...t.params }; this.ammo = t.ammo; this.rebuild(); }
  dispose(): void { this.siege.free(); }
}

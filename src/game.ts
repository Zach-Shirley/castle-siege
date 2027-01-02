// The rules of a siege: designs, shots, tests and results. No drawing here.
import { AMMO, SPECS, buildEngine, clampParams, dragFactor, flight, type Engine, type EngineType, type Params } from './sim/engines.ts';
import { isIsland, judgeGoals, menOf, type GoalState, type Level } from './sim/levels.ts';
import { STEP, Siege, type Place, type Shot } from './sim/world.ts';
import type { Castle, V3 } from './sim/castle.ts';
import { GUN, type Gun } from './sim/battery.ts';
import { TRUSS_DT } from './sim/truss.ts';

export type Phase = 'setup' | 'test' | 'fire' | 'reply' | 'won' | 'lost';
/** A stone on its way back to you. */
export interface Answer { gun: Gun; t: number; /** Seconds since the stone left, or -1. */ fly: number; T: number; from: V3; to: V3; p: V3; was: V3; /** It costs a shot. */ hurts: boolean; landed: number }
export interface Trial { id: number; name: string; type: EngineType; params: Params; ammo: string; cost: number; speed: number; range: number; apex: number; energy: number; strain: number; broke: number; path: number[]; notes: string[]; real: boolean }

export class Game {
  level: Level; siege: Siege; free: boolean; phase: Phase = 'setup'; type: EngineType; params: Partial<Record<EngineType, Params>> = {}; ammo: string; dist: number; side = 0; used = 0; engine!: Engine; trials: Trial[] = []; goals: GoalState[]; lastShot: Shot | null = null; private t = 0; private wonAt = -1; private serial = 0; stars = [false, false, false]; reason = ''; spent = 0; /** One plain sentence about the last shot. */ said = ''; private before = [0, 0]; private guns0 = 0; private seenShots = 0; tests = 0;
  onEngine: () => void = () => {}; onPhase: () => void = () => {}; onLaunch: (s: Shot) => void = () => {}; onTrial: (t: Trial) => void = () => {}; /** The goal has just been met; the dust has yet to settle. */ onMet: () => void = () => {};
  constructor(level: Level, castle: Castle, free: boolean, saved: Partial<Record<EngineType, Params>>) {
    this.level = level; this.free = free; this.siege = new Siege(castle); this.siege.man(menOf(level), 11, isIsland(level), free ? [] : level.guns); for (const e of level.engines) this.params[e] = clampParams(e, { ...(free ? saved[e] : {}) }); this.type = level.start.engine; if (level.start.params) this.params[this.type] = clampParams(this.type, level.start.params); this.ammo = level.ammo[0]; this.dist = level.start.dist; this.goals = judgeGoals(this.siege, level.goals); this.rebuild();
  }
  get now(): Params { return this.params[this.type]!; }
  /** Defenders beaten so far, out of how many, and the furthest throw in whole metres. */
  get rout(): { men: number; of: number; far: number } { const G = this.siege.garrison; return { men: G?.beaten ?? 0, of: G?.men.length ?? 0, far: Math.round(G?.far ?? 0) }; }
  /** Whether the last win beat the best for this castle. */ record_ = { men: false, far: false };
  get overBudget(): boolean { return !this.free && this.engine.cost > this.level.budget; }
  get left(): number { return this.free ? Infinity : this.level.shots - this.used; }
  get place(): Place {
    if (this.type === 'ram') return { x: this.front() - this.dist, y: 0, z: this.side, yaw: 0 };
    return { x: -this.dist, y: 0, z: this.side, yaw: 0 };
  }
  /** Face of whatever stands in front of the ram. */
  front(): number { const y = this.params.ram?.aim ?? 1.2; let f = 1e9; for (const b of this.siege.castle.blocks) if (!b.fixed && this.siege.owner[b.id] === -1 && b.lo[1] < y + 0.3 && b.hi[1] > y - 0.3 && b.lo[2] < this.side + 0.4 && b.hi[2] > this.side - 0.4) f = Math.min(f, b.lo[0]); return f > 1e8 ? 0 : f; }
  range(): [number, number] { return this.type === 'ram' ? [4.2, 4.2] : [Math.max(30, this.level.dist[0]), this.level.dist[1]]; }
  rebuild(): void { if (this.phase === 'test' || this.phase === 'fire' || this.phase === 'reply') return; const [a, b] = this.range(); this.dist = this.type === 'ram' ? 4.2 : Math.max(a, Math.min(b, this.dist < 30 ? this.level.start.dist < 30 ? (a + b) / 2 : this.level.start.dist : this.dist)); this.engine = buildEngine(this.type, this.now); this.siege.setEngine(this.engine, this.place); this.siege.ammo = AMMO[this.type === 'ram' ? 'granite' : this.ammo]; this.onEngine(); }
  move(): void { this.siege.place = this.place; }
  setType(t: EngineType): void { this.type = t; if (t === 'ballista' && this.ammo === 'rubble') this.ammo = 'granite'; this.rebuild(); }
  setParam(k: string, v: number): void { this.params[this.type] = clampParams(this.type, { ...this.now, [k]: v }); this.rebuild(); }
  setAmmo(a: string): void { this.ammo = a; this.rebuild(); }
  key(): string { return this.type + JSON.stringify(this.now) + this.ammo; }
  trialNow(): Trial | undefined { const k = this.key(); return this.trials.find(t => t.type + JSON.stringify(t.params) + t.ammo === k); }

  shoot(test: boolean): boolean {
    if (this.phase !== 'setup' || !test && (this.overBudget || this.left <= 0)) return false; if (this.type === 'ram' && test) return false;
    this.rebuild(); this.phase = test ? 'test' : 'fire'; if (test) this.tests++; else { this.used++; this.spent = Math.max(this.spent, this.engine.cost); } this.t = 0; this.said = ''; this.before = [this.down(), this.siege.brokenJoints]; this.guns0 = this.siege.battery?.left.length ?? 0; this.lastShot = null; this.seenShots = this.siege.shots.length; this.siege.fire(test); this.onPhase(); return true;
  }
  /** Advance one fixed step. */
  step(): void {
    const s = this.siege; s.step(); this.t += STEP;
    while (this.seenShots < s.shots.length) { const q = s.shots[this.seenShots++]; this.lastShot = q; this.onLaunch(q); }
    if (this.phase === 'reply') { this.replying(); return; }
    if (this.phase === 'test') { const q = this.lastShot; if ((q && (q.done || q.hits > 0 && q.age > 0.8 && this.t > 2)) && (this.engine.done || this.t > 5) || this.t > 16 || this.engine.done && !q) { this.said = this.verdict(true); this.record(false); if (q) s.forget(q); this.phase = 'setup'; this.rebuild(); this.onPhase(); } return; }
    if (this.phase !== 'fire') return;
    if (Math.round(this.t * 60) % 10 === 0) this.goals = judgeGoals(s, this.level.goals);
    const met = this.goals.every(g => g.met), spare = this.goals.some(g => g.goal.kind === 'spare');
    if (!this.free && met && !spare) { if (this.wonAt < 0) { this.wonAt = this.t; s.garrison?.surrender(); this.onMet(); } } else this.wonAt = -1;
    const calm = s.calm && this.t > 1.5 && !s.garrison?.falling || this.t > 45;
    if (this.wonAt >= 0 && (this.t - this.wonAt > 6 || calm)) { this.record(true); this.finish(true); return; }
    if (calm) { this.goals = judgeGoals(s, this.level.goals); this.said = this.goals.every(g => g.met) ? '' : this.verdict(false); this.record(true); const lost = this.goals.find(g => g.failed); if (!this.free && lost) { this.reason = lost.goal.kind === 'spare' ? 'You were asked to leave that standing.' : ''; this.finish(false); } else if (!this.free && this.goals.every(g => g.met)) this.finish(true); else if (this.left <= 0) { this.reason = 'Out of shots.'; this.finish(false); } else { this.tidy(); if (!this.reply()) { this.phase = 'setup'; this.rebuild(); this.onPhase(); } } }
  }
  /** Shots lost to their catapults. */ lost = 0; answer: Answer | null = null; /** Which of the used shots were lost, in order. */ tally: boolean[] = [];
  onAnswer: (what: 'begin' | 'loose' | 'land', a: Answer) => void = () => {};
  /** Distance as their catapult sees it. A ram at the wall is far too near to hit. */
  get standing(): number { return this.type === 'ram' ? 0 : this.dist; }
  /** What their catapults can do to you from here, or null when none is left. */
  threat(): { loaded: boolean; reach: boolean; close: boolean; n: number; far: number; last: boolean } | null { const G = this.siege.battery?.left; if (!G?.length) return null; const d = this.standing, hot = G.filter(g => g.loaded), can = (hot.length ? hot : G).some(g => d >= GUN.near && d <= g.reach); return { loaded: hot.length > 0, reach: can, close: d < GUN.near, n: G.length, far: Math.max(...G.map(g => g.reach)), last: this.left <= 1 }; }
  /** True just after one of them has loaded and can reach you. */ woke = false;
  private reply(): boolean {
    const B = this.siege.battery, was = B?.left.filter(g => g.loaded).length ?? 0, gun = B?.turn(this.standing); this.woke = !!B && !gun && B.left.filter(g => g.loaded).length > was && !!this.threat()?.reach && this.left > 1; if (!B || !gun) return false; const o = this.place, hurts = this.left > 1, small = this.type === 'trebuchet' ? 1 : 0.6, to: V3 = hurts ? [o.x + 0.3, 2.6 * small, o.z] : [o.x + 7, 0.3, o.z + 3.5];
    this.woke = false; this.answer = { gun, t: 0, fly: -1, T: Math.max(1.5, Math.min(3, this.dist / 46)), from: [0, 0, 0], to, p: [0, 0, 0], was: [0, 0, 0], hurts, landed: -1 }; this.phase = 'reply'; this.engine = buildEngine(this.type, this.now); this.siege.setEngine(this.engine, o); this.onEngine(); this.onAnswer('begin', this.answer); this.onPhase(); return true;
  }
  private replying(): void {
    const a = this.answer!, B = this.siege.battery!, s = this.siege; a.t += STEP; if (a.t >= 0.9 && !a.gun.engine.fired && a.fly < 0 && a.gun.alive) B.loose(a.gun);
    if (a.fly < 0) { const r = a.gun.engine.released; if (r && a.gun.engine.fired) { a.from = B.world(a.gun, r.x, r.y, r.z); a.p = a.was = a.from; a.fly = 0; s.fx.push({ kind: 'release', x: a.from[0], y: a.from[1], z: a.from[2], size: 1 }); this.onAnswer('loose', a); } else if (!a.gun.alive || a.t > 4) { this.answered(); } return; }
    if (a.landed < 0) { a.was = a.p; a.fly = Math.min(a.T, a.fly + STEP); const k = a.fly / a.T; a.p = [0, 1, 2].map(i => a.from[i] + (a.to[i] - a.from[i]) * k + (i === 1 ? 4.905 * a.T * a.T * k * (1 - k) : 0)) as V3;
      if (k < 1) return; a.landed = 0; s.fx.push({ kind: 'hit', x: a.p[0], y: a.p[1], z: a.p[2], size: 1.8, dir: [-0.8, 0.5, 0] }); if (a.hurts) { s.fx.push({ kind: 'wreck', x: a.p[0], y: a.p[1], z: a.p[2], size: 1.3, dir: [-4, 2, 0] }, { kind: 'snap', x: a.p[0], y: a.p[1], z: a.p[2], size: 1 }); this.engine.smash(0.3, a.to[1]); this.used++; this.lost++; this.tally[this.used - 1] = true; } else s.fx.push({ kind: 'land', x: a.p[0], y: 0.1, z: a.p[2], size: 1.6 }); this.onAnswer('land', a); return; }
    a.landed += STEP; a.was = a.p; if (a.hurts && a.landed < 1.8) for (let i = Math.round(STEP / TRUSS_DT); i > 0; i--) this.engine.truss.step(); if (a.p[1] > 0.3) a.p = [a.p[0] - 0.8 * STEP, Math.max(0.3, a.p[1] - 5 * STEP * (0.2 + a.landed * 2)), a.p[2] + 0.5 * STEP]; if (a.landed > (a.hurts ? 2.3 : 1.5)) this.answered();
  }
  private answered(): void { const a = this.answer!; this.answer = null; if (a.fly >= 0) this.said = a.hurts ? 'Their stone smashed your engine. Repairs cost you one shot.' : 'Their stone fell short, so you keep your last shot.'; this.phase = 'setup'; this.rebuild(); this.onPhase(); }
  /** Blocks that have really come down, not just worked loose. */
  private down(): number { const s = this.siege; let n = 0; for (const b of s.castle.blocks) if (!b.fixed && (s.owner[b.id] === -2 || s.owner[b.id] !== -1 && (s.drop(b.id) > 0.6 || s.tilt(b.id) > 40))) n++; return n; }
  /** Where a shot that touched nothing came down, and which way to move. */
  private miss([x, , z]: number[], path?: number[], r = 0): string {
    const s = this.siege, m = (v: number): string => `${Math.max(1, Math.round(v))} m`; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const up = s.castle.blocks.filter(b => !b.fixed && s.owner[b.id] === -1 && b.hi[0] > (this.level.behind ?? -1e9)); for (const b of up) { x0 = Math.min(x0, b.lo[0]); x1 = Math.max(x1, b.hi[0]); z0 = Math.min(z0, b.lo[2]); z1 = Math.max(z1, b.hi[2]); }
    if (!up.length) return 'Nothing left standing there.'; if (z < z0 - 0.3) return `Misses ${m(z0 - z)} to the left. Move Sideways to the right.`; if (z > z1 + 0.3) return `Misses ${m(z - z1)} to the right. Move Sideways to the left.`; if (x < x0) return `Too far back: lands ${m(x0 - x)} short. Lower the Distance, or add power.`;
    // did it slip through a gap? then sideways is the answer, not distance
    let gap = 1e9; if (path) for (let i = 0; i < path.length; i += 3) { const [X, Y, Z] = [path[i], path[i + 1], path[i + 2]]; if (X < x0 - 1 || X > x1 + 1) continue; for (const b of up) if (X > b.lo[0] && X < b.hi[0] && Y > b.lo[1] && Y < b.hi[1]) { const d = Z < b.lo[2] ? b.lo[2] - Z - r : b.hi[2] - Z + r; if (Math.abs(d) < Math.abs(gap)) gap = d; } }
    if (Math.abs(gap) < 6 && Math.abs(gap) <= this.level.side) return `Slips through a gap. Move Sideways ${Math.max(0.1, Math.abs(gap) + 0.1).toFixed(1)} m to the ${gap > 0 ? 'right' : 'left'} to hit something.`;
    return x > x1 ? `Too close: flies ${m(x - x1)} past the castle. Raise the Distance.` : 'Comes down between the walls without touching one. Change the Distance a little.';
  }
  /** What the engine would hit from where it stands now, worked out from its last test. */
  where(): { text: string; p: V3; hit: boolean; end: number } | null {
    const t = this.trialNow(), s = this.siege; if (this.type === 'ram' || !t || t.path.length < 6) return null; const o = this.place, path = t.path.slice(); for (let i = 0; i < path.length; i += 3) { path[i] += o.x; path[i + 1] += o.y; path[i + 2] += o.z; }
    const r = this.type === 'ballista' ? 0.1 : Math.cbrt(this.engine.shotMass / AMMO[this.ammo].density * 0.75 / Math.PI), h = s.reach(path, r), G = this.met(path, r, h?.i ?? 1e9); if (G) return { text: 'Would hit their catapult', p: s.battery!.heart(G.gun), hit: true, end: G.i }; if (h && !s.castle.blocks[h.block].fixed) { const b = s.castle.blocks[h.block], wood = b.mat === 'timber' || b.mat === 'rotten', old = b.mat === 'rotten', what = b.mat === 'thatch' || b.mat === 'shingle' || b.mat === 'slate' || b.mat === 'lead' ? 'the roof' : wood ? old ? 'old timber' : 'timber' : b.mat === 'rubble' ? 'loose rubble' : 'stone'; return { text: s.owner[h.block] === -1 ? `Would hit ${what}, ${Math.max(1, Math.round(h.p[1]))} m up` : 'Would hit fallen pieces first', p: h.p, hit: true, end: h.i }; }
    const p: V3 = h ? h.p : path.slice(-3) as V3; return { text: this.miss(p, path, r), p, hit: false, end: h ? h.i : path.length };
  }
  /** Their first catapult on this path, before point number `end`. */
  private met(path: number[], r: number, end: number): { gun: Gun; i: number } | null { const B = this.siege.battery; if (!B) return null; for (let i = 0; i + 5 < path.length && i <= end; i += 3) for (const gun of B.left) if (B.passes(gun, path.slice(i, i + 3) as V3, path.slice(i + 3, i + 6) as V3, r)) return { gun, i }; return null; }
  /** The spot the player pointed at. Kept until they move the engine by hand, so a changed engine can be aimed there again after its next test. */
  target: { p: V3; block: number; gun?: number } | null = null;
  /** Stand the engine where its last tested path meets the target. Says why when it cannot. */
  aim(): { ok: boolean; why: string } | null {
    const T = this.target, s = this.siege; if (!T || this.phase !== 'setup') return null; const b = s.castle.blocks[T.block], inside = (v: number, k: number): number => s.owner[T.block] === -1 ? Math.max(Math.min(b.c[k], b.lo[k] + 0.25), Math.min(Math.max(b.c[k], b.hi[k] - 0.25), v)) : v, y = T.gun === undefined ? inside(T.p[1], 1) : T.p[1], z = T.gun === undefined ? inside(T.p[2], 2) : T.p[2], sideways = (v: number): number => Math.round(Math.max(-this.level.side, Math.min(this.level.side, v)) * 10) / 10;
    if (this.type === 'ram') { this.side = sideways(z); this.move(); const far = Math.abs(this.side - z) >= 0.6, up = Math.abs(y - (this.params.ram?.aim ?? 1.2)) > 0.6; return { ok: !far, why: far ? 'The ram cannot be moved that far across.' : up ? 'Moved across. Strike height in the workshop sets how high it hits, and costs more the higher it is.' : '' }; }
    const mark = T.gun === undefined ? null : s.battery?.guns[T.gun]; if (mark && !mark.alive) { this.target = null; return null; }
    const t = this.trialNow(); if (!t || t.path.length < 6) return null; const q = t.path, [lo, hi] = this.range(), at: number[] = []; let top = 0; for (let i = 0; i + 5 < q.length; i += 3) { const a = q[i + 1], c = q[i + 4]; top = Math.max(top, a, c); if ((a - y) * (c - y) <= 0 && a !== c) at.push(q[i] + (q[i + 3] - q[i]) * (y - a) / (c - a) - T.p[0]); }
    if (!at.length) return { ok: false, why: top < y ? 'This engine does not throw that high. Release later, or add power.' : 'This engine does not reach that far. Add power.' };
    const o = this.place, r = this.type === 'ballista' ? 0.1 : Math.cbrt(this.engine.shotMass / AMMO[this.ammo].density * 0.75 / Math.PI), was = [this.dist, this.side], seen = new Set<string>(); let best = 1e9, pick = was, hit = false, near = false;
    for (const d0 of at) for (let k = -4; k <= 4; k++) for (const e of [0, -0.3, 0.3]) { const d = Math.max(lo, Math.min(hi, Math.round((d0 + k * 0.5) * 2) / 2)), across = sideways(z - (q[q.length - 1] ?? 0) + e), key = `${d} ${across}`; if (seen.has(key)) continue; seen.add(key); const w = q.slice(); for (let i = 0; i < w.length; i += 3) { w[i] -= d; w[i + 1] += o.y; w[i + 2] += across; } const h = s.reach(w, r); if (mark) { const g = this.met(w, r, h?.i ?? 1e9); if (!g || g.gun !== mark) continue; let off = 1e9; for (let i = 0; i < w.length; i += 3) off = Math.min(off, Math.hypot(w[i] - T.p[0], w[i + 1] - T.p[1], w[i + 2] - T.p[2])); if (off < best) { best = off; pick = [d, across]; hit = true; } continue; } if (!h) continue; const far = Math.hypot(h.p[0] - T.p[0], h.p[1] - y, h.p[2] - z), score = far - (h.block === T.block ? 1 : 0) + Math.abs(e) * 0.2; if (score < best) { best = score; pick = [d, across]; hit = h.block === T.block || far < 1.3; near = !hit && s.owner[h.block] === s.owner[T.block] && Math.abs(h.p[1] - y) < 1.2 && Math.abs(h.p[2] - z) < 1.2 && T.p[0] - h.p[0] < 5; } }
    [this.dist, this.side] = pick; this.move(); if (hit) return { ok: true, why: '' }; if (near) return { ok: true, why: 'Aimed at that height. The stone will strike the side that faces your engine.' }; const reachable = at.some(d => d >= lo - 0.5 && d <= hi + 0.5) && Math.abs(sideways(z) - z) < 0.6; if (!reachable) { [this.dist, this.side] = was; this.move(); }
    return { ok: false, why: reachable ? 'Something stands in front of that. The ring shows what this shot would hit instead.' : 'This engine cannot reach that from the ground it may stand on. Change its power, or pick another spot.' };
  }
  /** What a finished miss did. The standing line under it says which way to move, so the two never repeat or argue. */
  private missed([x, , z]: number[]): string {
    const s = this.siege, up = s.castle.blocks.filter(b => !b.fixed && s.owner[b.id] === -1 && b.hi[0] > (this.level.behind ?? -1e9)); if (!up.length) return 'Nothing left standing there.';
    const x0 = Math.min(...up.map(b => b.lo[0])), x1 = Math.max(...up.map(b => b.hi[0])), z0 = Math.min(...up.map(b => b.lo[2])), z1 = Math.max(...up.map(b => b.hi[2])), m = (v: number): string => `${Math.max(1, Math.round(v))} m`;
    return z < z0 - 0.3 ? `That one fell ${m(z0 - z)} to the left.` : z > z1 + 0.3 ? `That one fell ${m(z - z1)} to the right.` : x < x0 ? `That one fell ${m(x0 - x)} short.` : x > x1 ? `That one flew ${m(x - x1)} past the castle.` : 'That one came down without touching a wall.';
  }
  private told: unknown = null; /** The stone that damaged a catapult in this shot, once. */ private struckGun(): unknown { const g = this.siege.battery?.left.find(q => q.by && q.by !== this.told); return g ? (this.told = g.by) : -1; }
  /** What happened to that shot, in words a new player can act on. */
  private verdict(test: boolean): string {
    const B = this.siege.battery; if (!test && B && B.left.length < this.guns0) { const n = B.left.length; return n ? 'One catapult is out. One still shoots back.' : 'Their catapult is out. They cannot shoot back any more.'; } if (!test && B?.left.some(g => g.by && g.by === this.struckGun())) return 'You broke up their catapult. It has to load all over again, and one more hit ends it.';
    const s = this.siege, q = this.lastShot, fell = this.down() - this.before[0], opened = s.brokenJoints - this.before[1];
    if (this.type !== 'ram') {
      if (!q || !q.landed) return 'The shot never reached the castle. Change the release, or add power.';
      if (q.struck < 0 || q.bounced && fell <= 0) {
        return this.missed(q.landed);
      }
      const b = s.castle.blocks[q.struck], up = q.landed && Math.hypot(q.landed[0] - b.c[0], q.landed[1] - b.c[1]) < 3 ? q.landed[1] : b.c[1], at = `${Math.max(1, Math.round(up))} m up`; if (test) return `Would hit ${at}.`;
      if (fell <= 0 && opened <= 0) { if (q.ammo.fire) return b.mat === 'timber' || b.mat === 'rotten' ? 'The fire went out before it took hold. Try again in the same place.' : 'The fire landed on stone, which does not burn. Get it onto timber.'; return b.mat === 'timber' || b.mat === 'rotten' ? `Hit timber ${at}, but it only bent. Try ${this.level.ammo.includes('fire') ? 'fire, or ' : ''}something heavier${this.level.ammo.includes('fire') ? '' : ', more speed, or the same place again'}.` : `Hit ${at}, but the wall held. Try a heavier shot, more speed, or a weaker spot.`; }
      if (fell <= 0) return `Hit ${at} and cracked ${opened} joint${opened > 1 ? 's' : ''}. Hit the same place again.`;
      if (this.goals.some(g => g.goal.lost && !g.met && fell > 0.5 * s.castle.blocks.filter(k => k.tag === g.goal.tag).length)) return `Hit ${at}. The tower sank, but it still stands. Hit it again.`;
      return `Hit ${at}. ${fell} stone${fell > 1 ? 's' : ''} came down. Hit the same spot again, or find what still carries the rest.`.replace('stones', b.mat === 'timber' || b.mat === 'rotten' ? 'pieces' : 'stones');
    }
    if (!this.engine.hits.length) return 'The log swung through and touched nothing solid. Move Sideways to a part that still stands.'; if (fell <= 0 && opened <= 0) return 'The wall held. Try a longer pull, a heavier log, or a different height.'; return fell > 0 ? `${fell} stone${fell > 1 ? 's' : ''} came down. Swing again at the gap.` : `Cracked ${opened} joint${opened > 1 ? 's' : ''}. Swing again in the same place.`;
  }
  /** Old shot stays where it fell; only the last few are kept. */
  private tidy(): void { const s = this.siege; while (s.shots.length > 5) s.forget(s.shots[0]); this.seenShots = s.shots.length; }
  private finish(won: boolean): void { this.phase = won ? 'won' : 'lost'; if (won) this.stars = [true, this.used <= this.level.par.shots, this.spent <= this.level.par.cost]; this.onPhase(); }
  private record(real: boolean): void {
    const e = this.engine, r = e.released, loads = e.truss.loads(true), k = this.key(); let peak = 0; e.truss.members.forEach((m, i) => { if (m.kind !== 'link') peak = Math.max(peak, loads[i]); });
    const q = this.lastShot, path: number[] = []; if (q && r) { const f = flight(r, dragFactor(q.mass, q.ammo.density, q.bolt), 0).path; for (let i = 0; i + 1 < f.length; i += 2) path.push(f[i], Math.max(0, f[i + 1]), r.z ?? 0); } let apex = 0; for (let i = 1; i < path.length; i += 3) apex = Math.max(apex, path[i]);
    const old = this.trials.find(t => t.type + JSON.stringify(t.params) + t.ammo === k), hit = e.type === 'ram' ? Math.max(0, ...e.hits.map(h => h.speed)) : r?.speed ?? 0; if (old && real && old.path.length) { old.real = true; this.onTrial(old); return; }
    const t: Trial = { id: old?.id ?? ++this.serial, name: old?.name ?? `${SPECS[e.type].name} ${String.fromCharCode(64 + (this.serial - 1) % 26 + 1)}`, type: e.type, params: { ...e.params }, ammo: this.ammo, cost: e.cost, speed: hit, range: path.length ? path[path.length - 3] : 0, apex, energy: (e.type === 'ram' ? e.params.log : e.shotMass) * hit * hit / 2000, strain: peak, broke: e.truss.broke.length, path, notes: [...e.notes], real };
    if (old) Object.assign(old, t); else { this.trials.push(t); if (this.trials.length > 12) this.trials.shift(); } this.onTrial(t);
  }
  use(t: Trial): void { if (this.phase !== 'setup') return; this.type = t.type; this.params[t.type] = { ...t.params }; this.ammo = t.ammo; this.rebuild(); }
  dispose(): void { this.siege.free(); }
}

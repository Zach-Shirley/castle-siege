// The four siege engines, built from timber members. Local axes: +x forward, +y up, z across.
import { Truss, OAK, TRUSS_DT } from './truss.ts';

export type EngineType = 'trebuchet' | 'mangonel' | 'ballista' | 'ram';
export type Params = Record<string, number>;
export interface ParamSpec { key: string; label: string; min: number; max: number; step: number; unit: string; help: string; group: 'Power' | 'Release' | 'Frame' }
export interface Ammo { id: string; name: string; density: number; hard: number; fire: number; price: number; note: string }

export const AMMO: Record<string, Ammo> = {
  granite: { id: 'granite', name: 'Granite', density: 2650, hard: 1, fire: 0, price: 1, note: 'The all-round choice.' },
  iron: { id: 'iron', name: 'Iron-bound', density: 5200, hard: 1.35, fire: 0, price: 4, note: 'Smaller for its weight, so it loses less speed and hits a smaller spot harder.' },
  rubble: { id: 'rubble', name: 'Rubble net', density: 1700, hard: 0.55, fire: 0, price: 1, note: 'Bursts on impact and shakes a wide patch of mortar loose.' },
  fire: { id: 'fire', name: 'Fire pot', density: 1500, hard: 0.2, fire: 1, price: 3, note: 'Barely scratches stone. Burns timber until it gives way.' },
};

export interface Release { x: number; y: number; z: number; vx: number; vy: number; vz: number; angle: number; speed: number; time: number }
export interface RamHit { speed: number; mass: number; y: number }

export interface Engine {
  type: EngineType; params: Params; truss: Truss; cost: number;
  /** Node carrying the ammunition until release, or -1. */
  shotNode: number; shotMass: number; released: Release | null; fired: boolean; done: boolean;
  fire(): void; step(): void; /** A stone lands on it. */ smash(x: number, y: number): void;
  weightNode: number;                      // counterweight, or -1
  weightMass: number;
  hits: RamHit[]; wallAt: number;          // ram only: distance to the wall face from the engine origin
  notes: string[];
}

const D = Math.PI / 180;
export const SPECS: Record<EngineType, { name: string; blurb: string; specs: ParamSpec[]; defaults: Params }> = {
  trebuchet: {
    name: 'Trebuchet', blurb: 'A falling weight whips a long arm and a sling. Slow, precise and very strong.',
    specs: [
      { key: 'cw', label: 'Counterweight', min: 1, max: 14, step: 0.25, unit: 't', help: 'More weight means more speed, and more strain on every timber.', group: 'Power' },
      { key: 'long', label: 'Throwing arm', min: 5, max: 13, step: 0.25, unit: 'm', help: 'Longer throws faster but is heavier and bends more.', group: 'Power' },
      { key: 'short', label: 'Weight arm', min: 1, max: 3.5, step: 0.1, unit: 'm', help: 'How far the weight sits from the axle. Longer gives it more leverage and more drop.', group: 'Power' },
      { key: 'hanger', label: 'Hanger', min: 0, max: 2.5, step: 0.1, unit: 'm', help: 'Lets the weight swing and fall straighter, which wastes less energy and shakes the frame less.', group: 'Power' },
      { key: 'ball', label: 'Stone', min: 40, max: 220, step: 5, unit: 'kg', help: 'Heavy stones hit harder but leave slower.', group: 'Power' },
      { key: 'sling', label: 'Sling', min: 3, max: 11, step: 0.25, unit: 'm', help: 'A longer sling adds speed but takes longer to come round.', group: 'Release' },
      { key: 'pin', label: 'Release hook', min: 5, max: 80, step: 1, unit: '°', help: 'The sling slips off at this angle to the arm. A bigger angle lets go earlier and higher.', group: 'Release' },
      { key: 'height', label: 'Axle height', min: 3.5, max: 8, step: 0.25, unit: 'm', help: 'Room for the weight to fall.', group: 'Frame' },
      { key: 'arm', label: 'Arm timber', min: 0.18, max: 0.5, step: 0.01, unit: 'm', help: 'Thin arms are quick but snap. Thick arms are slow and safe.', group: 'Frame' },
      { key: 'timber', label: 'Frame timber', min: 0.1, max: 0.35, step: 0.01, unit: 'm', help: 'Thickness of the frame and axle.', group: 'Frame' },
      { key: 'brace', label: 'Bracing', min: 0, max: 3, step: 1, unit: '', help: '0 knees only, 1 A-legs, 2 cross-braced sides, 3 fully braced.', group: 'Frame' },
    ],
    defaults: { cw: 5, long: 8.5, short: 2, hanger: 1.2, ball: 90, sling: 7, pin: 22, height: 5.5, arm: 0.32, timber: 0.22, brace: 2 },
  },
  mangonel: {
    name: 'Catapult', blurb: 'Twisted rope throws a stiff arm against a stop. Compact, cheap, hard on its own frame.',
    specs: [
      { key: 'twist', label: 'Rope twist', min: 15, max: 120, step: 5, unit: 'kNm', help: 'How hard the rope bundle turns the arm.', group: 'Power' },
      { key: 'len', label: 'Arm length', min: 2.5, max: 6.5, step: 0.1, unit: 'm', help: 'A longer arm moves its tip faster but turns more slowly.', group: 'Power' },
      { key: 'ball', label: 'Stone', min: 15, max: 100, step: 5, unit: 'kg', help: 'Heavy stones hit harder but leave slower.', group: 'Power' },
      { key: 'stop', label: 'Stop bar', min: 45, max: 100, step: 1, unit: '°', help: 'Where the arm hits the bar, measured up from the back. The stone leaves here: lower means a higher lob.', group: 'Release' },
      { key: 'arm', label: 'Arm timber', min: 0.14, max: 0.42, step: 0.01, unit: 'm', help: 'Thin arms are quick but snap at the stop.', group: 'Frame' },
      { key: 'timber', label: 'Frame timber', min: 0.1, max: 0.35, step: 0.01, unit: 'm', help: 'The bar and uprights take the whole blow.', group: 'Frame' },
      { key: 'brace', label: 'Bracing', min: 0, max: 3, step: 1, unit: '', help: 'Struts holding the uprights against the blow.', group: 'Frame' },
    ],
    defaults: { twist: 60, len: 4.2, ball: 35, stop: 62, arm: 0.3, timber: 0.22, brace: 2 },
  },
  ballista: {
    name: 'Giant crossbow', blurb: 'Two rope springs drive a heavy bolt on a flat, exact path.',
    specs: [
      { key: 'twist', label: 'Rope twist', min: 4, max: 40, step: 1, unit: 'kNm', help: 'How hard each rope bundle turns its arm.', group: 'Power' },
      { key: 'len', label: 'Bow arms', min: 0.9, max: 2.4, step: 0.05, unit: 'm', help: 'Longer arms draw further back but are heavier.', group: 'Power' },
      { key: 'draw', label: 'Draw', min: 25, max: 65, step: 1, unit: '°', help: 'How far the arms are pulled back.', group: 'Power' },
      { key: 'ball', label: 'Bolt', min: 6, max: 40, step: 1, unit: 'kg', help: 'A heavy bolt drives deeper.', group: 'Power' },
      { key: 'elev', label: 'Elevation', min: 0, max: 40, step: 0.5, unit: '°', help: 'Tilt of the slide.', group: 'Release' },
      { key: 'arm', label: 'Arm timber', min: 0.08, max: 0.24, step: 0.01, unit: 'm', help: 'Thin arms are quick but snap.', group: 'Frame' },
      { key: 'timber', label: 'Frame timber', min: 0.1, max: 0.3, step: 0.01, unit: 'm', help: 'Holds the rope bundles apart.', group: 'Frame' },
    ],
    defaults: { twist: 16, len: 1.6, draw: 50, ball: 14, elev: 9, arm: 0.16, timber: 0.18 },
  },
  ram: {
    name: 'Ram', blurb: 'A hanging tree trunk swung at the foot of a wall. No range at all, but it never misses.',
    specs: [
      { key: 'log', label: 'Log', min: 400, max: 3000, step: 50, unit: 'kg', help: 'A heavier log hits harder and loads the frame more.', group: 'Power' },
      { key: 'rope', label: 'Ropes', min: 1.5, max: 5, step: 0.1, unit: 'm', help: 'Longer ropes give a longer, faster swing.', group: 'Power' },
      { key: 'draw', label: 'Pull back', min: 15, max: 55, step: 1, unit: '°', help: 'How far the crew hauls the log.', group: 'Power' },
      { key: 'aim', label: 'Strike height', min: 0.6, max: 3, step: 0.1, unit: 'm', help: 'Where the head lands on the wall.', group: 'Release' },
      { key: 'timber', label: 'Frame timber', min: 0.1, max: 0.3, step: 0.01, unit: 'm', help: 'Thickness of the frame.', group: 'Frame' },
      { key: 'brace', label: 'Bracing', min: 0, max: 3, step: 1, unit: '', help: 'Stops the frame racking with the swing.', group: 'Frame' },
    ],
    defaults: { log: 1400, rope: 3, draw: 40, aim: 1.2, timber: 0.18, brace: 2 },
  },
};

export function clampParams(type: EngineType, p: Params): Params {
  const out: Params = {};
  for (const s of SPECS[type].specs) { const v = p[s.key] ?? SPECS[type].defaults[s.key]; out[s.key] = Math.round(Math.min(s.max, Math.max(s.min, v)) / s.step) * s.step; }
  return out;
}

const PRICE = { timber: 55, weight: 14, rope: 1.6, base: 20 };

/** A straight run of timber as several members with bending stiffness. Returns all node ids. */
function run(t: Truss, a: number, b: number, n: number, side: number, kind: 'arm' | 'axle' | 'frame' | 'brace', skipBend = -1): number[] {
  const x = t.x, ids = [a];
  for (let i = 1; i < n; i++) { const s = i / n; ids.push(t.node(x[a * 3] * (1 - s) + x[b * 3] * s, x[a * 3 + 1] * (1 - s) + x[b * 3 + 1] * s, x[a * 3 + 2] * (1 - s) + x[b * 3 + 2] * s)); }
  ids.push(b);
  const mem: number[] = []; for (let i = 0; i < n; i++) mem.push(t.timber(ids[i], ids[i + 1], side, kind));
  for (let i = 1; i < n; i++) if (i !== skipBend) t.bend(ids[i - 1], ids[i], ids[i + 1], side, mem[i - 1], mem[i]);
  return ids;
}

function timberCost(t: Truss): number { let v = 0; for (const m of t.members) if (!m.rope && m.kind !== 'link' && m.kind !== 'hanger') v += m.side * m.side * m.L; return v * PRICE.timber; }

abstract class Base implements Engine {
  type: EngineType; params: Params; truss = new Truss(); cost = 0; shotNode = -1; shotMass = 0; released: Release | null = null;
  fired = false; done = false; weightNode = -1; weightMass = 0; hits: RamHit[] = []; wallAt = 1e9; notes: string[] = []; fireTime = 0;
  constructor(type: EngineType, p: Params) { this.type = type; this.params = p; }
  abstract trigger(): void;
  abstract watch(): void;
  fire(): void { if (this.fired) return; this.fired = true; this.fireTime = this.truss.time; this.trigger(); }
  step(): void { this.truss.step(); if (this.fired && !this.done) this.watch(); }
  /** Break the timbers round (x, y), let go of everything else and push the frame back. */
  smash(x: number, y: number): void {
    const t = this.truss, mid = (i: number, k: number): number => { const m = t.members[i]; return (t.x[m.a * 3 + k] + t.x[m.b * 3 + k]) / 2; }; this.fired = this.done = true; t.drivers.length = 0; t.staked = false; t.pin.fill(false); t.ground.fill(true);
    const near = t.members.map((_, i) => ({ i, d: Math.hypot(mid(i, 0) - x, mid(i, 1) - y, mid(i, 2) * 0.5) })).filter(q => t.members[q.i].kind !== 'hanger').sort((a, b) => a.d - b.d); near.slice(0, Math.max(5, Math.round(near.length * 0.34))).forEach((q, k) => { if (k % 4 !== 3) t.breakMember(q.i); });
    for (let i = 0; i < t.m.length; i++) { const d = Math.hypot(t.x[i * 3] - x, t.x[i * 3 + 1] - y), k = Math.max(0, 1 - d / 4) * Math.min(1, 60 / t.m[i]); t.v[i * 3] -= 7 * k; t.v[i * 3 + 1] += 3 * k; t.v[i * 3 + 2] += (i % 2 ? 2.5 : -2.5) * k; }
  }
  protected settle(seconds: number): void {
    const t = this.truss, d = 0.9985;
    for (let i = Math.round(seconds / TRUSS_DT); i > 0; i--) { t.step(); for (let j = 0; j < t.v.length; j++) t.v[j] *= d; }
    t.time = 0; for (const m of t.members) m.peak = Math.abs(m.stress); for (const b of t.bends) b.peak = b.r;
    if (t.broke.length) this.notes.push('It broke while being loaded.');
  }
  protected let_go(node: number, scale = 1): void {
    const t = this.truss, j = node * 3, vx = t.v[j] * scale, vy = t.v[j + 1] * scale, vz = t.v[j + 2] * scale;
    this.released = { x: t.x[j], y: t.x[j + 1], z: t.x[j + 2], vx, vy, vz, angle: Math.atan2(vy, vx) / D, speed: Math.hypot(vx, vy, vz), time: t.time - this.fireTime };
  }
}

class Trebuchet extends Base {
  tip = 0; pivot = 0; catch_ = 0; slingRope = 0; minAngle = 9;
  constructor(p: Params) {
    super('trebuchet', p);
    const t = this.truss, H = p.height, w = 1.1 + 0.12 * p.long, base = Math.max(2.2, H * 0.55), s = p.timber;
    const br: number[] = [];
    for (const z of [-w, w]) {
      const F = t.node(base, 0, z, 30, true), B = t.node(-base, 0, z, 30, true), M = t.node(0, 0, z, 30, true), top = t.node(0, H, z);
      t.timber(B, M, s, 'frame'); t.timber(M, F, s, 'frame');
      const post = run(t, M, top, 3, s, 'frame');
      const k = s * 0.75;
      // knees keep a bare post just about upright; A-legs carry the load properly
      t.timber(post[1], F, k, 'brace'); t.timber(post[1], B, k, 'brace');
      if (p.brace >= 1) { run(t, F, top, 3, s * 0.9, 'frame'); run(t, B, top, 3, s * 0.9, 'frame'); }
      if (p.brace >= 3) { t.timber(post[2], F, k, 'brace'); t.timber(post[2], B, k, 'brace'); }
      br.push(F, B, M, top, post[1], post[2]);
    }
    const [F0, B0, M0, T0, a0, b0, F1, B1, M1, T1, a1, b1] = br;
    t.timber(F0, F1, s, 'frame'); t.timber(B0, B1, s, 'frame');
    // outriggers: without them the frame can lean sideways
    for (const [M, a, T, z] of [[M0, a0, T0, -w - H * 0.35], [M1, a1, T1, w + H * 0.35]] as const) {
      const O = t.node(0, 0, z, 15, true); t.timber(M, O, s * 0.8, 'frame'); t.timber(a, O, s * 0.75, 'brace');
      if (p.brace >= 2) t.timber(T, O, s * 0.75, 'brace');
    }
    t.timber(F0, B1, s * 0.6, 'brace');
    if (p.brace >= 2) { for (const [u, v] of [[F0, a1], [F1, a0], [B0, a1], [B1, a0]]) t.timber(u, v, s * 0.6, 'brace'); }
    if (p.brace >= 3) { for (const [u, v] of [[F0, b1], [F1, b0]]) t.timber(u, v, s * 0.6, 'brace'); }
    // axle and arm
    const P = this.pivot = t.node(0, H, 0), ax = s * 1.35;
    const m0 = t.timber(T0, P, ax, 'axle'), m1 = t.timber(P, T1, ax, 'axle'); t.bend(T0, P, T1, ax, m0, m1);
    const ang = Math.asin(Math.min(0.96, (H - 0.45) / p.long));
    const tip = this.tip = t.node(-p.long * Math.cos(ang), H - p.long * Math.sin(ang), 0);
    const sh = t.node(p.short * Math.cos(ang), H + p.short * Math.sin(ang), 0);
    const arm = run(t, tip, P, 5, p.arm, 'arm'), st = t.timber(P, sh, p.arm * 1.1, 'arm');
    t.bend(arm[4], P, sh, p.arm, t.members.length - 2, st);
    for (const q of [arm[3], sh]) for (const e of [T0, T1]) t.link(q, e, 6e6, 4e5, 0.07);
    // counterweight, limited so it can never hit the ground
    const hang = Math.max(0, Math.min(p.hanger, H - p.short - 0.9)), M = p.cw * 1000;
    if (hang < p.hanger - 0.05) this.notes.push('Hanger shortened so the weight clears the ground.');
    this.weightMass = M;
    if (hang > 0.25) { const c = this.weightNode = t.node(p.short * Math.cos(ang), H + p.short * Math.sin(ang) - hang, 0, M); t.link(sh, c, 2.2e7, 9e5, 0.14, 'hanger'); } else { this.weightNode = sh; t.m[sh] += M; }
    // sling laid forward under the arm
    const r = Math.cbrt(p.ball / 2650 * 0.75 / Math.PI), b = this.shotNode = t.node(t.x[tip * 3] + p.sling * 0.985, r + 0.05, 0, p.ball);
    this.shotMass = p.ball;
    this.slingRope = t.rope(tip, b, 9e5, 1.6e5, p.sling);
    this.cost = PRICE.base + timberCost(t) + p.cw * PRICE.weight + p.sling * 0.6;
    t.finish(); t.pin[tip] = true; t.pin[b] = true;
    const floor = r + 0.02;
    t.drivers.push(q => { if (this.released) return; const j = b * 3; if (q.x[j + 1] < floor) { q.f[j + 1] += -p.ball * 3e4 * (q.x[j + 1] - floor) - p.ball * 150 * q.v[j + 1]; q.f[j] -= Math.sign(q.v[j]) * 0.25 * p.ball * 9.81; } });
    this.settle(0.5);
  }
  trigger(): void { this.truss.pin[this.tip] = false; this.truss.pin[this.shotNode] = false; }
  watch(): void {
    const t = this.truss, x = t.x, a = this.pivot * 3, b = this.tip * 3, c = this.shotNode * 3;
    if (!this.released) {
      const ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], sx = x[c] - x[b], sy = x[c + 1] - x[b + 1];
      const ang = Math.atan2(ux * sy - uy * sx, sx * ux + sy * uy) / D;   // positive while the sling trails the arm
      const swung = t.time - this.fireTime > 0.15 && Math.hypot(t.v[c], t.v[c + 1]) > 3;
      if (swung && uy > -Math.abs(ux) * 0.6 && Math.abs(ang) < Math.max(this.params.pin, 3) || swung && ang < 0 && ang > -90 && uy > 0) { this.let_go(this.shotNode); t.members[this.slingRope].broken = true; t.x[c + 1] = -50; t.pin[this.shotNode] = true; }
      else if (t.members[this.slingRope].broken) { this.let_go(this.shotNode); this.notes.push('The sling snapped.'); t.pin[this.shotNode] = true; }
    }
    if (t.time - this.fireTime > (this.released ? 7 : 6)) { if (!this.released) { this.let_go(this.shotNode); this.notes.push('The sling never let go.'); } this.done = true; }
  }
}

class Mangonel extends Base {
  tip = 0; pivot = 0; best = 0; bx = [0, 0, 0, 0, 0, 0]; ball: number;
  constructor(p: Params) {
    super('mangonel', p);
    const t = this.truss, s = p.timber, w = 0.9, back = p.len * 0.75, front = 1.6 + p.len * 0.25, hp = 0.7;
    const stop = p.stop * D, rs = Math.min(p.len * 0.62, 2.7);              // where on the arm the bar strikes
    const bx = -rs * Math.cos(stop), by = hp + rs * Math.sin(stop);
    const side: number[][] = [];
    for (const z of [-w, w]) {
      const B = t.node(-back, 0, z, 25, true), M = t.node(0, 0, z, 25, true), F = t.node(front, 0, z, 25, true), ax = t.node(0, hp, z), top = t.node(bx + 0.1, by, z);
      t.timber(B, M, s, 'frame'); t.timber(M, F, s, 'frame'); t.timber(M, ax, s, 'frame'); t.timber(ax, B, s * 0.9, 'frame'); t.timber(ax, F, s * 0.9, 'frame');
      const up = run(t, ax, top, 2, s, 'frame');
      t.timber(up[1], F, s * 0.7, 'brace');
      if (p.brace >= 1) run(t, F, top, 2, s * 0.9, 'frame');
      if (p.brace >= 2) t.timber(B, up[1], s * 0.75, 'brace');
      if (p.brace >= 3) { t.timber(M, up[1], s * 0.75, 'brace'); run(t, B, top, 2, s * 0.75, 'brace'); }
      side.push([B, M, F, ax, top, up[1]]);
    }
    const [L, R] = side; for (const i of [0, 1, 2]) t.timber(L[i], R[i], s, 'frame');
    t.timber(L[0], R[2], s * 0.6, 'brace'); t.timber(L[2], R[5], s * 0.6, 'brace'); t.timber(R[2], L[5], s * 0.6, 'brace');
    if (p.brace >= 2) { t.timber(L[2], R[4], s * 0.6, 'brace'); t.timber(R[2], L[4], s * 0.6, 'brace'); }
    const bar = t.node(bx + 0.1, by, 0), bs = s * 1.25, c0 = t.timber(L[4], bar, bs, 'axle'), c1 = t.timber(bar, R[4], bs, 'axle'); t.bend(L[4], bar, R[4], bs, c0, c1);
    const P = this.pivot = t.node(0, hp, 0), a0 = t.timber(L[3], P, s * 1.4, 'axle'), a1 = t.timber(P, R[3], s * 1.4, 'axle'); t.bend(L[3], P, R[3], s * 1.4, a0, a1);
    const th = 6 * D, tip = this.tip = t.node(-p.len * Math.cos(th), hp + p.len * Math.sin(th), 0);
    const arm = run(t, P, tip, 5, p.arm, 'arm');
    for (const e of [L[3], R[3]]) t.link(arm[1], e, 6e6, 4e5, 0.07);
    this.ball = p.ball; this.shotMass = p.ball; this.shotNode = tip; this.cost = PRICE.base * 0.6 + timberCost(t) + p.twist * PRICE.rope * 0.5;
    t.m[tip] += p.ball;
    t.finish(); t.pin[tip] = true;
    const L1 = p.len / 5, restAng = 125 * D, K = p.twist * 1000 / (restAng - th), span = front + back;
    // the arm is stiff between the rope bundle and the bar, so spread the contact between the two nearest nodes
    const at = rs / L1, i0 = Math.min(3, Math.floor(at)), u = at - i0, na = arm[i0], nb = arm[i0 + 1];
    t.drivers.push(q => {
      const x = q.x, f = q.f, j = arm[1] * 3, i = P * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], th1 = Math.atan2(dy, -dx), T = Math.max(0, K * (restAng - th1)), l = Math.hypot(dx, dy);
      if (q.members.some(m => m.kind === 'axle' && m.broken)) return;
      const F = T / l, tx = dy / l, ty = -dx / l;
      f[j] += F * tx; f[j + 1] += F * ty; f[i] -= F * tx; f[i + 1] -= F * ty;
      const V = T / span / 2; f[L[2] * 3 + 1] += V; f[R[2] * 3 + 1] += V; f[L[0] * 3 + 1] -= V; f[R[0] * 3 + 1] -= V;
      // padded stop
      const a = na * 3, b = nb * 3, c = bar * 3;
      if (!q.members[c0].broken && !q.members[c1].broken) {
        const ax = x[a] * (1 - u) + x[b] * u, ay = x[a + 1] * (1 - u) + x[b + 1] * u, pen = (ax - x[c] + 0.1) * tx + (ay - x[c + 1]) * ty;
        if (pen > 0) {
          const vr = ((q.v[a] * (1 - u) + q.v[b] * u) - q.v[c]) * tx + ((q.v[a + 1] * (1 - u) + q.v[b + 1] * u) - q.v[c + 1]) * ty;
          const N = Math.max(0, 1.6e6 * pen + 9e3 * vr);
          f[c] += N * tx; f[c + 1] += N * ty; f[a] -= N * tx * (1 - u); f[a + 1] -= N * ty * (1 - u); f[b] -= N * tx * u; f[b + 1] -= N * ty * u;
        }
      }
    });
    this.settle(0.4);
  }
  trigger(): void { this.truss.pin[this.tip] = false; }
  watch(): void {
    const t = this.truss, j = this.tip * 3;
    if (!this.released) {
      const s = Math.hypot(t.v[j], t.v[j + 1]);
      if (s > this.best) { this.best = s; this.bx = [t.x[j], t.x[j + 1], t.x[j + 2], t.v[j], t.v[j + 1], t.v[j + 2]]; }
      if (this.best > 6 && s < this.best * 0.97) {
        const [x, y, z, vx, vy, vz] = this.bx;
        this.released = { x, y: y + 0.3, z, vx, vy, vz, angle: Math.atan2(vy, vx) / D, speed: this.best, time: t.time - this.fireTime };
        t.m[this.tip] -= this.ball; this.shotNode = -1;
      }
    }
    if (t.time - this.fireTime > 3.5) { if (!this.released) { this.let_go(this.tip); this.notes.push('The arm never swung.'); this.shotNode = -1; } this.done = true; }
  }
}

class Ballista extends Base {
  bolt = 0; hold = 0; s0: number[] = []; ropes: number[] = [];
  constructor(p: Params) {
    super('ballista', p);
    const t = this.truss, e = p.elev * D, ux = Math.cos(e), uy = Math.sin(e), s = p.timber, y0 = 1.7;
    const at = (a: number, up: number, z: number): number => t.node(a * ux - up * uy, y0 + a * uy + up * ux, z);
    const len = p.len, rest = 12 * D, half = 0.55, tipRestX = len * Math.sin(rest), tipRestZ = half + len * Math.cos(rest);
    const Lh = tipRestZ * 1.0;                                                 // half the string, straight across at rest
    const da = -p.draw * D, tx = len * Math.sin(da), tz = half + len * Math.cos(da), bx = tx - Math.sqrt(Math.max(0.01, Lh * Lh - tz * tz));
    const rear = Math.min(-2.4, bx - 0.35), front = 1.3;
    const S0 = at(rear, -0.18, 0), S1 = at(rear * 0.45, -0.18, 0), S2 = at(0, -0.18, 0), S3 = at(front, -0.18, 0);
    const k0 = t.timber(S0, S1, s, 'frame'), k1 = t.timber(S1, S2, s, 'frame'), k2 = t.timber(S2, S3, s, 'frame'); t.bend(S0, S1, S2, s, k0, k1); t.bend(S1, S2, S3, s, k1, k2);
    const mk = (z: number): number[] => {
      const T = at(0, 0.45, z), M = at(0, 0, z), B = at(0, -0.45, z);
      t.timber(T, M, s * 1.1, 'axle'); t.timber(M, B, s * 1.1, 'axle'); t.timber(B, S2, s, 'frame'); t.timber(T, S2, s * 0.8, 'brace'); t.timber(M, S1, s * 0.7, 'brace'); t.timber(B, S1, s * 0.7, 'brace'); t.timber(T, S1, s * 0.7, 'brace'); t.timber(M, S3, s * 0.6, 'brace');
      return [T, M, B];
    };
    const L = mk(-half), R = mk(half); t.timber(L[0], R[0], s, 'frame'); t.timber(L[2], R[2], s, 'frame'); t.timber(L[0], R[2], s * 0.6, 'brace');
    for (const z of [-1, 1]) { const g = t.node(ux * 0.7, 0, z, 25, true), h = t.node(-1.7, 0, z * 0.8, 25, true); t.timber(g, S2, s, 'frame'); t.timber(g, S3, s * 0.7, 'brace'); t.timber(h, S1, s, 'frame'); t.timber(h, S2, s * 0.8, 'brace'); t.timber(g, h, s * 0.8, 'frame'); t.timber(g, z < 0 ? L[2] : R[2], s * 0.7, 'brace'); }
    const n = t.m.length; t.timber(n - 4, n - 2, s * 0.8, 'frame'); t.timber(n - 3, n - 1, s * 0.8, 'frame'); t.timber(n - 4, n - 1, s * 0.6, 'brace');
    const g3 = t.node(rear * ux, 0, 0, 25, true); t.timber(g3, S0, s * 0.8, 'frame'); t.timber(g3, S1, s * 0.7, 'brace');
    this.bolt = this.shotNode = at(bx, 0, 0); t.m[this.bolt] = p.ball; this.shotMass = p.ball;
    const arms: number[][] = [];
    for (const [side, A] of [[-1, L], [1, R]] as const) {
      const tip = at(tx, 0, side * tz), arm = run(t, A[1], tip, 3, p.arm, 'arm'); arms.push(arm);
      for (const q of [arm[1], arm[2]]) for (const h of [A[0], A[2]]) t.link(q, h, 3e6, 3e5, 0.04);
      this.ropes.push(t.rope(tip, this.bolt, 1.6e6, 2.4e5, Lh));
    }
    void tipRestX;
    this.cost = PRICE.base * 0.6 + timberCost(t) + p.twist * PRICE.rope * 2;
    this.hold = t.link(S0, this.bolt, 3e6, 1e6, 0.03);
    t.finish(); this.s0 = [S0, S3];
    const K = p.twist * 1000 / (60 * D), free = 30 * D, l1 = len / 3, spent = 0.9 * Math.sqrt(K * p.arm * p.arm * OAK.density * len ** 3 / 3) * 2;
    t.drivers.push(q => {
      const x = q.x, f = q.f;
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1, a = arms[i][0] * 3, b = arms[i][1] * 3;
        const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = (x[b + 2] - x[a + 2]) * side, fwd = dx * ux + dy * uy, th = Math.atan2(fwd, dz), w = ((q.v[b] - q.v[a]) * ux + (q.v[b + 1] - q.v[a + 1]) * uy) / l1;
        // once the bolt has gone the arms run into their pads
        const T = this.released ? -K * (th - 12 * D) * 1.5 - spent * w : Math.max(0, K * (free - th)), F = T / l1;
        const c = Math.cos(th), sn = Math.sin(th), fx = c * ux * F, fy = c * uy * F, fz = -sn * side * F;
        f[b] += fx; f[b + 1] += fy; f[b + 2] += fz; f[a] -= fx; f[a + 1] -= fy; f[a + 2] -= fz;
      }
      if (!this.released) {                                                      // the bolt rides in a groove
        const j = this.bolt * 3, a = S0 * 3, b = S3 * 3; let gx = x[b] - x[a], gy = x[b + 1] - x[a + 1], gz = x[b + 2] - x[a + 2]; const g = Math.hypot(gx, gy, gz); gx /= g; gy /= g; gz /= g;
        const rx = x[j] - x[a] + 0.18 * gy, ry = x[j + 1] - x[a + 1] - 0.18 * gx, rz = x[j + 2] - x[a + 2], d = rx * gx + ry * gy + rz * gz;
        const px = rx - d * gx, py = ry - d * gy, pz = rz - d * gz, vd = q.v[j] * gx + q.v[j + 1] * gy + q.v[j + 2] * gz, k = p.ball * 1.2e5, c = p.ball * 300;
        const Fx = -k * px - c * (q.v[j] - vd * gx), Fy = -k * py - c * (q.v[j + 1] - vd * gy), Fz = -k * pz - c * (q.v[j + 2] - vd * gz), s1 = d / g;
        f[j] += Fx; f[j + 1] += Fy; f[j + 2] += Fz; f[a] -= Fx * (1 - s1); f[a + 1] -= Fy * (1 - s1); f[b] -= Fx * s1; f[b + 1] -= Fy * s1;
      }
    });
    this.settle(0.4);
  }
  trigger(): void { this.truss.members[this.hold].broken = true; }
  watch(): void {
    const t = this.truss, v = Math.hypot(t.v[this.bolt * 3], t.v[this.bolt * 3 + 1]);
    if (!this.released && t.time - this.fireTime > 0.01 && v > 4 && this.ropes.every(r => t.members[r].stress <= 0 || t.members[r].broken)) {
      this.let_go(this.bolt); t.m[this.bolt] = 2; this.shotNode = -1;
      // the bare string is caught between the arms
      const j = this.bolt * 3; t.v[j] *= 0.1; t.v[j + 1] *= 0.1;
    }
    if (t.time - this.fireTime > 2) { if (!this.released) { this.let_go(this.bolt); this.notes.push('The string never drove the bolt.'); this.shotNode = -1; } this.done = true; }
  }
}

class Ram extends Base {
  log: number[] = []; swings = 0; maxSwings = 6; drawX = 0; last = 0; hauling = false;
  constructor(p: Params) {
    super('ram', p);
    const t = this.truss, s = p.timber, H = p.aim + p.rope, w = 1.3, half = 2.1, len = 6;
    const top: number[][] = [];
    for (const x of [-half, half]) {
      const row: number[] = [];
      for (const z of [-w, w]) {
        const T = t.node(x, H, z), f = t.node(x, 0, z, 40, true), o = t.node(x, 0, z * 1.9, 20, true), q = run(t, f, T, 2, s, 'frame');
        t.timber(f, o, s * 0.8, 'frame'); t.timber(o, q[1], s * 0.75, 'brace'); if (p.brace >= 2) t.timber(o, T, s * 0.75, 'brace');
        row.push(T, f, q[1]);
      }
      const mid = t.node(x, H, 0), a = t.timber(row[0], mid, s * 1.2, 'axle'), b = t.timber(mid, row[3], s * 1.2, 'axle'); t.bend(row[0], mid, row[3], s * 1.2, a, b); t.timber(row[1], row[4], s, 'frame'); row.push(mid);
      if (p.brace >= 3) { t.timber(row[1], row[5], s * 0.6, 'brace'); t.timber(row[4], row[2], s * 0.6, 'brace'); }
      top.push(row);
    }
    const [B, F] = top;
    for (const i of [0, 3]) {
      t.timber(B[i], F[i], s, 'frame'); t.timber(B[i + 1], F[i + 1], s, 'frame'); t.timber(B[i + 1], F[i + 2], s * 0.7, 'brace'); t.timber(F[i + 1], B[i + 2], s * 0.7, 'brace');
      if (p.brace >= 1) { t.timber(B[i + 1], F[i], s * 0.75, 'brace'); t.timber(F[i + 1], B[i], s * 0.75, 'brace'); }
    }
    t.timber(B[0], F[3], s * 0.6, 'brace'); t.timber(B[3], F[0], s * 0.6, 'brace');
    const a = p.draw * D, ox = -p.rope * Math.sin(a), oy = p.aim + p.rope * (1 - Math.cos(a)); this.drawX = p.rope * Math.sin(a);
    const l0 = t.node(-half + ox, oy, 0, p.log * 0.4), l1 = t.node(half + ox, oy, 0, p.log * 0.4), nose = t.node(half + 1.5 + ox, oy, 0, p.log * 0.2);
    const tail = t.node(-half - (len - 2 * half - 1.5) + ox - 0.6, oy, 0, 10);
    for (const [u, v] of [[tail, l0], [l0, l1], [l1, nose]]) t.link(u, v, 3e7, 5e6, 0.42, 'arm');
    t.bend(l0, l1, nose, 0.5, t.members.length - 2, t.members.length - 1); t.bend(tail, l0, l1, 0.5, t.members.length - 3, t.members.length - 2);
    for (const [q, r] of [[l0, B], [l1, F]] as const) for (const e of [r[0], r[3]]) t.rope(q, e, 1.5e6, 1.6e5);
    this.log = [l0, l1, nose, tail]; this.cost = PRICE.base + timberCost(t) + p.log / 1000 * 25;
    t.finish(); for (const q of this.log) t.pin[q] = true;
    const pull = p.log * 9.81 * 1.1;
    t.drivers.push(q => {
      if (!this.hauling) return;                                                  // the crew walks the log back, then lets go
      const F = Math.max(-pull, Math.min(0, -(q.v[l0 * 3] + 1.8) * p.log * 12));
      for (const n of [l0, l1]) q.f[n * 3] += F / 2;
      if (q.x[l0 * 3] + half < -this.drawX * 0.98) this.hauling = false;
    });
    this.settle(0.3);
  }
  trigger(): void { for (const q of this.log) this.truss.pin[q] = false; }
  watch(): void {
    const t = this.truss, j = this.log[2] * 3, v = t.v[j];
    if (t.x[j] >= this.wallAt && v > 0.3 && t.time - this.last > 0.2 && this.swings < this.maxSwings) {
      this.hits.push({ speed: v, mass: this.params.log, y: t.x[j + 1] }); this.swings++; this.last = t.time;
      for (const q of this.log) t.v[q * 3] = -0.25 * t.v[q * 3];
      this.hauling = this.swings < this.maxSwings;
    } else if (t.x[j] >= this.wallAt + 1.4 && v > 0) { for (const q of this.log) t.v[q * 3] *= 0.98; if (v < 0.1) { this.swings++; this.last = t.time; this.hauling = this.swings < this.maxSwings; } }
    if (this.swings === 0 && t.time - this.fireTime > 6 || this.swings >= this.maxSwings && t.time - this.last > 2.5 || t.time - this.fireTime > 40) this.done = true;
  }
}

export function buildEngine(type: EngineType, params: Params): Engine {
  const p = clampParams(type, params);
  return type === 'trebuchet' ? new Trebuchet(p) : type === 'mangonel' ? new Mangonel(p) : type === 'ballista' ? new Ballista(p) : new Ram(p);
}

/** Drag per unit mass for a round shot. */
export function dragFactor(mass: number, density: number, bolt = false): number { const r = Math.cbrt(mass / density * 0.75 / Math.PI); return bolt ? 0.5 * 1.2 * 0.6 * 0.012 / mass : 0.5 * 1.2 * 0.47 * Math.PI * r * r / mass; }
export const radiusOf = (mass: number, density: number): number => Math.cbrt(mass / density * 0.75 / Math.PI);

/** Flight without walls: where the shot is at each 1/60 s until it lands. */
export function flight(r: Release, k: number, ground = 0): { range: number; apex: number; time: number; speed: number; path: number[] } {
  let { x, y, vx, vy } = r, t = 0, apex = y; const h = 1 / 240, path = [x, y];
  while (y > ground && t < 30 || t === 0) { const s = Math.hypot(vx, vy); vx -= k * s * vx * h; vy -= (9.81 + k * s * vy) * h; x += vx * h; y += vy * h; t += h; if (y > apex) apex = y; if (Math.round(t * 240) % 4 === 0) path.push(x, y); }
  return { range: x, apex, time: t, speed: Math.hypot(vx, vy), path };
}

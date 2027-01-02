// The defenders. They stand on the walls, duck when a stone comes in, tumble when the wall goes, and run if they can.
// Stone pushes people but people never push stone, so a castle falls exactly as it would if it were empty.
import RAPIER from '@dimforge/rapier3d-compat';
import type { V3 } from './castle.ts';
import { rot, STEP, type Siege } from './world.ts';

/** Joints of one body. 13 and 14 are the two ends of the weapon. */
export const J = { head: 0, shL: 1, shR: 2, hipL: 3, hipR: 4, elL: 5, haL: 6, elR: 7, haR: 8, knL: 9, foL: 10, knR: 11, foR: 12, wa: 13, wb: 14 } as const;
const N = 15, H = 1.16;                                     // joints each, and height compared with life so they read from far away
const SH = 1.42 * H, HIP = 0.86 * H, HEAD = 1.68 * H, ARM = 0.3 * H, LEG = 0.44 * H, SW = 0.2 * H, HW = 0.1 * H;
export const SIZE = H;
const LINKS: [number, number, number][] = (() => {
  const t = SH - HIP, n = HEAD - SH, d = (a: number, b: number): number => Math.hypot(a, b);
  return [[1, 2, SW * 2], [3, 4, HW * 2], [1, 3, d(t, SW - HW)], [2, 4, d(t, SW - HW)], [1, 4, d(t, SW + HW)], [2, 3, d(t, SW + HW)], [0, 1, d(n, SW)], [0, 2, d(n, SW)], [0, 3, d(HEAD - HIP, HW)], [0, 4, d(HEAD - HIP, HW)],
    [1, 5, ARM], [5, 6, ARM], [2, 7, ARM], [7, 8, ARM], [3, 9, LEG], [9, 10, LEG], [4, 11, LEG], [11, 12, LEG]];
})();
/** Joints that may not fold up completely: least distance between them. */
const APART: [number, number, number][] = [[0, 9, 0.62 * H], [0, 11, 0.62 * H], [9, 11, 0.12], [10, 12, 0.14], [3, 10, 0.4 * H], [4, 12, 0.4 * H], [1, 6, 0.25 * H], [2, 8, 0.25 * H], [6, 3, 0.14], [8, 4, 0.14]];

export type Mood = 'guard' | 'duck' | 'run' | 'fall' | 'rise' | 'down' | 'yield' | 'gone';
export interface Man {
  id: number; kind: 'spear' | 'bow'; mood: Mood; t: number; at: V3; face: number; phase: number;
  /** The stone he stands on, and where on it. -1 is open ground. */ on: number; off: V3;
  j: Float32Array; was: Float32Array; old: Float32Array; hurt: number; still: number; from: V3; far: number; loose: boolean; go: number; shock: number; /** Seconds since the fire reached him. */ hot: number; /** Ran only after the castle had already given up, so it does not count. */ spared: boolean;
}

export class Garrison {
  men: Man[] = []; private s: Siege; private seed = 11; private ball = new RAPIER.Ball(0.3); private body = new RAPIER.Capsule(0.42 * H, 0.3); private none = { x: 0, y: 0, z: 0, w: 1 };
  /** Furthest anybody has been thrown, and by whom it was done, in metres. */
  far = 0; private busy = 0; private island: boolean; private over = false; private alarm = 0; private clock = 0; private lastFallen = 0;
  constructor(s: Siege, count: number, seed = 11, island = false, guns: V3[] = []) { this.s = s; this.seed = seed; this.island = island; this.muster(count, guns); }
  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  /** Beaten: knocked out, or gone. */
  get beaten(): number { return this.men.filter(m => !m.spared && (m.mood === 'down' || m.mood === 'gone' || m.mood === 'run' && m.go > 0.8 || m.mood === 'fall' && m.hurt > 7)).length; }

  /** Find flat places with headroom and spread the men over them, the high and visible ones first. */
  private muster(count: number, guns: V3[]): void {
    const s = this.s, W = s.world, spots: { p: V3; on: number; v: number; gun: number }[] = [], hands = guns.map(() => 0), own = (c: RAPIER.Collider): boolean => s.blockAt(c.handle) !== undefined;
    const open = (x: number, y: number, z: number): boolean => !W.castRay(new RAPIER.Ray({ x, y: y + 2, z }, { x: 0, y: 1, z: 0 }), 40, true, undefined, undefined, undefined, undefined, own);
    for (const b of s.castle.blocks) {
      if (b.mat === 'gold' || b.mat === 'thatch' || b.mat === 'shingle' || b.mat === 'slate' || b.mat === 'lead') continue; const top = b.verts.filter(v => v[1] > b.hi[1] - 0.02); if (top.length < 4) continue; const wide = b.hi[0] - b.lo[0], deep = b.hi[2] - b.lo[2]; if (!b.fixed && Math.min(wide, deep) < 0.62) continue;
      const nx = Math.max(1, Math.min(24, Math.floor(wide / 0.55))), nz = Math.max(1, Math.min(24, Math.floor(deep / 0.55)));
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = b.lo[0] + wide * (i + 0.5) / nx, z = b.lo[2] + deep * (k + 0.5) / nz, y = b.hi[1]; if (b.box && Math.abs(b.box.yaw) > 0.01 && !inside(top, x, z)) continue;
        if (b.fixed && (Math.abs(x) > 13 || Math.abs(z) > 15)) continue;
        if (W.castShape({ x, y: y + 0.42, z }, this.none, { x: 0, y: 1, z: 0 }, this.ball, 0, 2.13 - 0.72, true, undefined, undefined, undefined, undefined, own)) continue;
        const foot = s.sight([x, y + 0.4, z], [0, -1, 0]); if (!foot || y - foot.p[1] > 0.1) continue; /* curved walls: the corner of the box is not the wall */
        let crew = 0, gun = -1; for (const [n, g] of guns.entries()) if (Math.abs(y - g[1]) < 1) { const dx = Math.abs(x - g[0]), dz = Math.abs(z - g[2]); if (dx < 2.1 && dz < 0.95) crew = -1; else if (dx < 2.9 && dz < 2.9) { crew = 6; gun = n; } } if (crew < 0) continue; /* nobody stands in the frame, two or three stand beside it */
        spots.push({ p: [x, y, z], on: b.fixed ? -1 : b.id, v: this.rnd() * 3 + (open(x, y, z) ? 1.5 : -2) + (b.fixed ? -2.5 : 2 + Math.min(4, y * 0.35)) - x * 0.06 + crew, gun });
      }
    }
    let ground = Math.round(count * 0.3), low = 0;
    while (this.men.length < count && spots.length) {
      let best = -1, bv = -1e9; for (let i = 0; i < spots.length; i++) { const q = spots[i]; if (q.gun >= 0 && hands[q.gun] > 2) continue; if (q.on < 0 ? low >= ground : this.men.length - low >= count - ground && low < ground && spots.some(k => k.on < 0)) continue; let near = 99; for (const m of this.men) near = Math.min(near, Math.hypot(m.at[0] - q.p[0], (m.at[1] - q.p[1]) * 0.6, m.at[2] - q.p[2])); if (near < (q.on < 0 ? 1.7 : 1.15)) continue; const v = q.v + Math.min(near, 6) * 0.75; if (v > bv) { bv = v; best = i; } }
      if (best < 0) { if (ground >= count) break; ground = count; continue; } /* the walls are full, so the rest stand below */ const q = spots.splice(best, 1)[0]; if (q.gun >= 0) hands[q.gun]++; if (q.on < 0) low++; const b = q.on < 0 ? null : s.castle.blocks[q.on], id = this.men.length;
      const m: Man = { id, kind: q.on >= 0 && id % 3 !== 2 ? 'bow' : 'spear', mood: 'guard', t: this.rnd() * 9, at: q.p, face: Math.PI + (this.rnd() - 0.5) * 1.3, phase: this.rnd() * 20, on: q.on, off: b ? [q.p[0] - b.c[0], q.p[1] - b.c[1], q.p[2] - b.c[2]] : [0, 0, 0], j: new Float32Array(N * 3), was: new Float32Array(N * 3), old: new Float32Array(N * 3), hurt: 0, still: 0, from: q.p, far: 0, loose: false, go: 0, shock: 0, hot: 0, spared: false };
      this.stand(m); m.was.set(m.j); this.men.push(m);
    }
  }

  /** Work out every joint of someone on their feet. */
  private stand(m: Man): void {
    const t = m.t, b = Math.sin(t * 1.7 + m.phase), bow = m.kind === 'bow'; let crouch = 0.02 + b * 0.012, lean = 0.03, aL = 0.5, aR = 0.35, bL = 1.0, bR = 1.15, out = 0.16, stride = 0, swing = 0, hop = 0, face = m.face;
    if (m.mood === 'guard') { face += Math.sin(t * 0.37 + m.phase) * 0.45; if (bow) { aL = 0.45; bL = 0.7; aR = 0.25; bR = 0.9; } if (m.shock > 0) { const k = Math.min(1, m.shock); aL = aL * (1 - k) + (2.5 + Math.sin(t * 15) * 0.5) * k; aR = aR * (1 - k) + (2.4 - Math.sin(t * 17) * 0.5) * k; bL = bR = 0.3; out += 0.35 * k; lean = Math.sin(t * 9) * 0.16 * k; } }
    else if (m.mood === 'duck') { const k = Math.min(1, m.go * 5); crouch = 0.44 * k; lean = 0.34 * k; aL = 0.4 + 2.1 * k; aR = 0.35 + 2.1 * k; bL = bR = 1.1 + 0.7 * k; out = 0.1; }
    else if (m.mood === 'run') { stride = t * 11; swing = 0.62; lean = 0.24; crouch = 0.06; hop = Math.abs(Math.sin(stride)) * 0.07; const panic = m.id % 3 !== 0; aL = panic ? 2.75 + Math.sin(t * 16) * 0.3 : Math.sin(stride) * 0.9; aR = panic ? 2.7 - Math.sin(t * 15) * 0.3 : -Math.sin(stride) * 0.9; bL = bR = panic ? 0.25 : 1.2; out = panic ? 0.3 : 0.14; }
    else if (m.mood === 'yield') { aL = 2.85 + b * 0.05; aR = 2.8 - b * 0.05; bL = bR = 0.15; out = 0.28; }
    const c = Math.cos(face), s = Math.sin(face), put = (i: number, x: number, y: number, z: number): void => { const k = i * 3; m.j[k] = m.at[0] + x * c - z * s; m.j[k + 1] = m.at[1] + y; m.j[k + 2] = m.at[2] + x * s + z * c; };
    const hy = HIP - crouch * H + hop, sl = Math.sin(lean), cl = Math.cos(lean), T = SH - HIP, sx = sl * T, sy = hy + cl * T; put(J.head, sx + sl * 0.3 * H + 0.03, sy + cl * (HEAD - SH), 0);
    for (const [q, sh, el, ha, hip, kn, fo, a, be] of [[-1, 1, 5, 6, 3, 9, 10, aL, bL], [1, 2, 7, 8, 4, 11, 12, aR, bR]] as const) {
      put(sh, sx, sy, q * SW); put(hip, 0, hy, q * HW); const ox = Math.sin(a), oy = -Math.cos(a), o = Math.sin(out), co = Math.cos(out), ex = sx + ox * ARM * co, ey = sy + oy * ARM * co, ez = q * (SW + o * ARM), a2 = a + be; put(el, ex, ey, ez); put(ha, ex + Math.sin(a2) * ARM, ey - Math.cos(a2) * ARM, ez - q * 0.05);
      const w = swing ? Math.sin(stride + (q > 0 ? Math.PI : 0)) * swing : q * 0.07, fx = w * LEG * 1.5, fy = swing ? Math.max(0, Math.cos(stride + (q > 0 ? Math.PI : 0))) * 0.26 : 0, dx = fx, dy = fy + 0.07 - hy, d = Math.min(LEG * 1.995, Math.hypot(dx, dy)), up = Math.sqrt(Math.max(0, LEG * LEG - d * d / 4)), L = Math.hypot(dx, dy) || 1; put(kn, dx / 2 - dy / L * up, hy + dy / 2 + dx / L * up, q * (HW + 0.02)); put(fo, fx, fy + 0.07, q * (HW + 0.03));
    }
    if (!m.loose) { const r = J.haR * 3, l = J.haL * 3, j = m.j; if (bow) { const k = m.mood === 'duck' ? 0.5 : 0.1; for (const [i, q] of [[13, -0.68], [14, 0.68]] as const) { j[i * 3] = j[l] + c * 0.05 - s * q * k * 0.6; j[i * 3 + 1] = j[l + 1] + q * (1 - k * 0.5); j[i * 3 + 2] = j[l + 2] + s * 0.05 + c * q * k * 0.6; } } else { const tip = m.mood === 'duck' || m.mood === 'run' ? 0.9 : 0.04; for (const [i, q] of [[13, -1.1], [14, 1.25]] as const) { j[i * 3] = j[r] + c * q * tip; j[i * 3 + 1] = j[r + 1] + q * Math.sqrt(1 - Math.min(0.98, tip * tip)); j[i * 3 + 2] = j[r + 2] + s * q * tip; } } }
  }
  /** Let go: from here on the body is a set of joints that fall, swing and bump into stone. */
  knock(m: Man, v: V3, spin = 1): void {
    if (m.mood === 'fall' || m.mood === 'gone') return; const fresh = m.mood !== 'down' && m.mood !== 'rise'; m.mood = 'fall'; m.go = 0; m.still = 0; m.loose = true; if (fresh) { m.from = [m.at[0], m.at[1], m.at[2]]; m.hurt = 0; } const wx = (this.rnd() - 0.5) * 5 * spin, wy = (this.rnd() - 0.5) * 3 * spin, wz = (this.rnd() - 0.5) * 5 * spin, px = m.j[9], py = m.j[10], pz = m.j[11];
    for (let i = 0; i < N; i++) { const k = i * 3, rx = m.j[k] - px, ry = m.j[k + 1] - py, rz = m.j[k + 2] - pz, e = i > 12 ? 0.8 : 1; m.old[k] = m.j[k] - (v[0] * e + wy * rz - wz * ry) * STEP; m.old[k + 1] = m.j[k + 1] - (v[1] * e + wz * rx - wx * rz) * STEP; m.old[k + 2] = m.j[k + 2] - (v[2] * e + wx * ry - wy * rx) * STEP; }
    this.busy = this.clock; if (fresh) this.s.fx.push({ kind: 'knock', x: m.at[0], y: m.at[1] + 1, z: m.at[2], size: Math.min(1, Math.hypot(...v) / 12) });
  }
  private tumble(m: Man): void {
    const s = this.s, x = m.j, p = m.old, was = m.hurt, own = (c: RAPIER.Collider): boolean => { const b = s.blockAt(c.handle); return b !== undefined && s.castle.blocks[b].mat !== 'gold'; }; let move = 0;
    for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) { const k = i * 3 + a; let v = (x[k] - p[k]) * 0.9975; v = Math.max(-0.6, Math.min(0.6, v)); if (a === 1) v -= 9.81 * STEP * STEP; p[k] = x[k]; x[k] += v; move += Math.abs(v); }
    for (let it = 0; it < 7; it++) {
      for (const [a, b, L] of LINKS) pull(x, a * 3, b * 3, L, 1); for (const [a, b, L] of APART) pull(x, a * 3, b * 3, L, 0); pull(x, 39, 42, m.kind === 'bow' ? 1.36 : 2.35, 1);
      if (it !== 3 && it !== 6) continue;
      for (let i = 0; i < N; i++) { const k = i * 3, r = i === 0 ? 0.16 : i > 12 ? 0.03 : i < 5 ? 0.15 : 0.08; let hit: V3 | null = null, depth = 0, vb: V3 = [0, 0, 0], big = 0; const P = { x: x[k], y: x[k + 1], z: x[k + 2] };
        const h = s.world.projectPoint(P, false, undefined, undefined, undefined, undefined, own); if (h) { const dx = h.point.x - P.x, dy = h.point.y - P.y, dz = h.point.z - P.z, d = Math.hypot(dx, dy, dz), id = s.blockAt(h.collider.handle)!; if (h.isInside) { depth = Math.min(0.5, d + r); hit = d > 1e-5 ? [dx / d, dy / d, dz / d] : [0, 1, 0]; } else if (d < r && d > 1e-5) { depth = r - d; hit = [-dx / d, -dy / d, -dz / d]; } if (hit) { vb = s.speedOf(id); big = s.castle.blocks[id].fixed ? 0 : 1; } }
        if (P.y < r && (!hit || hit[1] * depth < r - P.y)) { hit = [0, 1, 0]; depth = r - P.y; vb = [0, 0, 0]; }
        if (!hit) continue; for (let a = 0; a < 3; a++) x[k + a] += hit[a] * depth; const vx = (x[k] - p[k]) / STEP - vb[0], vy = (x[k + 1] - p[k + 1]) / STEP - vb[1], vz = (x[k + 2] - p[k + 2]) / STEP - vb[2], n = vx * hit[0] + vy * hit[1] + vz * hit[2], n0 = n - depth / STEP; if (i < 5 && n0 < 0) m.hurt = Math.max(m.hurt, Math.min(30, -n0) * (big && Math.hypot(...vb) > 3 ? 1.3 : 1));
        const g = 0.32, keep = Math.max(0, -n0) * 0.12; // rough ground: most of the slide goes, a little bounce stays
        p[k] = x[k] - (vb[0] + (vx - n * hit[0]) * (1 - g) + hit[0] * keep) * STEP; p[k + 1] = x[k + 1] - (vb[1] + (vy - n * hit[1]) * (1 - g) + hit[1] * keep) * STEP; p[k + 2] = x[k + 2] - (vb[2] + (vz - n * hit[2]) * (1 - g) + hit[2] * keep) * STEP; }
    }
    if (m.hurt > 4 && m.hurt > was + 2) s.fx.push({ kind: 'thump', x: x[9], y: x[10], z: x[11], size: Math.min(1, m.hurt / 14) });
    const far = Math.hypot(x[9] - m.from[0], x[11] - m.from[2]); m.far = Math.max(m.far, far); this.far = Math.max(this.far, far);
    m.still = move / N < 0.012 ? m.still + STEP : 0; if (x[10] < -12) { m.mood = 'gone'; }
  }
  /** Something solid and moving is where he stands. */
  private struck(m: Man): V3 | null {
    const s = this.s; for (const q of s.shots) if (!q.done && !q.practice && q.hits < 4) { const p = q.rb.translation(), y = Math.max(m.at[1], Math.min(m.at[1] + 1.8 * H, p.y)), d = Math.hypot(p.x - m.at[0], p.y - y, p.z - m.at[2]), v = Math.hypot(...q.v); if (d < q.r + 0.42 && v > 4) return [q.v[0] * 0.55, Math.max(2.5, q.v[1] * 0.3 + 3.5), q.v[2] * 0.55 + (m.at[2] - p.z) * 4]; }
    if (!s.live) return null; let v: V3 | null = null; s.world.intersectionsWithShape({ x: m.at[0], y: m.at[1] + 0.98 * H, z: m.at[2] }, this.none, this.body, c => { const b = s.blockAt(c.handle); if (b === undefined || b === m.on || s.owner[b] < 0) return true; const u = s.speedOf(b); if (Math.hypot(...u) < 1.6) return true; v = [u[0] * 1.05, Math.max(1.2, u[1] * 0.4 + 1.5), u[2] * 1.05]; return false; }); return v;
  }
  /** Height of whatever can be stood on below a point, and -99 over nothing. */
  private floor(x: number, y: number, z: number): number { const h = this.s.world.castRay(new RAPIER.Ray({ x, y: y + 1, z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, undefined, undefined, undefined, c => this.s.blockAt(c.handle) !== undefined); const q = h ? y + 1 - h.timeOfImpact : -99; return Math.max(q, this.island ? -99 : 0); }
  private flee(m: Man, away: V3): void { if (m.mood !== 'guard' && m.mood !== 'duck' && m.mood !== 'rise' && m.mood !== 'yield') return; let dx = m.at[0] - away[0] + 3, dz = m.at[2] - away[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; m.mood = 'run'; m.go = 0; m.on = -1; m.loose = m.loose || m.id % 2 === 0; m.face = Math.atan2(dz, dx) + (this.rnd() - 0.5) * 0.5; if (m.loose) this.drop(m); }
  /** Throw the weapon down. It lies where it fell. */
  private drop(m: Man): void { const j = m.j; for (const i of [39, 42]) { j[i + 1] = Math.max(0.04, m.at[1] + 0.04); } }

  /** The castle has been taken: nobody fights on. */
  surrender(): void { this.over = true; for (const m of this.men) if (m.mood === 'guard' || m.mood === 'duck') { m.spared = true; if (m.on < 0 && !this.island) this.flee(m, [m.at[0] - 4, 0, m.at[2] * 0.6]); else { m.mood = 'yield'; m.loose = true; this.drop(m); } } }

  step(): void {
    const s = this.s; this.clock += STEP; const shot = s.shots.find(q => !q.done && q.hits === 0 && q.age < 12), near = shot ? Math.hypot(shot.rb.translation().x, shot.rb.translation().z) / (Math.hypot(...shot.v) + 1) : 99;
    const fell = s.fallen - this.lastFallen; this.lastFallen = s.fallen; if (fell > 0) this.alarm = Math.min(60, this.alarm + fell); else this.alarm *= 0.992;
    for (const m of this.men) {
      m.was.set(m.j); m.t += STEP; m.go += STEP; m.shock = Math.max(0, m.shock - STEP * 0.8); if (m.mood === 'gone') continue;
      if (m.mood === 'down') { if (s.time - s.lastMove < 0.3 && s.live && this.clock - this.busy < 30) { this.tumble(m); } continue; }
      if (m.mood === 'fall') { this.tumble(m); if (m.still > 0.9 || m.go > 14) { m.at = [(m.j[9] + m.j[12]) / 2, Math.min(m.j[J.foL * 3 + 1], m.j[10]) - 0.1, (m.j[11] + m.j[14]) / 2]; if (m.hurt > 8.5 || m.go > 14) m.mood = 'down'; else if (m.still > 1.4 + m.id % 4 * 0.5) { m.mood = 'rise'; m.go = 0; m.old.set(m.j); m.at[1] = Math.max(0, this.floor(m.at[0], m.at[1], m.at[2])); m.on = -1; } } continue; }
      if (m.mood === 'rise') { const k = Math.min(1, m.go / 0.9), e = k * k * (3 - 2 * k); this.stand(m); for (let i = 0; i < 39; i++) m.j[i] = m.old[i] + (m.j[i] - m.old[i]) * e; for (let i = 39; i < 45; i++) m.j[i] = m.old[i]; if (k >= 1) { m.mood = 'guard'; if (this.island || m.at[1] > 1.2) { m.mood = 'yield'; } else this.flee(m, [m.at[0] - 3, 0, m.at[2] * 0.5]); } const v = this.struck(m); if (v) this.knock(m, v); continue; }
      // on their feet
      if (m.on >= 0) { const p = s.pose(m.on); if (!p) { this.knock(m, [(this.rnd() - 0.5) * 3, 1.2, (this.rnd() - 0.5) * 3]); continue; } const o = rot(p.q, m.off), up = rot(p.q, [0, 1, 0])[1], v = s.owner[m.on] < 0 ? [0, 0, 0] as V3 : s.speedOf(m.on); m.at = [p.p[0] + o[0], p.p[1] + o[1], p.p[2] + o[2]]; if (up < 0.985 || Math.hypot(...v) > 0.5) m.shock = Math.max(m.shock, 1.1); if (up < 0.9 || Math.hypot(...v) > 3.4) { this.stand(m); this.knock(m, [v[0] * 1.05, v[1] + 0.6, v[2] * 1.05]); continue; } }
      const v = this.struck(m); if (v) { this.stand(m); this.knock(m, v); continue; }
      if (s.burning.size && m.on >= 0) { // fire at their feet: wave, then jump for it
        if ((Math.round(this.clock * 60) + m.id * 7) % 30 === 0 && !m.hot) for (const id of s.burning.keys()) { const p = s.pose(id); if (p && Math.hypot(p.p[0] - m.at[0], (p.p[1] - m.at[1]) * 0.8, p.p[2] - m.at[2]) < 2.6) { m.hot = 0.01; break; } }
        if (m.hot) { m.hot += STEP; m.shock = 1.2; if (m.hot > 1.5 + (m.id * 37 % 10) * 0.45) { const c = s.castle.blocks[m.on].c, dx = m.at[0] - c[0] * 0.5 - m.at[0] * 0.3 - 0.4, dz = m.at[2] - c[2] * 0.9, l = Math.hypot(dx, dz) || 1; this.stand(m); this.knock(m, [dx / l * 3.4, 4.2, dz / l * 3.4], 0.5); continue; } }
      }
      if (m.mood === 'run') {
        if (m.go < 30) { const sp = (3.7 + m.id % 5 * 0.25) * STEP; let ok = false; for (const turn of [0, 0.5, -0.5, 1.1, -1.1, 1.9, -1.9]) { const a = m.face + turn, x = m.at[0] + Math.cos(a) * (sp + 0.45), z = m.at[2] + Math.sin(a) * (sp + 0.45), y = this.floor(x, m.at[1], z); if (y < m.at[1] - 0.9 || y > m.at[1] + 0.75) continue; m.at = [m.at[0] + Math.cos(a) * sp, m.at[1] + (Math.max(y, 0) - m.at[1]) * 0.25, m.at[2] + Math.sin(a) * sp]; m.face += turn * 0.2; ok = true; break; } if (!ok) { m.mood = this.over ? 'yield' : 'duck'; m.go = 0; } } if (Math.hypot(m.at[0], m.at[2]) > 62 || m.go >= 30) m.mood = 'gone';
      } else if (this.over) { if (m.mood !== 'yield') m.mood = 'yield'; }
      else if (near < 0.75 && shot) { if (m.mood !== 'duck') { m.mood = 'duck'; m.go = -((m.id * 37) % 10) / 40; } }
      else if (m.mood === 'duck' && m.go > 1.3 + m.id % 4 * 0.3) { m.mood = 'guard'; m.go = 0; }
      else if (m.on < 0 && !this.island && this.alarm > 9 && m.at[1] < 0.5) { const c = s.trouble(); if (c && Math.hypot(c[0] - m.at[0], c[2] - m.at[2]) < 17) this.flee(m, c); }
      else if (shot && m.mood === 'guard') { const p = shot.rb.translation(); let d = Math.atan2(p.z - m.at[2], p.x - m.at[0]) - m.face; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; m.face += d * 0.08; }
      const keep = m.loose ? [...m.j.subarray(39, 45)] : null; this.stand(m); if (keep) m.j.set(keep, 39);
    }
  }
  /** How many are in the air or still rolling, and the middle of them. */
  get flung(): { n: number; p: V3 } { let n = 0; const p: V3 = [0, 0, 0]; for (const m of this.men) if (m.mood === 'fall' && m.still < 0.1) { n++; for (let k = 0; k < 3; k++) p[k] += m.j[9 + k]; } return { n, p: n ? p.map(v => v / n) as V3 : p }; }
  /** Still somebody in the air. */
  get falling(): boolean { return this.men.some(m => m.mood === 'fall' && m.still < 0.2 && m.go < 8); }
}
function pull(x: Float32Array, a: number, b: number, L: number, both: number): void { const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (!both && d >= L) return; const k = (d - L) / d * 0.5; x[a] += dx * k; x[a + 1] += dy * k; x[a + 2] += dz * k; x[b] -= dx * k; x[b + 1] -= dy * k; x[b + 2] -= dz * k; }
function inside(top: V3[], x: number, z: number): boolean { let cx = 0, cz = 0; for (const v of top) { cx += v[0] / top.length; cz += v[2] / top.length; } return Math.hypot(x - cx, z - cz) < 0.25; }

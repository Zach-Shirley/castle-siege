// Works out the force in every mortar joint of the standing masonry.
// Each block can shift and turn; each joint is a stiff glued patch. Solved by conjugate gradients,
// warm-started from the previous answer so a standing castle costs almost nothing.
import { MATS, type Castle } from './castle.ts';

export class Stress {
  readonly n: number; readonly m: number;
  u: Float64Array; r: Float64Array; p: Float64Array; q: Float64Array; diag: Float64Array; load: Float64Array;
  A: Int32Array; B: Int32Array; geo: Float64Array; alive: Uint8Array; hp: Float32Array;
  /** Load over strength for each joint, 1 = fails. */
  ratio: Float32Array; mode: Uint8Array; free: Uint8Array; rz = 0; settled = false; iters = 0; dirty = true;
  private lim: Float64Array;
  /** Opened joints: they still carry weight and rub, but no longer pull. */
  cracked: Uint8Array;
  constructor(c: Castle) {
    const n = this.n = c.blocks.length, m = this.m = c.bonds.length;
    this.u = new Float64Array(n * 6); this.r = new Float64Array(n * 6); this.p = new Float64Array(n * 6); this.q = new Float64Array(n * 6); this.diag = new Float64Array(n * 6); this.load = new Float64Array(n * 6);
    this.cracked = new Uint8Array(m); this.A = new Int32Array(m); this.B = new Int32Array(m); this.geo = new Float64Array(m * 20); this.alive = new Uint8Array(m).fill(1); this.hp = new Float32Array(m).fill(1); this.ratio = new Float32Array(m); this.mode = new Uint8Array(m); this.free = new Uint8Array(n).fill(1); this.lim = new Float64Array(m * 6);
    for (const b of c.blocks) { this.load[b.id * 6 + 1] = -b.mass * 9.81; if (b.fixed) this.free[b.id] = 0; }
    c.bonds.forEach((b, i) => {
      this.A[i] = b.a; this.B[i] = b.b; const a = c.blocks[b.a], d = c.blocks[b.b], g = i * 20, M = MATS[b.mat];
      const La = Math.abs((b.p[0] - a.c[0]) * b.n[0] + (b.p[1] - a.c[1]) * b.n[1] + (b.p[2] - a.c[2]) * b.n[2]), Lb = Math.abs((b.p[0] - d.c[0]) * b.n[0] + (b.p[1] - d.c[1]) * b.n[1] + (b.p[2] - d.c[2]) * b.n[2]);
      const E = 1 / ((La / MATS[a.mat === 'earth' ? b.mat : a.mat].E + Lb / MATS[d.mat === 'earth' ? b.mat : d.mat].E) || 1e-9), kn = E * b.area, kt = kn * 0.4;
      const t2 = [b.n[1] * b.t[2] - b.n[2] * b.t[1], b.n[2] * b.t[0] - b.n[0] * b.t[2], b.n[0] * b.t[1] - b.n[1] * b.t[0]];
      this.geo.set([b.p[0] - a.c[0], b.p[1] - a.c[1], b.p[2] - a.c[2], b.p[0] - d.c[0], b.p[1] - d.c[1], b.p[2] - d.c[2], ...b.n, ...b.t, ...t2, kn, kt, kn * b.h * b.h / 12, kn * b.w * b.w / 12, kt * (b.h * b.h + b.w * b.w) / 12], g);
      this.lim.set([M.tension * b.scale, M.shear * b.scale, M.crush, b.area, b.w, b.h], i * 6);
    });
    this.precond();
  }
  private precond(): void {
    const d = this.diag; d.fill(0);
    for (let i = 0; i < this.m; i++) if (this.alive[i]) { const g = i * 20, G = this.geo, kn = G[g + 15], kr = Math.max(G[g + 17], G[g + 18], G[g + 19]); for (const [b, o] of [[this.A[i], 0], [this.B[i], 3]]) { const l = G[g + o] ** 2 + G[g + o + 1] ** 2 + G[g + o + 2] ** 2; for (let k = 0; k < 3; k++) { d[b * 6 + k] += kn * (0.4 + 0.6 * G[g + 6 + k] ** 2); d[b * 6 + 3 + k] += kr + kn * 0.6 * (l - G[g + o + k] ** 2); } } }
    for (let i = 0; i < d.length; i++) d[i] = d[i] > 0 ? 1 / d[i] : 0;
  }
  /** out = K·x. When keep is set, also records the joint loads. */
  private mul(x: Float64Array, out: Float64Array, keep = false): void {
    out.fill(0); const G = this.geo;
    for (let i = 0; i < this.m; i++) {
      if (!this.alive[i]) continue;
      const g = i * 20, a = this.A[i] * 6, b = this.B[i] * 6;
      const ax = G[g], ay = G[g + 1], az = G[g + 2], bx = G[g + 3], by = G[g + 4], bz = G[g + 5];
      const dx = x[b] - x[a] + (x[b + 4] * bz - x[b + 5] * by) - (x[a + 4] * az - x[a + 5] * ay);
      const dy = x[b + 1] - x[a + 1] + (x[b + 5] * bx - x[b + 3] * bz) - (x[a + 5] * ax - x[a + 3] * az);
      const dz = x[b + 2] - x[a + 2] + (x[b + 3] * by - x[b + 4] * bx) - (x[a + 3] * ay - x[a + 4] * ax);
      const rx = x[b + 3] - x[a + 3], ry = x[b + 4] - x[a + 4], rz = x[b + 5] - x[a + 5];
      const n0 = G[g + 6], n1 = G[g + 7], n2 = G[g + 8], s0 = G[g + 9], s1 = G[g + 10], s2 = G[g + 11], t0 = G[g + 12], t1 = G[g + 13], t2 = G[g + 14];
      const N = G[g + 15] * (dx * n0 + dy * n1 + dz * n2), S = G[g + 16] * (dx * s0 + dy * s1 + dz * s2), T = G[g + 16] * (dx * t0 + dy * t1 + dz * t2);
      const Ms = G[g + 17] * (rx * s0 + ry * s1 + rz * s2), Mt = G[g + 18] * (rx * t0 + ry * t1 + rz * t2), Mn = G[g + 19] * (rx * n0 + ry * n1 + rz * n2);
      const fx = N * n0 + S * s0 + T * t0, fy = N * n1 + S * s1 + T * t1, fz = N * n2 + S * s2 + T * t2, mx = Ms * s0 + Mt * t0 + Mn * n0, my = Ms * s1 + Mt * t1 + Mn * n1, mz = Ms * s2 + Mt * t2 + Mn * n2;
      out[b] += fx; out[b + 1] += fy; out[b + 2] += fz; out[b + 3] += by * fz - bz * fy + mx; out[b + 4] += bz * fx - bx * fz + my; out[b + 5] += bx * fy - by * fx + mz;
      out[a] -= fx; out[a + 1] -= fy; out[a + 2] -= fz; out[a + 3] -= ay * fz - az * fy + mx; out[a + 4] -= az * fx - ax * fz + my; out[a + 5] -= ax * fy - ay * fx + mz;
      if (keep) {
        const L = this.lim, l = i * 6, A = L[l + 3], w = L[l + 4], h = L[l + 5], hp = this.hp[i], sn = N / A, bend = Math.abs(Ms) * 6 / (A * h) + Math.abs(Mt) * 6 / (A * w), sh = Math.hypot(S, T) / A + Math.abs(Mn) * 3 / (A * Math.max(w, h));
        const ten = (sn + bend) / (L[l] * hp), cr = (-sn + bend * 0.35) / L[l + 2], sr = sh / ((L[l + 1] * hp) + 0.65 * Math.max(0, -sn));
        if (this.cracked[i]) {
          // an open joint tips over once the weight leaves its footprint
          const P = Math.max(-N, 1), tip = N > 0 ? 1 + N / (A * L[l] * 0.1) : Math.max(Math.abs(Ms) / (0.48 * h * P), Math.abs(Mt) / (0.48 * w * P)), rub = sh / Math.max(1, 0.75 * Math.max(0, -sn) + L[l + 1] * 0.05);
          this.ratio[i] = Math.max(tip, rub, -sn * 1.6 / L[l + 2]); this.mode[i] = 3;
        } else { this.ratio[i] = Math.max(ten, cr, sr); this.mode[i] = this.ratio[i] === ten ? 0 : this.ratio[i] === sr ? 1 : 2; }
      }
    }
    for (let i = 0; i < this.n; i++) if (!this.free[i]) for (let k = 0; k < 6; k++) out[i * 6 + k] = 0;
  }
  /** Call after joints were cut or blocks removed. */
  restart(): void {
    this.precond(); this.mul(this.u, this.q); let rz = 0;
    for (let i = 0; i < this.r.length; i++) { const fr = this.free[(i / 6) | 0]; this.r[i] = fr ? this.load[i] - this.q[i] : 0; this.p[i] = this.r[i] * this.diag[i]; rz += this.r[i] * this.p[i]; }
    this.rz = rz; this.settled = false; this.iters = 0; this.dirty = false;
  }
  /** Run some iterations. Returns true once the answer is good enough to judge. */
  solve(count: number): boolean {
    if (this.dirty) this.restart(); if (this.settled) return true;
    const { u, r, p, q, diag } = this; let scale = 0; for (let i = 0; i < this.n; i++) if (this.free[i]) scale += this.load[i * 6 + 1] ** 2 * diag[i * 6 + 1];
    for (let k = 0; k < count; k++) {
      if (this.rz <= scale * 1e-7) { this.settled = true; break; }
      this.mul(p, q); let pq = 0; for (let i = 0; i < p.length; i++) pq += p[i] * q[i]; if (pq <= 0) { this.settled = true; break; }
      const al = this.rz / pq; let rz = 0; for (let i = 0; i < p.length; i++) { u[i] += al * p[i]; r[i] -= al * q[i]; rz += r[i] * r[i] * diag[i]; }
      const be = rz / this.rz; this.rz = rz; for (let i = 0; i < p.length; i++) p[i] = r[i] * diag[i] + be * p[i]; this.iters++;
      if (this.iters > 1500) { this.settled = true; break; }
    }
    if (this.settled) this.mul(u, q, true);
    return this.settled;
  }
  crack(i: number): void { if (this.cracked[i]) return this.cut(i); this.cracked[i] = 1; const g = i * 20; this.geo[g + 17] *= 0.2; this.geo[g + 18] *= 0.2; this.geo[g + 19] *= 0.3; this.dirty = true; }
  /** Take a block out of the standing structure. */
  remove(id: number): void { this.free[id] = 0; for (let k = 0; k < 6; k++) this.u[id * 6 + k] = 0; this.dirty = true; }
  cut(i: number): void { this.alive[i] = 0; this.ratio[i] = 0; this.dirty = true; }
}

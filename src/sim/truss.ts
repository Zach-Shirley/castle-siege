// Timber-frame simulator. Nodes carry mass; members stretch, bend and snap.
// Explicit integration with a very small step, so stiff wood and heavy weights stay honest.
export const TRUSS_DT = 1 / 6000;
const G = 9.81;

export interface Wood { E: number; strength: number; density: number }
export const OAK: Wood = { E: 9e9, strength: 46e6, density: 720 };

export type MemberKind = 'frame' | 'brace' | 'arm' | 'axle' | 'rope' | 'hanger' | 'link';
export interface Member { a: number; b: number; L: number; k: number; c: number; side: number; kind: MemberKind; rope: boolean; limit: number; broken: boolean; stress: number; peak: number }
export interface Bend { a: number; b: number; c: number; k: number; d: number; r: number; limit: number; m1: number; m2: number; broken: boolean; peak: number; w: number }

export class Truss {
  x: number[] = []; v: number[] = []; f: number[] = []; m: number[] = []; pin: boolean[] = []; ground: boolean[] = [];
  members: Member[] = []; bends: Bend[] = [];
  time = 0; broke: number[] = []; mu = 0.75; staked = false;
  /** Extra forces, called every micro-step after the member forces. */
  drivers: ((t: Truss) => void)[] = [];
  damping = 0.06;

  node(x: number, y: number, z: number, m = 0, ground = false): number {
    this.x.push(x, y, z); this.v.push(0, 0, 0); this.f.push(0, 0, 0); this.m.push(m); this.pin.push(false); this.ground.push(ground);
    return this.m.length - 1;
  }
  dist(a: number, b: number): number { const x = this.x; a *= 3; b *= 3; return Math.hypot(x[a] - x[b], x[a + 1] - x[b + 1], x[a + 2] - x[b + 2]); }

  /** Square timber of the given side. Its mass is shared by the end nodes. */
  timber(a: number, b: number, side: number, kind: MemberKind, wood = OAK): number {
    const L = this.dist(a, b), A = side * side, m = A * L * wood.density;
    this.m[a] += m / 2; this.m[b] += m / 2;
    return this.push({ a, b, L, k: wood.E * A / L, c: 0, side, kind, rope: false, limit: wood.strength * A / (wood.E * A / L), broken: false, stress: 0, peak: 0 });
  }
  rope(a: number, b: number, k: number, strength: number, L = this.dist(a, b), kind: MemberKind = 'rope'): number {
    return this.push({ a, b, L, k, c: 0, side: 0.05, kind, rope: true, limit: strength / k, broken: false, stress: 0, peak: 0 });
  }
  link(a: number, b: number, k: number, strength: number, side = 0.12, kind: MemberKind = 'link'): number {
    return this.push({ a, b, L: this.dist(a, b), k, c: 0, side, kind, rope: false, limit: strength / k, broken: false, stress: 0, peak: 0 });
  }
  private push(m: Member): number { this.members.push(m); return this.members.length - 1; }

  /** Bending stiffness of a straight run a-b-c. m1/m2 are the two members it belongs to. */
  bend(a: number, b: number, c: number, side: number, m1: number, m2: number, wood = OAK): void {
    const L1 = this.dist(a, b), L2 = this.dist(b, c), L = (L1 + L2) / 2, I = side ** 4 / 12, W = side ** 3 / 6;
    const w = L1 / (L1 + L2);                                         // where b sits between a and c
    const k = 3 * wood.E * I * (L1 + L2) / (L1 * L1 * L2 * L2);       // point stiffness of a simply supported beam
    const defl = wood.strength * W * (L1 + L2) / (L1 * L2) / k;       // deflection at which the outer fibre fails
    this.bends.push({ a, b, c, k, d: 0, r: 0, limit: defl, m1, m2, broken: false, peak: 0, w });
    void L;
  }

  /** Call once the structure is complete: softens members that would be unstable at this step and sets damping. */
  finish(): void {
    const load = new Array(this.m.length).fill(0);
    for (const m of this.members) { load[m.a] += m.k; load[m.b] += m.k; }
    for (const b of this.bends) { load[b.a] += b.k; load[b.b] += b.k * 2; load[b.c] += b.k; }
    const cap = 0.3 / (TRUSS_DT * TRUSS_DT);
    const scale = load.map((k, i) => Math.min(1, cap * Math.max(this.m[i], 2) / Math.max(k, 1)));
    this.m = this.m.map(m => Math.max(m, 2));
    for (const m of this.members) {
      const s = Math.min(scale[m.a], scale[m.b]); m.limit /= s; m.k *= s;
      const mu = this.m[m.a] * this.m[m.b] / (this.m[m.a] + this.m[m.b]);
      m.c = 2 * this.damping * Math.sqrt(m.k * mu);
    }
    for (const b of this.bends) { const s = Math.min(scale[b.a], scale[b.b], scale[b.c]); b.k *= s; b.limit /= s; b.d = 2 * this.damping * Math.sqrt(b.k * Math.min(this.m[b.a], this.m[b.b], this.m[b.c]) / 2); }
  }

  breakMember(i: number): void {
    const m = this.members[i]; if (m.broken) return;
    m.broken = true; this.broke.push(i);
    for (const b of this.bends) if (b.m1 === i || b.m2 === i) b.broken = true;
  }

  step(): void {
    const { x, v, f, m, members, bends } = this, n = m.length;
    for (let i = 0; i < n; i++) { f[i * 3] = 0; f[i * 3 + 1] = -m[i] * G; f[i * 3 + 2] = 0; }
    for (let i = 0; i < members.length; i++) {
      const s = members[i]; if (s.broken) continue;
      const a = s.a * 3, b = s.b * 3;
      let dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2];
      const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = L - s.L;
      if (s.rope && e <= 0) { s.stress = 0; continue; }
      dx /= L; dy /= L; dz /= L;
      const rv = (v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz;
      let F = s.k * e + s.c * rv; if (s.rope && F < 0) F = 0;
      f[a] += F * dx; f[a + 1] += F * dy; f[a + 2] += F * dz; f[b] -= F * dx; f[b + 1] -= F * dy; f[b + 2] -= F * dz;
      s.stress = e / s.limit; const q = Math.abs(s.stress); if (q > s.peak) s.peak = q;
      if (q > 1) this.breakMember(i);
    }
    for (const q of bends) {
      if (q.broken) continue;
      const a = q.a * 3, b = q.b * 3, c = q.c * 3, w = q.w, u = 1 - w;
      let s2 = 0;
      const d0 = x[b] - u * x[a] - w * x[c], d1 = x[b + 1] - u * x[a + 1] - w * x[c + 1], d2 = x[b + 2] - u * x[a + 2] - w * x[c + 2];
      const r0 = v[b] - u * v[a] - w * v[c], r1 = v[b + 1] - u * v[a + 1] - w * v[c + 1], r2 = v[b + 2] - u * v[a + 2] - w * v[c + 2];
      s2 = Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2) / q.limit;
      const F0 = q.k * d0 + q.d * r0, F1 = q.k * d1 + q.d * r1, F2 = q.k * d2 + q.d * r2;
      f[b] -= F0; f[b + 1] -= F1; f[b + 2] -= F2;
      f[a] += u * F0; f[a + 1] += u * F1; f[a + 2] += u * F2; f[c] += w * F0; f[c + 1] += w * F1; f[c + 2] += w * F2;
      q.r = s2; if (s2 > q.peak) q.peak = s2;
      if (s2 > 1) { this.breakMember(members[q.m1].peak > members[q.m2].peak ? q.m1 : q.m2); q.broken = true; }
    }
    for (const d of this.drivers) d(this);
    const h = TRUSS_DT;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      if (this.pin[i]) { v[j] = v[j + 1] = v[j + 2] = 0; continue; }
      if (this.ground[i] && x[j + 1] <= 0) {
        // stiff ground with friction; stakes hold a foot down and still
        const kg = m[i] * 4e4, N = Math.max(this.staked ? -6e4 : 0, -kg * x[j + 1] - m[i] * 150 * v[j + 1]);
        f[j + 1] += N;
        const s = Math.hypot(v[j], v[j + 2]), lim = this.staked ? 9e4 : this.mu * Math.max(0, N), fr = Math.min(lim, s * m[i] * 900);
        if (s > 1e-9) { f[j] -= fr * v[j] / s; f[j + 2] -= fr * v[j + 2] / s; }
      }
      const q = h / m[i];
      v[j] += f[j] * q; v[j + 1] += f[j + 1] * q; v[j + 2] += f[j + 2] * q;
      x[j] += v[j] * h; x[j + 1] += v[j + 1] * h; x[j + 2] += v[j + 2] * h;
    }
    this.time += h;
  }

  /** Worst load on a member right now, stretching and bending together (1 = breaking). */
  loads(peak = false): number[] {
    const out = this.members.map(m => peak ? m.peak : Math.abs(m.stress));
    for (const b of this.bends) if (!b.broken) { const r = peak ? b.peak : b.r; if (r > out[b.m1]) out[b.m1] = r; if (r > out[b.m2]) out[b.m2] = r; }
    return out;
  }
}

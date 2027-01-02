// Castles are built from convex eight-cornered blocks. Mortar joints are found from faces that touch.
export type MatId = 'stone' | 'fine' | 'rubble' | 'timber' | 'slate' | 'gold' | 'earth' | 'rotten' | 'thatch' | 'shingle' | 'lead';
export interface Mat { name: string; density: number; E: number; tension: number; shear: number; crush: number; tough: number; shatter: number; color: number; burns: number }
/** tension/shear/crush in Pa, tough in J per m² of joint, shatter in J per kg of block. */
export const MATS: Record<MatId, Mat> = {
  stone: { name: 'Stone', density: 2200, E: 4e9, tension: 1.2e5, shear: 2.2e5, crush: 2.4e6, tough: 5000, shatter: 13, color: 0xa39a8c, burns: 0 },
  fine: { name: 'Dressed stone', density: 2400, E: 8e9, tension: 3e5, shear: 5e5, crush: 5e6, tough: 10000, shatter: 17, color: 0xbfb6a4, burns: 0 },
  rubble: { name: 'Rubble fill', density: 1900, E: 1.5e9, tension: 5e4, shear: 1e5, crush: 9e5, tough: 1800, shatter: 4, color: 0x857a6c, burns: 0 },
  timber: { name: 'Timber', density: 700, E: 5e9, tension: 2.4e6, shear: 1.8e6, crush: 9e6, tough: 5000, shatter: 38, color: 0x94795a, burns: 1 },
  rotten: { name: 'Old timber', density: 600, E: 2e9, tension: 8e5, shear: 6e5, crush: 4e6, tough: 1300, shatter: 14, color: 0x6a5b49, burns: 1.6 },
  slate: { name: 'Slate', density: 1400, E: 3e9, tension: 1.5e5, shear: 2.5e5, crush: 3e6, tough: 700, shatter: 5, color: 0x4a4d57, burns: 0 },
  // roofs are hollow frames, so they weigh far less than their outline suggests
  thatch: { name: 'Thatch', density: 130, E: 1e9, tension: 3e5, shear: 3e5, crush: 2e6, tough: 900, shatter: 6, color: 0xb0905a, burns: 2 },
  shingle: { name: 'Shingle roof', density: 380, E: 2e9, tension: 3e5, shear: 3e5, crush: 3e6, tough: 900, shatter: 6, color: 0x5a4a44, burns: 0.8 },
  // the same look as shingles, but framed so stoutly that the flag only comes down with the tower under it
  lead: { name: 'Lead roof', density: 700, E: 6e9, tension: 6e5, shear: 8e5, crush: 6e6, tough: 11000, shatter: 24, color: 0x5a4a44, burns: 0 },
  gold: { name: 'Banner post', density: 900, E: 5e9, tension: 6e5, shear: 6e5, crush: 8e6, tough: 1500, shatter: 1e9, color: 0x8a1f28, burns: 0 },
  earth: { name: 'Bedrock', density: 2600, E: 2e10, tension: 1e9, shear: 1e9, crush: 1e10, tough: 1e9, shatter: 1e9, color: 0x5d5a50, burns: 0 },
};
export type V3 = [number, number, number];
export interface Block { id: number; mat: MatId; verts: V3[]; c: V3; vol: number; mass: number; lo: V3; hi: V3; fixed: boolean; tag: string; box: { h: V3; yaw: number } | null; /** Looks only: an arrow slit facing this way (radians). */ slit?: number; /** Looks only: small fittings that ride on this block. */ trim?: Trim[] }
/** Decoration in world coordinates: p is the middle, s the full size. It has no weight and never touches anything. */
export interface Trim { shape: 'box' | 'cone' | 'cyl' | 'ball' | 'pane'; look: Look; p: V3; s: V3; yaw: number }
export type Look = 'iron' | 'glow' | 'cloth' | 'dark' | 'leaf' | 'pale' | 'gilt' | 'wood' | 'same';
export interface Bond { a: number; b: number; p: V3; n: V3; t: V3; area: number; w: number; h: number; mat: MatId; scale: number }

// corner order: bottom ring 0-3 (counter-clockwise seen from above), top ring 4-7
export const FACES = [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Castle {
  blocks: Block[] = []; bonds: Bond[] = []; private tag = '';
  /** Everything built inside f carries the tag (used for goals such as "the chapel must survive"). */
  tagged(tag: string, f: () => void): void { const o = this.tag; this.tag = tag; f(); this.tag = o; }

  hexa(verts: V3[], mat: MatId, box: Block['box'] = null, tag = this.tag): Block {
    let vol = 0; const c: V3 = [0, 0, 0];
    const o = verts[0];
    for (const f of FACES) for (const [i, j, k] of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) {
      const a = sub(verts[i], o), b = sub(verts[j], o), d = sub(verts[k], o), v = dot(a, cross(b, d)) / 6; vol += v;
      for (let q = 0; q < 3; q++) c[q] += v * (a[q] + b[q] + d[q]) / 4;
    }
    if (vol < 0) { // wrong winding: flip top and bottom
      return this.hexa([...verts.slice(4), ...verts.slice(0, 4)], mat, box, tag);
    }
    for (let q = 0; q < 3; q++) c[q] = c[q] / vol + o[q];
    const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9];
    for (const v of verts) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], v[q]); hi[q] = Math.max(hi[q], v[q]); }
    const b: Block = { id: this.blocks.length, mat, verts, c, vol, mass: vol * MATS[mat].density, lo, hi, fixed: mat === 'earth', tag, box };
    this.blocks.push(b); return b;
  }
  /** Box from its lower corner, optionally turned about the vertical axis through its centre. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: MatId = 'stone', yaw = 0, tag?: string): Block {
    const cx = x + sx / 2, cz = z + sz / 2, c = Math.cos(yaw), s = Math.sin(yaw);
    const q = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([i, k]) => { const u = i * sx / 2, w = k * sz / 2; return [cx + c * u + s * w, cz - s * u + c * w]; });
    return this.hexa([...q.map(([a, b]) => [a, y, b] as V3), ...q.map(([a, b]) => [a, y + sy, b] as V3)], mat, { h: [sx / 2, sy / 2, sz / 2], yaw }, tag);
  }
  /** Running-bond wall from (x0,z0) to (x1,z1): courses of blocks with staggered joints. `skip` leaves holes. */
  wall(x0: number, z0: number, x1: number, z1: number, y: number, h: number, thick: number, o: { mat?: MatId; len?: number; course?: number; skip?: (s: number, y: number) => boolean; merlons?: boolean; matAt?: (s: number, y: number) => MatId; stagger?: number } = {}): void {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(h / (o.course ?? 1))), ch = h / n, yaw = -Math.atan2(z1 - z0, x1 - x0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, bl = L / Math.max(1, Math.round(L / (o.len ?? 1.6)));
    const put = (a: number, b: number, yy: number, hh: number): void => {
      const s = (a + b) / 2, m = o.matAt?.(s, yy + hh / 2) ?? o.mat ?? 'stone'; if (b - a < 0.05 || o.skip?.(s, yy + hh / 2)) return;
      this.box(x0 + ux * s - (b - a) / 2, yy, z0 + uz * s - thick / 2, b - a, hh, thick, m, yaw);
    };
    for (let r = 0; r < n; r++) {
      const st = (o.stagger ?? 0) + r, cuts = [0]; for (let s = st % 2 ? bl / 2 : bl; s < L - 0.01; s += bl) cuts.push(s); cuts.push(L);
      for (let i = 0; i + 1 < cuts.length; i++) put(cuts[i], cuts[i + 1], y + r * ch, ch);
    }
    if (o.merlons) for (let s = 0.2; s + 0.9 <= L; s += 1.8) put(s, s + 0.9, y + h, 0.8);
  }
  /** Round tower of wedge-shaped blocks. `skip(angle in degrees, y)` leaves holes. */
  ring(cx: number, cz: number, r: number, thick: number, y: number, h: number, n: number, o: { mat?: MatId; course?: number; skip?: (a: number, y: number) => boolean; merlons?: boolean; matAt?: (a: number, y: number) => MatId; taper?: number } = {}): void {
    const k = Math.max(1, Math.round(h / (o.course ?? 1))), ch = h / k;
    const seg = (a0: number, a1: number, y0: number, y1: number, r0: number, slit = false): void => {
      const mid = ((a0 + a1) / 2 * 180 / Math.PI + 360) % 360, m = o.matAt?.(mid, (y0 + y1) / 2) ?? o.mat ?? 'stone'; if (o.skip?.(mid, (y0 + y1) / 2)) return;
      const p = (a: number, q: number): [number, number] => [cx + Math.cos(a) * q, cz + Math.sin(a) * q];
      const A = p(a0, r0), B = p(a1, r0), C = p(a1, r0 - thick), E = p(a0, r0 - thick);
      this.hexa([[...A, y0], [...B, y0], [...C, y0], [...E, y0], [...A, y1], [...B, y1], [...C, y1], [...E, y1]].map(v => [v[0], v[2], v[1]] as V3), m).slit = slit ? (a0 + a1) / 2 : undefined;
    };
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const o0 = (j % 2) / 2, a0 = (i + o0) / n * 2 * Math.PI, a1 = (i + 1 + o0) / n * 2 * Math.PI; seg(a0, a1, y + j * ch, y + (j + 1) * ch, r - (o.taper ?? 0) * j, j % 4 === 3 && j < k - 1 && (i + (j >> 2) * 2) % 4 === 2); }
    if (o.merlons) for (let i = 0; i < n; i += 2) seg(i / n * 2 * Math.PI, (i + 1) / n * 2 * Math.PI, y + h, y + h + 0.8, r - (o.taper ?? 0) * (k - 1));
  }
  /** Arch in the vertical plane through (x0,z0)-(x1,z1), springing at height y. Filled up level with a flat top. */
  arch(x0: number, z0: number, x1: number, z1: number, y: number, rise: number, deep: number, thick: number, n = 7, mat: MatId = 'fine', fill: MatId | null = 'stone', top = y + rise + deep): void {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, R = (L * L / 4 + rise * rise) / (2 * rise), cy = y + rise - R, half = Math.asin(Math.min(1, L / 2 / R)) , tk = thick / 2;
    const P = (a: number, r: number): [number, number] => [L / 2 + Math.sin(a) * r, cy + Math.cos(a) * r];
    const W = (s: number, yy: number, w: number): V3 => [x0 + ux * s - uz * w, yy, z0 + uz * s + ux * w];
    if (n % 2 === 0) n++;
    for (let i = 0; i < n; i++) {
      const a0 = -half + 2 * half * i / n, a1 = -half + 2 * half * (i + 1) / n;
      const i0 = P(a0, R), i1 = P(a1, R);
      // the outside of the ring is level with the wall top, so weight reaches the ring through its own stones
      const o0 = P(a0, R + deep), o1 = P(a1, R + deep);
      if (i === 0) { o0[0] = -deep; o0[1] = y; } if (i === n - 1) { o1[0] = L + deep; o1[1] = y; }   // flat feet that sit on the piers
      this.hexa([W(...i0, tk), W(...i1, tk), W(...i1, -tk), W(...i0, -tk), W(...o0, tk), W(...o1, tk), W(...o1, -tk), W(...o0, -tk)], mat);
      if (fill && top - Math.min(o0[1], o1[1]) > 0.12) {
        const t0 = Math.max(top, o0[1] + 0.02), t1 = Math.max(top, o1[1] + 0.02);
        this.hexa([W(...o0, tk), W(...o1, tk), W(...o1, -tk), W(...o0, -tk), W(o0[0], t0, tk), W(o1[0], t1, tk), W(o1[0], t1, -tk), W(o0[0], t0, -tk)], fill);
      }
    }
  }
  /** Planked floor or roof over a rectangle. */
  floor(x0: number, z0: number, x1: number, z1: number, y: number, h: number, mat: MatId = 'timber', size = 1.6, along: 'x' | 'z' | 'both' = 'both'): void {
    const nx = along === 'x' ? 1 : Math.max(1, Math.round((x1 - x0) / size)), nz = along === 'z' ? 1 : Math.max(1, Math.round((z1 - z0) / size));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) this.box(x0 + (x1 - x0) * i / nx, y, z0 + (z1 - z0) * k / nz, (x1 - x0) / nx, h, (z1 - z0) / nz, mat);
  }
  /** Pyramid roof from stacked, shrinking rings (or a solid cone for round towers). */
  spire(cx: number, cz: number, r: number, y: number, h: number, mat: MatId = 'slate', steps = 3, yaw = 0): void {
    for (let i = 0; i < steps; i++) { const a = r * (1 - i / steps), b = r * (1 - (i + 1) / steps) + 0.06, y0 = y + h * i / steps, y1 = y + h * (i + 1) / steps, c = Math.cos(yaw), s = Math.sin(yaw);
      const q = (rr: number, yy: number): V3[] => ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([u, w]) => [cx + (c * u + s * w) * rr, yy, cz + (-s * u + c * w) * rr]);
      this.hexa([...q(a, y0), ...q(b, y1)], mat); }
  }
  /** Hang a fitting on a block. Looks only. */
  trim(b: Block, shape: Trim['shape'], look: Look, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0): Block { (b.trim ??= []).push({ shape, look, p: [x, y, z], s: [sx, sy, sz], yaw }); return b; }
  /** Four-sided roof or dome: square slabs that follow a list of [half width, height] pairs. */
  roof4(cx: number, cz: number, prof: [number, number][], mat: MatId = 'shingle', dz = 1): Block[] {
    const q = (r: number, y: number): V3[] => ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([u, w]) => [cx + u * r, y, cz + w * r * dz]);
    return prof.slice(1).map((p, i) => this.hexa([...q(...prof[i]), ...q(...p)], mat));
  }
  /** Round roof of n wedges, with a flat tip wide enough to carry a banner. */
  cone(cx: number, cz: number, r: number, y: number, h: number, n: number, mat: MatId = 'shingle', tip = 0.45): void {
    const p = (a: number, q: number, yy: number): V3 => [cx + Math.cos(a) * q, yy, cz + Math.sin(a) * q];
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; this.hexa([p(a, r, y), p(b, r, y), p(b, 0.1, y), p(a, 0.1, y), p(a, tip, y + h), p(b, tip, y + h), p(b, 0.1, y + h), p(a, 0.1, y + h)], mat); }
  }
  /** Pitched roof with its ridge along x. */
  gable(x0: number, x1: number, z0: number, z1: number, y: number, h: number, mat: MatId, n = Math.round((x1 - x0) / 2), ridge = 0.5): Block[] {
    const m = (z0 + z1) / 2, k = ridge / 2, out: Block[] = []; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; out.push(this.hexa([[a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0], [a, y + h, m + k], [b, y + h, m + k], [b, y + h, m - k], [a, y + h, m - k]], mat)); } return out;
  }
  /** The thing to bring down: a banner on a post. */
  banner(x: number, y: number, z: number, tag = 'banner'): Block { return this.box(x - 0.2, y, z - 0.2, 0.4, 2.4, 0.4, 'gold', 0, tag); }

  /** Blocks with no path of joints down to bedrock. Should be empty for a finished castle. */
  loose(): number[] {
    const adj: number[][] = this.blocks.map(() => []); for (const b of this.bonds) { adj[b.a].push(b.b); adj[b.b].push(b.a); }
    const ok = new Set(this.blocks.filter(b => b.fixed).map(b => b.id)), q = [...ok]; while (q.length) for (const o of adj[q.pop()!]) if (!ok.has(o)) { ok.add(o); q.push(o); }
    return this.blocks.filter(b => !ok.has(b.id)).map(b => b.id);
  }

  /** Find every joint between touching faces. */
  join(): this {
    this.bonds = []; const cell = 2.5, grid = new Map<string, number[]>(), pad = 0.03, seen = new Set<number>(), N = this.blocks.length;
    const faces = this.blocks.map(b => FACES.map(f => { const p = f.map(i => b.verts[i]), c = p.reduce((s, v) => [s[0] + v[0] / 4, s[1] + v[1] / 4, s[2] + v[2] / 4] as V3, [0, 0, 0] as V3); let n = norm(cross(sub(p[2], p[0]), sub(p[3], p[1]))); if (dot(n, sub(c, b.c)) < 0) n = [-n[0], -n[1], -n[2]]; return { p, c, n }; }));
    for (const b of this.blocks) {
      const near: number[] = [];
      for (let i = Math.floor((b.lo[0] - pad) / cell); i <= Math.floor((b.hi[0] + pad) / cell); i++) for (let j = Math.floor((b.lo[1] - pad) / cell); j <= Math.floor((b.hi[1] + pad) / cell); j++) for (let k = Math.floor((b.lo[2] - pad) / cell); k <= Math.floor((b.hi[2] + pad) / cell); k++) { const key = `${i},${j},${k}`, g = grid.get(key); if (g) { near.push(...g); g.push(b.id); } else grid.set(key, [b.id]); }
      for (const id of near) {
        const key = id * N + b.id; if (seen.has(key)) continue; seen.add(key);
        const o = this.blocks[id]; let ok = true; for (let q = 0; q < 3; q++) if (o.lo[q] > b.hi[q] + pad || o.hi[q] < b.lo[q] - pad) ok = false; if (!ok) continue;
        for (const f of faces[id]) for (const g of faces[b.id]) {
          if (dot(f.n, g.n) > -0.985 || Math.abs(dot(sub(g.c, f.c), f.n)) > 0.09) continue;
          const u = norm(sub(f.p[1], f.p[0])), w = cross(f.n, u), to = (v: V3): [number, number] => { const d = sub(v, f.c); return [dot(d, u), dot(d, w)]; };
          const poly = clip(f.p.map(to), g.p.map(to)); if (poly.length < 3) continue;
          let A = 0, cx = 0, cy = 0; for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length], c = x0 * y1 - x1 * y0; A += c / 2; cx += (x0 + x1) * c / 6; cy += (y0 + y1) * c / 6; }
          if (Math.abs(A) < 0.03) continue; cx /= A; cy /= A; A = Math.abs(A);
          let lo0 = 1e9, hi0 = -1e9, lo1 = 1e9, hi1 = -1e9; for (const [x, y] of poly) { lo0 = Math.min(lo0, x); hi0 = Math.max(hi0, x); lo1 = Math.min(lo1, y); hi1 = Math.max(hi1, y); }
          const ma = o.mat, mb = b.mat, weak = ma === 'earth' ? mb : mb === 'earth' ? ma : MATS[ma].tough <= MATS[mb].tough ? ma : mb;
          this.bonds.push({ a: id, b: b.id, p: [f.c[0] + u[0] * cx + w[0] * cy, f.c[1] + u[1] * cx + w[1] * cy, f.c[2] + u[2] * cx + w[2] * cy], n: f.n, t: u, area: A, w: Math.min(hi0 - lo0, A / 0.05), h: Math.min(hi1 - lo1, A / 0.05), mat: weak, scale: ma === 'timber' && mb !== 'timber' && mb !== 'earth' || mb === 'timber' && ma !== 'timber' && ma !== 'earth' ? 0.8 : 1 });
          break;
        }
      }
    }
    return this;
  }
}

function clip(A: [number, number][], B: [number, number][]): [number, number][] {
  const ar = B.reduce((s, p, i) => { const q = B[(i + 1) % B.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (ar < 0) B = [...B].reverse();
  let out = A;
  for (let i = 0; i < B.length && out.length; i++) {
    const [ax, ay] = B[i], [bx, by] = B[(i + 1) % B.length], inp = out; out = [];
    const side = (p: [number, number]): number => (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
    for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q); if (sp >= 0) out.push(p); if (sp >= 0 !== sq >= 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  }
  return out;
}

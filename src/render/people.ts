// Draws the garrison from its joints, whether they are standing, running or flying through the air.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SIZE as H, type Garrison } from '../sim/garrison.ts';
import type { RegionId } from '../sim/levels.ts';

/** Coat, trim and shield for each region, chosen to stand out against its stone. */
const COATS: Record<RegionId, [number, number]> = { barley: [0x2f5f9e, 0xf0e3c4], fells: [0xb0352f, 0xf1e6d2], mere: [0x2c7a6b, 0xf0d68a], cut: [0x2b6c94, 0xf4ead6], cinder: [0xd9a441, 0x4a1f1c] };
const STEEL = 0x9aa3ab, SKIN = [0xd3a27c, 0xa87450, 0xc28d68, 0x7f563c];
const UP = new THREE.Vector3(0, 1, 0);
type G = THREE.BufferGeometry;
function paint(g0: G, color: number, x = 0, y = 0, z = 0, rx = 0, rz = 0): G { const g = g0.index ? g0.toNonIndexed() : g0; g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); g.deleteAttribute('uv'); const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const join = (p: G[]): G => { const g = mergeGeometries(p); for (const q of p) q.dispose(); g.scale(H, H, H); return g; };
const lathe = (p: [number, number][]): G => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 12); g.scale(0.74, 1, 1); return g; };
/** A limb that starts at its own origin and runs up +y. */
const limb = (r0: number, r1: number, L: number, c: number): G[] => [paint(new THREE.CylinderGeometry(r1, r0, L, 8), c, 0, L / 2), paint(new THREE.SphereGeometry(r0, 8, 6), c), paint(new THREE.SphereGeometry(r1, 8, 6), c, 0, L)];

export class People {
  group = new THREE.Group(); private g: Garrison; private parts: Record<string, THREE.InstancedMesh> = {}; private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private one = new THREE.Vector3(1, 1, 1); private zero = new THREE.Matrix4().makeScale(0, 0, 0); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3();
  constructor(g: Garrison, region: RegionId) {
    this.g = g; const [coat, trim] = COATS[region], n = Math.max(1, g.men.length), dark = 0x33302f;
    const make = (k: string, geo: G, count: number): void => { const m = new THREE.InstancedMesh(geo, this.mat, count); m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.parts[k] = m; this.group.add(m); for (let i = 0; i < count; i++) m.setMatrixAt(i, this.zero); };
    // trunk: origin between the hips, up to the shoulders
    make('trunk', join([paint(lathe([[0.27, -0.28], [0.235, -0.05], [0.19, 0.12], [0.225, 0.38], [0.235, 0.5], [0.16, 0.6], [0.06, 0.66]]), coat), paint(lathe([[0.2, 0.1], [0.208, 0.115], [0.208, 0.165], [0.196, 0.18]]), 0x2e2017), paint(lathe([[0.17, 0.57], [0.14, 0.64], [0.085, 0.7]]), STEEL), paint(new THREE.BoxGeometry(0.03, 0.34, 0.1), trim, 0.16, 0.35), paint(new THREE.BoxGeometry(0.03, 0.09, 0.26), trim, 0.163, 0.38), paint(lathe([[0.272, -0.285], [0.262, -0.22], [0.27, -0.22]]), trim)]), n);
    const head = (skin: number, kettle: boolean): G => join([paint(new THREE.SphereGeometry(0.118, 12, 10), skin, 0.01, 0), paint(new THREE.ConeGeometry(0.022, 0.05, 6), skin, 0.128, -0.01, 0, 0, -1.57), ...(kettle ? [paint(new THREE.SphereGeometry(0.135, 12, 6, 0, 6.2832, 0, 1.5), STEEL, 0, 0.03), paint(new THREE.CylinderGeometry(0.15, 0.215, 0.035, 14), STEEL, 0, 0.035)] : [paint(new THREE.ConeGeometry(0.142, 0.25, 12), STEEL, 0, 0.135), paint(new THREE.CylinderGeometry(0.142, 0.146, 0.05, 12), STEEL, 0, 0.02), paint(new THREE.BoxGeometry(0.02, 0.12, 0.03), STEEL, 0.14, -0.02)])]);
    make('head0', head(SKIN[0], false), n); make('head1', head(SKIN[1], true), n); make('head2', head(SKIN[2], true), n); make('head3', head(SKIN[3], false), n);
    make('upper', join(limb(0.078, 0.062, 0.3, coat)), n * 2); make('fore', join([...limb(0.06, 0.045, 0.27, STEEL), paint(new THREE.SphereGeometry(0.058, 8, 6), SKIN[0], 0, 0.31)]), n * 2);
    make('thigh', join(limb(0.095, 0.072, 0.44, dark)), n * 2); make('shin', join([...limb(0.07, 0.058, 0.38, dark), paint(new THREE.CylinderGeometry(0.08, 0.085, 0.16, 8), 0x3b2a1f, 0, 0.36), paint(new THREE.BoxGeometry(0.27, 0.1, 0.12), 0x3b2a1f, 0.06, 0.45)]), n * 2);
    make('spear', join([paint(new THREE.CylinderGeometry(0.02, 0.02, 1.94, 6), 0x8a6640, 0, 0.97), paint(new THREE.ConeGeometry(0.05, 0.24, 4), 0xd5dade, 0, 2.0), paint(new THREE.BoxGeometry(0.012, 0.22, 0.24), trim, 0, 1.74, 0.13)]), n);
    const arc: G[] = []; for (let i = 0; i < 8; i++) { const u = (k: number): [number, number] => { const t = k / 8 * 2 - 1; return [0.26 * (1 - t * t), (t + 1) * 0.585]; }, [x0, y0] = u(i), [x1, y1] = u(i + 1), L = Math.hypot(x1 - x0, y1 - y0); arc.push(paint(new THREE.CylinderGeometry(0.018, 0.018, L * 1.1, 5), 0x6d4a2a, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, -Math.atan2(x1 - x0, y1 - y0))); } arc.push(paint(new THREE.CylinderGeometry(0.006, 0.006, 1.17, 4), 0xe9dcc0, 0, 0.585)); make('bow', join(arc), n);
    make('shield', join([paint(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 18), coat, 0, 0, 0, Math.PI / 2), paint(new THREE.TorusGeometry(0.33, 0.025, 6, 20), trim), paint(new THREE.BoxGeometry(0.09, 0.6, 0.07), trim), paint(new THREE.BoxGeometry(0.6, 0.09, 0.07), trim), paint(new THREE.SphereGeometry(0.075, 10, 6), STEEL, 0, 0, 0.03)]), n);
    const c = new THREE.Color(); for (const k in this.parts) { const m = this.parts[k]; for (let i = 0; i < m.count; i++) { const v = 0.86 + ((i % n) * 37 % 11) / 11 * 0.26; m.setColorAt(i, c.setRGB(v, v, v)); } }
    this.update(1);
  }
  private along(part: string, i: number, a: THREE.Vector3, b: THREE.Vector3): void { this.y.copy(b).sub(a).normalize(); this.parts[part].setMatrixAt(i, this.m.compose(a, this.q.setFromUnitVectors(UP, this.y), this.one)); }
  /** As above, but turned so that its front faces a given way (feet, bows). */
  private facing(part: string, i: number, a: THREE.Vector3, b: THREE.Vector3, f: THREE.Vector3): void { const y = this.y.copy(b).sub(a).normalize(); this.z.crossVectors(f, y); if (this.z.lengthSq() < 1e-4) this.z.set(0, 0, 1); this.z.normalize(); this.x.crossVectors(y, this.z); this.m.makeBasis(this.x, y, this.z).setPosition(a); this.parts[part].setMatrixAt(i, this.m); }
  update(alpha: number): void {
    const P = Array.from({ length: 15 }, () => new THREE.Vector3()), mid = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), fwd = new THREE.Vector3(), down = new THREE.Vector3();
    this.g.men.forEach((m, n) => {
      if (m.mood === 'gone') { for (const k in this.parts) { const two = this.parts[k].count > this.g.men.length; this.parts[k].setMatrixAt(two ? n * 2 : n, this.zero); if (two) this.parts[k].setMatrixAt(n * 2 + 1, this.zero); } return; }
      for (let i = 0; i < 15; i++) { const k = i * 3; P[i].set(m.was[k] + (m.j[k] - m.was[k]) * alpha, m.was[k + 1] + (m.j[k + 1] - m.was[k + 1]) * alpha, m.was[k + 2] + (m.j[k + 2] - m.was[k + 2]) * alpha); }
      mid.copy(P[3]).add(P[4]).multiplyScalar(0.5); up.copy(P[1]).add(P[2]).multiplyScalar(0.5).sub(mid).normalize(); side.copy(P[2]).sub(P[1]).normalize(); fwd.crossVectors(up, side).normalize(); side.crossVectors(fwd, up); this.m.makeBasis(fwd, up, side).setPosition(mid); this.parts.trunk.setMatrixAt(n, this.m);
      this.a.copy(P[1]).add(P[2]).multiplyScalar(0.5); up.copy(P[0]).sub(this.a).normalize(); side.crossVectors(fwd, up).normalize(); this.b.crossVectors(up, side); this.m.makeBasis(this.b, up, side).setPosition(P[0]); this.parts['head' + m.id % 4].setMatrixAt(n, this.m);
      for (const [q, sh, el, ha, hi, kn, fo] of [[0, 1, 5, 6, 3, 9, 10], [1, 2, 7, 8, 4, 11, 12]]) { this.along('upper', n * 2 + q, P[sh], P[el]); this.along('fore', n * 2 + q, P[el], P[ha]); this.along('thigh', n * 2 + q, P[hi], P[kn]); this.facing('shin', n * 2 + q, P[kn], P[fo], fwd); }
      if (m.kind === 'bow') this.facing('bow', n, P[13], P[14], fwd); else { this.along('spear', n, P[13], P[14]); down.copy(P[6]).sub(P[5]).normalize(); this.z.copy(fwd).addScaledVector(down, -fwd.dot(down)); if (this.z.lengthSq() < 0.05) this.z.copy(side); this.z.normalize(); this.x.crossVectors(down, this.z); this.m.makeBasis(this.x, down, this.z).setPosition(this.a.copy(P[5]).add(P[6]).multiplyScalar(0.5).addScaledVector(this.z, 0.1)); this.parts.shield.setMatrixAt(n, this.m); }
    });
    for (const k in this.parts) this.parts[k].instanceMatrix.needsUpdate = true;
  }
  dispose(): void { for (const k in this.parts) { this.parts[k].geometry.dispose(); this.parts[k].dispose(); } this.mat.dispose(); this.group.removeFromParent(); }
}

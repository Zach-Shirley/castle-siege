// Draws a siege engine straight from its simulated timbers, so what bends on screen is what bends in the sums.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Engine } from '../sim/engines.ts';
import { AMMO, radiusOf } from '../sim/engines.ts';
import type { Place } from '../sim/world.ts';
import { NOISE } from './stage.ts';
import { heat } from './masonry.ts';

export function woodMaterial(color: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;').replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 sc=vec3(1.);
#ifdef USE_INSTANCING
sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));lp=position*sc+instanceMatrix[3].xyz*0.+float(gl_InstanceID)*1.7;
#else
lp=position;
#endif`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat gr=fbm(vec3(lp.x*1.1,lp.y*16.,lp.z*16.));diffuseColor.rgb*=.55+.95*gr;');
  };
  return m;
}
const ammoColor: Record<string, number> = { granite: 0x8f8a82, iron: 0x4c4a4d, rubble: 0x9a8f7c, fire: 0x6b3a20 };
export function ammoMesh(id: string, mass: number, bolt: boolean): THREE.Object3D {
  if (bolt) {
    const g = new THREE.Group(), k = 0.7 + mass * 0.022, shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * k, 0.055 * k, 2.1 * k, 8), woodMaterial(0x9a7648)), head = new THREE.Mesh(new THREE.ConeGeometry(0.13 * k, 0.5 * k, 6), new THREE.MeshStandardMaterial({ color: id === 'fire' ? 0xff7a30 : 0x3f4247, metalness: 0.7, roughness: 0.4, emissive: id === 'fire' ? 0xff5a10 : 0 }));
    shaft.rotation.z = -Math.PI / 2; head.rotation.z = -Math.PI / 2; shaft.position.x = -0.75 * k; head.position.x = 0.5 * k; g.add(shaft, head);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.4 * k, 0.17 * k), new THREE.MeshStandardMaterial({ color: 0xa12430, side: THREE.DoubleSide })); f.position.x = -1.55 * k; f.rotation.x = i * 2.09; f.translateY(0.11 * k); g.add(f); }
    g.traverse(o => { o.castShadow = true; }); return g;
  }
  const r = radiusOf(mass, AMMO[id].density), geo = new THREE.IcosahedronGeometry(r, 3), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + 0.05 * Math.sin(x * 6 + 1) * Math.cos(y * 5 + z * 4) + (id === 'rubble' ? 0.1 * Math.sin(x * 13) * Math.sin(y * 12 + z * 11) : 0); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: ammoColor[id], roughness: id === 'iron' ? 0.5 : 0.95, metalness: id === 'iron' ? 0.4 : 0, emissive: id === 'fire' ? 0xff4a08 : 0, emissiveIntensity: 1.4 })); m.castShadow = true; return m;
}

/** One of the crew: boots, hose, belted tunic, hood or iron cap, and arms that move. Faces +x. */
const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
function figure(i: number): THREE.Group {
  const tunic = [0x7c2f2f, 0x5d6048, 0x6f5a3c, 0x45546a, 0x7a4a2c][i % 5], hose = [0x3a332c, 0x4a3a30, 0x2f3236, 0x43382c, 0x352c2c][i % 5], skin = [0xc4936e, 0x9a6a48, 0xb98261, 0x7a5238, 0xcf9f7c][i % 5], hat = [0x6c6a6b, 0x4b2a28, 0x6c6a6b, 0x3f4a3a, 0x3b3028][i % 5], iron = i % 2 === 0;
  const parts: THREE.BufferGeometry[] = [], add = (g0: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, rz = 0, into = parts): void => { const g = g0.index ? g0.toNonIndexed() : g0; g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); g.deleteAttribute('uv'); const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); into.push(g); };
  const lathe = (p: [number, number][]): THREE.BufferGeometry => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 14); g.scale(0.78, 1, 1); return g; };
  for (const s of [-1, 1]) { const st = s * (i % 2 ? 0.05 : -0.07); add(new THREE.CapsuleGeometry(0.075, 0.6, 4, 8), hose, st, 0.46, s * 0.11); add(new THREE.BoxGeometry(0.27, 0.1, 0.12), 0x2b2019, st + 0.05, 0.05, s * 0.11); }
  add(lathe([[0.25, 0.62], [0.235, 0.8], [0.185, 1.0], [0.215, 1.22], [0.225, 1.34], [0.15, 1.44], [0.07, 1.49], [0.06, 1.56]]), tunic); add(lathe([[0.2, 0.97], [0.207, 0.985], [0.207, 1.03], [0.196, 1.045]]), 0x2e2017);
  add(new THREE.SphereGeometry(0.115, 14, 12), skin, 0.01, 1.64); add(new THREE.ConeGeometry(0.022, 0.05, 6), skin, 0.125, 1.63, 0, 0, -1.57);
  if (iron) { add(new THREE.SphereGeometry(0.13, 14, 8, 0, 6.2832, 0, 1.5), hat, 0, 1.67); add(new THREE.CylinderGeometry(0.19, 0.2, 0.018, 16), hat, 0, 1.675); } else { add(new THREE.SphereGeometry(0.145, 14, 10, 0, 6.2832, 0, 1.75), hat, -0.03, 1.655, 0, 0, 0.45); add(lathe([[0.2, 1.4], [0.15, 1.5], [0.1, 1.56]]), hat); }
  const m = (p: THREE.BufferGeometry[]): THREE.Mesh => { const q = new THREE.Mesh(mergeGeometries(p), clothMat); q.castShadow = true; for (const x of p) x.dispose(); return q; }, g = new THREE.Group(); g.add(m(parts));
  for (const s of [-1, 1]) { const a: THREE.BufferGeometry[] = []; add(new THREE.CapsuleGeometry(0.062, 0.24, 4, 8), tunic, 0, -0.16, 0, 0, 0, a); add(new THREE.CapsuleGeometry(0.048, 0.2, 4, 8), tunic, 0.06, -0.41, 0, 0, 0.45, a); add(new THREE.SphereGeometry(0.052, 8, 6), skin, 0.13, -0.55, 0, 0, 0, a); const arm = m(a); arm.name = 'arm'; arm.position.set(0, 1.37, s * 0.24); g.add(arm); }
  const k = 0.96 + (i * 37 % 10) / 90; g.scale.setScalar(k); return g;
}

const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
export class Machine {
  group = new THREE.Group(); engine: Engine; stress = false;
  private wood: THREE.InstancedMesh; private rope: THREE.InstancedMesh; private band: THREE.InstancedMesh; private solid: number[] = []; private ropes: number[] = []; private nodes: number[] = []; private nodeSide: number[] = [];
  private prev: Float64Array; private cur: Float64Array; private weight: THREE.Group | null = null; private ball: THREE.Object3D; private log: THREE.Group | null = null; private bundles: THREE.Mesh[] = []; private crew = new THREE.Group(); private snapT = new Map<number, number>(); private t = 0; private weightFrom = -1; private wheels: { m: THREE.Mesh; n: number }[] = []; cheer = 0; crewHome: THREE.Vector3[] = []; private snapDir = new Map<number, THREE.Vector3>();
  constructor(e: Engine, ammo: string) {
    this.engine = e; const t = e.truss; this.cur = Float64Array.from(t.x); this.prev = Float64Array.from(t.x);
    t.members.forEach((m, i) => { if (m.kind === 'link' || e.type === 'ram' && m.kind === 'arm') return; if (m.rope || m.kind === 'hanger') this.ropes.push(i); else this.solid.push(i); });
    const n = this.solid.length, box = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
    this.wood = new THREE.InstancedMesh(box, woodMaterial(0xa08a6c), n * 2); this.wood.castShadow = this.wood.receiveShadow = true; this.wood.frustumCulled = false; for (let i = 0; i < n * 2; i++) this.wood.setColorAt(i, new THREE.Color(1, 1, 1));
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0xb79a68, roughness: 1 }), Math.max(1, this.ropes.length * 2)); this.rope.castShadow = true; this.rope.frustumCulled = false;
    const sides = new Map<number, number>(); for (const i of this.solid) { const m = t.members[i]; if (m.kind === 'brace') continue; for (const q of [m.a, m.b]) sides.set(q, Math.max(sides.get(q) ?? 0, m.side)); } this.nodes = [...sides.keys()]; this.nodeSide = [...sides.values()];
    this.band = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x34302f, roughness: 0.55, metalness: 0.6 }), this.nodes.length); this.band.castShadow = true; this.band.frustumCulled = false;
    this.group.add(this.wood, this.rope, this.band);
    if (e.weightNode >= 0) {
      const v = e.weightMass / 2100, h = Math.cbrt(v) * 0.95, w = Math.sqrt(v / h), g = new THREE.Group(), pm = woodMaterial(0x7c5a36), im = new THREE.MeshStandardMaterial({ color: 0x35312f, metalness: 0.6, roughness: 0.5 });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h / 6 - 0.025, 0.09), pm), b = new THREE.Mesh(new THREE.BoxGeometry(0.09, h / 6 - 0.025, w), pm); a.position.set(0, (i - 2.5) * h / 6, s * (w / 2 + 0.03)); b.position.set(s * (w / 2 + 0.03), (i - 2.5) * h / 6, 0); g.add(a, b); }
      const fill = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.92, w), new THREE.MeshStandardMaterial({ color: 0x5d5850, roughness: 1 })); g.add(fill); for (const y of [-0.34, 0.34]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.09, w + 0.25), im); b.position.y = y * h; g.add(b); }
      for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.IcosahedronGeometry(w * 0.17, 1), fill.material); st.position.set(((i % 3) - 1) * w * 0.3, h * 0.46, (Math.floor(i / 3) - 1) * w * 0.3); g.add(st); }
      g.traverse(o => { o.castShadow = o.receiveShadow = true; }); this.weight = g; this.group.add(g); const l = t.members.find(m => m.kind === 'hanger'); this.weightFrom = l ? (l.a === e.weightNode ? l.b : l.a) : -1;
    }
    this.ball = ammoMesh(ammo, e.type === 'ram' ? 30 : e.shotMass, e.type === 'ballista'); this.group.add(this.ball); this.ball.visible = e.type !== 'ram';
    if (e.type === 'ram') { const g = new THREE.Group(), r = 0.24 + Math.cbrt(e.params.log) * 0.012, L = 6, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, L, 14), woodMaterial(0x7a5836)); c.rotation.z = Math.PI / 2; const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 16, 10), new THREE.MeshStandardMaterial({ color: 0x3a3838, metalness: 0.75, roughness: 0.4 })); h.scale.x = 1.25; h.position.x = L / 2; g.add(c, h); for (const x of [-2.2, -0.2, 1.8, 2.6]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.12, 14), h.material); b.rotation.z = Math.PI / 2; b.position.x = x; g.add(b); } g.traverse(o => { o.castShadow = true; }); this.log = g; this.group.add(g); }
    const ropeM = new THREE.MeshStandardMaterial({ color: 0xc2a672, roughness: 1 });
    const bundle = (len: number, r: number, axis: 'y' | 'z'): THREE.Mesh => { const g = new THREE.CylinderGeometry(r, r, len, 14, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.13 * Math.sin(a * 5 + y * 9) - 0.22 * Math.max(0, 1 - Math.abs(y) / (len * 0.12)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, ropeM); if (axis === 'z') m.rotation.x = Math.PI / 2; m.castShadow = true; this.group.add(m); return m; };
    if (e.type === 'mangonel') { const b = bundle(1.7, 0.2 + e.params.twist * 0.0016, 'z'); b.position.set(0, 0.7, 0); this.bundles.push(b); }
    if (e.type === 'ballista') for (const s of [-1, 1]) { const b = bundle(1.05, 0.13 + e.params.twist * 0.0022, 'y'); b.position.set(0, 1.7, s * 0.55); b.rotation.z = e.params.elev * Math.PI / 180; this.bundles.push(b); }
    if (e.type !== 'trebuchet') { // wheels sit just outside the feet
      const feet = this.nodes.filter(q => t.ground[q] && Math.abs(t.x[q * 3 + 2]) > 0.6 && Math.abs(t.x[q * 3 + 2]) < 1.5), wm = woodMaterial(0x7d5b38), im = new THREE.MeshStandardMaterial({ color: 0x35312f, metalness: 0.6, roughness: 0.5 });
      for (const q of feet) { const r = e.type === 'ballista' ? 0.5 : 0.55, w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 26), wm), ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 6, 30), im), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 12), im); ring.rotation.x = Math.PI / 2; w.add(ring, hub); w.rotation.x = Math.PI / 2; w.castShadow = true; this.group.add(w); this.wheels.push({ m: w, n: q }); }
    }
    this.people(); this.group.add(this.crew); this.update(0, 1);
  }
  private people(): void {
    const e = this.engine, z0 = e.type === 'trebuchet' ? 1.1 + 0.12 * e.params.long + e.params.height * 0.35 + 1.4 : 3, back = e.type === 'ram' ? -3 : -4.5, spots: [number, number][] = [[back, z0], [back - 1.3, z0 + 0.8], [back + 2.2, -z0], [back - 0.4, -z0 - 0.9], [1.2, z0 + 1]];
    spots.forEach(([x, z], i) => { const g = figure(i); g.position.set(x, 0, z); g.rotation.y = z > 0 ? 0.7 : -0.7; this.crewHome.push(g.position.clone()); this.crew.add(g); });
  }
  place(p: Place): void { this.group.position.set(p.x, p.y, p.z); this.group.rotation.y = p.yaw; }
  /** Call before stepping the simulation, so drawing can blend between steps. */
  snapshot(): void { this.prev.set(this.engine.truss.x); }
  private A = new THREE.Vector3(); private B = new THREE.Vector3(); private D = new THREE.Vector3(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(); private M = new THREE.Matrix4(); private H = new THREE.Vector3(); private Z = new THREE.Vector3(); private Y = new THREE.Vector3(); private R = new THREE.Matrix4();
  private node(i: number, v: THREE.Vector3): THREE.Vector3 { return v.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]); }
  /** Matrix for a square timber lying from A to B, kept level rather than twisted. */
  private beam(a: THREE.Vector3, b: THREE.Vector3, sy: number, sz: number): THREE.Matrix4 { const L = this.D.copy(b).sub(a).length() || 1e-3; this.D.divideScalar(L); this.Z.crossVectors(this.D, Math.abs(this.D.y) > 0.97 ? X : UP).normalize(); this.Y.crossVectors(this.Z, this.D); this.R.makeBasis(this.D, this.Y, this.Z); this.Q.setFromRotationMatrix(this.R); return this.M.compose(this.H.copy(a).add(b).multiplyScalar(0.5), this.Q, this.S.set(L, sy, sz)); }
  update(dt: number, alpha: number): void {
    const e = this.engine, t = e.truss; this.t += dt; for (let i = 0; i < this.cur.length; i++) { const a = this.prev[i], b = t.x[i]; this.cur[i] = Math.abs(b - a) > 8 ? b : a + (b - a) * alpha; }
    const loads = this.stress ? t.loads() : null, col = new THREE.Color(); const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.solid.forEach((mi, i) => {
      const m = t.members[mi], s = m.side; this.node(m.a, this.A); this.node(m.b, this.B);
      if (!m.broken) { const ov = s * 0.35; this.D.copy(this.B).sub(this.A).normalize(); this.A.addScaledVector(this.D, -ov); this.B.addScaledVector(this.D, ov); this.wood.setMatrixAt(i * 2, this.beam(this.A, this.B, s, s)); this.wood.setMatrixAt(i * 2 + 1, zero); }
      else { // two splintered halves droop from their own joints
        if (!this.snapT.has(mi)) { this.snapT.set(mi, 0); this.snapDir.set(mi, new THREE.Vector3().copy(this.B).sub(this.A).normalize()); } const k = this.snapT.get(mi)! + dt; this.snapT.set(mi, k); const dir = this.snapDir.get(mi)!, half = m.L * 0.48, f = Math.min(1, k * k * 2.2);
        for (const [q, sg] of [[0, 1], [1, -1]] as const) { const base = (q ? this.B : this.A).clone(), d = dir.clone().multiplyScalar(sg); d.y -= f * 1.6; d.normalize(); const end = base.clone().addScaledVector(d, half); if (end.y < 0.1) end.y = 0.1; this.wood.setMatrixAt(i * 2 + q, this.beam(base, end, s * 0.95, s * 0.95)); }
      }
      if (loads) { heat(Math.min(1, loads[mi]), col); if (m.broken) col.set(0x222222); col.multiplyScalar(1.7); } else { const k = 0.82 + ((mi * 37) % 13) * 0.024; col.setRGB(k, k, k); } this.wood.setColorAt(i * 2, col); this.wood.setColorAt(i * 2 + 1, col);
    });
    this.wood.instanceMatrix.needsUpdate = true; this.wood.instanceColor!.needsUpdate = true;
    this.ropes.forEach((mi, i) => { const m = t.members[mi]; if (m.broken) { this.rope.setMatrixAt(i * 2, zero); this.rope.setMatrixAt(i * 2 + 1, zero); return; } const r = m.kind === 'hanger' ? 0.055 : 0.028; this.node(m.a, this.A); this.node(m.b, this.B); const pairs = m.kind === 'hanger' || e.type === 'trebuchet' ? [-1, 1] : [0]; for (let q = 0; q < 2; q++) { if (q >= pairs.length) { this.rope.setMatrixAt(i * 2 + 1, zero); continue; } const o = pairs[q] * (m.kind === 'hanger' ? 0.2 : 0.07), a = this.A.clone(), b = this.B.clone(); a.z += o * (m.kind === 'hanger' ? 1 : 0.5); b.z += o; const d = b.clone().sub(a), L = d.length() || 0.01; this.M.compose(a.add(b).multiplyScalar(0.5), this.Q.setFromUnitVectors(UP, d.divideScalar(L)), this.S.set(r, L, r)); this.rope.setMatrixAt(i * 2 + q, this.M); } }); this.rope.instanceMatrix.needsUpdate = true;
    this.nodes.forEach((q, i) => { const s = this.nodeSide[i] * 1.18; this.node(q, this.A); this.M.makeScale(s, s, s); this.M.setPosition(this.A); this.band.setMatrixAt(i, this.M); }); this.band.instanceMatrix.needsUpdate = true;
    if (this.weight) { this.node(e.weightNode, this.weight.position); if (this.weightFrom >= 0) { this.node(this.weightFrom, this.A); this.D.copy(this.A).sub(this.weight.position).normalize(); this.weight.quaternion.setFromUnitVectors(UP, this.D); } }
    for (const w of this.wheels) { this.node(w.n, this.A); w.m.position.set(this.A.x, 0.5, this.A.z + Math.sign(this.A.z) * (e.params.timber * 0.5 + 0.14)); }
    if (this.log) { const L = (e as unknown as { log: number[] }).log; this.node(L[0], this.A); this.node(L[1], this.B); this.log.position.copy(this.A).add(this.B).multiplyScalar(0.5).add(this.H.set(0.4, 0, 0)); this.log.quaternion.setFromUnitVectors(X, this.D.copy(this.B).sub(this.A).normalize()); }
    const has = e.shotNode >= 0 && !e.released && e.type !== 'ram'; this.ball.visible = has; if (has) { this.node(e.shotNode, this.ball.position); if (e.type === 'mangonel') this.ball.position.y += 0.28; if (e.type === 'ballista') this.ball.rotation.z = e.params.elev * Math.PI / 180; }
    this.crew.children.forEach((g, i) => { const up = this.cheer > 0, b = this.t * 1.3 + i * 2.1; g.position.y = up ? Math.abs(Math.sin(this.t * 7 + i * 1.3)) * 0.32 : 0; g.rotation.z = up ? 0 : -0.05 + Math.sin(b * 0.6) * 0.03; for (const a of g.children) if (a.name === 'arm') { const s = Math.sign(a.position.z); a.rotation.x = up ? s * -0.35 : s * -0.12; a.rotation.z = up ? 2.7 + Math.sin(this.t * 9 + i) * 0.25 : i % 3 === 0 ? 1.15 + Math.sin(b) * 0.06 : i % 3 === 1 ? 0.15 + Math.sin(b) * 0.08 : s > 0 ? 1.9 : 0.2; } }); if (this.cheer > 0) this.cheer -= dt;
  }
  dispose(): void { this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.wood.dispose(); this.rope.dispose(); this.band.dispose(); }
}

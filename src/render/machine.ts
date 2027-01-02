// Draws a siege engine straight from its simulated timbers, so what bends on screen is what bends in the sums.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Engine } from '../sim/engines.ts';
import { AMMO, radiusOf } from '../sim/engines.ts';
import type { Place } from '../sim/world.ts';
import { NOISE, NZ } from './stage.ts';
import { heat } from './masonry.ts';

const SCALED = `#include <begin_vertex>
vec3 sc=vec3(1.);nn=normal;
#ifdef USE_INSTANCING
sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));sd=float(gl_InstanceID)*1.7;
#else
sd=0.;
#endif
lp=position*sc;`, HEAD = '#include <common>\nvarying vec3 lp;varying vec3 nn;varying float sd;';
const bump = (k: string): string => `float fw=length(fwidth(lp)),fd=1./(1.+fw*fw*2500.);vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float hx=dFdx(hh)*fd,hy=dFdy(hh)*fd;vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float dt=dot(dpx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*${k});`;
/** Hewn timber: long grain, knots and splits down the sides, growth rings on the cut ends. */
export function woodMaterial(color: number, ends = true): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.84 });
  m.onBeforeCompile = q => { q.uniforms.nz = NZ;
    q.vertexShader = q.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', SCALED);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', HEAD + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
float hh;if(${ends ? 'abs(nn.x)>.8' : 'false'}){float rr=length(lp.yz+vec2(.02,.03))+vn(lp*9.+sd)*.02;hh=.5+.35*sin(rr*150.);hh-=.5*smoothstep(.75,.95,vn(vec3(atan(lp.z,lp.y)*2.6,1.,sd)));diffuseColor.rgb*=vec3(1.05,.92,.74)*(.62+.5*hh);}
else{vec3 g=vec3(lp.x*1.1+sd,lp.y*17.,lp.z*17.);float gr=fbm(g),split=smoothstep(.028,.0,abs(vn(vec3(lp.x*.7+sd,lp.y*8.,lp.z*8.))-.5))*smoothstep(.45,.7,vn(vec3(lp.x*.9+sd*2.,3.,1.))),kn=vn(vec3(lp.x*2.3+sd,lp.y*3.,lp.z*3.));kn=smoothstep(.80,.88,kn);hh=gr-split*.7;diffuseColor.rgb*=.5+.98*gr;diffuseColor.rgb*=1.-.62*split-.5*kn;diffuseColor.rgb*=.86+.24*vn(vec3(lp.x*3.,lp.y*5.,lp.z*5.)+sd);}`).replace('#include <normal_fragment_maps>', bump('.02'));
  };
  return m;
}
/** Three-strand laid rope. */
function ropeMaterial(color: number, coil = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  m.onBeforeCompile = q => { q.uniforms.nz = NZ; q.vertexShader = q.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', SCALED); q.fragmentShader = q.fragmentShader.replace('#include <common>', HEAD + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
float tw=${coil ? 'atan(lp.z,lp.y)*9.+lp.x*60.' : 'atan(nn.z,nn.x)*3.+lp.y*34.'},hh=pow(abs(sin(tw*.5)),.6);diffuseColor.rgb*=.34+.78*hh*(.75+.4*vn(lp*40.+sd));`).replace('#include <normal_fragment_maps>', bump('.02')); }; return m;
}
/** Forged iron: hammer marks and rust in the hollows. */
function ironMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x4b4745, roughness: 0.52, metalness: 0.72 });
  m.onBeforeCompile = q => { q.uniforms.nz = NZ; q.vertexShader = q.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', SCALED); q.fragmentShader = q.fragmentShader.replace('#include <common>', HEAD + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat hh=vn(lp*17.+sd),ru=smoothstep(.5,.74,fbm(lp*6.+sd));diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*hh),vec3(.17,.066,.027),ru*.72);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+.35*smoothstep(.5,.74,fbm(lp*6.+sd));').replace('#include <normal_fragment_maps>', bump('.03')); }; return m;
}
/** Square beam with its long edges taken off, one unit in each direction. */
function beamGeometry(): THREE.BufferGeometry {
  const c = 0.09, o: [number, number][] = [[-0.5 + c, -0.5], [0.5 - c, -0.5], [0.5, -0.5 + c], [0.5, 0.5 - c], [0.5 - c, 0.5], [-0.5 + c, 0.5], [-0.5, 0.5 - c], [-0.5, -0.5 + c]], p: number[] = [], n: number[] = []; const push = (...v: [number, number, number][]): void => { const a = v[0], b = v[1], d = v[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...k); for (const q of v) { p.push(...q); n.push(k[0] / l, k[1] / l, k[2] / l); } };
  o.forEach(([y, z], i) => { const [Y, Z] = o[(i + 1) % 8]; push([-0.5, y, z], [0.5, Y, Z], [0.5, y, z]); push([-0.5, y, z], [-0.5, Y, Z], [0.5, Y, Z]); push([0.5, 0, 0], [0.5, y, z], [0.5, Y, Z]); push([-0.5, 0, 0], [-0.5, Y, Z], [-0.5, y, z]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
const joinAll = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => { const q = l.map(g => { const k = g.index ? g.toNonIndexed() : g; k.deleteAttribute('uv'); return k; }), o = mergeGeometries(q); for (const g of [...l, ...q]) g.dispose(); return o; };
/** Iron strap round a beam, with a bolt through it on each side. */
const strapGeometry = (): THREE.BufferGeometry => { const l: THREE.BufferGeometry[] = [beamGeometry()]; for (const s of [-1, 1]) for (const [ry, rz] of [[1, 0], [0, 1]]) { const b = new THREE.CylinderGeometry(0.11, 0.13, 0.1, 6); if (rz) b.rotateX(Math.PI / 2); b.scale(2.4, 1, 1); b.translate(0, ry * s * 0.53, rz * s * 0.53); l.push(b); } return joinAll(l); };
/** Bolted plate on both faces of a joint. */
const plateGeometry = (): THREE.BufferGeometry => { const l: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(0.62, 0.62, 0.05, 8); p.rotateX(Math.PI / 2); p.rotateZ(Math.PI / 8); p.translate(0, 0, s * 0.53); l.push(p); const h = new THREE.CylinderGeometry(0.19, 0.22, 0.14, 6); h.rotateX(Math.PI / 2); h.translate(0, 0, s * 0.6); l.push(h); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, b = new THREE.SphereGeometry(0.075, 6, 5); b.translate(Math.cos(a) * 0.42, Math.sin(a) * 0.42, s * 0.565); l.push(b); } } return joinAll(l); };
/** Rope wound round a beam in five turns. */
const coilGeometry = (): THREE.BufferGeometry => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 5; i++) { const t = new THREE.TorusGeometry(0.66, 0.1, 6, 14); t.rotateY(Math.PI / 2); t.rotateZ((i % 2 ? 1 : -1) * 0.05); t.translate((i - 2) * 0.2, 0, 0); l.push(t); } return joinAll(l); };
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
  add(lathe([[0.25, 0.62], [0.235, 0.8], [0.185, 1.0], [0.215, 1.22], [0.225, 1.34], [0.15, 1.44], [0.07, 1.49], [0.06, 1.56]]), tunic); add(lathe([[0.2, 0.97], [0.207, 0.985], [0.207, 1.03], [0.196, 1.045]]), 0x2e2017);
  add(new THREE.SphereGeometry(0.115, 14, 12), skin, 0.01, 1.64); add(new THREE.ConeGeometry(0.022, 0.05, 6), skin, 0.125, 1.63, 0, 0, -1.57);
  if (iron) { add(new THREE.SphereGeometry(0.13, 14, 8, 0, 6.2832, 0, 1.5), hat, 0, 1.67); add(new THREE.CylinderGeometry(0.19, 0.2, 0.018, 16), hat, 0, 1.675); } else { add(new THREE.SphereGeometry(0.145, 14, 10, 0, 6.2832, 0, 1.75), hat, -0.03, 1.655, 0, 0, 0.45); add(lathe([[0.2, 1.4], [0.15, 1.5], [0.1, 1.56]]), hat); }
  const m = (p: THREE.BufferGeometry[]): THREE.Mesh => { const q = new THREE.Mesh(mergeGeometries(p), clothMat); q.castShadow = true; for (const x of p) x.dispose(); return q; }, g = new THREE.Group(); g.add(m(parts));
  for (const s of [-1, 1]) { const a: THREE.BufferGeometry[] = []; add(new THREE.CapsuleGeometry(0.062, 0.24, 4, 8), tunic, 0, -0.16, 0, 0, 0, a); add(new THREE.CapsuleGeometry(0.048, 0.2, 4, 8), tunic, 0.06, -0.41, 0, 0, 0.45, a); add(new THREE.SphereGeometry(0.052, 8, 6), skin, 0.13, -0.55, 0, 0, 0, a); const arm = m(a); arm.name = 'arm'; arm.position.set(0, 1.37, s * 0.24); g.add(arm); }
  for (const s of [-1, 1]) { const a: THREE.BufferGeometry[] = []; add(new THREE.CapsuleGeometry(0.082, 0.26, 4, 8), hose, 0, -0.2, 0, 0, 0, a); add(new THREE.CapsuleGeometry(0.066, 0.28, 4, 8), hose, -0.01, -0.52, 0, 0, 0, a); add(new THREE.CylinderGeometry(0.085, 0.075, 0.2, 8), 0x2b2019, -0.01, -0.64, 0, 0, 0, a); add(new THREE.BoxGeometry(0.27, 0.1, 0.12), 0x2b2019, 0.05, -0.76, 0, 0, 0, a); const leg = m(a); leg.name = 'leg'; leg.position.set(0, 0.81, s * 0.1); g.add(leg); }
  const k = 0.96 + (i * 37 % 10) / 90; g.scale.setScalar(k); return g;
}

const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
export class Machine {
  group = new THREE.Group(); engine: Engine; stress = false;
  private wood: THREE.InstancedMesh; private rope: THREE.InstancedMesh; private band: THREE.InstancedMesh; private solid: number[] = []; private ropes: number[] = []; private nodes: number[] = []; private nodeSide: number[] = [];
  private prev: Float64Array; private cur: Float64Array; private weight: THREE.Group | null = null; private ball: THREE.Object3D; private log: THREE.Group | null = null; private bundles: THREE.Mesh[] = []; private coil!: THREE.InstancedMesh; private plate!: THREE.InstancedMesh; private fits: { mesh: 0 | 1 | 2; m: number; end: 0 | 1; off: number; w: number; k: number }[] = []; private at = [0, 0, 0]; private pouch: THREE.Mesh | null = null; private prong: THREE.Mesh | null = null; private tail: { x: Float64Array; p: Float64Array } | null = null; private tailMesh: THREE.InstancedMesh | null = null; private drum: THREE.Group | null = null; private winch: THREE.Mesh | null = null; private tip = -1; fireT = -1; relT = -1; private roles: string[] = []; private crew = new THREE.Group(); private snapT = new Map<number, number>(); private t = 0; private weightFrom = -1; private wheels: { m: THREE.Mesh; n: number }[] = []; cheer = 0; /** Seconds the crew has been running from a stone; 0 is calm. */ scare = 0; crewHome: THREE.Vector3[] = []; private snapDir = new Map<number, THREE.Vector3>();
  /** bare: no crew and no yard round it, for the castle's own catapults. */
  constructor(e: Engine, ammo: string, bare = false) {
    this.bare = bare; this.engine = e; const t = e.truss; this.cur = Float64Array.from(t.x); this.prev = Float64Array.from(t.x);
    t.members.forEach((m, i) => { if (m.kind === 'link' || e.type === 'ram' && m.kind === 'arm') return; if (m.rope || m.kind === 'hanger') this.ropes.push(i); else this.solid.push(i); });
    const n = this.solid.length, iron = ironMaterial(); this.tip = (e as unknown as { tip?: number }).tip ?? -1;
    this.wood = new THREE.InstancedMesh(beamGeometry(), woodMaterial(0xa98f6c), n * 2); this.wood.castShadow = this.wood.receiveShadow = true; this.wood.frustumCulled = false; for (let i = 0; i < n * 2; i++) this.wood.setColorAt(i, new THREE.Color(1, 1, 1));
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 9, 1, true), ropeMaterial(0xc4a673), Math.max(1, this.ropes.length * 2)); this.rope.castShadow = true; this.rope.frustumCulled = false;
    const sides = new Map<number, number>(); for (const i of this.solid) { const m = t.members[i]; if (m.kind === 'brace') continue; for (const q of [m.a, m.b]) sides.set(q, Math.max(sides.get(q) ?? 0, m.side)); } this.nodes = [...sides.keys()]; this.nodeSide = [...sides.values()];
    // fittings: straps and plates where main timbers meet, rope lashings on braces and along the arm
    const deg = new Map<number, number>(); for (const q of this.solid) { const m = t.members[q]; for (const k of [m.a, m.b]) deg.set(k, (deg.get(k) ?? 0) + (m.kind === 'brace' ? 0 : 1)); }
    for (const q of this.solid) { const m = t.members[q]; for (const end of [0, 1] as const) { const k = end ? m.b : m.a; if (m.kind === 'brace') { if (m.L > 0.8) this.fits.push({ mesh: 1, m: q, end, off: m.side * 0.9 + 0.1, w: m.side * 0.9, k: 1.0 }); } else if (m.kind === 'arm') { if (end === 0) this.fits.push({ mesh: e.type === 'mangonel' || k === this.tip ? 0 : 1, m: q, end, off: m.side * 0.35, w: e.type === 'mangonel' || k === this.tip ? 0.07 : m.side * 0.85, k: 1.04 }); else if (k === this.tip) this.fits.push({ mesh: 0, m: q, end, off: 0.12, w: 0.09, k: 1.06 }); } else if ((deg.get(k) ?? 0) > 1 && m.L > m.side * 2.2) this.fits.push({ mesh: 0, m: q, end, off: m.side * 0.95, w: 0.075, k: 1.05 }); } }
    this.nodes = this.nodes.filter((q, i) => { const on = t.members.some(m => !m.rope && m.kind !== 'link' && m.kind !== 'arm' && m.kind !== 'brace' && m.kind !== 'axle' && (m.a === q || m.b === q)) || t.members.some(m => m.kind === 'arm' && (m.a === q || m.b === q)) && q === (e as unknown as { pivot?: number }).pivot; if (!on) this.nodeSide[i] = -1; return on; }); this.nodeSide = this.nodeSide.filter(q => q > 0);
    const make = (g: THREE.BufferGeometry, mt: THREE.Material, count: number): THREE.InstancedMesh => { const im = new THREE.InstancedMesh(g, mt, Math.max(1, count)); im.count = count; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); return im; };
    this.band = make(strapGeometry(), iron, this.fits.filter(f => f.mesh === 0).length); this.coil = make(coilGeometry(), ropeMaterial(0xb99a66, true), this.fits.filter(f => f.mesh === 1).length); this.plate = make(plateGeometry(), iron, this.nodes.length);
    this.group.add(this.wood, this.rope);
    if (e.weightNode >= 0) {
      const v = e.weightMass / 2100, h = Math.cbrt(v) * 0.95, w = Math.sqrt(v / h), g = new THREE.Group(), pm = woodMaterial(0x8a6a48, false), im = iron;
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h / 6 - 0.025, 0.09), pm), b = new THREE.Mesh(new THREE.BoxGeometry(0.09, h / 6 - 0.025, w), pm); a.position.set(0, (i - 2.5) * h / 6, s * (w / 2 + 0.03)); b.position.set(s * (w / 2 + 0.03), (i - 2.5) * h / 6, 0); g.add(a, b); }
      const fill = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.92, w), new THREE.MeshStandardMaterial({ color: 0x5d5850, roughness: 1 })); g.add(fill); for (const y of [-0.34, 0.34]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.09, w + 0.25), im); b.position.y = y * h; g.add(b); }
      for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.IcosahedronGeometry(w * 0.17, 1), fill.material); st.position.set(((i % 3) - 1) * w * 0.3, h * 0.46, (Math.floor(i / 3) - 1) * w * 0.3); g.add(st); }
      g.traverse(o => { o.castShadow = o.receiveShadow = true; }); this.weight = g; this.group.add(g); const l = t.members.find(m => m.kind === 'hanger'); this.weightFrom = l ? (l.a === e.weightNode ? l.b : l.a) : -1;
    }
    this.ball = ammoMesh(ammo, e.type === 'ram' ? 30 : e.shotMass, e.type === 'ballista'); this.group.add(this.ball); this.ball.visible = e.type !== 'ram';
    if (e.type === 'ram') { const g = new THREE.Group(), r = 0.24 + Math.cbrt(e.params.log) * 0.012, L = 6, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, L, 14), woodMaterial(0x7a5836)); c.rotation.z = Math.PI / 2; const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 16, 10), new THREE.MeshStandardMaterial({ color: 0x3a3838, metalness: 0.75, roughness: 0.4 })); h.scale.x = 1.25; h.position.x = L / 2; g.add(c, h); for (const x of [-2.2, -0.2, 1.8, 2.6]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.12, 14), h.material); b.rotation.z = Math.PI / 2; b.position.x = x; g.add(b); } g.traverse(o => { o.castShadow = true; }); this.log = g; this.group.add(g); }
    const ropeM = ropeMaterial(0xc9ab74);
    const bundle = (len: number, r: number, axis: 'y' | 'z'): THREE.Mesh => { const g = new THREE.CylinderGeometry(r, r, len, 14, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.13 * Math.sin(a * 5 + y * 9) - 0.22 * Math.max(0, 1 - Math.abs(y) / (len * 0.12)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, ropeM); for (const q of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.07, 12), iron), bar = new THREE.Mesh(new THREE.BoxGeometry(r * 3.4, 0.07, 0.07), iron); w.position.y = q * (len / 2 + 0.03); bar.position.y = q * (len / 2 + 0.1); bar.rotation.y = 0.5 * q; w.castShadow = bar.castShadow = true; m.add(w, bar); } if (axis === 'z') m.rotation.x = Math.PI / 2; m.castShadow = true; this.group.add(m); return m; };
    if (e.type === 'mangonel') { const b = bundle(1.7, 0.2 + e.params.twist * 0.0016, 'z'); b.position.set(0, 0.7, 0); this.bundles.push(b); }
    if (e.type === 'ballista') for (const s of [-1, 1]) { const b = bundle(1.05, 0.13 + e.params.twist * 0.0022, 'y'); b.position.set(0, 1.7, s * 0.55); b.rotation.z = e.params.elev * Math.PI / 180; this.bundles.push(b); }
    if (e.type !== 'trebuchet') { // wheels sit just outside the feet
      const feet = this.nodes.filter(q => t.ground[q] && Math.abs(t.x[q * 3 + 2]) > 0.6 && Math.abs(t.x[q * 3 + 2]) < 1.5), wm = woodMaterial(0x7d5b38), im = new THREE.MeshStandardMaterial({ color: 0x35312f, metalness: 0.6, roughness: 0.5 });
      for (const q of feet) { const r = e.type === 'ballista' ? 0.5 : 0.55, w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 26), wm), ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 6, 30), im), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 12), im); ring.rotation.x = Math.PI / 2; w.add(ring, hub); w.rotation.x = Math.PI / 2; w.castShadow = true; this.group.add(w); this.wheels.push({ m: w, n: q }); }
    }
    if (e.type === 'mangonel') { const pts = [[0.02, -0.16], [0.2, -0.13], [0.32, 0.02], [0.35, 0.12], [0.31, 0.12], [0.27, 0.03], [0.16, -0.07], [0.0, -0.09]].map(q => new THREE.Vector2(q[0], q[1])), cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), iron); cup.castShadow = true; this.pouch = cup; this.group.add(cup); }
    if (e.type === 'trebuchet') {
      const r = radiusOf(e.shotMass, AMMO[ammo].density), g = new THREE.SphereGeometry(r * 1.16, 14, 8, 0, 6.2832, 1.75, 1.4); this.pouch = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.95, side: THREE.DoubleSide })); this.pouch.castShadow = true; this.group.add(this.pouch);
      this.prong = new THREE.Mesh(joinAll([(() => { const q = new THREE.CylinderGeometry(0.028, 0.05, 0.5, 8); q.rotateZ(Math.PI / 2); q.translate(-0.25, 0, 0); return q; })(), (() => { const q = new THREE.CylinderGeometry(0.12, 0.13, 0.1, 8); q.rotateZ(Math.PI / 2); return q; })()]), iron); this.prong.castShadow = true; this.group.add(this.prong);
      this.tailMesh = new THREE.InstancedMesh(this.rope.geometry, this.rope.material, 9); this.tailMesh.castShadow = true; this.tailMesh.frustumCulled = false; this.tailMesh.visible = false; this.group.add(this.tailMesh);
      // winch that hauls the arm down, with a rope to its tip until the shot
      const f = this.nodes.filter(q => t.ground[q]), back = Math.min(...f.map(q => t.x[q * 3])), half = Math.max(...f.filter(q => t.x[q * 3] < back + 0.1).map(q => Math.abs(t.x[q * 3 + 2]))), d = new THREE.Group(), wm = woodMaterial(0x8a6a45), spin = new THREE.Group(); for (const s of [-1, 1]) { const q = new THREE.Mesh(beamGeometry(), wm); q.scale.set(1.25, 0.2, 0.2); q.rotation.z = Math.PI / 2; q.position.set(0, 0.62, s * (half - 0.05)); q.castShadow = true; d.add(q); }
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, half * 2 + 0.5, 14), wm), wound = new THREE.Mesh(joinAll(Array.from({ length: 9 }, (_, i) => { const q = new THREE.TorusGeometry(0.2, 0.032, 6, 16); q.rotateX(Math.PI / 2); q.translate(0, (i - 4) * 0.064, 0); return q; })), ropeM); roll.rotation.x = wound.rotation.x = Math.PI / 2; roll.castShadow = wound.castShadow = true; spin.add(roll, wound); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 7), wm); h.rotation.z = i * Math.PI / 2 + 0.4; h.position.z = s * (half + 0.14); h.castShadow = true; spin.add(h); } spin.position.y = 1; spin.name = 'spin'; d.add(spin); d.position.x = back - 0.35; this.group.add(d); this.drum = d;
      this.winch = new THREE.Mesh(this.rope.geometry, this.rope.material); this.winch.castShadow = true; this.group.add(this.winch);
    }
    if (e.type === 'ram') { // hide-covered roof, left open along the ridge so the log can be seen swinging
      let top = 0, x0 = 9, x1 = -9, z1 = 0; for (const q of this.nodes) { const y = t.x[q * 3 + 1]; if (y > top) top = y; } for (const q of this.nodes) if (t.x[q * 3 + 1] > top - 0.6) { x0 = Math.min(x0, t.x[q * 3]); x1 = Math.max(x1, t.x[q * 3]); z1 = Math.max(z1, Math.abs(t.x[q * 3 + 2])); }
      const wm = woodMaterial(0x6d5439), hide = new THREE.MeshStandardMaterial({ color: 0x6b4a34, roughness: 1 }), n2 = 9; for (const s of [-1, 1]) for (let i = 0; i < n2; i++) { const L = z1 * 1.02, q = new THREE.Mesh(i % 3 === 1 ? new THREE.BoxGeometry((x1 - x0 + 0.8) / n2 * 1.08, 0.06, L) : new THREE.BoxGeometry((x1 - x0 + 0.8) / n2 - 0.05, 0.05, L), i % 3 === 1 ? hide : wm); q.position.set(x0 - 0.4 + (i + 0.5) * (x1 - x0 + 0.8) / n2, top + 0.42 + ((i * 5) % 3) * 0.02, s * (0.28 + L * 0.44)); q.rotation.x = s * 0.62; q.castShadow = q.receiveShadow = true; this.group.add(q); }
    }
    if (!bare) { this.yard(ammo); this.people(); } this.group.add(this.crew); this.update(0, 1);
  }
  /** Shot waiting to be loaded, a coil of rope, a bucket and a mallet. */
  private yard(ammo: string): void {
    const e = this.engine; if (e.type === 'ram') return; const z = -this.side() - 1.1, x = e.type === 'trebuchet' ? -2.2 : -2.6;
    if (e.type === 'ballista') { for (let i = 0; i < 5; i++) { const b = ammoMesh(ammo, e.shotMass, true); b.position.set(x + 0.6, 0.16 + (i > 2 ? 0.2 : 0), z + (i % 3) * 0.26 + (i > 2 ? 0.12 : 0)); this.group.add(b); } }
    else { const r = radiusOf(e.shotMass, AMMO[ammo].density); for (const [i, k, y] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 0.5, 0], [0.5, 0.5, 1]]) { const b = ammoMesh(ammo, e.shotMass, false); b.position.set(x + i * r * 2.05, r + y * r * 1.35, z - k * r * 2.05); b.rotation.set(i * 2, k * 3, i + k); this.group.add(b); } }
    const wm = woodMaterial(0x7c5c3a), coil = new THREE.Mesh(joinAll([0, 1, 2, 3].map(i => { const q = new THREE.TorusGeometry(0.34 - (i % 2) * 0.03, 0.045, 6, 22); q.rotateX(Math.PI / 2); q.translate(0.02 * (i % 2), 0.05 + i * 0.075, 0); return q; })), ropeMaterial(0xb99a66)), bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12, 1, true), wm), head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.18), wm), haft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6), wm); (bucket.material as THREE.Material).side = THREE.DoubleSide;
    coil.position.set(x - 1.3, 0, z + 0.2); bucket.position.set(x - 2, 0.17, z - 0.2); head.position.set(x - 1.9, 0.09, z + 0.6); haft.position.set(x - 1.9, 0.1, z + 1); haft.rotation.x = Math.PI / 2; for (const m of [coil, bucket, head, haft]) { m.castShadow = true; this.group.add(m); }
  }
  /** Clear distance to stand beside the frame. */
  private side(): number { let z = 0; const t = this.engine.truss; for (let i = 0; i < t.x.length / 3; i++) if (t.ground[i]) z = Math.max(z, Math.abs(t.x[i * 3 + 2])); return z + 0.5; }
  private people(): void {
    const e = this.engine, z = this.side(), dx = this.drum ? this.drum.position.x : e.type === 'ram' ? -3 : -3.4, dz = this.drum ? Math.max(0.9, (this.drum.children[0].position.z ? Math.abs(this.drum.children[0].position.z) : 1)) + 0.55 : z * 0.6;
    // role, x, z, facing
    const R: [string, number, number, number][] = e.type === 'ram' ? [['haul', -3.1, 0.75, 0], ['haul', -3.1, -0.75, 0], ['haul', -4, 0.75, 0], ['load', -1, z + 0.6, 0.6], ['call', 0.6, z + 1.2, 0.9]] : [['pull', dx - 1.6, z * 0.35, 0.05], ['wind', dx - 0.55, dz, 0], ['wind', dx - 0.55, -dz, 0], ['load', -3.4, -z - 1.5, 0.4], ['call', 0.8, z + 1.3, 1.1]];
    R.forEach(([role, x, zz, a], i) => { const g = figure(i); g.position.set(x, 0, zz); g.rotation.y = a; this.roles.push(role); this.crewHome.push(g.position.clone()); g.userData.a = a; this.crew.add(g); });
    if (e.type !== 'ram') { const g = this.crew.children[0]; this.lanyard = new THREE.Mesh(this.rope.geometry, this.rope.material); this.group.add(this.lanyard); void g; }
  }
  private lanyard: THREE.Mesh | null = null; private bare = false;
  /** Stretch a rope mesh between two points. */
  private string(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number): void { const d = this.D.copy(b).sub(a), L = d.length() || 0.01; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); m.scale.set(r, L, r); }
  /** Everyone has a job: call the shot, pull the pin, man the winch, mind the ammunition. */
  private act(): void {
    const T = this.t, f = this.fireT < 0 ? -1 : T - this.fireT, rel = this.relT < 0 ? -1 : T - this.relT, ease = (v: number): number => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
    this.crew.children.forEach((g, i) => {
      const role = this.roles[i], home = this.crewHome[i], b = T * 1.3 + i * 2.1, up = this.cheer > 0; let lean = -0.04 + Math.sin(b * 0.6) * 0.02, x = home.x, y = 0, zz = home.z, turn = g.userData.a as number, arms: [number, number] = [0.15 + Math.sin(b) * 0.06, 0.12 - Math.sin(b) * 0.05], out = 0.12, legs = 0.06, walk = 0;
      if (up) { y = Math.abs(Math.sin(T * 7 + i * 1.3)) * 0.32; arms = [2.7 + Math.sin(T * 9 + i) * 0.25, 2.7 - Math.sin(T * 9 + i) * 0.25]; out = 0.35; lean = 0; }
      else if (role === 'call') { const drop = f < 0 ? 0 : ease(f * 7); arms = [2.75 - drop * 1.35 + Math.sin(b) * 0.03, 0.3]; turn += f < 0 ? -0.9 : -0.9 * (1 - ease((f - 0.6) * 2)); }
      else if (role === 'pull') { const h = f < 0 ? 0 : ease(f * 9); arms = [1.25 - h * 0.5, 1.35 - h * 0.5]; lean = 0.02 + h * 0.34 * (1 - ease((f - 0.7) * 1.6)); x -= h * 0.45; legs = 0.18 + h * 0.3; out = -0.1; if (rel > 0.5) { arms = [0.2, 2.1]; lean = -0.02; } }
      else if (role === 'wind') { const away = f < 0 ? 0 : ease(f * 2.6); arms = f < 0 ? [1.3 + Math.sin(T * 1.1) * 0.05, 1.15 + Math.sin(T * 1.1) * 0.05] : [1.3 - away * 0.1 + ease((f - 0.35) * 5) * 1.3, 1.15 + ease((f - 0.35) * 5) * 1.3]; if (rel > 0.9) arms = [0.25, 0.2]; lean = f < 0 ? -0.2 : -0.2 + away * 0.1; x -= away * 1.1; zz += Math.sign(zz) * away * 0.7; walk = away > 0.02 && away < 0.98 ? 1 : 0; legs = f < 0 ? 0.22 : 0.08; }
      else if (role === 'haul') { const back = f < 0 ? 0 : ease(f * 4); arms = [1.35 - back * 0.3, 1.35 - back * 0.3]; lean = f < 0 ? 0.24 : 0.24 - back * 0.34; legs = 0.3; out = -0.08; }
      else if (role === 'load') { arms = f < 0 ? [0.75 + Math.sin(b) * 0.04, 0.75] : [0.3, 2.0 * ease((f - 0.3) * 4) + 0.2]; out = f < 0 ? -0.15 : 0.1; if (f >= 0) turn *= 1 - ease(f * 2); }
      if (this.scare > 0) { const k = ease(this.scare * 2.2 - (i % 3) * 0.25), away = Math.sign(zz || (i % 2 ? 1 : -1)); x -= k * 1.9; zz += away * k * 1.6; turn = turn * (1 - k) + k * Math.PI * 0.9 * (away > 0 ? -1 : 1); walk = k > 0.03 && k < 0.97 ? 1 : 0; const down = ease((this.scare - 0.7) * 3); arms = [arms[0] * (1 - k) + 2.5 * k, arms[1] * (1 - k) + 2.4 * k]; lean = lean * (1 - k) - 0.5 * down; legs = 0.06 + 0.4 * down; y -= 0.16 * down; }
      g.position.set(x, y, zz); g.rotation.set(0, turn, lean); let ai = 0, li = 0; for (const a of g.children) { if (a.name === 'arm') { const s = Math.sign(a.position.z); a.rotation.set(s * -out, 0, arms[ai++]); } else if (a.name === 'leg') { const s = li++ ? 1 : -1; a.rotation.z = s * (walk ? Math.sin(T * 11) * 0.5 : legs) - lean; } }
    });
    if (this.lanyard && !this.bare) { const g = this.crew.children[0], tip = this.tip >= 0 ? this.tip : this.engine.shotNode, slack = f >= 0; this.lanyard.visible = !this.cheer || this.cheer <= 0; if (tip >= 0 && !slack) this.node(tip, this.A); else if (this.drum) this.A.set(this.drum.position.x, 0.06, 0.3); else this.A.set(-2.6, 0.06, 0.3); this.B.set(0.5, 1.12 - (slack ? 0.1 : 0), 0).applyQuaternion(g.quaternion).add(g.position); this.string(this.lanyard, this.A, this.B, 0.016); }
  }
  place(p: Place): void { this.group.position.set(p.x, p.y, p.z); this.group.rotation.y = p.yaw; }
  /** Call before stepping the simulation, so drawing can blend between steps. */
  snapshot(): void { this.prev.set(this.engine.truss.x); }
  snapshotNow(): void { this.prev.set(this.engine.truss.x); } /** No stone in the cup yet. */ unloaded = false;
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
    if (e.fired && this.fireT < 0) this.fireT = this.t; if (!e.fired) this.fireT = this.relT = -1; if (e.released && this.relT < 0) { this.relT = this.t; if (this.tailMesh) this.freeSling(); }
    this.ropes.forEach((mi, i) => { const m = t.members[mi]; if (m.broken) { this.rope.setMatrixAt(i * 2, zero); this.rope.setMatrixAt(i * 2 + 1, zero); return; } const r = m.kind === 'hanger' ? 0.055 : 0.028; this.node(m.a, this.A); this.node(m.b, this.B); const pairs = m.kind === 'hanger' || e.type === 'trebuchet' ? [-1, 1] : [0]; for (let q = 0; q < 2; q++) { if (q >= pairs.length) { this.rope.setMatrixAt(i * 2 + 1, zero); continue; } const o = pairs[q] * (m.kind === 'hanger' ? 0.2 : 0.07), a = this.A.clone(), b = this.B.clone(); a.z += o * (m.kind === 'hanger' ? 1 : 0.5); b.z += o; const d = b.clone().sub(a), L = d.length() || 0.01; this.M.compose(a.add(b).multiplyScalar(0.5), this.Q.setFromUnitVectors(UP, d.divideScalar(L)), this.S.set(r, L, r)); this.rope.setMatrixAt(i * 2 + q, this.M); } }); this.rope.instanceMatrix.needsUpdate = true;
    this.at.fill(0); for (const f of this.fits) { const m = t.members[f.m], im = f.mesh ? this.coil : this.band, n = this.at[f.mesh]++; if (m.broken) { im.setMatrixAt(n, zero); continue; } this.node(f.end ? m.b : m.a, this.A); this.node(f.end ? m.a : m.b, this.B); this.D.copy(this.B).sub(this.A).normalize(); this.A.addScaledVector(this.D, f.off - f.w / 2); this.B.copy(this.A).addScaledVector(this.D, f.w); im.setMatrixAt(n, this.beam(this.A, this.B, m.side * f.k, m.side * f.k)); } this.band.instanceMatrix.needsUpdate = this.coil.instanceMatrix.needsUpdate = true;
    this.nodes.forEach((q, i) => { const s = this.nodeSide[i]; this.node(q, this.A); this.M.makeScale(s, s, s * 1.06); this.M.setPosition(this.A); this.plate.setMatrixAt(i, this.M); }); this.plate.instanceMatrix.needsUpdate = true;
    if (this.weight) { this.node(e.weightNode, this.weight.position); if (this.weightFrom >= 0) { this.node(this.weightFrom, this.A); this.D.copy(this.A).sub(this.weight.position).normalize(); this.weight.quaternion.setFromUnitVectors(UP, this.D); } }
    for (const w of this.wheels) { this.node(w.n, this.A); w.m.position.set(this.A.x, 0.5, this.A.z + Math.sign(this.A.z) * (e.params.timber * 0.5 + 0.14)); }
    if (this.log) { const L = (e as unknown as { log: number[] }).log; this.node(L[0], this.A); this.node(L[1], this.B); this.log.position.copy(this.A).add(this.B).multiplyScalar(0.5).add(this.H.set(0.4, 0, 0)); this.log.quaternion.setFromUnitVectors(X, this.D.copy(this.B).sub(this.A).normalize()); }
    const has = e.shotNode >= 0 && !e.released && e.type !== 'ram' && !this.unloaded; this.ball.visible = has; if (has) { this.node(e.shotNode, this.ball.position); if (e.type === 'mangonel') this.ball.position.y += 0.3; if (e.type === 'ballista') this.ball.rotation.z = e.params.elev * Math.PI / 180; }
    if (this.prong && this.tip >= 0) { const arm = t.members.find(m => m.kind === 'arm' && (m.a === this.tip || m.b === this.tip))!; this.node(this.tip, this.A); this.node(arm.a === this.tip ? arm.b : arm.a, this.B); this.prong.position.copy(this.A); this.prong.quaternion.setFromUnitVectors(X, this.D.copy(this.B).sub(this.A).normalize()); this.prong.position.addScaledVector(this.D, -arm.side * 0.35); }
    if (this.pouch) { if (e.type === 'mangonel') { this.node(this.tip, this.A); const arm = t.members.find(m => m.kind === 'arm' && (m.a === this.tip || m.b === this.tip))!; this.node(arm.a === this.tip ? arm.b : arm.a, this.B); this.D.copy(this.A).sub(this.B).normalize(); this.pouch.position.copy(this.A); this.pouch.quaternion.setFromUnitVectors(this.H.set(-1, 0, 0), this.D); this.H.set(0, 1, 0).applyQuaternion(this.pouch.quaternion); this.pouch.position.addScaledVector(this.H, 0.14 + arm.side * 0.5); if (has) this.ball.position.copy(this.pouch.position).addScaledVector(this.H, 0.14); }
      else if (has) { this.node(this.tip, this.A); this.D.copy(this.A).sub(this.ball.position).normalize(); this.pouch.position.copy(this.ball.position); this.pouch.quaternion.setFromUnitVectors(UP, this.D); } }
    if (this.drum) { const spin = this.drum.getObjectByName('spin')!, tied = !e.fired; this.winch!.visible = tied; if (tied) { this.node(this.tip, this.B); this.A.set(this.drum.position.x, 1.2, 0); this.string(this.winch!, this.A, this.B, 0.03); } else if (this.t - this.fireT < 1.2) spin.rotation.z -= dt * 9 * (1.2 - (this.t - this.fireT)); }
    if (this.scare > 0) this.scare += dt; if (this.tail) this.whip(dt); this.act(); if (this.cheer > 0) this.cheer -= dt;
  }
  /** Once the stone has gone, the empty sling flies on and lashes round behind the arm. */
  private freeSling(): void { const e = this.engine, r = e.released!, n = 9, x = new Float64Array(n * 3), p = new Float64Array(n * 3); this.node(this.tip, this.A); const v = [r.vx, r.vy, r.vz]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = [this.A.x, this.A.y, this.A.z][k], b = [r.x, r.y, r.z][k], f = i / (n - 1); x[i * 3 + k] = a + (b - a) * f; p[i * 3 + k] = x[i * 3 + k] - v[k] * f * 0.8 / 120; } this.tail = { x, p }; this.tailMesh!.visible = true; }
  private whip(dt: number): void {
    const { x, p } = this.tail!, n = 9, L = (this.engine.params.sling ?? 6) / (n - 1), steps = Math.min(8, Math.max(0, Math.round(dt * 120))); this.node(this.tip, this.A);
    for (let q = 0; q < steps; q++) { for (let i = 3; i < x.length; i++) { const v = (x[i] - p[i]) * 0.992; p[i] = x[i]; x[i] += v - (i % 3 === 1 ? 9.81 / 14400 : 0); } for (let it = 0; it < 6; it++) { x[0] = this.A.x; x[1] = this.A.y; x[2] = this.A.z; for (let i = 0; i < n - 1; i++) { const a = i * 3, b = a + 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6, k = (l - L) / l, w = i ? 0.5 : 0; for (const [o, d] of [[0, dx], [1, dy], [2, dz]]) { x[a + o] += d * k * w; x[b + o] -= d * k * (1 - w); } if (x[b + 1] < 0.06) x[b + 1] = 0.06; } } }
    for (let i = 0; i < n - 1; i++) { this.H.set(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]); this.B.set(x[i * 3 + 3], x[i * 3 + 4], x[i * 3 + 5]); const d = this.D.copy(this.B).sub(this.H), l = d.length() || 0.01; this.M.compose(this.H.add(this.B).multiplyScalar(0.5), this.Q.setFromUnitVectors(UP, d.divideScalar(l)), this.S.set(0.032, l * 1.03, 0.032)); this.tailMesh!.setMatrixAt(i, this.M); } this.tailMesh!.setMatrixAt(8, this.M.makeScale(0, 0, 0)); this.tailMesh!.instanceMatrix.needsUpdate = true; this.pouch!.position.set(x[24], x[25], x[26]); this.pouch!.quaternion.setFromUnitVectors(UP, this.D.set(x[21] - x[24], x[22] - x[25], x[23] - x[26]).normalize());
  }
  dispose(): void { this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.wood.dispose(); this.rope.dispose(); this.band.dispose(); this.coil.dispose(); this.plate.dispose(); this.tailMesh?.dispose(); }
}

// Draws every castle block. Edges are bevelled and the stone is patterned in the shader.
import * as THREE from 'three';
import { FACES, MATS, type Block, type Look, type V3 } from '../sim/castle.ts';
import { colorOf, type Region } from './land.ts';
import type { Siege } from '../sim/world.ts';
import { NOISE, NZ } from './stage.ts';

function bevelled(b: Block): THREE.BufferGeometry {
  const thin = b.mat === 'gold' ? 0.32 : b.mat === 'earth' && b.hi[1] <= 0.01 && b.hi[0] - b.lo[0] > 40 ? 0 : 1, v = b.verts.map(p => [(p[0] - b.c[0]) * thin, (p[1] - b.c[1]) * (thin ? 1 : 0), (p[2] - b.c[2]) * thin] as V3), small = Math.min(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]), e = Math.min(0.055, small * 0.12), wood = b.mat === 'timber' || b.mat === 'rotten' || b.mat === 'gold';
  const pos: number[] = [], nor: number[] = [], sub = (a: V3, c: V3): V3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], len = (a: V3): number => Math.hypot(...a), cross = (a: V3, c: V3): V3 => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  // each corner of each face, pulled in along the face; bevel strips join them
  const inn = FACES.map(f => f.map((i, k) => { const p = v[i], n = v[f[(k + 1) % 4]], q = v[f[(k + 3) % 4]], a = sub(n, p), c = sub(q, p), la = len(a) || 1, lc = len(c) || 1, w = wood ? e * 0.5 : e; return [0, 1, 2].map(z => p[z] + a[z] / la * Math.min(w, la * 0.3) + c[z] / lc * Math.min(w, lc * 0.3)) as V3; }));
  const fn = FACES.map(f => { const n = cross(sub(v[f[2]], v[f[0]]), sub(v[f[3]], v[f[1]])), l = len(n) || 1; return n.map(q => q / l) as V3; });
  const tri = (a: V3, c: V3, d: V3, na: V3, nc: V3, nd: V3): void => { const g = cross(sub(c, a), sub(d, a)), o: V3 = [a[0] + c[0] + d[0], a[1] + c[1] + d[1], a[2] + c[2] + d[2]]; if (g[0] * o[0] + g[1] * o[1] + g[2] * o[2] < 0) { pos.push(...a, ...d, ...c); nor.push(...na, ...nd, ...nc); } else { pos.push(...a, ...c, ...d); nor.push(...na, ...nc, ...nd); } };
  inn.forEach((q, i) => { tri(q[0], q[1], q[2], fn[i], fn[i], fn[i]); tri(q[0], q[2], q[3], fn[i], fn[i], fn[i]); });
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const sh = FACES[i].filter(q => FACES[j].includes(q)); if (sh.length !== 2) continue; const [A, B] = sh, a0 = inn[i][FACES[i].indexOf(A)], a1 = inn[i][FACES[i].indexOf(B)], b0 = inn[j][FACES[j].indexOf(A)], b1 = inn[j][FACES[j].indexOf(B)]; tri(a0, a1, b1, fn[i], fn[i], fn[j]); tri(a0, b1, b0, fn[i], fn[j], fn[j]); }
  for (let c = 0; c < 8; c++) { const f = [0, 1, 2, 3, 4, 5].filter(i => FACES[i].includes(c)); if (f.length === 3) tri(...f.map(i => inn[i][FACES[i].indexOf(c)]) as [V3, V3, V3], ...f.map(i => fn[i]) as [V3, V3, V3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const k = pos.length / 3, kind = b.mat === 'earth' ? 2 : b.mat === 'thatch' ? 4 : b.mat === 'shingle' || b.mat === 'slate' || b.mat === 'lead' ? 5 : wood ? 1 : 0, u = new Float32Array(k * 2); const lx = b.hi[0] - b.lo[0], ly = b.hi[1] - b.lo[1], lz = b.hi[2] - b.lo[2], axis = lx >= ly && lx >= lz ? 0 : ly >= lz ? 1 : 2; for (let i = 0; i < k; i++) { u[i * 2] = b.slit === undefined || kind || b.trim ? kind : -1 - (((b.slit / Math.PI) % 1 + 1) % 1); u[i * 2 + 1] = axis + ((b.id * 0.618) % 1) * 0.9; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return b.trim ? dressed(g, b) : g;
}

const LOOKS: Look[] = ['iron', 'glow', 'cloth', 'dark', 'leaf', 'pale', 'gilt', 'wood', 'same'];
/** Adds a block's fittings to its own mesh, so they move, fall and vanish with it at no extra drawing cost. */
function dressed(g: THREE.BufferGeometry, b: Block): THREE.BufferGeometry {
  const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array), U = Array.from(g.attributes.uv.array), id = ((b.id * 0.618) % 1) * 0.9;
  for (const t of b.trim!) {
    const [sx, sy, sz] = t.s; let q: THREE.BufferGeometry;
    if (t.shape === 'box') q = new THREE.BoxGeometry(sx, sy, sz); else if (t.shape === 'cyl') { q = new THREE.CylinderGeometry(0.5, 0.5, 1, 10); if (sz > sy * 2) { q.rotateX(Math.PI / 2); } q.scale(sx, sy, sz); } else if (t.shape === 'ball') { q = new THREE.SphereGeometry(0.5, 10, 7); q.scale(sx, sy, sz); }
    else if (t.shape === 'cone') { q = new THREE.CylinderGeometry(0.03, 0.5, 1, t.look === 'wood' ? 5 : 10); if (sy < 0) q.rotateX(Math.PI); q.scale(sx, Math.abs(sy), sz); }
    else { const w = Math.max(sx, sz) / 2, h = sy / 2, o = new THREE.Shape(); o.moveTo(-w, -h); o.lineTo(w, -h); o.lineTo(w, h * 0.35); o.quadraticCurveTo(w * 0.95, h * 0.75, 0, h); o.quadraticCurveTo(-w * 0.95, h * 0.75, -w, h * 0.35); q = new THREE.ExtrudeGeometry(o, { depth: 0.05, bevelEnabled: false, curveSegments: 4 }); q.translate(0, 0, -0.025); if (sx < sz) q.rotateY(Math.PI / 2); }
    if (t.yaw) q.rotateY(t.yaw); q.translate(t.p[0] - b.c[0], t.p[1] - b.c[1], t.p[2] - b.c[2]); const f = q.index ? q.toNonIndexed() : q, k = 10 + LOOKS.indexOf(t.look), n = f.attributes.position.count; P.push(...f.attributes.position.array); N.push(...f.attributes.normal.array); for (let i = 0; i < n; i++) U.push(k, id); q.dispose(); f.dispose();
    if (t.shape === 'pane') { // a stone surround and glazing bar
      const w = Math.max(sx, sz), along = sx < sz, bar = (dy: number, h: number, dw: number, wide: number): void => { const o = new THREE.BoxGeometry(along ? 0.16 : wide, h, along ? wide : 0.16).toNonIndexed(); o.translate(t.p[0] - b.c[0] + (along ? 0 : dw), t.p[1] - b.c[1] + dy, t.p[2] - b.c[2] + (along ? dw : 0)); P.push(...o.attributes.position.array); N.push(...o.attributes.normal.array); for (let i = 0; i < 36; i++) U.push(18, id); o.dispose(); }; bar(-sy / 2 - 0.05, 0.12, 0, w + 0.26); bar(-sy * 0.16, sy * 0.72, -w / 2 - 0.05, 0.1); bar(-sy * 0.16, sy * 0.72, w / 2 + 0.05, 0.1); bar(-0.02, sy * 0.9, 0, 0.05); }
  }
  g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}

/** Bedrock is a plain box in the sums; on screen it gets a rough, spreading face. */
function rock(b: Block): THREE.BufferGeometry {
  const sx = b.hi[0] - b.lo[0], sy = b.hi[1] - b.lo[1], sz = b.hi[2] - b.lo[2], n = (v: number): number => Math.max(2, Math.min(26, Math.round(v / 1.05))), i = new THREE.BoxGeometry(sx, sy, sz, n(sx), n(sy), n(sz)), p = i.attributes.position; const w = (x: number, y: number, z: number): number => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = (sy / 2 - y) / sy, ex = Math.abs(Math.abs(x) - sx / 2) < 0.01, ez = Math.abs(Math.abs(z) - sz / 2) < 0.01; if (!ex && !ez) continue; const X = x + b.c[0], Y = y + b.c[1], Z = z + b.c[2], r = w(Math.round(X * 10), Math.round(Y * 10), Math.round(Z * 10)), col = Math.abs(Math.sin((ex ? Z : X) * 0.83 + Math.sin((ex ? Z : X) * 0.31) * 2)), push = t < 0.02 ? 0.1 + r * 0.5 : 0.2 + r * 0.8 + t * 1.1 + col * 0.8; if (ex) p.setX(k, x + Math.sign(x) * push * (ez ? 0.35 : 1)); if (ez) p.setZ(k, z + Math.sign(z) * push * (ex ? 0.35 : 1)); if (t > 0.02 && t < 0.98) p.setY(k, y + (r - 0.5) * 0.7); }
  const g = i.toNonIndexed(); g.computeVertexNormals(); const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, 2, ((b.id * 0.618) % 1) * 0.9); return g;
}

export class Masonry {
  mesh: THREE.BatchedMesh; private ids: number[] = []; private base: THREE.Color[] = []; private flags: { mesh: THREE.Mesh; id: number }[] = []; group = new THREE.Group(); stressView = false; private lastStress = -1; moving = true; private t = 0;
  private siege: Siege; private hot = { value: 0 };
  constructor(siege: Siege, region: Region, lit: number) {
    const snow = region.snow > 0;
    this.siege = siege;
    const bl = siege.castle.blocks, geos = bl.map(b => b.mat === 'earth' && !(b.hi[1] <= 0.01 && b.hi[0] - b.lo[0] > 40) ? rock(b) : bevelled(b)), vc = geos.reduce((s, g) => s + g.attributes.position.count, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
    mat.onBeforeCompile = q => { q.uniforms.nz = NZ; q.uniforms.hot = this.hot;
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;varying vec3 nn;varying vec2 kd;varying float up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlp=position;nn=normal;kd=uv;up=normal.y;').replace('#include <uv_vertex>', '');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;varying vec3 nn;varying vec2 kd;varying float up;uniform float hot;' + NOISE + `
float relief(vec3 p){float s=fract(kd.y)*37.,o;if(kd.x>.5&&kd.x<1.5){float ax=floor(kd.y);vec3 q=ax<.5?p.xyz:ax<1.5?p.yxz:p.zyx;o=fbm(vec3(q.x*.9,q.y*11.,q.z*11.)+s)*.5;}else if(kd.x>3.5&&kd.x<4.5){o=.25+.6*vn(vec3(p.x*13.,p.y*2.2,p.z*13.)+s)-.35*smoothstep(.75,1.,fract(p.y*1.5));}else if(kd.x>4.5&&kd.x<5.5){float v=p.y*3.1,r=floor(v);float a=abs(nn.x)>abs(nn.z)?p.z:p.x;float c=a*2.7+r*.5;o=.35+.4*h31(vec3(floor(c),r,s))-.5*smoothstep(.72,1.,fract(-v))-.3*smoothstep(.42,.5,abs(fract(c)-.5));}else{o=fbm(p*3.1+s)*.7+vn(p*13.+s)*.3;@@}return o;}`.replace('@@', ['', 'if(kd.x<.5){float v=p.y*4.2,r=floor(v),a=abs(nn.x)>abs(nn.z)?p.z:p.x,c=a*2.+r*.5;o=o*.45+.34-.42*max(smoothstep(.40,.48,abs(fract(v)-.5)),smoothstep(.44,.49,abs(fract(c)-.5)))+.16*h31(vec3(floor(c),r,s));}', 'if(kd.x<.5)o=o*.6+.42*vn(vec3(p.x*.4,p.y*7.+s,p.z*.4));', 'if(kd.x<.5)o=o*.8+.1-.45*smoothstep(.62,.8,vn(p*9.+s));'][region.grain]))
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 glow=vec3(0.);float sd=fract(kd.y)*37.,r0=relief(lp);if(kd.x<.5||kd.x>17.5){float big=fbm(lp*1.1+sd);diffuseColor.rgb*=.66+.62*r0;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.74,.62),smoothstep(.5,.75,big)*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*1.15,smoothstep(.6,.3,big)*.35);}else if(kd.x<1.5){diffuseColor.rgb*=.5+1.*r0*1.5;}else if(kd.x>9.5){if(hot<.5){float k=floor(kd.x-9.5);if(k<.5)diffuseColor.rgb=vec3(.045,.043,.05)*(.7+.6*r0);else if(k<1.5){diffuseColor.rgb=vec3(.9,.5,.2)*.3;glow=vec3(1.,.27,.03)*(.36+.2*LIT)*(.7+.6*vn(lp*5.));}else if(k<2.5)diffuseColor.rgb=vec3(.40,.016,.028)*(.75+.5*vn(lp*vec3(9.,.6,9.)));else if(k<3.5)diffuseColor.rgb=vec3(.02,.017,.02);else if(k<4.5)diffuseColor.rgb=vec3(.08,.13,.03);else if(k<5.5)diffuseColor.rgb=vec3(.55,.5,.42)*(.7+.5*r0);else if(k<6.5)diffuseColor.rgb=vec3(.62,.34,.09)*(.8+.4*r0);else diffuseColor.rgb=vec3(.23,.15,.085)*(.45+1.1*r0);}}else if(kd.x>3.5){diffuseColor.rgb*=.45+1.05*r0;}else{float n=fbm(lp*.35+sd);diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.27,.31,.16),smoothstep(.42,.6,n)*step(.7,up));diffuseColor.rgb*=.7+.6*r0;}
if(kd.x<-.5){float an=(-kd.x-1.)*3.14159265;vec2 d=vec2(cos(an),sin(an));if(abs(dot(nn.xz,d))>.75){float x=abs(dot(lp.xz,vec2(-d.y,d.x))),y=abs(lp.y),w=fwidth(x)+.004,h=fwidth(lp.y)+.004;float slot=(1.-smoothstep(.055-w,.055+w,x))*(1.-smoothstep(.4-h,.4+h,y)),bar=(1.-smoothstep(.15-w,.15+w,x))*(1.-smoothstep(.045-h,.045+h,abs(lp.y-.06)));float rim=(1.-smoothstep(.1,.24,x))*(1.-smoothstep(.36,.5,y));diffuseColor.rgb*=1.-.38*rim;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.01,.012),max(slot,bar));glow=vec3(1.,.34,.05)*max(slot,bar)*max(0.,LIT-.75)*.8;}}
${snow ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,.96),smoothstep(.42,.8,up+(r0-.5)*.25)*.94*step(kd.x,9.5)*(1.-hot));' : ''}`.replaceAll('LIT', lit.toFixed(2)))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=kd.x>9.5&&kd.x<10.5||kd.x>15.5&&kd.x<16.5?.42:roughness;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kd.x>9.5&&kd.x<10.5||kd.x>15.5&&kd.x<16.5?.8:0.;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow*(1.-hot);')
        .replace('#include <normal_fragment_maps>', `vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float fw=length(fwidth(lp)),fd=1./(1.+fw*fw*900.),hx=dFdx(r0)*fd,hy=dFdy(r0)*fd;vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float dt=dot(dpx,r1);vec3 gr=sign(dt)*(hx*r1+hy*r2);normal=normalize(abs(dt)*normal-gr*(kd.x>.5&&kd.x<1.5?.05:.085));`);
    };
    this.mesh = new THREE.BatchedMesh(bl.length, vc, 0, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.sortObjects = false; this.mesh.perObjectFrustumCulled = false; this.group.add(this.mesh);
    bl.forEach((b, i) => { const g = this.mesh.addGeometry(geos[i]), n = this.mesh.addInstance(g); this.ids.push(n); const c = new THREE.Color(b.mat === 'gold' ? 0xd8b890 : colorOf(region, b.mat, MATS[b.mat].color)), k = ((b.id * 7919) % 101) / 101; c.multiplyScalar(0.86 + k * 0.26); c.offsetHSL((k - 0.5) * 0.012, (k - 0.5) * 0.03, 0); this.base.push(c); this.mesh.setColorAt(n, c); if (b.mat === 'gold') this.flag(b); geos[i].dispose(); });
    this.sync(true);
  }
  private flag(b: Block): void {
    const g = new THREE.PlaneGeometry(2.6, 1.5, 14, 6); g.translate(1.45, 0, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb01c2a, side: THREE.DoubleSide, roughness: 0.75, emissive: 0x3a0509 })); m.castShadow = true;
    const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), m.material); trim.visible = false; this.group.add(m); this.flags.push({ mesh: m, id: b.id });
  }
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1); private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  sync(all = false, alpha = 1): void {
    const s = this.siege; for (let i = 0; i < this.ids.length; i++) {
      const o = s.owner[i]; if (!all && o === -1 && this.was[i] === -1) continue; if (!all && o === -2) { if (this.was[i] !== -2) { this.mesh.setMatrixAt(this.ids[i], this.zero); this.was[i] = -2; } continue; }
      const p = s.poseAt(i, alpha); if (!p) { this.mesh.setMatrixAt(this.ids[i], this.zero); this.was[i] = -2; continue; } this.mesh.setMatrixAt(this.ids[i], this.M.compose(this.P.set(...p.p), this.Q.set(...p.q), this.one)); this.was[i] = o;
    }
  }
  private was: number[] = [];
  update(dt: number, alpha: number): void {
    this.sync(false, alpha); this.t += dt;
    for (const f of this.flags) { const p = this.siege.poseAt(f.id, alpha); f.mesh.visible = !!p; if (!p) continue; this.Q.set(...p.q); this.P.set(0, 0.55, 0).applyQuaternion(this.Q); f.mesh.position.set(p.p[0] + this.P.x, p.p[1] + this.P.y, p.p[2] + this.P.z); f.mesh.quaternion.copy(this.Q); f.mesh.rotateY(0.7); const a = f.mesh.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const x = a.getX(i) - 0.15; a.setZ(i, Math.sin(x * 2.6 - this.t * 6) * 0.11 * x); } a.needsUpdate = true; f.mesh.geometry.computeVertexNormals(); }
    if (this.stressView && this.t - this.lastStress > 0.12) { this.lastStress = this.t; this.paint(); }
  }
  setStress(on: boolean): void { this.stressView = on; this.hot.value = on ? 1 : 0; if (on) this.paint(); else this.base.forEach((c, i) => this.mesh.setColorAt(this.ids[i], c)); }
  private paint(): void {
    const s = this.siege, st = s.stress, w = new Float32Array(this.ids.length), c = new THREE.Color(); for (let i = 0; i < st.m; i++) if (st.alive[i] && s.standing(i)) { const r = st.ratio[i] + (1 - Math.max(0, Math.min(1, st.hp[i]))) * 0.35; if (r > w[st.A[i]]) w[st.A[i]] = r; if (r > w[st.B[i]]) w[st.B[i]] = r; }
    for (let i = 0; i < w.length; i++) { const b = s.castle.blocks[i]; if (b.fixed) continue; if (s.owner[i] !== -1) c.set(0x3c4048); else heat(Math.min(1, w[i]), c); this.mesh.setColorAt(this.ids[i], c); }
  }
  dispose(): void { this.mesh.dispose(); for (const f of this.flags) f.mesh.geometry.dispose(); }
}
/** Calm blue-green, through amber, to red at breaking point. */
export function heat(v: number, c = new THREE.Color()): THREE.Color { const s: [number, number, number, number][] = [[0, 0.10, 0.28, 0.34], [0.35, 0.22, 0.52, 0.38], [0.65, 0.92, 0.66, 0.18], [1, 0.86, 0.10, 0.08]]; for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const a = s[i - 1], b = s[i], k = (v - a[0]) / (b[0] - a[0]); return c.setRGB(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k); } return c.setRGB(0.86, 0.1, 0.08); }

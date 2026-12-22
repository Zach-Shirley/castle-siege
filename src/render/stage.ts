// Sky, light, ground, water and trees for one battlefield.
import * as THREE from 'three';
import type { Level } from '../sim/levels.ts';
import { LANDS, MOODS, type Mood, type Region } from './land.ts';
import { plant } from './plants.ts';

/** Smooth random values kept in a small repeating 3D texture: looking them up is far cheaper than working them out at every pixel. */
const noise3 = ((): THREE.Data3DTexture => {
  // 24 random cells across, four samples to a cell, with a second finer layer already added in: one lookup does the work of two
  const N = 96, half = 48, fr = (v: number): number => v - Math.floor(v), at = (n: number): Float32Array => { const o = new Float32Array(n ** 3); for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = fr(x * 0.3183099 + 0.1) * 17, b = fr(y * 0.3183099 + 0.17) * 17, c = fr(z * 0.3183099 + 0.13) * 17; o[i++] = fr(a * b * c * (a + b + c)); } return o; };
  const A = at(24), B = at(half), D = new Uint16Array(N ** 3 * 2), S = [0, 0.15625, 0.5, 0.84375]; let i = 0;
  const pick = (T: Float32Array, n: number, x: number, y: number, z: number, u: number, v: number, w: number): number => { const X = (x + 1) % n, Y = ((y + 1) % n) * n, Z = ((z + 1) % n) * n * n; y *= n; z *= n * n; const a = T[x + y + z] + (T[X + y + z] - T[x + y + z]) * u, b = T[x + Y + z] + (T[X + Y + z] - T[x + Y + z]) * u, c = T[x + y + Z] + (T[X + y + Z] - T[x + y + Z]) * u, d = T[x + Y + Z] + (T[X + Y + Z] - T[x + Y + Z]) * u, e = a + (b - a) * v; return e + (c + (d - c) * v - e) * w; };
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = pick(A, 24, x >> 2, y >> 2, z >> 2, S[x & 3], S[y & 3], S[z & 3]), b = pick(B, half, ((x >> 1) + 7) % half, ((y >> 1) + 7) % half, ((z >> 1) + 7) % half, (x & 1) / 2, (y & 1) / 2, (z & 1) / 2); D[i++] = THREE.DataUtils.toHalfFloat(a); D[i++] = THREE.DataUtils.toHalfFloat(a * 0.5 + b * 0.25); }
  const t = new THREE.Data3DTexture(D, N, N, N); Object.assign(t, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); return t;
})();
/** Give this to every material whose shader includes NOISE. */
export const NZ = { value: noise3 };
export const NOISE = /* glsl */`
uniform highp sampler3D nz;
float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){return texture(nz,(x+.125)/24.).r;}
float fb2(vec3 p){return texture(nz,(p+.125)/24.).g*1.25;}
float fbm(vec3 p){return texture(nz,(p+.125)/24.).g+.25*texture(nz,(p*4.06+3.625)/24.).g;}`;

let seed = 1; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const WORLD = '#include <common>\nvarying vec3 wp;varying vec3 wn;', WORLDV = '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;wn=normalize(mat3(modelMatrix)*normal);';
export class Stage {
  scene = new THREE.Scene(); sun = new THREE.DirectionalLight(); mood: Mood; region: Region; group = new THREE.Group(); private time = { value: 0 }; exposure: number; private act: (dt: number, eye: THREE.Vector3) => void; private eye = { value: new THREE.Vector3() }; private env: THREE.WebGLRenderTarget;
  constructor(level: Level, low: boolean, gl: THREE.WebGLRenderer) {
    const m = this.mood = MOODS[level.sky], L = this.region = LANDS[level.region], s = this.scene; seed = 1; for (const ch of level.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; this.exposure = m.exposure;
    s.fog = new THREE.FogExp2(m.fog, m.fogD); s.add(this.group);
    const el = m.el * Math.PI / 180, az = m.az * Math.PI / 180, dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); dir.z = Math.abs(dir.z) + 0.25; dir.normalize();
    this.sun.color.set(m.sun); this.sun.intensity = m.sunI; this.sun.position.copy(dir).multiplyScalar(140); this.sun.castShadow = true;
    const c = this.sun.shadow; c.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); const R = 44; Object.assign(c.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 300 }); c.bias = -0.0004; c.normalBias = 0.06; c.radius = 3; s.add(this.sun, this.sun.target);
    const path = new THREE.Color(L.path), under = new THREE.Color(L.grass[0]).lerp(path, 0.6); s.add(new THREE.HemisphereLight(m.amb, under, m.ambI * 1.35));
    // sky dome with drifting cloud; the same dome lights metal and wet ground
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { nz: NZ, t: this.time, top: { value: new THREE.Color(m.top) }, low: { value: new THREE.Color(m.low) }, under: { value: under }, sun: { value: dir }, sc: { value: new THREE.Color(m.sun) }, cl: { value: m.cloud } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: NOISE + `varying vec3 d;uniform vec3 top,low,under,sun,sc;uniform float t,cl;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.62,h),.62));float s=max(dot(n,sun),0.);c+=sc*(pow(s,350.)*1.6+pow(s,14.)*.28+pow(s,3.)*.10);
        vec2 q=n.xz/(h+.14);float f=fbm(vec3(q*1.15+vec2(t*.006,0.),t*.004)),g=fbm(vec3(q*2.6+9.,t*.006));float a=smoothstep(1.02-cl*.62,1.12-cl*.3,f+g*.38)*smoothstep(.02,.2,h);vec3 lit=mix(low*.72+top*.12,mix(vec3(1.),sc,.35),smoothstep(.35,.95,g+.25*s));lit*=mix(1.,.62,smoothstep(.7,.95,cl));c=mix(c,lit,a*.82);c=mix(c,under,smoothstep(-.02,-.25,n.y));gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }), dome = new THREE.SphereGeometry(900, 32, 20), sky = new THREE.Mesh(dome, skyMat); sky.frustumCulled = false;
    const box = new THREE.Scene(); box.add(sky); const pm = new THREE.PMREMGenerator(gl); this.env = pm.fromScene(box, 0.02, 1, 2000, { size: 64 }); pm.dispose(); s.environment = this.env.texture; s.environmentIntensity = 0.5 * Math.min(1, m.ambI); s.add(sky);
    // ground: finer near the field, coarse at the horizon
    const N = low ? 130 : 190, g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position, far = (v: number): number => Math.sign(v) * (Math.abs(v) * 300 + Math.abs(v) ** 3 * 500); for (let i = 0; i < p.count; i++) { const x = far(p.getX(i)), z = far(p.getZ(i)); p.setXYZ(i, x, L.hill(x, z) - 0.02, z); } g.computeVertexNormals();
    const w = level.water, gm = new THREE.MeshStandardMaterial({ roughness: 0.97 }), a = new THREE.Color(L.grass[0]), b = new THREE.Color(L.grass[1]);
    gm.onBeforeCompile = q => { Object.assign(q.uniforms, { nz: NZ, ga: { value: a }, gb: { value: b }, pc: { value: path }, t: this.time }); q.vertexShader = q.vertexShader.replace('#include <common>', WORLD).replace('#include <begin_vertex>', WORLDV);
      q.fragmentShader = q.fragmentShader.replace('#include <common>', WORLD + 'uniform vec3 ga,gb,pc;uniform float t;' + NOISE).replace('#include <color_fragment>', `float n1=fbm(wp*vec3(.05,.02,.05)),n2=fbm(wp*vec3(.55,.3,.55)+3.),n3=vn(wp*vec3(5.,1.,5.)),wet=0.;vec3 gc,hot=vec3(0.);float dirt=smoothstep(5.4+n2*3.,1.6,abs(wp.z+sin(wp.x*.05)*1.6))*smoothstep(-6.,-16.,wp.x)*smoothstep(-215.,-190.,wp.x)*.85;dirt=max(dirt,smoothstep(.62,.74,n2)*.3);float yard=smoothstep(27.,17.,max(abs(wp.x),abs(wp.z))+n2*6.);dirt=max(dirt,yard*.72);
        ${L.ground}
        gc=mix(gc,pc*(.62+.75*n2)*(.85+.3*n3),dirt);diffuseColor.rgb=gc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.07,wet);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=hot;')
        .replace('#include <normal_fragment_maps>', `float fw=length(fwidth(wp)),fd=1./(1.+fw*fw*60.);vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float hh=(n2*.5+n3*.1)*(1.-wet),hx=dFdx(hh)*fd,hy=dFdy(hh)*fd;vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float dt=dot(dpx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*.55);`); };
    const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; ground.frustumCulled = false; ground.position.y = w ? -1.5 : 0; s.add(ground);
    if (w) { const wm = new THREE.MeshStandardMaterial({ color: 0x1e3234, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.93 }); wm.onBeforeCompile = q => { q.uniforms.t = this.time; q.uniforms.nz = NZ; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float t;' + NOISE).replace('#include <normal_fragment_maps>', 'vec2 e=vec2(.12,0.);vec3 q=vec3(wp.xz*.9,t*.5);float a0=fb2(q),ax=fb2(q+e.xyy),ay=fb2(q+e.yxy);normal=normalize(normal+(viewMatrix*vec4((a0-ax)*1.1,0.,(a0-ay)*1.1,0.)).xyz);'); };
      const wa = new THREE.Mesh(new THREE.PlaneGeometry(w[2] - w[0], 700), wm); wa.rotation.x = -Math.PI / 2; wa.position.set((w[0] + w[2]) / 2, -0.35, 0); wa.receiveShadow = true; s.add(wa);
      for (const side of [-1, 1]) { const x0 = side < 0 ? w[0] : w[2], bg = new THREE.PlaneGeometry(500, 700, 60, 80); bg.rotateX(-Math.PI / 2); const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const X = bp.getX(i) + x0 + side * 250; bp.setX(i, X); const lip = Math.abs(X - x0) < 0.1; bp.setY(i, lip ? -1.4 : L.hill(X, bp.getZ(i))); } bg.computeVertexNormals(); const bk = new THREE.Mesh(bg, gm); bk.receiveShadow = true; bk.frustumCulled = false; s.add(bk); } }
    this.act = plant(level.region, m, this.group, rnd, !!w, low, this.time, level.engines.length === 1 && level.engines[0] === 'ram'); if (m.fall) this.weather(m, low); if (level.region === 'mere') this.mist(m);
  }
  /** Rain, snow, ash or drifting chaff, moved entirely on the graphics card in a box that follows the camera. */
  private weather(m: Mood, low: boolean): void {
    const k = m.fall!, n = Math.round({ rain: 2400, snow: m.heavy ? 5200 : 1900, ash: m.heavy ? 2200 : 1100, chaff: m.heavy ? 1500 : 260 }[k] * (low ? 0.45 : 1)), rain = k === 'rain', u = { t: this.time, eye: this.eye, h: { value: 900 } }, v = { rain: 'vec3(3.,-30.,1.)', snow: m.heavy ? 'vec3(9.,-3.4,2.)' : 'vec3(.8,-1.7,.3)', ash: m.heavy ? 'vec3(4.,-1.6,1.)' : 'vec3(1.1,-.9,.4)', chaff: m.heavy ? 'vec3(8.,-.1,1.)' : 'vec3(1.2,.05,.3)' }[k], c = { rain: 'vec4(.75,.85,.88,.28)', snow: 'vec4(1.,1.,1.,.85)', ash: 'vec4(.10,.09,.10,.75)', chaff: m.heavy ? 'vec4(.75,.55,.35,.35)' : 'vec4(1.,.88,.55,.6)' }[k];
    const pos = new Float32Array(n * 3 * (rain ? 2 : 1)), id = new Float32Array(n * (rain ? 2 : 1)); for (let i = 0; i < n; i++) { const p = [rnd() * 90, rnd() * 46, rnd() * 90]; if (rain) { pos.set([...p, ...p], i * 6); id[i * 2] = i; id[i * 2 + 1] = i + 0.5; } else { pos.set(p, i * 3); id[i] = i; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.BufferAttribute(id, 1));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float k;uniform float t,h;uniform vec3 eye;varying vec4 c;void main(){float r=fract(k*.6180339),ember=${k === 'ash' ? 'step(.86,r)' : '0.'};vec3 v=${v}*(.7+.6*fract(k*.3177));v.y=mix(v.y,1.6,ember);vec3 p=position+v*t+vec3(sin(t*.9+k),0.,cos(t*.7+k*1.3))*${rain ? '0.' : '.7'};vec3 b=vec3(90.,46.,90.);p=mod(p-eye+b*.5,b)-b*.5+eye;${rain ? 'if(fract(k)>.25)p-=v*.022;' : ''}float d=distance(p,eye);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(${k === 'snow' ? '.13' : k === 'ash' ? '.12' : '.075'}*(.6+r)*h/-q.z,14.);c=mix(${c},vec4(2.4,.75,.12,1.),ember);c.a*=smoothstep(.0,3.,d)*smoothstep(45.,30.,d)*smoothstep(-.4,.1,p.y);}`,
      fragmentShader: `varying vec4 c;void main(){${rain ? 'float o=1.;' : 'float o=smoothstep(1.,.35,length(gl_PointCoord*2.-1.));'}gl_FragColor=vec4(c.rgb,c.a*o);\n#include <colorspace_fragment>\n}` });
    const o = rain ? new THREE.LineSegments(g, mat) : new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = 5; this.scene.add(o);
  }
  /** Sheets of mist lying on the water. */
  private mist(m: Mood): void { const c = new THREE.Color(m.fog).lerp(new THREE.Color(m.low), 0.35); for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { nz: NZ, t: this.time, c: { value: c } }, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: NOISE + `varying vec3 p;uniform vec3 c;uniform float t;void main(){float d=distance(p,cameraPosition),f=fbm(vec3(p.xz*.03+vec2(t*.02,${i}.*7.),t*.03));float g=abs(p.y-cameraPosition.y)/d;gl_FragColor=vec4(c,smoothstep(.4,.72,f)*.4*smoothstep(6.,26.,d)*smoothstep(205.,90.,length(p.xz))*smoothstep(.0,.08,g));\n#include <colorspace_fragment>\n}` })); q.rotation.x = -Math.PI / 2; q.position.y = 0.55 + i * 1.1; q.renderOrder = 4; this.scene.add(q); } }
  update(dt: number, cam: THREE.Vector3): void { this.time.value += dt; this.eye.value.copy(cam); this.act(dt, cam); }
  dispose(): void { this.env.dispose(); this.scene.environment = null; this.scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const q = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(q)) q.forEach(z => z.dispose()); else q?.dispose?.(); }); this.sun.shadow.map?.dispose(); }
}

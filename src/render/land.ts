// What makes each region look like itself: the shape of the land, its ground, its stone and its light.
import * as THREE from 'three';
import type { MatId } from '../sim/castle.ts';
import type { RegionId, SkyId } from '../sim/levels.ts';

export interface Mood { top: number; low: number; sun: number; sunI: number; az: number; el: number; amb: number; ambI: number; fog: number; fogD: number; cloud: number; exposure: number; fall?: 'rain' | 'snow' | 'ash' | 'chaff'; heavy?: boolean; lit?: number }
export const MOODS: Record<SkyId, Mood> = {
  'barley-dawn': { top: 0x4f74a6, low: 0xffcf9a, sun: 0xffcb8c, sunI: 4.0, az: 212, el: 19, amb: 0xa8bada, ambI: 0.8, fog: 0xe3bf98, fogD: 0.0017, cloud: 0.42, exposure: 1.08, fall: 'chaff', lit: 0.7 },
  'barley-gold': { top: 0x3f66a0, low: 0xffc56b, sun: 0xffb355, sunI: 4.4, az: 198, el: 22, amb: 0xa0aecb, ambI: 0.75, fog: 0xe8b878, fogD: 0.0017, cloud: 0.4, exposure: 1.0, fall: 'chaff', lit: 0.5 },
  'barley-noon': { top: 0x2c6cb8, low: 0xc6def0, sun: 0xfff0cf, sunI: 3.9, az: 232, el: 46, amb: 0xb6cdec, ambI: 0.85, fog: 0xc3d6e0, fogD: 0.0013, cloud: 0.58, exposure: 0.9, fall: 'chaff', lit: 0.2 },
  'fells-snow': { top: 0x5f7ea6, low: 0xdfe6ee, sun: 0xffe6c8, sunI: 3.0, az: 218, el: 24, amb: 0xb4c6e2, ambI: 0.85, fog: 0xcdd8e4, fogD: 0.0019, cloud: 0.66, exposure: 0.84, fall: 'snow', lit: 0.8 },
  'fells-storm': { top: 0x2f3d52, low: 0x8595a8, sun: 0xc9d6ea, sunI: 1.9, az: 225, el: 34, amb: 0x8ea3c4, ambI: 1.05, fog: 0x74859b, fogD: 0.0038, cloud: 0.95, exposure: 1.0, fall: 'snow', heavy: true, lit: 1.2 },
  'fells-clear': { top: 0x2d5597, low: 0xf6bfa8, sun: 0xffb68c, sunI: 4.0, az: 206, el: 17, amb: 0x9db4e2, ambI: 0.85, fog: 0xc9b6c4, fogD: 0.0013, cloud: 0.34, exposure: 0.92, lit: 0.8 },
  'mere-mist': { top: 0x7e9a9c, low: 0xeee0b8, sun: 0xffe2a4, sunI: 3.1, az: 205, el: 18, amb: 0xa9bfb8, ambI: 0.95, fog: 0xcfd0b4, fogD: 0.0045, cloud: 0.5, exposure: 1.0, lit: 0.9 },
  'mere-dusk': { top: 0x2b3560, low: 0xd98fa0, sun: 0xff9f86, sunI: 3.0, az: 204, el: 14, amb: 0x8f95d0, ambI: 1.0, fog: 0x8a7596, fogD: 0.0031, cloud: 0.55, exposure: 1.16, lit: 1.6 },
  'mere-rain': { top: 0x2f4046, low: 0x86999a, sun: 0xcfe0d8, sunI: 1.9, az: 225, el: 36, amb: 0x8ca9a6, ambI: 1.1, fog: 0x748886, fogD: 0.0046, cloud: 0.95, exposure: 1.06, fall: 'rain', lit: 1.8 },
  'cut-noon': { top: 0x1f62b4, low: 0xd8dccb, sun: 0xffecc8, sunI: 4.3, az: 230, el: 44, amb: 0xc2b9b4, ambI: 0.75, fog: 0xdcb99a, fogD: 0.0013, cloud: 0.2, exposure: 0.86, lit: 0.3 },
  'cut-gold': { top: 0x3a5f9c, low: 0xffb873, sun: 0xffa94e, sunI: 4.6, az: 200, el: 20, amb: 0xa89ab4, ambI: 0.8, fog: 0xe39c68, fogD: 0.0016, cloud: 0.36, exposure: 0.95, lit: 0.9 },
  'cut-dust': { top: 0xa58a6c, low: 0xefc38c, sun: 0xffdca4, sunI: 3.2, az: 222, el: 33, amb: 0xc8ab8c, ambI: 1.0, fog: 0xd6a274, fogD: 0.0043, cloud: 0.5, exposure: 0.9, fall: 'chaff', heavy: true, lit: 0.8 },
  'cut-dusk': { top: 0x2a2f66, low: 0xf0785a, sun: 0xff8e5e, sunI: 3.8, az: 202, el: 13, amb: 0x8f8ac6, ambI: 0.95, fog: 0xa4606a, fogD: 0.0018, cloud: 0.5, exposure: 1.1, lit: 1.4 },
  'cinder-day': { top: 0x4a4650, low: 0xd0846a, sun: 0xffc09a, sunI: 3.3, az: 214, el: 26, amb: 0xa79aa6, ambI: 0.95, fog: 0x8a6a66, fogD: 0.0024, cloud: 0.8, exposure: 1.12, fall: 'ash', lit: 1.6 },
  'cinder-storm': { top: 0x26262e, low: 0x7c5f62, sun: 0xe6d2d6, sunI: 2.3, az: 226, el: 34, amb: 0x9a98aa, ambI: 1.05, fog: 0x5c5058, fogD: 0.0034, cloud: 0.95, exposure: 1.2, fall: 'ash', heavy: true, lit: 2 },
  'cinder-night': { top: 0x141a34, low: 0x7a3a3c, sun: 0xa8bcf0, sunI: 2.5, az: 220, el: 30, amb: 0x6f7cb4, ambI: 1.05, fog: 0x3c2c3c, fogD: 0.0024, cloud: 0.5, exposure: 1.3, fall: 'ash', lit: 3 },
  'cinder-red': { top: 0x2c1a2a, low: 0xf0603a, sun: 0xff8a58, sunI: 4.1, az: 203, el: 15, amb: 0x9a7f9e, ambI: 0.95, fog: 0x7c3f3a, fogD: 0.0021, cloud: 0.72, exposure: 1.14, fall: 'ash', lit: 2.2 },
};

export interface Region { stone: Partial<Record<MatId, number>>; /** Pattern worked into the stone: 0 dressed, 1 brick, 2 banded, 3 pitted. */ grain: number; snow: number; path: number; grass: [number, number]; hill: (x: number, z: number) => number; ground: string }

const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, z: number): number => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, z: number): number => { const i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, k) * (1 - a) + hash(i + 1, k) * a) * (1 - b) + (hash(i, k + 1) * (1 - a) + hash(i + 1, k + 1) * a) * b; };
const fbm = (x: number, z: number, n = 4): number => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, z); x = x * 2.03 + 11.3; z = z * 2.03 + 4.7; a *= 0.5; } return s; };
const ridge = (x: number, z: number, n = 4): number => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * (1 - Math.abs(noise(x, z) * 2 - 1)); x = x * 2.1 + 7.7; z = z * 2.1 + 3.1; a *= 0.5; } return s; };
/** The field itself is flat: long toward the engines (-x), narrower across. Returns 0 inside, growing with distance. */
const away = (x: number, z: number, wide = 62): number => Math.hypot(Math.max(0, x > 0 ? x - 60 : -x - 185), Math.max(0, Math.abs(z) - wide));

export const VENT = { x: 330, z: 215, r: 210, h: 185 };
export const LANDS: Record<RegionId, Region> = {
  barley: {
    stone: { stone: 0xc8b48a, fine: 0xdccba4, rubble: 0x80684c, timber: 0x9c7c52, rotten: 0x5f5140, thatch: 0xc09a50, shingle: 0xa3523a, lead: 0xa3523a, slate: 0xa3523a }, grain: 0, snow: 0, path: 0x6d5233, grass: [0x6d7a34, 0xb59a48],
    hill: (x, z) => { const a = away(x, z); return smooth(0, 220, a) * (10 + 46 * fbm(x * 0.0042 + 3, z * 0.0042) + 14 * Math.sin(x * 0.009 + z * 0.006)) + smooth(260, 520, a) * 34; },
    // a patchwork of fields, each with its own crop and its own plough lines
    ground: `vec2 fp=mat2(.94,-.34,.34,.94)*wp.xz;fp.x+=sin(fp.y*.021)*9.;vec2 fc=floor(fp/vec2(54.,37.)),ff=fract(fp/vec2(54.,37.));float fk=h31(vec3(fc,1.)),far=smoothstep(26.,44.,max(abs(wp.z),wp.x>0.?abs(wp.x):0.));
      vec3 crop=fk<.42?vec3(.62,.42,.13):fk<.6?vec3(.30,.36,.10):fk<.76?vec3(.72,.55,.22):fk<.88?vec3(.22,.14,.08):vec3(.40,.44,.14);float row=sin((fk>.5?fp.x:fp.y)*2.6);float near=exp(-length(wp-cameraPosition)*.011);crop*=.84+.3*n1+.16*row*near;
      float edge=min(min(ff.x,1.-ff.x)*54.,min(ff.y,1.-ff.y)*37.);crop=mix(vec3(.10,.15,.045),crop,smoothstep(.9,2.1,edge));gc=mix(ga,gb,smoothstep(.3,.7,n1*.6+n2*.4))*(.72+.42*n3);gc=mix(gc,crop,far);dirt*=1.-far*.8;`,
  },
  fells: {
    stone: { stone: 0x7f8b9c, fine: 0x9aa6b6, rubble: 0x54453c, timber: 0x7c654c, rotten: 0x4c4036, shingle: 0x3c4a66, lead: 0x3c4a66, slate: 0x3c4a66, thatch: 0x8c7448, earth: 0x565e6c }, grain: 0, snow: 1, path: 0x8d8f99, grass: [0xd3dfee, 0xaebfd6],
    hill: (x, z) => { const a = away(x, z, 66), k = smooth(0, 90, a), r = smooth(60, 330, a); return k * 9 * fbm(x * 0.02, z * 0.02) + r * (30 + 205 * ridge(x * 0.0052 + 1.7, z * 0.0052 + 4.1) ** 1.7) * (0.75 + 0.25 * noise(x * 0.004, z * 0.004)); },
    ground: `float st=1.-smoothstep(.55,.8,wn.y+n2*.16-.08);vec3 rk=mix(vec3(.10,.115,.15),vec3(.22,.235,.28),n2)*(.7+.6*n3);gc=mix(gb,ga,smoothstep(.3,.65,n1))*(.88+.2*n3);gc=mix(gc,vec3(.42,.52,.72)*.9,smoothstep(.55,.75,n2)*.22);gc=mix(gc,rk,st);dirt*=.62;`,
  },
  mere: {
    stone: { stone: 0xa1614c, fine: 0xb6ae9c, rubble: 0x56604c, timber: 0x7d6a50, rotten: 0x463f34, thatch: 0x9c8450, shingle: 0x3f4a4c, lead: 0x3f4a4c, slate: 0x3f4a4c, earth: 0x4c5140 }, grain: 1, snow: 0, path: 0x4c4230, grass: [0x47603a, 0x8a8a4a],
    hill: (x, z) => { const a = away(x, z, 58); return smooth(20, 200, a) * (3 + 7 * fbm(x * 0.01, z * 0.01)) + smooth(330, 620, a) * 26 * fbm(x * 0.006 + 2, z * 0.006); },
    // standing water between the tussocks
    ground: `float pool=smoothstep(.50,.565,fbm(wp*vec3(.028,1.,.021)+5.))*smoothstep(13.,20.,abs(wp.z)+n2*5.);gc=mix(ga,gb,smoothstep(.3,.7,n2))*(.55+.6*n3);gc=mix(gc,vec3(.13,.10,.06),smoothstep(.40,.5,fbm(wp*vec3(.028,1.,.021)+5.))*.75);gc=mix(gc,vec3(.028,.05,.05),pool);wet=pool;dirt*=1.-pool;`,
  },
  cut: {
    stone: { stone: 0xc47c4e, fine: 0xdba06c, rubble: 0x745c66, timber: 0x9a774f, rotten: 0x5a4838, shingle: 0x3f7f7a, lead: 0x3f7f7a, slate: 0x3f7f7a, thatch: 0xb58c4c, earth: 0x8a4e34 }, grain: 2, snow: 0, path: 0xa4683f, grass: [0x8a7a44, 0xb99a5a],
    hill: (x, z) => { const a = away(x, z, 74) + (fbm(x * 0.013, z * 0.013) - 0.45) * 46, step = (e: number, h: number): number => smooth(e, e + 13, a) * h; const gap = 1 - 0.85 * smooth(0.52, 0.6, noise(x * 0.0065 + 8.3, z * 0.0065 + 1.1)) * smooth(60, 120, a); return smooth(0, 60, a) * 4 + (step(24, 21) + step(52, 25) + step(98, 34) + step(170, 30)) * gap; },
    ground: `float band=vn(vec3(1.,wp.y*.42+n1*1.6,3.)),b2=vn(vec3(7.,wp.y*1.7+n1*2.,3.));vec3 cl=mix(vec3(.36,.115,.05),vec3(.66,.32,.15),band);cl=mix(cl,vec3(.80,.56,.36),smoothstep(.62,.8,b2)*.7);cl*=.72+.5*n2;gc=mix(vec3(.50,.245,.12),vec3(.70,.41,.22),n1*.6+n2*.4)*(.8+.32*n3);gc=mix(gc,cl,1.-smoothstep(.72,.92,wn.y));dirt*=.7;`,
  },
  cinder: {
    stone: { stone: 0x55525c, fine: 0x6c6872, rubble: 0xa4553a, timber: 0x6e5a48, rotten: 0x43382e, shingle: 0x5c171b, lead: 0x5c171b, slate: 0x5c171b, thatch: 0x6a5538, earth: 0x35333a }, grain: 3, snow: 0, path: 0x3f3634, grass: [0x3c3632, 0x5a4a3e],
    hill: (x, z) => { const a = away(x, z, 60), q = Math.hypot(x - VENT.x, z - VENT.z) / VENT.r, cone = q < 1 ? VENT.h * ((1 - q) ** 1.45) * (0.9 + 0.2 * fbm(x * 0.03, z * 0.03)) : 0, lip = Math.max(0, 1 - q / 0.115); return smooth(0, 130, a) * (6 + 34 * ridge(x * 0.012, z * 0.012) ** 2) + smooth(240, 520, a) * 48 * ridge(x * 0.006, z * 0.006 + 3) + cone - lip * 44; },
    // cooled lava with fire still showing in the cracks, away from where the castle stands
    ground: `gc=mix(vec3(.030,.028,.034),vec3(.105,.092,.092),n2)*(.6+.7*n3);gc=mix(gc,vec3(.19,.165,.15),smoothstep(.45,.75,n1)*.55);float dv=length(wp.xz-vec2(${VENT.x}.,${VENT.z}.)),off=smoothstep(40.,66.,max(abs(wp.z),wp.x>0.?abs(wp.x):0.));float ck=abs(fbm(vec3(wp.x*.034,0.,wp.z*.034)+3.)-.47),vein=smoothstep(.014,.002,ck)*off*smoothstep(.42,.6,n1);
      float an=atan(wp.z-${VENT.z}.,wp.x-${VENT.x}.),run=smoothstep(.13,.02,abs(vn(vec3(an*3.4,dv*.012,2.))-.5))*smoothstep(${VENT.r * 0.86}.,30.,dv)*step(dv,${VENT.r}.);hot=vec3(1.9,.23,.012)*(vein*.9*(.55+.45*sin(t*.7+n1*20.))+run*(.35+.9*n2)*1.6);hot+=vec3(2.2,.3,.02)*smoothstep(26.,12.,dv)*2.;gc*=1.-.5*smoothstep(.05,.0,ck)*off;dirt*=.8;`.replace(/(\d\.\d+)\./g, '$1'),
  },
};
export const colorOf = (r: Region, m: MatId, other: number): THREE.Color => new THREE.Color(r.stone[m] ?? other);

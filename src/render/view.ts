// Camera work, the frame loop's drawing half, and everything visible in one place.
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import type { Level } from '../sim/levels.ts';
import type { Shot, Siege } from '../sim/world.ts';
import type { Engine } from '../sim/engines.ts';
import { Stage } from './stage.ts';
import { Masonry } from './masonry.ts';
import { Machine, ammoMesh } from './machine.ts';
import { Dust } from './dust.ts';
import { People } from './people.ts';
import { GUN } from '../sim/battery.ts';
import type { Answer } from '../game.ts';

export type CamMode = 'engine' | 'castle' | 'follow' | 'over';
export interface Trace { id: number; pts: number[]; color: number; line: Line2 }

export class View {
  gl: THREE.WebGLRenderer; cam = new THREE.PerspectiveCamera(42, 1, 0.3, 2000); canvas: HTMLCanvasElement; low: boolean;
  stage: Stage | null = null; masonry: Masonry | null = null; machine: Machine | null = null; dust: Dust | null = null; people: People | null = null; siege: Siege | null = null; level: Level | null = null;
  mode: CamMode = 'castle'; yaw = 0; pitch = 0.3; dist = 60; target = new THREE.Vector3(); private want = new THREE.Vector3(); private wantDist = 60; private shake = 0; private shots = new Map<Shot, THREE.Object3D>(); traces: Trace[] = []; private w = 1; private h = 1; lost = false; private followed: Shot | null = null; private watching: Shot | null = null; idleSpin = false; inset: { left: number; right: number; bottom: number; top?: number } = { left: 0, right: 0, bottom: 0 }; private stressOn = false; frame = 0; userMoved = false; hold = 0; reduce = false;
  extra = new THREE.Group();
  constructor(canvas: HTMLCanvasElement, low: boolean) {
    this.canvas = canvas; this.low = low; this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.outputColorSpace = THREE.SRGBColorSpace;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; if (this.siege && this.level) { const s = this.siege, l = this.level, e = this.engineNow, a = this.ammoNow; this.load(l, s); if (e) this.setMachine(e, a); } });
    this.resize();
  }
  /** Falls in steps when the picture cannot keep up, so slow graphics cards get a softer image instead of a jerky one. */
  sharp = 1; private span = 0; private count = 0; private before = 0; private settled = false; paces: number[] = [];
  private pace(dt: number): void {
    if (this.settled || dt > 0.09) return; this.span += dt; this.count++; if (this.span < 2.5) return; const gap = this.span / this.count; this.span = this.count = 0; this.paces.push(gap); if (this.paces.length < 2) return; // still warming up
    if (this.before && gap > this.before * 0.93) { this.sharp = Math.min(1, this.sharp + 0.14); this.settled = true; return; } // it did not help: put it back
    if (gap > 0.0215 && this.sharp > 0.6) { this.before = gap; this.sharp = Math.max(0.6, this.sharp - 0.14); } else this.before = 0;
  }
  resize(): void { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, cap = this.low ? 1.5 : 2, area = w * h, dpr = Math.round(Math.max(0.6, Math.min(devicePixelRatio || 1, cap, Math.sqrt((this.low ? 1.5e6 : 3.2e6) / area)) * this.sharp) * 100) / 100; if (w === this.w && h === this.h && this.gl.getPixelRatio() === dpr) return; this.w = w; this.h = h; this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); this.cam.aspect = w / h; for (const t of this.traces) (t.line.material as LineMaterial).resolution.set(w, h); }
  /** Shift the picture so panels do not sit on top of the action. */
  private off: [number, number] | null = null;
  private offset(dt: number): void { const L = this.inset.left - this.inset.right, B = this.inset.bottom - (this.inset.top ?? 0), k = 1 - Math.exp(-dt * 4), o = this.off ??= [L, B]; o[0] += (L - o[0]) * k; o[1] += (B - o[1]) * k; const [l, b] = o; this.cam.setViewOffset(this.w, this.h, -l / 2, b / 2, this.w, this.h); }
  load(level: Level, siege: Siege): void {
    this.clear(); this.circling = false; this.off = null; this.level = level; this.siege = siege; siege.smooth = true; this.stage = new Stage(level, this.low, this.gl); this.gl.toneMappingExposure = this.stage.exposure; this.masonry = new Masonry(siege, this.stage.region, this.stage.mood.lit ?? 1); this.stage.scene.add(this.masonry.group); this.dust = new Dust(this.stage.mood.sun, this.stage.mood.amb); this.dust.scale = this.low ? 0.5 : 1; this.stage.scene.add(this.dust.group, this.extra); this.crowd(); if (this.stressOn) this.setStress(true); this.userMoved = false; this.look('castle', true);
  }
  private crowd(): void { this.people?.dispose(); this.people = null; if (this.siege?.garrison?.men.length && this.stage) { this.people = new People(this.siege.garrison, this.level!.region); this.stage.scene.add(this.people.group); } }
  /** Replace the castle but keep the land and the camera. */
  swap(siege: Siege): void { this.masonry?.group.removeFromParent(); this.masonry?.dispose(); this.siege = siege; siege.smooth = true; this.masonry = new Masonry(siege, this.stage!.region, this.stage!.mood.lit ?? 1); this.stage!.scene.add(this.masonry.group); if (this.stressOn) this.masonry.setStress(true); }
  /** The castle's own catapults, the stone on its way back, and the line on the ground that marks how far they reach. */
  private guns: { m: Machine; e: Engine }[] = []; answer: Answer | null = null; private stone: THREE.Object3D | null = null; private line: THREE.Group | null = null; private lineFar = 0;
  private battery(simDt: number, alpha: number): void {
    const B = this.siege?.battery, st = this.stage; if (!st) return;
    if (B) for (const g of B.guns) { let v = this.guns[g.id]; if (v && (v.e !== g.engine || !g.alive)) { v.m.group.removeFromParent(); v.m.dispose(); delete this.guns[g.id]; v = undefined!; } if (!g.alive) continue; if (!v) { v = this.guns[g.id] = { m: new Machine(g.engine, 'granite', true), e: g.engine }; v.m.group.scale.setScalar(GUN.scale); v.m.group.position.set(...g.p); v.m.group.rotation.y = Math.PI; st.scene.add(v.m.group); } v.m.unloaded = !g.loaded && !g.engine.fired; v.m.snapshotNow(); v.m.update(simDt, 1); }
    const far = B ? Math.max(0, ...B.left.map(g => g.reach)) : 0; if (far !== this.lineFar) { this.lineFar = far; if (this.line) { this.line.traverse(o => { (o as THREE.Mesh).geometry?.dispose?.(); ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose?.(); }); this.line.removeFromParent(); this.line = null; } if (far && far < Math.max(...[this.level!.dist[1]])) this.line = this.fence(far, st.scene); }
    const a = this.answer; if (a && a.fly > a.T - 1 && this.machine && !this.machine.scare) this.machine.scare = 0.001; if (a && a.fly >= 0) { if (!this.stone) { this.stone = ammoMesh('granite', 90, false); st.scene.add(this.stone); } const S = this.stone; S.position.set(a.was[0] + (a.p[0] - a.was[0]) * alpha, a.was[1] + (a.p[1] - a.was[1]) * alpha, a.was[2] + (a.p[2] - a.was[2]) * alpha); if (a.landed < 0) { S.rotation.z += simDt * 5; if (simDt > 0) this.dust!.emit({ kind: 'trail', x: S.position.x, y: S.position.y, z: S.position.z, size: 0.5 }); } } else if (this.stone) { this.stone.removeFromParent(); this.stone = null; }
  }
  /** Red pennants across the field, just past the last place their stones come down. */
  private fence(far: number, scene: THREE.Scene): THREE.Group {
    const g = new THREE.Group(), n = 19, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x6d4f33, roughness: 1 }), n), f = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.5, -0.38), new THREE.Vector2(0, -0.76)]), flag = new THREE.InstancedMesh(new THREE.ShapeGeometry(f), new THREE.MeshStandardMaterial({ color: 0xc22b3c, roughness: 0.9, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 4.6, x = -far - 0.5; M.makeTranslation(x, 1.3, z); pole.setMatrixAt(i, M); M.compose(new THREE.Vector3(x, 2.55, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.9 + ((i * 7) % 5) * 0.09), new THREE.Vector3(1, 1, 1)); flag.setMatrixAt(i, M); } pole.castShadow = flag.castShadow = true; pole.frustumCulled = flag.frustumCulled = false; g.add(pole, flag); scene.add(g); return g;
  }
  /** Where a place in the world sits on the screen, or null when it is behind the camera. */
  screen(p: [number, number, number]): [number, number] | null { const v = new THREE.Vector3(...p).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  clear(): void { for (const v of this.guns) v?.m.dispose(); this.guns = []; this.answer = null; this.stone = null; this.line = null; this.lineFar = 0; this.dropTraces(); this.mark(null); this.watching = this.followed = null; for (const m of this.shots.values()) m.removeFromParent(); this.shots.clear(); this.machine?.dispose(); this.masonry?.dispose(); this.people?.dispose(); this.people = null; this.dust?.dispose(); this.stage?.dispose(); this.machine = null; this.stage = null; this.masonry = null; }
  engineNow: Engine | null = null; ammoNow = 'granite';
  setMachine(e: Engine | null, ammo = 'granite'): void { if (this.machine) { this.machine.group.removeFromParent(); this.machine.dispose(); this.machine = null; } this.engineNow = e; this.ammoNow = ammo; if (!e || !this.stage || !this.siege) return; this.machine = new Machine(e, ammo); this.machine.place(this.siege.place); this.machine.stress = this.stressOn; this.stage.scene.add(this.machine.group); }
  setStress(on: boolean): void { this.stressOn = on; this.masonry?.setStress(on); if (this.machine) this.machine.stress = on; }

  private spot(mode: CamMode): { t: THREE.Vector3; d: number; yaw: number; pitch: number } {
    const s = this.siege!, l = this.level!, p = s.place, tall = Math.min(1.25, Math.max(1, 1.05 / Math.max(0.45, this.cam.aspect))), v = l.view ?? { r: 38, h: 13 }, portrait = this.cam.aspect < 0.8 ? 1.45 : 1;
    if (mode === 'castle') { let top = 0; for (const b of s.castle.blocks) if (b.mat === 'gold') top = Math.max(top, b.c[1]); const mid = Math.max(v.h * 0.42, (top + 2.6) / 2 - 1), room = Math.max(0.35, 1 - ((this.inset.top ?? 0) + this.inset.bottom) / this.h); /* the whole castle, flag and all, between the panels */ return { t: new THREE.Vector3(0, mid, 0), d: Math.max(v.r * tall * portrait, (top + 4) / 0.768 / room), yaw: Math.PI + 0.72, pitch: v.pitch ?? 0.11 }; }
    if (mode === 'over') { const mid = p.x / 2; return { t: new THREE.Vector3(mid, 3, p.z / 2), d: Math.max(46, Math.abs(p.x) * 1.02) * tall * portrait, yaw: Math.PI / 2 - 0.25, pitch: 0.5 }; }
    const big = s.engine?.type === 'trebuchet' ? 1 : s.engine?.type === 'ram' ? 0.85 : 0.6; return { t: new THREE.Vector3(p.x + (s.engine?.type === 'ram' ? 1.5 : 0), 3.4 * big, p.z), d: 24 * big * tall * portrait, yaw: Math.PI - 0.95, pitch: 0.12 };
  }
  look(mode: CamMode, snap = false): void {
    if (!this.siege) return; this.mode = mode; this.userMoved = false; if (mode === 'follow') return; const s = this.spot(mode); this.want.copy(s.t); this.wantDist = s.d; this.goal = { yaw: s.yaw, pitch: s.pitch }; while (this.goal.yaw - this.yaw > Math.PI) this.goal.yaw -= 2 * Math.PI; while (this.goal.yaw - this.yaw < -Math.PI) this.goal.yaw += 2 * Math.PI; if (snap) { this.target.copy(s.t); this.dist = s.d; this.yaw = s.yaw; this.pitch = s.pitch; this.goal = null; }
  }
  private goal: { yaw: number; pitch: number } | null = null;
  drag(dx: number, dy: number, pan: boolean): void { this.goal = null; this.userMoved = true; if (this.mode === 'follow') this.mode = 'castle'; if (pan) { const k = this.dist * 0.0014, c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.want.x += (dx * s + dy * c * 0) * k; this.want.z += -dx * c * k; this.want.y = Math.max(0, Math.min(40, this.want.y + dy * k)); return; } this.yaw += dx * 0.005; this.pitch = Math.max(0.02, Math.min(1.45, this.pitch + dy * 0.004)); }
  zoom(f: number): void { this.wantDist = Math.max(6, Math.min(230, this.wantDist * f)); this.userMoved = true; }
  /** The instant a shot leaves: dust jumps off the frame, the ground kicks, and the camera stays a beat before it follows. */
  release(s: Shot): void {
    const e = this.engineNow, p = this.siege!.place, big = e?.type === 'trebuchet' ? 1 : 0.6, c = Math.cos(p.yaw), n = Math.sin(p.yaw); if (this.dust && this.stage) for (let i = 0; i < 5; i++) { const x = (i - 2.6) * 1.7 * big, z = (i % 2 ? 1 : -1) * 1.9 * big; this.dust.emit({ kind: 'land', x: p.x + c * x + n * z, y: p.y + 0.15, z: p.z - n * x + c * z, size: 0.5 * big }); }
    this.bump(0.22 * big); this.chase(s); this.linger = this.reduce ? 0 : 0.42;
  }
  private linger = 0;
  /** Put the camera back where the player had it before the shot. */
  private kept: { mode: CamMode; yaw: number; pitch: number; dist: number; want: THREE.Vector3 } | null = null;
  keep(): void { this.kept = this.userMoved && this.mode !== 'follow' && this.mode !== 'engine' ? { mode: this.mode, yaw: this.yaw, pitch: this.pitch, dist: this.wantDist, want: this.want.clone() } : null; }
  restore(): boolean { const k = this.kept; if (!k || this.userMoved) return false; this.look(k.mode); this.want.copy(k.want); this.wantDist = k.dist; const g = this.goal!; g.yaw = k.yaw; g.pitch = k.pitch; while (g.yaw - this.yaw > Math.PI) g.yaw -= 6.28319; while (g.yaw - this.yaw < -Math.PI) g.yaw += 6.28319; this.watching = null; this.userMoved = true; return true; }
  /** The shot is over and dealt with: do not mark where it landed any more. */
  seen(): void { this.watching = this.followed = null; if (this.mode === 'follow') this.look('castle'); }
  chase(s: Shot): void { this.mark(null); this.followed = s; this.mode = 'follow'; this.goal = null; }
  /** The stone under a point on the screen. */
  /** The castle part under a click. A near miss counts: open timber is mostly air, and fingers are wide. */
  under(px: number, py: number): { p: [number, number, number]; block: number } | null { const hit = this.exact(px, py); if (hit) return hit; for (const d of [8, 16, 26]) for (let k = 0; k < 8; k++) { const h = this.exact(px + Math.cos(k * 0.785) * d, py + Math.sin(k * 0.785) * d); if (h) return h; } return null; }
  private exact(px: number, py: number): { p: [number, number, number]; block: number } | null { if (!this.siege) return null; const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); const o = r.ray.origin, d = r.ray.direction, h = this.siege.sight([o.x, o.y, o.z], [d.x, d.y, d.z]); return h && !this.siege.castle.blocks[h.block].fixed ? h : null; }
  /** How far, in screen pixels, a place in the world is from a point on the screen. */
  near(p: [number, number, number], px: number, py: number): number { const v = new THREE.Vector3(...p).project(this.cam); return v.z > 1 ? 1e9 : Math.hypot((v.x + 1) / 2 * this.w - px, (1 - v.y) / 2 * this.h - py); }
  /** The siege is over: clear the aiming marks and circle slowly round what is left. */
  ruins(): void { this.dropTraces(); this.watching = this.followed = null; this.mark(null); this.kept = null; if (!this.userMoved) { this.look('castle'); const s = this.siege!, c = [0, 0, 0]; for (const b of s.castle.blocks) { const p = s.owner[b.id] >= 0 ? s.pose(b.id)?.p : null; if (p && Math.hypot(p[0], p[2]) < 40) { c[0] += p[0]; c[1] += p[2]; c[2]++; } } if (c[2] > 8) { this.want.x += c[0] / c[2] * 0.7; this.want.z += c[1] / c[2] * 0.7; } /* look at where it lies, not where it stood */ this.wantDist *= this.cam.aspect < 0.8 ? 1.05 : 0.84; this.want.y *= 0.7; this.goal!.pitch += 0.13; } this.circling = !this.reduce; }
  private circling = false;
  /** While stones are falling, lean in toward them. Null lets the picture rest where it is. */
  action(p: [number, number, number] | null): void { if (!p || this.userMoved || this.mode !== 'castle') return; const s = this.spot('castle'); this.want.set(s.t.x + (p[0] - s.t.x) * 0.6, Math.max(2.5, s.t.y + (p[1] - s.t.y) * 0.3), s.t.z + (p[2] - s.t.z) * 0.6); this.wantDist = s.d * 0.78; }
  /** Ring on the ground where a shot came down. */
  private ring: THREE.Mesh | null = null;
  mark(p: [number, number, number] | null, wall = false): void {
    if (p && this.ring && this.ring.userData.wall === wall) { this.ring.position.set(p[0], wall ? p[1] : Math.max(0.12, p[1]), p[2]); return; }
    if (this.ring) { this.ring.removeFromParent(); this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose(); this.ring = null; } if (!p || !this.stage) return;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(wall ? 0.62 : 1.5, wall ? 0.86 : 1.95, 40), new THREE.MeshBasicMaterial({ color: wall ? 0xfff1e0 : 0xffd9b0, transparent: true, opacity: 0.92, depthWrite: false, depthTest: !wall, side: THREE.DoubleSide })); this.ring.userData.wall = wall; this.ring.renderOrder = 6; if (wall) this.ring.rotation.y = -Math.PI / 2; else this.ring.rotation.x = -Math.PI / 2; this.ring.position.set(p[0], Math.max(0.12, p[1] - 0.2), p[2]); this.stage.scene.add(this.ring);
  }
  /** After a miss: step back until the castle and the landing place are both in the picture. */
  private missed(p: [number, number, number]): void { this.look('castle'); const s = Math.hypot(p[0], p[2]); this.want.set(p[0] * 0.45, this.want.y * 0.6, p[2] * 0.45); this.wantDist += s * (this.cam.aspect < 0.8 ? 1.9 : 0.75); this.goal!.pitch = 0.42; this.mark(p); }
  bump(a: number): void { if (!this.reduce) this.shake = Math.min(1, this.shake + a); }

  trace(id: number, pts: number[], color: number, faint = false): void { this.untrace(id); if (!this.stage || pts.length < 6) return; const g = new LineGeometry(); g.setPositions(pts); const m = new LineMaterial({ color, linewidth: faint ? 1.6 : 3, transparent: true, opacity: faint ? 0.4 : 0.9, dashed: true, dashSize: 1.5, gapSize: 0.8, depthWrite: false }); m.resolution.set(this.w, this.h); const line = new Line2(g, m); line.computeLineDistances(); line.frustumCulled = false; this.stage.scene.add(line); this.traces.push({ id, pts, color, line }); }
  untrace(id: number): void { this.traces = this.traces.filter(t => { if (t.id !== id) return true; t.line.removeFromParent(); t.line.geometry.dispose(); (t.line.material as LineMaterial).dispose(); return false; }); }
  dropTraces(): void { for (const t of [...this.traces]) this.untrace(t.id); }

  /** Called just before each physics step. */
  snapshot(): void { this.machine?.snapshot(); }
  render(dt: number, simDt: number, alpha: number): void {
    const s = this.siege, st = this.stage; if (!s || !st || this.lost) return; this.frame++; this.pace(dt); this.resize();
    for (const f of s.fx) { this.dust!.emit(f); } s.fx.length = 0;
    this.masonry!.update(simDt, alpha); this.people?.update(alpha); this.battery(simDt, alpha); this.machine?.update(simDt, alpha); this.dust!.update(simDt, this.gl.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(this.cam.fov * Math.PI / 360))); st.update(simDt, this.cam.position);
    for (const q of s.shots) { let m = this.shots.get(q); if (!m) { m = ammoMesh(q.ammo.id, q.mass, q.bolt); this.shots.set(q, m); st.scene.add(m); } if (!q.rb.isEnabled()) { m.visible = false; continue; } const t = q.rb.translation(), r = q.rb.rotation(); m.position.set(q.was[0] + (t.x - q.was[0]) * alpha, q.was[1] + (t.y - q.was[1]) * alpha, q.was[2] + (t.z - q.was[2]) * alpha); if (q.done) m.position.set(t.x, t.y, t.z); if (q.bolt && q.hits === 0) m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...q.v).normalize()); else if (!q.bolt) m.quaternion.set(r.x, r.y, r.z, r.w); if (q.practice && q.done) m.visible = false; if (!q.hits && !q.done && simDt > 0 && !q.ammo.fire) this.dust!.emit({ kind: 'trail', x: m.position.x, y: m.position.y, z: m.position.z, size: q.bolt ? 0.14 : q.r }); if (q.ammo.fire && !q.done && this.frame % 2 === 0) this.dust!.emit({ kind: 'burn', x: m.position.x, y: m.position.y - 0.5, z: m.position.z, size: 1 }); }
    for (const [q, m] of this.shots) if (!s.shots.includes(q)) { m.removeFromParent(); this.shots.delete(q); }
    // camera
    const k = 1 - Math.exp(-dt * 3.2);
    if (this.linger > 0 && this.mode === 'follow') this.linger -= dt; else if (this.mode === 'follow' && this.followed) {
      const f = this.followed, m = this.shots.get(f); if (m && f.hits === 0 && !f.done) { const left = Math.hypot(m.position.x, m.position.z); this.want.copy(m.position); this.wantDist = 11; let y = Math.atan2(m.position.z, m.position.x) + 0.16; while (y - this.yaw > Math.PI) y -= 6.2832; while (y - this.yaw < -Math.PI) y += 6.2832; this.yaw += (y - this.yaw) * k * 0.9; this.pitch += (Math.min(1.1, Math.atan2(m.position.y - 4, left) * 0.92 + 0.1) - this.pitch) * k; this.target.lerp(this.want, 1 - Math.exp(-dt * 11)); if (left < 34) { this.look('castle'); this.watching = f; } } else { this.look('castle'); this.watching = f; }
    }
    if (this.watching?.landed) { const f = this.watching, p = f.landed!; this.watching = null; if (f.struck < 0) { if (Math.hypot(p[0], p[2]) > 14 && !this.userMoved) this.missed(p); else this.mark(p); } }
    if (this.idleSpin || this.circling && !this.userMoved) { this.yaw += dt * 0.045; if (this.goal) this.goal.yaw += dt * 0.045; }
    if (this.goal) { this.yaw += (this.goal.yaw - this.yaw) * k; this.pitch += (this.goal.pitch - this.pitch) * k; if (Math.abs(this.goal.yaw - this.yaw) + Math.abs(this.goal.pitch - this.pitch) < 0.003) this.goal = null; }
    this.target.lerp(this.want, this.mode === 'follow' ? 0 : k); this.dist += (this.wantDist - this.dist) * k;
    this.shake *= Math.exp(-dt * 3.5); const q = this.shake * this.shake * Math.min(0.9, this.dist * 0.012), tt = this.frame * 0.9, cp = Math.cos(this.pitch);
    this.cam.position.set(this.target.x + Math.cos(this.yaw) * cp * this.dist, this.target.y + Math.sin(this.pitch) * this.dist, this.target.z + Math.sin(this.yaw) * cp * this.dist); this.cam.position.y = Math.max(0.8, this.cam.position.y); this.cam.lookAt(this.target); this.cam.position.x += Math.sin(tt * 1.7) * q; this.cam.position.y += Math.sin(tt * 2.3 + 1) * q; this.offset(dt); this.cam.updateProjectionMatrix();
    // shadows follow whatever is being looked at
    const c = this.mode === 'engine' || this.target.distanceTo(new THREE.Vector3(s.place.x, 0, s.place.z)) < 30 ? s.place.x : 0, sun = st.sun, near = this.dist > 75 ? c * 0.5 : c; if (Math.abs(sun.target.position.x - near) > 0.5) { const d = sun.position.clone().sub(sun.target.position); sun.target.position.set(near, 0, 0); sun.position.copy(d.add(sun.target.position)); sun.target.updateMatrixWorld(); }
    this.gl.render(st.scene, this.cam);
  }
}

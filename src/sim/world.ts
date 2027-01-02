// One siege: standing masonry, falling masonry, shot in flight and the engine that threw it.
import RAPIER from '@dimforge/rapier3d-compat';
import { MATS, type Block, type Castle, type V3 } from './castle.ts';
import { Stress } from './stress.ts';
import { AMMO, dragFactor, radiusOf, type Ammo, type Engine } from './engines.ts';
import { TRUSS_DT } from './truss.ts';
import { Garrison } from './garrison.ts';
import { Battery, type GunSpec } from './battery.ts';

export const STEP = 1 / 60;
export const initPhysics = (): Promise<void> => RAPIER.init();

export type Fx = { kind: 'dust' | 'hit' | 'crack' | 'land' | 'release' | 'snap' | 'burn' | 'splash' | 'shatter' | 'knock' | 'thump' | 'trail' | 'wreck'; x: number; y: number; z: number; size: number; dir?: V3; color?: number };
interface Body { rb: RAPIER.RigidBody; blocks: number[]; v: V3; w: V3; quiet: number; was: { t: V3; q: [number, number, number, number] } | null }
export interface Shot { rb: RAPIER.RigidBody; mass: number; r: number; ammo: Ammo; bolt: boolean; k: number; v: V3; age: number; hits: number; path: number[]; done: boolean; practice: boolean; was: V3; /** First contact of any kind, and the first castle block touched. */ landed: V3 | null; struck: number; bounced: boolean }
export interface Place { x: number; y: number; z: number; yaw: number }

/** Blows are stronger than life: real castles took weeks. */
export const tune = { blow: 1.3, load: 0.8 };
const HARD_CAP = 420;             // most separate falling pieces before new breaks are ignored

export class Siege {
  castle: Castle; stress: Stress; world: RAPIER.World; private events = new RAPIER.EventQueue(true); private ground: RAPIER.RigidBody;
  /** Body index for each block: -1 standing, -2 gone. */
  owner: Int32Array; bodies: (Body | null)[] = []; private colliders: (RAPIER.Collider | null)[]; private byHandle = new Map<number, number>(); private shotHandle = new Map<number, Shot>();
  adj: number[][]; shots: Shot[] = []; engine: Engine | null = null; place: Place = { x: -80, y: 0, z: 0, yaw: 0 }; ammo: Ammo = AMMO.granite;
  time = 0; fx: Fx[] = []; private wait = 0; fallen = 0; burning = new Map<number, number>(); live = 0; practice = false; lastMove = 0; brokenJoints = 0; private engineAcc = 0; ramDist = 1e9; private hitsSeen = 0; engineBroke = 0; dropped = 0;
  /** Energy each block can still soak up before it breaks to pieces. */
  life: Float32Array; wrecked = 0;
  water: ((x: number, z: number) => boolean) | null = null;
  /** Keep the previous step's positions so drawing can blend between steps. */
  smooth = false;
  peak = 0; startPos: V3[];
  /** The people on the walls, if any. They feel the stones; the stones never feel them. */
  garrison: Garrison | null = null;
  man(count: number, seed: number, island: boolean, guns: GunSpec[] = []): void { this.garrison = new Garrison(this, count, seed, island, guns.map(g => g.at)); if (guns.length) this.battery = new Battery(this, guns); }
  /** Catapults without the defenders, for the solver. */ arm(guns: GunSpec[]): void { this.battery = new Battery(this, guns); }
  /** The castle's own catapults, if it has any. */
  battery: Battery | null = null;
  blockAt(handle: number): number | undefined { return this.byHandle.get(handle); }
  speedOf(id: number): V3 { return this.velAt(id); }
  /** Middle of everything that is falling right now. */
  trouble(): V3 | null { let x = 0, y = 0, z = 0, m = 0; for (const B of this.bodies) if (B && Math.hypot(...B.v) > 1.2) { const t = B.rb.translation(), w = B.blocks.length; x += t.x * w; y += t.y * w; z += t.z * w; m += w; } return m ? [x / m, y / m, z / m] : null; }

  constructor(castle: Castle) {
    this.castle = castle; this.stress = new Stress(castle); this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = STEP; this.world.numSolverIterations = 4;
    this.ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(400, 2, 400).setTranslation(0, -2, 0).setFriction(0.9), this.ground);
    const n = castle.blocks.length; this.owner = new Int32Array(n).fill(-1); this.colliders = new Array(n).fill(null); this.adj = castle.blocks.map(() => []); this.startPos = castle.blocks.map(b => b.c); this.life = Float32Array.from(castle.blocks, b => MATS[b.mat].shatter * b.mass);
    this.floorY = Math.min(...castle.blocks.filter(b => !b.fixed).map(b => b.lo[1]), 1e3);
    for (const b of castle.blocks) if (!b.fixed) this.jostle.set(b.id, [(((b.id * 7919) % 101) / 101 - 0.5) * 3.2 * b.mass, 0, (((b.id * 6271) % 103) / 103 - 0.5) * 3.2 * b.mass]);
    castle.bonds.forEach((b, i) => { this.adj[b.a].push(i); this.adj[b.b].push(i); });
    for (const b of castle.blocks) this.attach(b, this.ground, [0, 0, 0], false);
    this.stress.solve(6000); this.world.step(); this.releaseLoose();
  }
  free(): void { this.world.free(); this.events.free(); }

  private attach(b: Block, rb: RAPIER.RigidBody, origin: V3, dynamic: boolean): void {
    const M = MATS[b.mat], shrink = dynamic ? 0.985 : 1; let d: RAPIER.ColliderDesc;
    if (b.box) { const q = Math.sin(b.box.yaw / 2), w = Math.cos(b.box.yaw / 2); d = RAPIER.ColliderDesc.cuboid(b.box.h[0] * shrink, b.box.h[1] * shrink, b.box.h[2] * shrink).setTranslation(b.c[0] - origin[0], b.c[1] - origin[1], b.c[2] - origin[2]).setRotation({ x: 0, y: q, z: 0, w }); }
    else { const p = new Float32Array(24); b.verts.forEach((v, i) => { for (let k = 0; k < 3; k++) p[i * 3 + k] = b.c[k] + (v[k] - b.c[k]) * shrink - origin[k]; }); d = RAPIER.ColliderDesc.convexHull(p) ?? RAPIER.ColliderDesc.ball(0.3); }
    d.setDensity(M.density).setFriction(0.75).setRestitution(0.02).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(b.mass * 60 + 4000);
    if (b.mat === 'gold') d.setCollisionGroups(0x0004fff1);                      // shot passes the banner by; it has to be brought down
    const c = this.world.createCollider(d, rb); this.colliders[b.id] = c; this.byHandle.set(c.handle, b.id);
  }
  private detach(id: number): void { const c = this.colliders[id]; if (c) { this.byHandle.delete(c.handle); this.world.removeCollider(c, true); this.colliders[id] = null; } }

  /** Current position and rotation of a block, for drawing and scoring. */
  pose(id: number): { p: V3; q: [number, number, number, number] } | null {
    const o = this.owner[id], b = this.castle.blocks[id]; if (o === -2) return null; if (o === -1) return { p: b.c, q: [0, 0, 0, 1] };
    const B = this.bodies[o]!, t = B.rb.translation(), r = B.rb.rotation(), l = this.local.get(id)!, v = rot([r.x, r.y, r.z, r.w], l);
    return { p: [t.x + v[0], t.y + v[1], t.z + v[2]], q: [r.x, r.y, r.z, r.w] };
  }
  /** Drawing position part-way between the last two steps. */
  poseAt(id: number, a: number): { p: V3; q: [number, number, number, number] } | null {
    const o = this.owner[id]; if (o < 0 || a >= 1) return this.pose(id); const B = this.bodies[o]!, W = B.was; if (!W) return this.pose(id);
    const t = B.rb.translation(), r = B.rb.rotation(), s = r.x * W.q[0] + r.y * W.q[1] + r.z * W.q[2] + r.w * W.q[3] < 0 ? -1 : 1, q: [number, number, number, number] = [W.q[0] + (r.x * s - W.q[0]) * a, W.q[1] + (r.y * s - W.q[1]) * a, W.q[2] + (r.z * s - W.q[2]) * a, W.q[3] + (r.w * s - W.q[3]) * a], n = Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] /= n;
    const v = rot(q, this.local.get(id)!); return { p: [W.t[0] + (t.x - W.t[0]) * a + v[0], W.t[1] + (t.y - W.t[1]) * a + v[1], W.t[2] + (t.z - W.t[2]) * a + v[2]], q };
  }
  private local = new Map<number, V3>();
  /** Extra turn a block had when its body was created (bodies are rebuilt when they split). */
  private turned = new Map<number, [number, number, number, number]>();
  turn(id: number): [number, number, number, number] { return this.turned.get(id) ?? [0, 0, 0, 1]; }

  private components(ids: number[]): number[][] {
    const set = new Set(ids), out: number[][] = [];
    for (const s of ids) { if (!set.has(s)) continue; set.delete(s); const comp = [s], q = [s]; while (q.length) { const a = q.pop()!; for (const i of this.adj[a]) if (this.stress.alive[i]) { const o = this.castle.bonds[i].a === a ? this.castle.bonds[i].b : this.castle.bonds[i].a; if (set.has(o)) { set.delete(o); comp.push(o); q.push(o); } } } out.push(comp); }
    return out;
  }
  /** Anything standing that has lost its path to the ground starts to fall. */
  private releaseLoose(kick?: Map<number, V3>): void {
    const n = this.castle.blocks.length, seen = new Uint8Array(n), q: number[] = [];
    for (const b of this.castle.blocks) if (b.fixed) { seen[b.id] = 1; q.push(b.id); }
    while (q.length) { const a = q.pop()!; for (const i of this.adj[a]) if (this.stress.alive[i]) { const o = this.castle.bonds[i].a === a ? this.castle.bonds[i].b : this.castle.bonds[i].a; if (!seen[o] && this.owner[o] === -1) { seen[o] = 1; q.push(o); } } }
    const loose: number[] = []; for (let i = 0; i < n; i++) if (this.owner[i] === -1 && !seen[i]) loose.push(i);
    if (!loose.length) return;
    for (const c of this.components(loose)) this.spawn(c, null, kick);
    this.fallen += loose.length; this.lastMove = this.time;
  }
  private spawn(ids: number[], from: Body | null, kick?: Map<number, V3>): void {
    // world position and turn of every block before the change
    const pos = ids.map(i => this.pose(i)!.p), base: [number, number, number, number] = from ? (() => { const r = from.rb.rotation(); return [r.x, r.y, r.z, r.w]; })() : [0, 0, 0, 1];
    let m = 0; const c: V3 = [0, 0, 0]; ids.forEach((id, k) => { const w = this.castle.blocks[id].mass; m += w; for (let q = 0; q < 3; q++) c[q] += w * pos[k][q]; }); for (let q = 0; q < 3; q++) c[q] /= m;
    let v: V3 = [0, 0, 0], w: V3 = [0, 0, 0];
    if (from) { const t = from.rb.translation(), lv = from.rb.linvel(), av = from.rb.angvel(), r: V3 = [c[0] - t.x, c[1] - t.y, c[2] - t.z]; w = [av.x, av.y, av.z]; v = [lv.x + w[1] * r[2] - w[2] * r[1], lv.y + w[2] * r[0] - w[0] * r[2], lv.z + w[0] * r[1] - w[1] * r[0]]; }
    if (kick) { const j: V3 = [0, 0, 0], L: V3 = [0, 0, 0]; ids.forEach((id, k) => { const J = kick.get(id); if (!J) return; const from_ = this.hitAt ?? pos[k], r = [from_[0] - c[0], from_[1] - c[1], from_[2] - c[2]]; for (let q = 0; q < 3; q++) j[q] += J[q]; L[0] += r[1] * J[2] - r[2] * J[1]; L[1] += r[2] * J[0] - r[0] * J[2]; L[2] += r[0] * J[1] - r[1] * J[0]; }); let R = 0.3; for (const q of pos) R = Math.max(R, (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2); for (const id of ids) { const b = this.castle.blocks[id]; R = Math.max(R, ((b.hi[0] - b.lo[0]) ** 2 + (b.hi[1] - b.lo[1]) ** 2 + (b.hi[2] - b.lo[2]) ** 2) / 4); } const I = m * R * 0.35, cap = 22, s = Math.min(1, cap / (Math.hypot(...j) / m + 1e-9)); for (let q = 0; q < 3; q++) { v[q] += j[q] / m * s; w[q] += Math.max(-4, Math.min(4, L[q] / I * s)); } }
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...c).setRotation({ x: base[0], y: base[1], z: base[2], w: base[3] }).setLinvel(...v).setAngvel({ x: w[0], y: w[1], z: w[2] }).setAngularDamping(0.25).setLinearDamping(0.02));
    const inv: [number, number, number, number] = [-base[0], -base[1], -base[2], base[3]], idx = this.bodies.length;
    ids.forEach((id, k) => {
      this.detach(id); const l = rot(inv, [pos[k][0] - c[0], pos[k][1] - c[1], pos[k][2] - c[2]]), b = this.castle.blocks[id];
      this.local.set(id, l); this.owner[id] = idx; this.attach(b, rb, [b.c[0] - l[0], b.c[1] - l[1], b.c[2] - l[2]], true);
      if (!from) this.stress.remove(id);
    });
    if (!from) for (const id of ids) for (const i of this.adj[id]) { const b = this.castle.bonds[i]; if (this.stress.alive[i] && (this.owner[b.a] === -1 || this.owner[b.b] === -1)) this.cut(i); this.stress.dirty = true; }
    this.bodies.push({ rb, blocks: ids, v, w, quiet: 0, was: null }); this.live++;
  }
  /** Joints inside a falling piece are ignored by the load solver but still hold the piece together. */
  private cut(i: number): void { if (!this.stress.alive[i]) return; this.stress.cut(i); this.brokenJoints++; const b = this.castle.bonds[i]; if (this.fx.length < 220) this.fx.push({ kind: 'dust', x: b.p[0], y: b.p[1], z: b.p[2], size: Math.min(1.6, b.area), color: MATS[b.mat].color }); }

  private split(o: number, kick?: Map<number, V3>): void {
    const B = this.bodies[o]; if (!B) return; const comps = this.components(B.blocks); if (comps.length < 2 || this.live + comps.length > HARD_CAP) return;
    for (const c of comps) this.spawn(c, B, kick);
    this.world.removeRigidBody(B.rb); this.bodies[o] = null; this.live--;
  }

  /** Pieces that broke loose but never moved rejoin the standing work with open joints, so their weight counts again. */
  reseat(): number {
    let n = 0;
    for (let o = 0; o < this.bodies.length; o++) {
      const B = this.bodies[o]; if (!B || Math.hypot(...B.v) > 0.1 || Math.hypot(...B.w) > 0.05) continue;
      if (!B.blocks.every(id => { const p = this.pose(id)!.p, a = this.startPos[id]; return Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) < 0.09; })) continue;
      const set = new Set(B.blocks); let held = false;
      for (const id of B.blocks) for (const i of this.adj[id]) { const b = this.castle.bonds[i], q = b.a === id ? b.b : b.a; if (this.owner[q] === -1 && Math.abs(b.n[1]) > 0.5 && this.castle.blocks[q].c[1] < b.p[1]) held = true; }
      if (!held) continue;
      for (const id of B.blocks) { this.detach(id); this.owner[id] = -1; this.stress.free[id] = 1; this.attach(this.castle.blocks[id], this.ground, [0, 0, 0], false); }
      for (const id of set) for (const i of this.adj[id]) { const b = this.castle.bonds[i], q = b.a === id ? b.b : b.a; if (this.owner[q] === -1 && !this.stress.alive[i] && this.stress.hp[i] > -50) { this.stress.alive[i] = 1; if (!this.stress.cracked[i]) this.stress.crack(i); this.stress.hp[i] = Math.max(0.15, this.stress.hp[i]); } }
      this.world.removeRigidBody(B.rb); this.bodies[o] = null; this.live--; this.fallen -= set.size; n += set.size; this.stress.dirty = true;
    }
    if (n) this.releaseLoose(); return n;
  }

  /** Spread an impact through the joints around a block. Returns the blocks it shook. */
  strike(id: number, energy: number, spread = 0.42, depth = 5): Map<number, number> {
    const got = new Map<number, number>(); let front = new Map([[id, energy]]);
    for (let d = 0; d < depth && front.size; d++) {
      const next = new Map<number, number>();
      for (const [b, e] of front) {
        if (got.has(b) || this.castle.blocks[b].fixed) continue; got.set(b, e);
        const js = this.adj[b].filter(i => this.stress.alive[i]); if (!js.length) continue;
        const need = js.reduce((s, i) => s + MATS[this.castle.bonds[i].mat].tough * this.castle.bonds[i].area, 0);
        for (const i of js) {
          const B = this.castle.bonds[i], T = MATS[B.mat].tough * B.area; if (T > 1e8) continue;
          this.stress.hp[i] -= e / need * (1 - 0.25 * d / depth);
          const o = B.a === b ? B.b : B.a, pass = e * spread * (T / need) * 2.2; if (this.stress.hp[i] <= 0) this.cut(i);
          if (!got.has(o) && pass > T * 0.05) next.set(o, Math.max(next.get(o) ?? 0, pass));
        }
      }
      front = next;
    }
    this.stress.dirty = true; return got;
  }

  /** Break a block to pieces. */
  wreck(id: number): void {
    const o = this.owner[id]; if (o === -2) return; const p = this.pose(id)!, b = this.castle.blocks[id];
    this.fx.push({ kind: 'shatter', x: p.p[0], y: p.p[1], z: p.p[2], size: b.vol, color: MATS[b.mat].color, dir: this.velAt(id) });
    for (const i of this.adj[id]) if (this.stress.alive[i]) { this.stress.cut(i); this.brokenJoints++; }
    this.detach(id); this.owner[id] = -2; this.wrecked++; this.burning.delete(id); this.lastMove = this.time;
    if (o === -1) { this.stress.remove(id); this.fallen++; return; }
    const B = this.bodies[o]!; B.blocks = B.blocks.filter(q => q !== id); if (!B.blocks.length) { this.world.removeRigidBody(B.rb); this.bodies[o] = null; this.live--; } else this.split(o);
  }
  /** Spend energy on a block. Returns what is left over once it has broken, or 0. */
  private bite(id: number, energy: number): number { const l = this.life[id]; if (energy < l) { this.life[id] = l - energy * 0.8; return 0; } this.life[id] = 0; this.wreck(id); return energy - l; }

  /** How many more times the ruins may be re-checked for a delayed collapse. */
  private settles = 0;
  setEngine(e: Engine | null, place?: Place): void { this.engine = e; if (place) this.place = place; this.engineAcc = 0; this.hitsSeen = 0; this.engineBroke = 0; }
  toWorld(x: number, y: number, z: number): V3 { const { x: X, y: Y, z: Z, yaw } = this.place, c = Math.cos(yaw), s = Math.sin(yaw); return [X + c * x + s * z, Y + y, Z - s * x + c * z]; }
  fire(practice = false): void { if (this.engine && !this.engine.fired) { if (this.engine.type === 'ram') { this.reseat(); this.settles = 4; } this.practice = practice; this.engine.fire(); } }

  launch(p: V3, v: V3, mass: number, ammo: Ammo, bolt = false, practice = false): Shot {
    if (!practice) { this.reseat(); this.settles = 4; }
    const r = bolt ? 0.11 + mass * 0.0015 : radiusOf(mass, ammo.density), rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...p).setLinvel(...v).setCcdEnabled(true).setAngularDamping(bolt ? 3 : 0.4).setAngvel(bolt ? { x: 0, y: 0, z: 0 } : { x: v[2] * 0.1, y: 0, z: -v[0] * 0.1 }));
    const d = (bolt ? RAPIER.ColliderDesc.ball(r) : RAPIER.ColliderDesc.ball(r)).setMass(mass).setFriction(0.7).setRestitution(0.12).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(200);
    d.setCollisionGroups(0x0002fffb);
    if (practice) d.setMass(1.5);
    const c = this.world.createCollider(d, rb), s: Shot = { rb, mass, r, ammo, bolt, k: dragFactor(mass, ammo.density, bolt), v, age: 0, hits: 0, path: [...p], done: false, practice, was: p, landed: null, struck: -1, bounced: false };
    this.shotHandle.set(c.handle, s); this.shots.push(s); this.fx.push({ kind: 'release', x: p[0], y: p[1], z: p[2], size: mass / 100 }); return s;
  }

  /** Take a shot out of the world. */
  /** First thing a ball of this size meets along a path (world points, three numbers each), without moving anything. */
  reach(pts: number[], r: number): { p: V3; block: number; i: number } | null {
    const ball = new RAPIER.Ball(r), q = { x: 0, y: 0, z: 0, w: 1 }; for (let i = 0; i + 5 < pts.length; i += 3) { if (pts[i + 3] < -45) continue; const a = { x: pts[i], y: pts[i + 1], z: pts[i + 2] }, v = { x: pts[i + 3] - a.x, y: pts[i + 4] - a.y, z: pts[i + 5] - a.z }, h = this.world.castShape(a, q, v, ball, 0, 1, true, undefined, undefined, undefined, undefined, c => this.byHandle.has(c.handle)); if (h) { const t = h.time_of_impact; return { p: [a.x + v.x * t, a.y + v.y * t, a.z + v.z * t], block: this.byHandle.get(h.collider.handle)!, i }; } }
    return null;
  }
  /** First stone along a line of sight. */
  sight(o: V3, d: V3): { p: V3; block: number } | null { const h = this.world.castRay(new RAPIER.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2] }), 400, true, undefined, undefined, undefined, undefined, c => this.byHandle.has(c.handle)); return h ? { p: [o[0] + d[0] * h.timeOfImpact, o[1] + d[1] * h.timeOfImpact, o[2] + d[2] * h.timeOfImpact], block: this.byHandle.get(h.collider.handle)! } : null; }
  forget(s: Shot): void { for (const [h, q] of this.shotHandle) if (q === s) this.shotHandle.delete(h); s.done = true; this.world.removeRigidBody(s.rb); const i = this.shots.indexOf(s); if (i >= 0) this.shots.splice(i, 1); }

  private stepEngine(): void {
    const e = this.engine; if (!e) return; if (e.fired && e.done) return; if (!e.fired) return;
    if (e.type === 'ram') { const o = this.toWorld(1, e.params.aim, 0), f = this.toWorld(2, e.params.aim, 0), d = { x: f[0] - o[0], y: 0, z: f[2] - o[2] }, h = this.world.castRay(new RAPIER.Ray({ x: o[0], y: o[1], z: o[2] }, d), 12, true, undefined, undefined, undefined, undefined, c => this.byHandle.has(c.handle)); this.ramDist = e.wallAt = h ? h.timeOfImpact + 1 : 1e9; }
    this.engineAcc += STEP; const was = e.released;
    while (this.engineAcc >= TRUSS_DT) { e.step(); this.engineAcc -= TRUSS_DT; }
    if (e.released && !was) { const r = e.released, p = this.toWorld(r.x, r.y, r.z), a = this.toWorld(r.x + r.vx, r.y + r.vy, r.z + r.vz); if (r.speed > 1) this.launch(p, [a[0] - p[0], a[1] - p[1], a[2] - p[2]], e.shotMass, this.ammo, e.type === 'ballista', this.practice); }
    for (; this.engineBroke < e.truss.broke.length; this.engineBroke++) { const m = e.truss.members[e.truss.broke[this.engineBroke]], x = e.truss.x, p = this.toWorld((x[m.a * 3] + x[m.b * 3]) / 2, (x[m.a * 3 + 1] + x[m.b * 3 + 1]) / 2, (x[m.a * 3 + 2] + x[m.b * 3 + 2]) / 2); this.fx.push({ kind: 'snap', x: p[0], y: p[1], z: p[2], size: m.side * 3 }); }
    for (; this.hitsSeen < e.hits.length; this.hitsSeen++) {
      const h = e.hits[this.hitsSeen], o = this.toWorld(1, h.y, 0), f = this.toWorld(2, h.y, 0), d: V3 = [f[0] - o[0], 0, f[2] - o[2]], ray = this.world.castRay(new RAPIER.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: 0, z: d[2] }), 12, true, undefined, undefined, undefined, undefined, c => this.byHandle.has(c.handle));
      if (!ray) continue; const id = this.byHandle.get(ray.collider.handle)!, t = ray.timeOfImpact, p: V3 = [o[0] + d[0] * t, h.y, o[2] + d[2] * t];
      this.fx.push({ kind: 'hit', x: p[0], y: p[1], z: p[2], size: 1.4, dir: [-d[0], 0.3, -d[2]] }); this.punch(id, h.mass * h.speed * h.speed / 2 * 1.6, [d[0] * h.mass * h.speed, 0, d[2] * h.mass * h.speed], 0.3, 4, p);
    }
  }
  /** A blow: loosen joints, then throw whatever came free. */
  private hitAt: V3 | null = null;
  private punch(id: number, energy: number, J: V3, spread: number, depth: number, at: V3): number {
    energy *= tune.blow;
    const o = this.owner[id]; if (o === -2) return 0; const got = this.strike(id, energy, spread, depth); let tot = 0; for (const e of got.values()) tot += e * e;
    const kick = new Map<number, V3>(); for (const [b, e] of got) kick.set(b, J.map(q => q * e * e / tot) as V3);
    this.hitAt = at; if (o === -1) this.releaseLoose(kick); else if (this.bodies[o]!.blocks.length && !this.shove(o, J, at)) this.split(o, kick); this.hitAt = null; this.lastMove = this.time;
    for (const [b, e] of got) if (b !== id && this.owner[b] !== -2) this.bite(b, e * 0.55);
    return this.bite(id, energy) / tune.blow;
  }

  /** Push a loose piece where it was struck. Always false: it may still split afterwards. */
  private shove(o: number, J: V3, at: V3): boolean { const B = this.bodies[o]!; const m = B.rb.mass(), k = Math.min(1, 14 * m / (Math.hypot(...J) + 1)); B.rb.applyImpulseAtPoint({ x: J[0] * k, y: J[1] * k, z: J[2] * k }, { x: at[0], y: at[1], z: at[2] }, true); return false; }

  ignite(id: number, amount = 1): void { if (MATS[this.castle.blocks[id].mat].burns && this.owner[id] !== -2 && !this.burning.has(id)) this.burning.set(id, amount); }
  private stepFire(): void {
    if (!this.burning.size) return; const tick = Math.round(this.time * 60);
    for (const [id, a] of [...this.burning]) {
      const b = this.castle.blocks[id], rate = MATS[b.mat].burns * STEP / 9, g = a + STEP; this.burning.set(id, g);
      if ((tick + id) % 12 === 0) { const p = this.pose(id); if (p) this.fx.push({ kind: 'burn', x: p.p[0], y: p.p[1], z: p.p[2], size: 1 }); }
      for (const i of this.adj[id]) if (this.stress.alive[i]) { this.stress.hp[i] -= rate; if (this.stress.hp[i] <= 0.03) this.cut(i); const o = this.castle.bonds[i].a === id ? this.castle.bonds[i].b : this.castle.bonds[i].a; if (g > 3 && (tick + i) % 60 === 0 && MATS[this.castle.blocks[o].mat].burns) this.ignite(o, 0); }
      if (tick % 45 === 0) { this.stress.dirty = true; this.lastMove = this.time; }
      if (g > 20) this.burning.delete(id);
    }
    if (tick % 15 === 0) { this.releaseLoose(); }
  }

  step(): void {
    this.time += STEP; this.stepEngine();
    for (const s of this.shots) if (!s.done) { // air drag
      const v = s.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z), f = 1 - Math.min(0.5, s.k * sp * STEP); s.v = [v.x * f, v.y * f, v.z * f]; s.rb.setLinvel({ x: s.v[0], y: s.v[1], z: s.v[2] }, true); s.age += STEP;
      const p = s.rb.translation(); s.was = [p.x, p.y, p.z]; if (s.hits === 0 || s.path.length < 3) s.path.push(p.x, p.y, p.z);
      if (sp < 0.4 && s.age > 1 || s.age > 14 || p.y < -20) s.done = true;
    }
    let awake = 0;
    for (const b of this.bodies) if (b) { const s = b.rb.isSleeping(); if (s) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.was = null; continue; } if (this.smooth) { const t = b.rb.translation(), r = b.rb.rotation(); b.was = { t: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w] }; } awake++; const v = b.rb.linvel(), w = b.rb.angvel(); b.v = [v.x, v.y, v.z]; b.w = [w.x, w.y, w.z]; if (Math.hypot(...b.v) > 0.6) this.lastMove = this.time; }
    this.peak = Math.max(this.peak, awake);
    this.world.step(this.events); this.shocks(); this.impacts(); this.stepFire(); this.judge();
    if (this.settles > 0 && this.time - this.lastMove > 0.7) { if (this.live && (this.reseat() || this.slump())) this.settles--; else this.settles = 0; }
    this.garrison?.step(); this.battery?.step();
  }

  /** Loose stones that have shifted but still balance in a tall stack do not stay up: the lower ones creep outward and the stack slumps. */
  private slump(): boolean {
    const at: { o: number; p: V3 }[] = []; for (let o = 0; o < this.bodies.length; o++) { const B = this.bodies[o]; if (!B || !B.blocks.length) continue; const id = B.blocks[0], p = this.pose(id)!.p, a = this.startPos[id]; if (Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) > 0.25) at.push({ o, p }); }
    const high = at.filter(q => q.p[1] > this.floorY + 4.5); if (high.length < 4) return false; let x = 0, z = 0; for (const q of high) { x += q.p[0] / high.length; z += q.p[2] / high.length; }
    for (const { o, p } of at) { const dx = p[0] - x, dz = p[2] - z, l = Math.hypot(dx, dz); if (l > 5) continue; const id = this.bodies[o]!.blocks[0], rb = this.bodies[o]!.rb, k = (1.2 + ((id * 7919) % 101) / 101 * 2.6) * rb.mass() / (l + 0.4); rb.applyImpulse({ x: dx * k, y: 0, z: dz * k }, true); }
    this.lastMove = this.time; return true;
  }

  /** A big piece that stops suddenly breaks up under its own weight. */
  private shocks(): void {
    for (let o = 0, n = this.bodies.length; o < n; o++) {
      const B = this.bodies[o]; if (!B || B.blocks.length < 5 || B.quiet > this.time) continue; const v = B.rb.linvel(), w = B.rb.angvel(), dv = Math.hypot(v.x - B.v[0], v.y - B.v[1] + 9.81 * STEP, v.z - B.v[2]) + Math.hypot(w.x - B.w[0], w.y - B.w[1], w.z - B.w[2]) * Math.min(4, Math.cbrt(B.blocks.length) * 0.5); if (dv < 1.1) continue;
      B.quiet = this.time + 0.12; const seen = new Set<number>(); let cut = 0;
      for (const id of B.blocks) for (const i of this.adj[id]) { if (seen.has(i) || !this.stress.alive[i]) continue; seen.add(i); const b = this.castle.bonds[i], m = Math.min(this.castle.blocks[b.a].mass, this.castle.blocks[b.b].mass), T = MATS[b.mat].tough * b.area; this.stress.hp[i] -= 0.5 * m * dv * dv / T * (0.25 + ((i * 7919) % 97) / 97); if (this.stress.hp[i] <= 0) { this.cut(i); cut++; } }
      if (cut) { // burst outward: crushed stone pushes its neighbours aside
        const t = B.rb.translation(), kick = new Map<number, V3>(); for (const id of B.blocks) { const p = this.pose(id)!.p, x = p[0] - t.x, z = p[2] - t.z, l = Math.hypot(x, z) + 0.5, m = this.castle.blocks[id].mass * Math.min(2.2, dv * 0.55), q = ((id * 7919) % 101) / 101, low = Math.max(0.15, 1 - Math.max(0, p[1] - 2) / 9); kick.set(id, [x / l * m * q * low, 0, z / l * m * (1 - q) * low]); }
        this.lastMove = this.time; this.split(o, kick); }
    }
  }

  private impacts(): void {
    const list: { a: number; b: number; f: number; d: V3 }[] = [];
    this.events.drainContactForceEvents(e => { const d = e.maxForceDirection(); list.push({ a: e.collider1(), b: e.collider2(), f: e.totalForceMagnitude(), d: [d.x, d.y, d.z] }); });
    list.sort((p, q) => q.f - p.f); let budget = 24;
    for (const { a, b, f } of list) {
      const s = this.shotHandle.get(a) ?? this.shotHandle.get(b);
      if (s) { this.shotHit(s, this.byHandle.get(this.shotHandle.has(a) ? b : a)); continue; }
      if (budget <= 0) continue;
      const i = this.byHandle.get(a), j = this.byHandle.get(b), va = i !== undefined ? this.velAt(i) : [0, 0, 0] as V3, vb = j !== undefined ? this.velAt(j) : [0, 0, 0] as V3;
      const rel = Math.hypot(va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]), E = Math.min(f * STEP * rel * 0.5, 4e5); if (rel < 1.5 || E < 900) continue;
      budget--; const p = this.pose(i ?? j!); if (p && this.fx.length < 220) this.fx.push({ kind: 'land', x: p.p[0], y: Math.max(0.1, p.p[1] - 0.5), z: p.p[2], size: Math.min(3, E / 25000 + 0.4) });
      for (const id of [i, j]) if (id !== undefined && this.owner[id] !== -2) { const o = this.owner[id]; this.strike(id, E * (o === -1 ? 0.35 : 0.5), 0.4, 4); if (o === -1) this.releaseLoose(); else this.split(o); if (this.owner[id] !== -2) this.bite(id, E * 0.035); }
    }
  }
  private velAt(id: number): V3 { const o = this.owner[id]; if (o < 0) return [0, 0, 0]; const B = this.bodies[o]; if (!B) return [0, 0, 0]; const p = this.pose(id)!.p, t = B.rb.translation(), r = [p[0] - t.x, p[1] - t.y, p[2] - t.z], w = B.w; return [B.v[0] + w[1] * r[2] - w[2] * r[1], B.v[1] + w[2] * r[0] - w[0] * r[2], B.v[2] + w[0] * r[1] - w[1] * r[0]]; }

  private shotHit(s: Shot, id: number | undefined): void {
    const v = s.v, sp = Math.hypot(...v), p = s.rb.translation(), first = s.hits === 0; if (sp < 3) return; s.hits++; if (first) s.landed = [p.x, p.y, p.z]; if (s.struck < 0 && id !== undefined && !this.castle.blocks[id].fixed) { s.struck = id; s.bounced = !first; }
    if (first) { s.rb.setAngularDamping(3); s.rb.setLinearDamping(0.35); }
    if (first || sp > 8) this.fx.push({ kind: 'hit', x: p.x, y: p.y, z: p.z, size: Math.min(2.5, s.mass * sp * sp / 50000 + 0.4), dir: [-v[0] / sp, 0.4, -v[2] / sp] });
    if (id === undefined || this.owner[id] === -2 || s.practice) { if (s.ammo.fire && first && !s.practice) this.douse(s, p); return; }
    if (this.castle.blocks[id].fixed) { if (s.ammo.fire && first) this.douse(s, p); return; }
    const E = s.mass * sp * sp / 2 * s.ammo.hard, net = s.ammo.id === 'rubble';
    if (s.ammo.fire && first) this.douse(s, p);
    const force = s.bolt ? 1.7 : 1, left = this.punch(id, E * force, v.map(q => q * s.mass * 2.5) as V3, net ? 0.75 : s.bolt ? 0.2 : 0.42, net ? 6 : s.bolt ? 3 : 5, [p.x, p.y, p.z]) / force / s.ammo.hard;
    if (net) { const near = this.castle.blocks.filter(b => !b.fixed && b.id !== id && this.owner[b.id] !== -2 && Math.hypot(b.c[0] - p.x, b.c[1] - p.y, b.c[2] - p.z) < 2.4); for (const b of near) this.bite(b.id, E * tune.blow * 0.5); this.releaseLoose(); }
    // a stone that broke something carries on, slower
    const keep = left > 0 && !net ? Math.min(0.85, Math.sqrt(left / (s.mass * sp * sp / 2)) * 0.9) : 0; if (keep) s.rb.setLinvel({ x: v[0] * keep, y: v[1] * keep, z: v[2] * keep }, true); s.v = [v[0] * keep, v[1] * keep, v[2] * keep];
    if (net || s.ammo.fire) { s.done = true; s.rb.setTranslation({ x: 0, y: -30, z: 0 }, false); s.rb.setEnabled(false); }
  }

  /** A fire pot splashes burning pitch on any timber within reach. */
  private douse(s: Shot, p: { x: number; y: number; z: number }): void { const R = 1.6 + s.mass * 0.012; for (const b of this.castle.blocks) { if (!MATS[b.mat].burns) continue; const q = this.pose(b.id); if (!q) continue; const d = Math.hypot(Math.max(0, Math.abs(q.p[0] - p.x) - (b.hi[0] - b.lo[0]) / 2), Math.max(0, Math.abs(q.p[1] - p.y) - (b.hi[1] - b.lo[1]) / 2), Math.max(0, Math.abs(q.p[2] - p.z) - (b.hi[2] - b.lo[2]) / 2)); if (d < R) this.ignite(b.id, 0.5); } }

  /** Load check: overloaded joints open, then fail, a few at a time so a collapse spreads the way real ones do. */
  private judge(): void {
    if (this.wait > 0) { this.wait--; return; }
    if (!this.stress.dirty && this.stress.settled) return;
    if (!this.stress.solve(this.stress.m > 1500 ? 14 : 22)) return;
    const R = this.stress.ratio; let worst = 0; for (let i = 0; i < R.length; i++) if (this.stress.alive[i] && this.standing(i) && R[i] > worst) worst = R[i];
    worst *= tune.load; if (worst <= 1) return;
    const bar = Math.max(1, worst * 0.6) / tune.load; let n = 0;
    for (let i = 0; i < R.length && n < 8; i++) if (this.stress.alive[i] && this.standing(i) && R[i] >= bar) { n++; const b = this.castle.bonds[i]; if (this.stress.mode[i] === 0) this.stress.crack(i); else if (this.stress.mode[i] === 2) { const A = this.castle.blocks[b.a], B = this.castle.blocks[b.b], low = A.fixed ? B : B.fixed ? A : MATS[A.mat].crush !== MATS[B.mat].crush ? (MATS[A.mat].crush < MATS[B.mat].crush ? A : B) : A.c[1] < B.c[1] ? A : B; if (this.owner[low.id] === -1 && low.mat !== 'gold' && !low.fixed) this.wreck(low.id); else this.cut(i); } else this.cut(i); if (n < 4) this.fx.push({ kind: 'crack', x: b.p[0], y: b.p[1], z: b.p[2], size: Math.min(1, worst / 4) }); }
    this.wait = 2; this.lastMove = this.time; this.releaseLoose(this.jostle);
  }
  /** Overloaded stones do not part cleanly: each gets a small sideways shove, always the same for the same stone. */
  private jostle = new Map<number, V3>();
  private floorY = 0;
  standing(i: number): boolean { const b = this.castle.bonds[i]; return this.owner[b.a] === -1 && this.owner[b.b] === -1; }

  /** True when nothing important is moving. */
  get calm(): boolean { return (!this.engine || !this.engine.fired || this.engine.done || !!this.engine.released && this.engine.type !== 'ram') && this.shots.every(s => s.done || s.age > 3 && Math.hypot(...s.v) < 1.5) && this.time - this.lastMove > 1.2 && !this.burning.size && (this.stress.settled && !this.stress.dirty) && this.wait <= 0 && this.settles === 0; }
  /** How far a block has dropped from where it was built. */
  /** A banner is down once it has really fallen: a flag tipped over on top of a standing wall does not count. */
  fell(id: number): boolean { return this.drop(id) > Math.min(3.2, Math.max(0.6, this.startPos[id][1] * 0.45)); }
  drop(id: number): number { const p = this.pose(id); return p ? this.startPos[id][1] - p.p[1] : 99; }
  tilt(id: number): number { const p = this.pose(id); if (!p) return 180; const u = rot(p.q, [0, 1, 0]); return Math.acos(Math.max(-1, Math.min(1, u[1]))) * 180 / Math.PI; }
}

export function rot(q: [number, number, number, number], v: V3): V3 {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}

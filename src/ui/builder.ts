// Build-a-castle: place parts, see how hard they are working, then hold out against ten shots.
import * as THREE from 'three';
import { Castle } from '../sim/castle.ts';
import { Siege } from '../sim/world.ts';
import { assemble, CELL, centre, decode, encode, fits, foot, GRID, heights, kind, MAX_PIECES, ownLevel, PIECES, price, PURSE, type Piece } from '../sim/pieces.ts';
import type { View } from '../render/view.ts';
import { h, ICON } from './dom.ts';

export interface BuildHost { stress: boolean; toggleStress(): void; defend(): void; attack(): void; leave(): void; saved(code: string): void; tick(): void; thud(): void; pause(): void }
export class Builder {
  el: HTMLElement; siege!: Siege; pieces: Piece[] = []; name: string; private undo: Piece[][] = []; private pick = 't'; private turn = 0; private view: View; private host: BuildHost; private ghost = new THREE.Group(); private box: THREE.Mesh; private at: Piece | null = null; private pal = h('section', { class: 'panel build-pal', 'aria-label': 'Parts' }); private bar = h('section', { class: 'panel', id: 'bar' }); private goal = h('section', { class: 'panel', id: 'goal' }); private say = h('div', { class: 'panel off', id: 'say', role: 'status' }); private timer = 0; strain = 0; falls = 0; private grid: THREE.LineSegments; private stressBtn: HTMLButtonElement;
  constructor(view: View, host: BuildHost, name: string, code: string) {
    this.view = view; this.host = host; this.name = name; this.pieces = decode(code);
    this.box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.3, depthWrite: false })); const edge = new THREE.LineSegments(new THREE.EdgesGeometry(this.box.geometry as THREE.BoxGeometry), new THREE.LineBasicMaterial({ color: 0xffe6cc })); this.box.add(edge); this.ghost.add(this.box); this.ghost.visible = false;
    const pts: number[] = [], R = GRID * CELL / 2; for (let i = 0; i <= GRID; i++) { const v = i * CELL - R; pts.push(v, 0.06, -R, v, 0.06, R, -R, 0.06, v, R, 0.06, v); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); this.grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffe2c8, transparent: true, opacity: 0.28 }));
    this.remake(true); view.extra.add(this.ghost, this.grid);
    this.stressBtn = h('button', { class: 'ico', title: 'Stress view (X)', 'aria-label': 'Stress view', html: ICON.stress, onclick: () => { host.toggleStress(); this.paint(); } }); const top = h('div', { id: 'top' }, this.stressBtn, h('button', { class: 'ico', title: 'Pause (P)', 'aria-label': 'Pause', html: ICON.pause, onclick: () => host.pause() }));
    this.pal.append(...PIECES.map(p => h('button', { class: 'piece', 'data-k': p.id, onclick: () => { this.pick = p.id; host.tick(); this.paint(); } }, h('i', { html: `<svg viewBox="0 0 32 32" aria-hidden="true">${p.icon}</svg>`, style: 'display:flex' }), h('div', {}, h('b', {}, p.name), h('span', {}, p.cost ? `${p.cost} crowns · ${p.note}` : p.note)))), h('button', { class: 'piece', 'data-k': 'x', onclick: () => { this.pick = 'x'; host.tick(); this.paint(); } }, h('i', { html: '<svg viewBox="0 0 32 32"><path d="M6 20L18 6l8 8-12 12H9zM12 13l8 8"/></svg>', style: 'display:flex' }), h('div', {}, h('b', {}, 'Remove'), h('span', {}, 'Tap a part to take it away'))));
    this.el = h('div', { style: 'position:absolute;inset:0;pointer-events:none' }, this.goal, this.pal, this.bar, this.say, top); for (const c of this.el.children) (c as HTMLElement).style.pointerEvents = 'auto'; this.paint();
  }
  tell(s: string, secs = 4): void { this.say.textContent = s; this.say.classList.remove('off'); clearTimeout(this.timer); this.timer = window.setTimeout(() => this.say.classList.add('off'), secs * 1000); }
  private remake(first = false): void {
    const c = new Castle(); assemble(c, this.pieces); c.join(); const old = this.siege; this.siege = new Siege(c); this.falls = this.siege.fallen; if (first) this.view.load(ownLevel(this.name, this.pieces), this.siege); else this.view.swap(this.siege); old?.free(); const s = this.siege.stress; this.strain = 0; for (let i = 0; i < s.m; i++) if (s.alive[i] && this.siege.standing(i)) this.strain = Math.max(this.strain, s.ratio[i]);
  }
  private change(next: Piece[]): void { this.undo.push(this.pieces); if (this.undo.length > 60) this.undo.shift(); this.pieces = next; this.remake(); this.host.saved(encode(next)); this.host.thud(); this.paint(); }
  back(): void { const p = this.undo.pop(); if (!p) return; this.pieces = p; this.remake(); this.host.saved(encode(p)); this.host.tick(); this.paint(); }
  rotate(): void { this.turn = (this.turn + 1) % 4; if (this.at) this.show({ ...this.at, r: this.turn }); this.host.tick(); }
  private ray = new THREE.Raycaster();
  /** Which part or cell is under the pointer. */
  private find(px: number, py: number): { cell: [number, number]; block: number } | null {
    const n = new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); this.ray.setFromCamera(n, this.view.cam); const o = this.ray.ray.origin, d = this.ray.ray.direction; let best = d.y < 0 ? -o.y / d.y : 1e9, block = -1; const hit = new THREE.Vector3(), bx = new THREE.Box3();
    for (const b of this.siege.castle.blocks) { if (b.fixed) continue; bx.min.set(...b.lo); bx.max.set(...b.hi); if (this.ray.ray.intersectBox(bx, hit)) { const t = hit.distanceTo(o); if (t < best) { best = t; block = b.id; } } } if (best > 1e8) return null;
    if (block >= 0) { const b = this.siege.castle.blocks[block]; hit.copy(d).multiplyScalar(best + 0.05).add(o); hit.x = Math.max(b.lo[0] + 0.01, Math.min(b.hi[0] - 0.01, hit.x)); hit.z = Math.max(b.lo[2] + 0.01, Math.min(b.hi[2] - 0.01, hit.z)); } else hit.copy(d).multiplyScalar(best).add(o); return { cell: [Math.floor(hit.x / CELL + GRID / 2), Math.floor(hit.z / CELL + GRID / 2)], block };
  }
  hover(px: number, py: number): void { const f = this.find(px, py); if (!f) { this.show(null); return; } if (this.pick === 'x') { const i = this.partOf(f.block); this.show(i >= 0 ? this.pieces[i] : null, i); return; } this.show(this.put(f.cell)); }
  private partOf(block: number): number { return block < 0 ? -1 : +this.siege.castle.blocks[block].tag.slice(1) || (this.siege.castle.blocks[block].tag === 'p0' ? 0 : this.siege.castle.blocks[block].tag === 'banner' ? this.pieces.findIndex(p => p.k === 'B') : -1); }
  private put(cell: [number, number]): Piece { const p: Piece = { k: this.pick, x: cell[0], z: cell[1], r: this.turn }, [, , w, d] = foot(p); p.x = Math.max(0, Math.min(GRID - w, cell[0] - (w > 1 ? Math.floor((w - 1) / 2) : 0))); p.z = Math.max(0, Math.min(GRID - d, cell[1] - (d > 1 ? Math.floor((d - 1) / 2) : 0))); if (p.k !== 'b') p.r &= 1; return p; }
  private show(p: Piece | null, existing = -1): void { this.at = p; this.ghost.visible = !!p; if (!p) return; const K = kind(p.k)!, [, , w, d] = foot(p), [x, z] = centre(p), H = heights(this.pieces), y = existing >= 0 ? H.y[existing] : heights([...this.pieces, p]).y[this.pieces.length], bad = existing >= 0 || !this.allowed(p); this.box.scale.set(w * CELL * 0.98, K.h, d * CELL * 0.98); this.box.position.set(x, y + K.h / 2, z); (this.box.material as THREE.MeshBasicMaterial).color.set(bad ? 0xe2485b : 0xffd9b0); }
  private allowed(p: Piece): boolean { const y = heights([...this.pieces, p]).y[this.pieces.length]; return fits(p) && y + kind(p.k)!.h <= 21 && this.pieces.length < MAX_PIECES && price(this.pieces) + kind(p.k)!.cost <= PURSE; }
  tap(px: number, py: number): void {
    const f = this.find(px, py); if (!f) return; if (this.pick === 'x') { const i = this.partOf(f.block); if (i >= 0) this.change(this.pieces.filter((_, k) => k !== i)); this.show(null); return; }
    const p = this.put(f.cell); if (!this.allowed(p)) { this.tell(price(this.pieces) + kind(p.k)!.cost > PURSE ? 'Not enough crowns left.' : 'That will not fit there.'); return; } const rest = p.k === 'B' ? this.pieces.filter(q => q.k !== 'B') : this.pieces; this.change([...rest, p]); this.show(null);
    if (this.falls) this.tell('Part of this has nothing holding it up. It will fall as soon as the siege begins.', 5); else if (this.strain > 0.9) this.tell('That is close to breaking under its own weight. Look at the stress view.', 5);
  }
  paint(): void {
    const c = price(this.pieces), flag = this.pieces.some(p => p.k === 'B'), pct = Math.round(this.strain * 100); this.goal.replaceChildren(h('h3', {}, this.name), h('div', { class: 'g num' }, h('b', {}, `${c} of ${PURSE} crowns`), ` · strain ${pct}%`)); this.goal.classList.toggle('over', false);
    for (const b of this.pal.children) b.classList.toggle('on', (b as HTMLElement).dataset.k === this.pick); this.stressBtn.classList.toggle('on', this.host.stress);
    this.bar.replaceChildren(h('button', { class: 'btn', onclick: () => this.rotate() }, 'Turn'), h('button', { class: 'btn', disabled: !this.undo.length, onclick: () => this.back() }, 'Undo'), h('button', { class: 'btn', disabled: !this.pieces.length, onclick: () => { this.change([]); } }, 'Clear'), h('button', { class: 'btn', disabled: !flag, onclick: () => this.host.attack() }, 'Attack it yourself'), h('button', { class: 'btn main', disabled: !flag, onclick: () => this.host.defend() }, 'Defend it')); if (!flag) this.bar.append(h('span', { class: 'small' }, 'Place a banner to begin.'));
  }
  dispose(): void { this.view.extra.remove(this.ghost, this.grid); this.grid.geometry.dispose(); this.box.geometry.dispose(); this.el.remove(); }
}

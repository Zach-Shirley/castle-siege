import './ui/style.css';
import { LEVELS, makeCastle, type Level } from './sim/levels.ts';
import { initPhysics, STEP } from './sim/world.ts';
import { AMMO, type EngineType } from './sim/engines.ts';
import { View, type CamMode } from './render/view.ts';
import { Game, type Trial } from './game.ts';
import { Hud, traceColor, type HudHost } from './ui/hud.ts';
import { h, ICON, slider, stars } from './ui/dom.ts';
import { Sound } from './sound.ts';
import { load, store } from './save.ts';

const save = load(), sound = new Sound(), ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement;
sound.mute = save.mute; sound.volume = save.volume;
const touch = matchMedia('(pointer: coarse)').matches, view = new View(canvas, save.low ?? (touch || (navigator.hardwareConcurrency || 8) <= 4)); view.reduce = save.reduce;
let game: Game | null = null, hud: Hud | null = null, level: Level = LEVELS[0], sandbox = false, paused = false, stress = false, slow = false, autoSlow = 0, acc = 0, last = 0, skipping = false, uiAcc = 0, dialog: HTMLElement | null = null;
const ALL: EngineType[] = ['trebuchet', 'mangonel', 'ballista', 'ram'];
const phone = (): boolean => matchMedia('(max-width:760px),(max-height:520px)').matches;

function inset(): void { const land = innerHeight <= 520 && innerWidth >= 560; view.inset = !hud ? { left: 0, right: 0, bottom: 0 } : land ? { left: 0, right: 330, bottom: 0 } : phone() ? { left: 0, right: 0, bottom: 200 } : { left: 336, right: 0, bottom: 60 }; }
const host: HudHost = {
  get stress() { return stress; }, get slow() { return slow; },
  toggleStress() { stress = !stress; view.setStress(stress); sound.tap(); hud?.paint(); }, toggleSlow() { slow = !slow; sound.tap(); hud?.paint(); },
  camera() { const o: CamMode[] = ['engine', 'castle', 'over']; view.look(o[(o.indexOf(view.mode) + 1) % 3]); sound.tap(); },
  pause() { pause(); }, hint() { hud?.tell(level.hint, 9); sound.tap(); },
  fire() { shoot(false); }, test() { shoot(true); }, skip() { skipping = true; },
  moved() { view.machine?.place(game!.siege.place); live(); if (view.mode === 'castle' && !view.userMoved) return; },
  changed() { live(); hud?.paint(); if (view.mode !== 'engine' && !view.userMoved) view.look('engine'); }, use(t) { game!.use(t); sound.tap(); live(); hud?.paint(); },
  again() { start(level, sandbox); }, next() { const i = LEVELS.indexOf(level); start(LEVELS[Math.min(LEVELS.length - 1, i + 1)], false); }, list() { list(sandbox); }, hover(t) { live(t); }, tick() { sound.tick(); },
};
/** Paths are remembered by design, so they move with the engine when you do. */
function live(hover: Trial | null = null): void {
  const g = game; if (!g) return; const p = g.siege.place, cur = g.trialNow(); for (const t of [...view.traces]) if (t.id < 1000) view.untrace(t.id); const recent = g.trials.slice(-3);
  for (const t of g.trials) { if (!t.path.length) continue; const on = t === cur || t === hover; if (!on && !recent.includes(t)) continue; const q = t.path.slice(); for (let i = 0; i < q.length; i += 3) { q[i] += p.x; q[i + 1] += p.y; q[i + 2] += p.z; } view.trace(t.id, q, parseInt(traceColor(t).slice(1), 16), !on); }
}
function shoot(test: boolean): void {
  const g = game; if (!g || g.phase !== 'setup') return; if (!test && g.overBudget) { hud?.tell('This engine costs more than your budget. Use less timber or a lighter weight.'); return; }
  sound.start(); if (!g.shoot(test)) return; save.last[g.type] = { ...g.now }; store(save); skipping = false; view.look('engine'); sound.loose(g.type); hud?.paint();
}
function attach(g: Game): void {
  g.onEngine = () => { view.setMachine(g.engine, g.type === 'ram' ? 'granite' : g.ammo); };
  g.onLaunch = s => { if (!skipping) view.chase(s); };
  g.onTrial = t => { if (t.broke) hud?.tell(`${t.broke} timber${t.broke > 1 ? 's' : ''} broke. Use thicker timber, more bracing or less power.`, 6); else if (t.notes.length) hud?.tell(t.notes[0], 6); else if (!t.real) hud?.tell(t.range < g.dist - 6 ? `Landed ${(g.dist - t.range).toFixed(0)} m short of the middle of the castle.` : `Flew ${t.range.toFixed(0)} m. The dotted path moves with the engine, so slide it until the path meets your target.`, 7); };
  g.onPhase = () => {
    skipping = false; live(); hud?.paint();
    if (g.phase === 'setup') { if (view.mode !== 'castle' || g.type !== 'ram') view.hold = 1.6; }
    if (g.phase === 'won') { const n = g.stars.filter(Boolean).length, o = save.levels[level.id]; save.levels[level.id] = { stars: Math.max(n, o?.stars ?? 0), shots: Math.min(g.used, o?.shots ?? 99), cost: Math.min(Math.round(g.spent), o?.cost ?? 9999) }; store(save); if (view.machine) view.machine.cheer = 6; sound.win(); view.look('castle'); hud?.finish(g.stars, LEVELS.indexOf(level) >= 0 && LEVELS.indexOf(level) < LEVELS.length - 1); }
    if (g.phase === 'lost') { sound.lose(); hud?.finish(g.stars, false); }
  };
}
function clear(): void { hud?.el.remove(); hud = null; dialog?.remove(); dialog = null; ui.replaceChildren(); paused = false; slow = false; }
function start(l: Level, free: boolean): void {
  clear(); level = l; sandbox = free; view.clear(); game?.dispose(); const use: Level = free ? { ...l, engines: ALL, ammo: Object.keys(AMMO), dist: [Math.min(35, l.dist[0]), 170], side: Math.max(14, l.side) } : l; game = new Game(use, makeCastle(l), free, save.last); view.idleSpin = false; view.load(use, game.siege); attach(game); view.setStress(stress); view.setMachine(game.engine, game.ammo); hud = new Hud(game, host); ui.append(hud.el); inset(); acc = 0; if (!free) hud.tell(l.ask, 5); view.hold = 3.2; location.hash = free ? 'sandbox' : l.id;
}
function backdrop(id: string): void { const l = LEVELS.find(q => q.id === id)!; view.clear(); game?.dispose(); level = l; game = new Game(l, makeCastle(l), false, {}); view.setStress(false); stress = false; view.load(l, game.siege); view.setMachine(game.engine, 'granite'); view.idleSpin = !save.reduce; view.zoom(1.12); inset(); }

const unlocked = (i: number): boolean => i < 3 + LEVELS.filter(l => save.levels[l.id]).length;
function home(first = false): void {
  clear(); if (first || !game || game.used || level.id !== 'crown') backdrop('crown'); inset(); location.hash = ''; const next = LEVELS.find((l, i) => !save.levels[l.id] && unlocked(i)) ?? LEVELS[0], any = Object.keys(save.levels).length > 0;
  ui.append(h('main', { class: 'screen home' }, h('h1', {}, 'Castle', h('br'), 'Siege'), h('p', {}, 'Build the engine. Find what holds the castle up. Bring that down and the rest follows.'), h('div', { class: 'row' }, h('button', { class: 'btn main', onclick: () => go(() => start(next, false)) }, any ? `Continue: ${next.name}` : 'Play'), h('button', { class: 'btn', onclick: () => go(() => list(false)) }, 'Castles'), h('button', { class: 'btn', onclick: () => go(() => list(true)) }, 'Sandbox'), h('button', { class: 'btn', onclick: () => go(settings) }, 'Settings'))));
}
const go = (f: () => void): void => { sound.start(); sound.tap(); f(); };
function list(free: boolean): void {
  clear(); inset(); sandbox = free; const got = LEVELS.reduce((s, l) => s + (save.levels[l.id]?.stars ?? 0), 0), nxt = LEVELS.findIndex((l, i) => !save.levels[l.id] && unlocked(i));
  ui.append(h('main', { class: 'screen list' }, h('div', { class: 'head' }, h('button', { class: 'ico', 'aria-label': 'Back', html: ICON.back, onclick: () => go(() => home()) }), h('h2', {}, free ? 'Sandbox' : 'Castles'), h('span', { class: 'small num' }, free ? 'Any engine, no budget, endless shots' : `${got} of ${LEVELS.length * 3} stars`)), h('div', { class: 'grid' }, ...LEVELS.map((l, i) => { const open = free || unlocked(i), r = save.levels[l.id]; return h('button', { class: 'card' + (!free && i === nxt ? ' next' : ''), disabled: !open, onclick: () => go(() => start(l, free)) }, h('span', { class: 'no num' }, open ? `Castle ${i + 1}` : 'Take more castles to open'), h('h3', {}, l.name), h('span', { class: 'q' }, l.ask), free ? '' : stars(r?.stars ?? 0)); }))));
}
function show(box: HTMLElement, close: () => void): void { dialog?.remove(); dialog = h('div', { class: 'dialog', role: 'dialog', onclick: (e: Event) => { if (e.target === dialog) close(); } }, box); ui.append(dialog); (box.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }); }
const resume = (): void => { dialog?.remove(); dialog = null; paused = false; sound.wake(); };
function pause(): void { if (!hud || !game) return; if (paused) { resume(); return; } paused = true; show(h('div', { class: 'box' }, h('h2', {}, 'Paused'), h('p', {}, level.name), h('div', { class: 'rows' }, h('button', { class: 'btn main', onclick: resume }, 'Carry on'), h('button', { class: 'btn', onclick: () => start(level, sandbox) }, 'Rebuild the castle'), h('button', { class: 'btn', onclick: settings }, 'Settings'), h('button', { class: 'btn', onclick: () => list(sandbox) }, 'All castles'), h('button', { class: 'btn', onclick: () => home() }, 'Title screen'))), resume); }
function settings(): void {
  const inGame = paused, sw = (label: string, get: () => boolean, set: (b: boolean) => void): HTMLElement => { const b = h('button', { class: 'sw' + (get() ? ' on' : ''), role: 'switch', 'aria-checked': String(get()), 'aria-label': label, onclick: () => { set(!get()); b.classList.toggle('on', get()); b.setAttribute('aria-checked', String(get())); store(save); } }); return h('div', { class: 'set' }, label, b); };
  const vol = slider({ label: 'Volume', min: 0, max: 100, step: 5, value: save.volume * 100, unit: '%', on: v => { save.volume = v / 100; sound.volume = save.volume; sound.set(); store(save); } }), close = (): void => { if (inGame) { paused = false; pause(); } else { dialog?.remove(); dialog = null; } };
  show(h('div', { class: 'box' }, h('h2', {}, 'Settings'), sw('Sound', () => !save.mute, b => { save.mute = !b; sound.mute = save.mute; sound.set(); }), vol.el, sw('Slow down on impact', () => save.slowHits, b => { save.slowHits = b; }), sw('Calmer camera', () => save.reduce, b => { save.reduce = b; view.reduce = b; }), sw('Lighter graphics', () => save.low ?? view.low, b => { save.low = b; view.low = b; view.resize(); }), h('p', { class: 'small', style: 'padding-top:10px' }, 'Keys: Space fires, T tests, S slow motion, X stress view, C camera, P pause, M mute.'), h('div', { class: 'rows' }, h('button', { class: 'btn main', onclick: close }, 'Done'))), close);
}

function tick(): void {
  const g = game!, s = g.siege, n0 = s.fx.length; view.snapshot(); g.step(); const far = view.cam.position.length(), rate = slow || autoSlow > 0 ? 0.6 : 1;
  for (let i = n0; i < s.fx.length; i++) { const f = s.fx[i], d = Math.hypot(f.x - view.cam.position.x, f.y - view.cam.position.y, f.z - view.cam.position.z); sound.fx(f, Math.min(d, far + 30), rate); if (f.kind === 'hit') { view.bump(Math.min(0.75, f.size * 0.28)); if (save.slowHits && g.phase === 'fire' && f.size > 0.9 && !skipping && g.lastShot && g.lastShot.hits <= 1) autoSlow = 0.9; } if (f.kind === 'land') view.bump(Math.min(0.2, f.size * 0.05)); }
}
function loop(now: number): void {
  requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const raw = now - last; if (raw < 1000 / 75) return; last = now; const dt = Math.min(0.1, raw / 1000); if (!game || view.lost) { lostNote(); return; }
  if (hud && !paused && view.hold > 0 && game.phase === 'setup') { view.hold -= dt; if (view.hold <= 0 && !view.userMoved) view.look('engine'); }
  autoSlow = Math.max(0, autoSlow - dt); let rate = paused ? 0 : slow ? 0.25 : autoSlow > 0 ? 0.3 : 1, simDt = dt * rate;
  if (skipping && !paused) { const t0 = performance.now(); while (skipping && performance.now() - t0 < 22 && (game.phase === 'test' || game.phase === 'fire')) { tick(); game.siege.fx.length = Math.min(game.siege.fx.length, 60); } acc = 0; simDt = dt; }
  else { acc += simDt; let n = 0; const t0 = performance.now(); while (acc >= STEP && n < 5) { tick(); acc -= STEP; n++; if (performance.now() - t0 > 24) { acc = Math.min(acc, STEP); break; } } if (acc > STEP) acc = STEP; }
  view.render(dt, simDt, Math.min(1, acc / STEP)); uiAcc += dt; if (uiAcc > 0.2) { uiAcc = 0; if (hud && game.phase === 'fire') hud.paint(); sound.update(0.2, game.siege.bodies.reduce((a, b) => a + (b && Math.hypot(...b.v) > 2 ? 1 : 0), 0), paused ? 0 : 0.05); }
}
let note: HTMLElement | null = null; function lostNote(): void { if (note || !view.lost) return; note = h('button', { class: 'dialog', onclick: () => { note?.remove(); note = null; if (view.lost) location.reload(); } }, h('div', { class: 'box' }, h('h2', {}, 'Paused'), h('p', {}, 'The picture was interrupted. Tap to carry on.'))); document.body.append(note); }

// pointer: one finger or left button turns, two fingers or right button slides, wheel and pinch zoom
const P = new Map<number, [number, number]>(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) view.drag(dx, dy, e.buttons === 2 || e.shiftKey); else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.zoom(pinch / d); pinch = d; view.drag(dx / 2, dy / 2, true); } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { P.delete((e as PointerEvent).pointerId); pinch = 0; }); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), t = e.target as HTMLElement; if (k === 'm') { save.mute = !save.mute; sound.mute = save.mute; sound.set(); store(save); hud?.tell(save.mute ? 'Sound off' : 'Sound on', 1.5); return; } if (!hud || !game) { if (k === 'escape' && dialog) { dialog.remove(); dialog = null; } return; } if (k === 'p' || k === 'escape') { pause(); return; } if (paused) return; if (k === ' ' && !(t instanceof HTMLButtonElement)) { e.preventDefault(); if (game.phase === 'fire' || game.phase === 'test') host.skip(); else host.fire(); } else if (k === 't') host.test(); else if (k === 's') host.toggleSlow(); else if (k === 'x') host.toggleStress(); else if (k === 'c') host.camera(); });
addEventListener('resize', () => { inset(); hud?.paint(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.sleep(); if (hud && !paused && game?.phase !== 'won' && game?.phase !== 'lost') pause(); } else if (!paused) sound.wake(); });

await initPhysics(); const id = location.hash.slice(1); home(true); if (id) { const l = LEVELS.find(q => q.id === id); if (l && unlocked(LEVELS.indexOf(l))) start(l, false); } requestAnimationFrame(loop);
// for the checks in tools/: drive the game without waiting for real time
Object.assign(window, { siege: { get game() { return game; }, view, save, start: (q: string, free = false) => start(LEVELS.find(l => l.id === q)!, free), run: (n: number) => { for (let i = 0; i < n; i++) tick(); }, home, list, LEVELS } });

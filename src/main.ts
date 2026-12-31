import './ui/style.css';
import { LEVELS, REGIONS, makeCastle, type Level } from './sim/levels.ts';
import { initPhysics, STEP } from './sim/world.ts';
import { AMMO, type EngineType } from './sim/engines.ts';
import { View, type CamMode } from './render/view.ts';
import { Game, type Trial } from './game.ts';
import { Hud, traceColor, type HudHost } from './ui/hud.ts';
import { h, ICON, slider, stars } from './ui/dom.ts';
import { Sound } from './sound.ts';
import { load, store, type MyCastle } from './save.ts';
import { Builder } from './ui/builder.ts';
import { Defence, WAVES } from './defence.ts';
import { decode, encode, ownLevel, STARTERS } from './sim/pieces.ts';
import { Siege } from './sim/world.ts';

const save = load(), sound = new Sound(), ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement;
sound.mute = save.mute; sound.volume = save.volume;
const touch = matchMedia('(pointer: coarse)').matches, view = new View(canvas, save.low ?? (touch || (navigator.hardwareConcurrency || 8) <= 4)); view.reduce = save.reduce;
let builder: Builder | null = null, war: Defence | null = null, mine: MyCastle | null = null, warHud: HTMLElement | null = null;
let game: Game | null = null, hud: Hud | null = null, level: Level = LEVELS[0], sandbox = false, paused = false, stress = false, slow = false, autoSlow = 0, acc = 0, last = 0, skipping = false, uiAcc = 0, dialog: HTMLElement | null = null;
const ALL: EngineType[] = ['trebuchet', 'mangonel', 'ballista', 'ram'];
const phone = (): boolean => matchMedia('(max-width:760px),(max-height:520px)').matches;

function inset(): void { const land = innerHeight <= 520 && innerWidth >= 560; view.inset = builder || war ? (phone() ? { left: 0, right: 0, bottom: builder ? 150 : 0 } : { left: builder ? 264 : 0, right: 0, bottom: builder ? 60 : 0 }) : !hud ? { left: 0, right: 0, bottom: 0 } : land ? { left: 0, right: 330, bottom: 0, top: 64 } : phone() ? { left: 0, right: 0, bottom: 200 } : { left: 336, right: 0, bottom: 60, top: 50 }; }
const host: HudHost = {
  get stress() { return stress; }, get slow() { return slow; },
  toggleStress() { stress = !stress; view.setStress(stress); sound.tap(); hud?.paint(); }, toggleSlow() { slow = !slow; sound.tap(); hud?.paint(); },
  camera() { const o: CamMode[] = ['engine', 'castle', 'over']; view.look(o[(o.indexOf(view.mode) + 1) % 3]); sound.tap(); },
  pause() { pause(); }, hint() { hud?.tell(level.hint, 9); sound.tap(); },
  fire() { shoot(false); }, test() { shoot(true); }, skip() { skipping = true; },
  moved() { if (game) game.target = null; hud?.settle(); view.machine?.place(game!.siege.place); live(); view.hold = 0; if (view.mode !== 'castle' && view.mode !== 'over') view.look('castle'); },
  changed() { hud?.settle(); live(); hud?.paint(); if (view.mode !== 'engine' && !view.userMoved) view.look('engine'); }, use(t) { hud?.settle(); game!.use(t); sound.tap(); live(); hud?.paint(); },
  again() { start(level, sandbox); }, next() { const i = LEVELS.indexOf(level); start(LEVELS[Math.min(LEVELS.length - 1, i + 1)], false); }, list() { list(sandbox); }, hover(t) { live(t); }, tick() { sound.tick(); },
};
/** Paths are remembered by design, so they move with the engine when you do. */
function live(hover: Trial | null = null): void {
  const g = game; if (!g) return; const at = g.phase === 'setup' ? g.where() : null; hud?.where(at); if (g.phase === 'setup') view.mark(at?.p ?? null, at?.hit); const p = g.siege.place, cur = g.trialNow(); for (const t of [...view.traces]) if (t.id < 1000) view.untrace(t.id); const recent = g.trials.slice(-3);
  for (const t of g.trials) { if (!t.path.length) continue; const on = t === cur || t === hover; if (!on && !recent.includes(t)) continue; const q = t.path.slice(); for (let i = 0; i < q.length; i += 3) { q[i] += p.x; q[i + 1] += p.y; q[i + 2] += p.z; } if (t === cur && at?.hit) q.splice(at.end + 3, q.length, ...at.p); view.trace(t.id, q, parseInt(traceColor(t).slice(1), 16), !on); }
}
/** Point at a stone and the engine moves to hit it. An engine that has not been tested takes its free test shot first. */
function point(x: number, y: number): void {
  const g = game, t = view.under(x, y); if (!g || !hud || paused || g.phase !== 'setup') return; if (!t) { hud.tell(`That spot isn't part of the castle. ${touch ? 'Tap' : 'Click'} its stones to aim.`, 3); return; } g.target = t; sound.tap(); if (g.type !== 'ram' && !g.trialNow()) { shoot(true); hud.tell('A free test shot first, then the engine moves to hit that spot.', 6); return; } aimed();
}
function aimed(): boolean {
  const g = game!, was = g.dist + ' ' + g.side, a = g.aim(); if (!a) return false; view.seen(); view.machine?.place(g.siege.place); live(); hud?.settle(); hud?.paint(); view.hold = 0; if (a.ok && !save.seen.includes('aim')) { save.seen.push('aim'); store(save); } if (a.why) hud?.tell(a.why, 7, true); else if (was !== g.dist + ' ' + g.side) hud?.tell('Aimed. Fire when you are ready.', 3, true); return true;
}
function shoot(test: boolean): void {
  const g = game; if (!g || g.phase !== 'setup') return; if (!test && g.overBudget) { hud?.tell('This engine costs more than your budget. Use less timber or a lighter weight.'); return; }
  sound.start(); if (!g.shoot(test)) return; save.last[g.type] = { ...g.now }; store(save); skipping = false; view.keep(); view.look('engine'); view.mark(null); sound.loose(g.type); hud?.paint();
}
let tested = 0;
function attach(g: Game): void {
  tested = 0;
  g.onEngine = () => { view.setMachine(g.engine, g.type === 'ram' ? 'granite' : g.ammo); };
  g.onLaunch = s => { if (!skipping) { view.release(s); if (save.slowHits && !save.reduce) autoSlow = 0.5; } };
  g.onTrial = t => { if (t.broke) hud?.tell(`${t.broke} timber${t.broke > 1 ? 's' : ''} broke. Use thicker timber, more bracing or less power.`, 6); else if (t.notes.length) hud?.tell(t.notes[0], 6); else if (g.said && (g.phase === 'test' || g.phase === 'fire')) { if (t.real) hud?.tell(g.said, 20, true); else if (!save.levels.watch && g.tests === 1 && !g.target) hud?.tell('The ring marks where the shot lands. It moves with the engine, so slide Distance until it is where you want it.', 14); } };
  g.onPhase = () => {
    skipping = false; live(); hud?.paint(); if (g.phase === 'setup' && tested !== g.tests) { tested = g.tests; aimed(); }
    if (g.phase === 'setup') { if (g.type === 'ram') view.hold = 1.6; else if (!view.restore() && view.mode === 'engine') view.look('castle'); }
    if (g.phase === 'won') { const n = g.stars.filter(Boolean).length, o = save.levels[level.id]; save.levels[level.id] = { stars: Math.max(n, o?.stars ?? 0), shots: Math.min(g.used, o?.shots ?? 99), cost: Math.min(Math.round(g.spent), o?.cost ?? 9999) }; store(save); if (view.machine) view.machine.cheer = 6; sound.win(); view.look('castle'); hud?.finish(g.stars, LEVELS.indexOf(level) >= 0 && LEVELS.indexOf(level) < LEVELS.length - 1); }
    if (g.phase === 'lost') { sound.lose(); hud?.finish(g.stars, false); }
  };
}
function clear(): void { hud?.el.remove(); hud = null; if (builder) { const s = builder.siege; builder.dispose(); builder = null; if (!war) { view.clear(); s.free(); } } if (war) { view.clear(); war.siege.free(); war = null; warHud = null; } dialog?.remove(); dialog = null; ui.replaceChildren(); paused = false; slow = false; }
function start(l: Level, free: boolean): void {
  clear(); level = l; sandbox = free; view.clear(); game?.dispose(); const use: Level = free ? { ...l, engines: ALL, ammo: Object.keys(AMMO), dist: [Math.min(35, l.dist[0]), 170], side: Math.max(14, l.side) } : l; game = new Game(use, makeCastle(l), free, save.last); view.idleSpin = false; view.load(use, game.siege); attach(game); view.setStress(stress); view.setMachine(game.engine, game.ammo); if (l.id !== 'own') mine = null; hud = new Hud(game, host, !free && l === LEVELS[0] && !save.levels.watch); ui.append(hud.el); inset(); acc = 0; if (!free) hud.tell(l === LEVELS[0] && !save.levels.watch ? `${touch ? 'Tap' : 'Click'} the tower where you want to hit it.` : l.ask, l === LEVELS[0] ? 12 : 6); view.hold = !free && l === LEVELS[0] && !save.levels.watch ? Infinity : 3.2; /* the first time, stay on the tower the tip asks for */ location.hash = free ? '' : l.id === 'own' ? `castle=${mine!.code}` : l.id;
}
function backdrop(id: string): void { const l = LEVELS.find(q => q.id === id)!; view.clear(); game?.dispose(); level = l; game = new Game(l, makeCastle(l), false, {}); view.setStress(false); stress = false; view.load(l, game.siege); view.setMachine(game.engine, 'granite'); view.idleSpin = !save.reduce; view.zoom(1.12); inset(); }

const unlocked = (i: number): boolean => i < 3 + LEVELS.filter(l => save.levels[l.id]).length;
function home(first = false): void {
  clear(); if (first || !game || game.used || level.id !== 'crown' || !view.siege || view.siege !== game.siege) backdrop('crown'); inset(); location.hash = ''; const next = LEVELS.find((l, i) => !save.levels[l.id] && unlocked(i)) ?? LEVELS[0], any = Object.keys(save.levels).length > 0;
  ui.append(h('main', { class: 'screen home' }, h('h1', {}, 'Castle', h('br'), 'Siege'), h('p', {}, 'Build the engine. Find what holds the castle up. Bring that down and the rest follows.'), h('div', { class: 'row' }, h('button', { class: 'btn main', onclick: () => go(() => start(next, false)) }, any ? `Continue: ${next.name}` : 'Play'), h('button', { class: 'btn', onclick: () => go(() => list(false)) }, 'Castles'), h('button', { class: 'btn', onclick: () => go(() => list(true)) }, 'Sandbox'), h('button', { class: 'btn', onclick: () => go(yard) }, 'Build a castle'), h('button', { class: 'btn', onclick: () => go(settings) }, 'Settings'))));
}
const go = (f: () => void): void => { sound.start(); sound.tap(); f(); };
function list(free: boolean): void {
  clear(); inset(); sandbox = free; const got = LEVELS.reduce((s, l) => s + (save.levels[l.id]?.stars ?? 0), 0), nxt = LEVELS.findIndex((l, i) => !save.levels[l.id] && unlocked(i));
  ui.append(h('main', { class: 'screen list' }, h('div', { class: 'head' }, h('button', { class: 'ico', 'aria-label': 'Back', html: ICON.back, onclick: () => go(() => home()) }), h('h2', {}, free ? 'Sandbox' : 'Castles'), h('span', { class: 'small num' }, free ? 'Any engine, no budget, endless shots' : `${got} of ${LEVELS.length * 3} stars`)), ...REGIONS.map(R => h('section', { class: 'land' }, h('div', { class: 'land-head' }, h('h3', {}, R.name), h('span', { class: 'small' }, R.about), free ? '' : h('span', { class: 'small num' }, `${LEVELS.filter(l => l.region === R.id && save.levels[l.id]).length} of ${LEVELS.filter(l => l.region === R.id).length} taken`)), h('div', { class: 'grid' }, ...LEVELS.filter(l => l.region === R.id).map(l => { const i = LEVELS.indexOf(l), open = free || unlocked(i), r = save.levels[l.id]; return h('button', { class: 'card' + (!free && i === nxt ? ' next' : ''), disabled: !open, onclick: () => go(() => start(l, free)) }, h('span', { class: 'pic', style: `background-image:url(thumbs/${l.id}.jpg)` }), h('span', { class: 'no num' }, open ? `Castle ${i + 1}` : 'Take more castles to open'), h('h3', {}, l.name), h('span', { class: 'q' }, l.ask), free ? '' : stars(r?.stars ?? 0)); }))))));
}
/** Your own castles. */
function yard(): void {
  clear(); if (!game || view.siege !== game.siege) backdrop('crown'); inset(); const fresh = (name: string, code: string): void => { let n = 1; while (save.castles.some(c => c.name === `Castle ${n}`)) n++; mine = { name: name === 'Empty ground' ? `Castle ${n}` : name, code, best: 0 }; save.castles.push(mine); store(save); build(); };
  ui.append(h('main', { class: 'screen list' }, h('div', { class: 'head' }, h('button', { class: 'ico', 'aria-label': 'Back', html: ICON.back, onclick: () => go(() => home()) }), h('h2', {}, 'Build a castle')), h('div', { class: 'grid' }, ...save.castles.map(c => h('div', { class: 'card' }, h('h3', {}, c.name), h('span', { class: 'q' }, c.best ? `Held for ${c.best} of ${WAVES.length} shots` : 'Not tested yet'), h('div', { class: 'chips' }, h('button', { class: 'chip on', onclick: () => go(() => { mine = c; build(); }) }, 'Open'), h('button', { class: 'chip', onclick: (e: Event) => { const b = e.currentTarget as HTMLElement, url = `${location.origin}${location.pathname}#castle=${c.code}`; navigator.clipboard?.writeText(url).then(() => { b.textContent = 'Copied'; }, () => { prompt('Copy this link', url); }); setTimeout(() => { b.textContent = 'Copy link'; }, 2500); } }, 'Copy link'), h('button', { class: 'chip', onclick: (e: Event) => { const b = e.currentTarget as HTMLElement; if (b.textContent === 'Delete') { b.textContent = 'Delete it?'; setTimeout(() => { b.textContent = 'Delete'; }, 3000); return; } save.castles = save.castles.filter(q => q !== c); store(save); yard(); } }, 'Delete')))), ...[{ name: 'Empty ground', code: '' }, ...STARTERS].map(s => h('button', { class: 'card', onclick: () => go(() => fresh(s.name, s.code)) }, h('span', { class: 'no' }, 'Start from'), h('h3', {}, s.name), h('span', { class: 'q' }, s.code ? 'Ready to change and add to' : '420 crowns and a flat field'))))));
}
function build(): void {
  const m = mine!; if (!save.castles.includes(m)) { save.castles.push(m); store(save); } clear(); view.clear(); game?.dispose(); game = null; view.idleSpin = false; stress = false; view.setStress(false);
  builder = new Builder(view, { get stress() { return stress; }, toggleStress: () => { stress = !stress; view.setStress(stress); sound.tap(); }, defend, attack: () => { start(ownLevel(m.name, decode(m.code)), false); }, leave: yard, saved: c => { if (m.code !== c) { m.code = c; m.best = 0; } store(save); }, tick: () => sound.tap(), thud: () => sound.fx({ kind: 'land', x: 0, y: 0, z: 0, size: 0.7 }, 20, 1), pause }, m.name, m.code); ui.append(builder.el); inset(); location.hash = '';
  if (!save.seen.includes('build')) { save.seen.push('build'); store(save); builder.tell(touch ? 'Pick a part, then tap the ground. Drag to look around.' : 'Pick a part, then click the ground. Drag to look around, R turns a part.', 9); }
}
function defend(): void {
  const l = ownLevel(mine!.name, decode(mine!.code)); clear(); view.clear(); const s = new Siege(makeCastle(l)); view.load(l, s); war = new Defence(s, 11 + mine!.code.length); const w = war; warHud = h('div', { style: 'position:absolute;inset:0;pointer-events:none' }); ui.append(warHud); inset();
  const paint = (): void => { const pips = h('div', { class: 'pips' }); for (let i = 0; i < WAVES.length; i++) pips.append(h('i', { class: i < w.held ? 'gone' : '' })); const g = h('section', { class: 'panel', id: 'goal' }, h('h3', {}, mine!.name), h('div', { class: 'g' }, h('b', {}, `Shot ${Math.min(WAVES.length, w.wave + 1)} of ${WAVES.length}`), ` · ${WAVES[Math.min(WAVES.length - 1, w.wave)].say}`), pips), t = h('div', { id: 'top' }, h('button', { class: 'ico' + (stress ? ' on' : ''), 'aria-label': 'Stress view', html: ICON.stress, onclick: () => { stress = !stress; view.setStress(stress); paint(); } }), h('button', { class: 'ico' + (slow ? ' on' : ''), 'aria-label': 'Slow motion', html: ICON.slow, onclick: () => { slow = !slow; paint(); } }), h('button', { class: 'ico', 'aria-label': 'Pause', html: ICON.pause, onclick: pause })); g.style.pointerEvents = t.style.pointerEvents = 'auto'; warHud!.replaceChildren(g, t); };
  w.onWave = () => { view.setMachine(w.engine, WAVES[w.wave].ammo); if (w.wave) view.look('engine'); paint(); }; w.onLaunch = q => { sound.loose(w.engine!.type); view.release(q); };
  w.onOver = () => { const best = Math.max(mine!.best, w.held), won = w.held >= WAVES.length; mine!.best = best; store(save); view.look('castle'); if (won) sound.win(); else sound.lose(); const t0 = performance.now(), after = (): void => { if (war !== w) return; if (!w.siege.calm && performance.now() - t0 < 9000) { setTimeout(after, 300); return; } warHud!.append(h('div', { class: 'dialog result' }, h('div', { class: 'box', style: 'pointer-events:auto' }, h('h2', {}, won ? 'It held' : w.held ? `Held for ${w.held} shot${w.held > 1 ? 's' : ''}` : 'Down at the first shot'), h('p', {}, won ? 'The banner is still flying after all ten.' : 'Watch where it gave way, then strengthen what that part was leaning on.'), h('div', { class: 'rows' }, h('button', { class: 'btn main', onclick: () => build() }, 'Rebuild'), h('button', { class: 'btn', onclick: () => defend() }, 'Again'), h('button', { class: 'btn', onclick: () => yard() }, 'Your castles'))))); }; setTimeout(after, 1800); };
  w.begin(); view.look('castle', true); view.hold = 0;
}
function show(box: HTMLElement, close: () => void): void { dialog?.remove(); dialog = h('div', { class: 'dialog', role: 'dialog', onclick: (e: Event) => { if (e.target === dialog) close(); } }, box); ui.append(dialog); (box.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }); }
const resume = (): void => { dialog?.remove(); dialog = null; paused = false; sound.wake(); };
function pause(): void { if (!hud && !builder && !war) return; if (paused) { resume(); return; } paused = true; show(h('div', { class: 'box' }, h('h2', {}, 'Paused'), h('p', {}, builder || war ? mine!.name : level.name), h('div', { class: 'rows' }, h('button', { class: 'btn main', onclick: resume }, 'Carry on'), ...(builder ? [] : [h('button', { class: 'btn', onclick: () => war ? build() : start(level, sandbox) }, war ? 'Stop and rebuild' : 'Rebuild the castle')]), ...(level.id === 'own' && hud && mine ? [h('button', { class: 'btn', onclick: () => build() }, 'Change this castle')] : []), h('button', { class: 'btn', onclick: settings }, 'Settings'), h('button', { class: 'btn', onclick: () => builder || war ? yard() : list(sandbox) }, builder || war ? 'Your castles' : 'All castles'), h('button', { class: 'btn', onclick: () => home() }, 'Title screen'))), resume); }
function settings(): void {
  const inGame = paused, sw = (label: string, get: () => boolean, set: (b: boolean) => void): HTMLElement => { const b = h('button', { class: 'sw' + (get() ? ' on' : ''), role: 'switch', 'aria-checked': String(get()), 'aria-label': label, onclick: () => { set(!get()); b.classList.toggle('on', get()); b.setAttribute('aria-checked', String(get())); store(save); } }); return h('div', { class: 'set' }, label, b); };
  const vol = slider({ label: 'Volume', min: 0, max: 100, step: 5, value: save.volume * 100, unit: '%', on: v => { save.volume = v / 100; sound.volume = save.volume; sound.set(); store(save); } }), close = (): void => { if (inGame) { paused = false; pause(); } else { dialog?.remove(); dialog = null; } };
  show(h('div', { class: 'box' }, h('h2', {}, 'Settings'), sw('Sound', () => !save.mute, b => { save.mute = !b; sound.mute = save.mute; sound.set(); }), vol.el, sw('Slow down on impact', () => save.slowHits, b => { save.slowHits = b; }), sw('Calmer camera', () => save.reduce, b => { save.reduce = b; view.reduce = b; }), sw('Lighter graphics', () => save.low ?? view.low, b => { save.low = b; view.low = b; view.resize(); }), h('p', { class: 'small', style: 'padding-top:10px' }, 'Keys: Space fires, T tests, S slow motion, X stress view, C camera, P pause, M mute.'), h('div', { class: 'rows' }, h('button', { class: 'btn main', onclick: close }, 'Done'))), close);
}

function tick(): void {
  const g = war ?? game!, s = g.siege, n0 = s.fx.length; view.snapshot(); g.step(); const far = view.cam.position.length(), rate = slow || autoSlow > 0 ? 0.6 : 1;
  for (let i = n0; i < s.fx.length; i++) { const f = s.fx[i], d = Math.hypot(f.x - view.cam.position.x, f.y - view.cam.position.y, f.z - view.cam.position.z); sound.fx(f, Math.min(d, far + 30), rate); if (f.kind === 'hit') { view.bump(Math.min(0.75, f.size * 0.28)); if (save.slowHits && g.phase === 'fire' && f.size > 0.9 && !skipping && g.lastShot && g.lastShot.hits <= 1) autoSlow = 0.9; } if (f.kind === 'land') view.bump(Math.min(0.2, f.size * 0.05)); }
}
function loop(now: number): void {
  requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const raw = now - last; if (raw < 1000 / 75) return; last = now; const dt = Math.min(0.1, raw / 1000); if (!game && !builder && !war || view.lost) { lostNote(); return; }
  if (builder) { view.render(dt, paused ? 0 : dt, 1); return; }
  if (hud && game && !paused && view.hold > 0 && game.phase === 'setup') { view.hold -= dt; if (view.hold <= 0 && !view.userMoved) view.look('engine'); }
  autoSlow = Math.max(0, autoSlow - dt); let rate = paused ? 0 : slow ? 0.25 : autoSlow > 0 ? 0.3 : 1, simDt = dt * rate;
  if (skipping && !paused && game) { const t0 = performance.now(); while (skipping && performance.now() - t0 < 22 && (game.phase === 'test' || game.phase === 'fire')) { tick(); game.siege.fx.length = Math.min(game.siege.fx.length, 60); } acc = 0; simDt = dt; }
  else { acc += simDt; let n = 0; const t0 = performance.now(); while (acc >= STEP && n < 5) { tick(); acc -= STEP; n++; if (performance.now() - t0 > 24) { acc = Math.min(acc, STEP); break; } } if (acc > STEP) acc = STEP; }
  view.render(dt, simDt, Math.min(1, acc / STEP)); uiAcc += dt; if (uiAcc > 0.2) { uiAcc = 0; if (hud && game?.phase === 'fire') hud.paint(); sound.update(0.2, (war ?? game!).siege.bodies.reduce((a, b) => a + (b && Math.hypot(...b.v) > 2 ? 1 : 0), 0), paused ? 0 : 0.05); }
}
let note: HTMLElement | null = null; function lostNote(): void { if (note || !view.lost) return; note = h('button', { class: 'dialog', onclick: () => { note?.remove(); note = null; if (view.lost) location.reload(); } }, h('div', { class: 'box' }, h('h2', {}, 'Paused'), h('p', {}, 'The picture was interrupted. Tap to carry on.'))); document.body.append(note); }

// pointer: one finger or left button turns, two fingers or right button slides, wheel and pinch zoom
const P = new Map<number, [number, number]>(); let pinch = 0, tapAt: [number, number, number] | null = null;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; tapAt = P.size === 1 && e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; });
canvas.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (tapAt && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) > 7) tapAt = null; if (builder && !paused && (!p || tapAt)) builder.hover(e.clientX, e.clientY); if (e.pointerType === 'mouse' && !p) canvas.style.cursor = hud && game?.phase === 'setup' && view.under(e.clientX, e.clientY) ? 'crosshair' : ''; if (!p || tapAt) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) view.drag(dx, dy, e.buttons === 2 || e.shiftKey); else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.zoom(pinch / d); pinch = d; view.drag(dx / 2, dy / 2, true); } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (n === 'pointerup' && tapAt && builder && !paused) builder.tap((e as PointerEvent).clientX, (e as PointerEvent).clientY); else if (n === 'pointerup' && tapAt && hud) point((e as PointerEvent).clientX, (e as PointerEvent).clientY); tapAt = null; P.delete((e as PointerEvent).pointerId); pinch = 0; }); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), t = e.target as HTMLElement; if (k === 'm') { save.mute = !save.mute; sound.mute = save.mute; sound.set(); store(save); hud?.tell(save.mute ? 'Sound off' : 'Sound on', 1.5); return; } if ((builder || war) && (k === 'p' || k === 'escape')) { pause(); return; } if (builder && !paused) { if (k === 'r') builder.rotate(); else if (k === 'z' || k === 'u') builder.back(); else if (k === 'x') { stress = !stress; view.setStress(stress); builder.paint(); } return; } if (!hud || !game) { if (k === 'escape' && dialog) { dialog.remove(); dialog = null; } return; } if (k === 'p' || k === 'escape') { pause(); return; } if (paused) return; if (k === ' ' && !(t instanceof HTMLButtonElement)) { e.preventDefault(); if (game.phase === 'fire' || game.phase === 'test') host.skip(); else host.fire(); } else if (k === 't') host.test(); else if (k === 's') host.toggleSlow(); else if (k === 'x') host.toggleStress(); else if (k === 'c') host.camera(); });
addEventListener('resize', () => { inset(); hud?.paint(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.sleep(); if ((hud || war) && !paused && game?.phase !== 'won' && game?.phase !== 'lost' && war?.phase !== 'over') pause(); } else if (!paused) sound.wake(); });

await initPhysics(); const id = location.hash.slice(1); home(true); if (id.startsWith('castle=')) { const code = encode(decode(id.slice(7))); if (/B/.test(code)) { mine = { name: 'A shared castle', code, best: 0 }; start(ownLevel(mine.name, decode(code)), false); } } else if (id) { const l = LEVELS.find(q => q.id === id); if (l && unlocked(LEVELS.indexOf(l))) start(l, false); } requestAnimationFrame(loop);
// for the checks in tools/: drive the game without waiting for real time
Object.assign(window, { siege: { get game() { return game; }, get war() { return war; }, get builder() { return builder; }, yard, make: (code: string) => { mine = { name: 'Test', code, best: 0 }; build(); }, defend, encode, view, save, start: (q: string, free = false) => start(LEVELS.find(l => l.id === q)!, free), run: (n: number) => { for (let i = 0; i < n; i++) tick(); }, home, list, LEVELS } });

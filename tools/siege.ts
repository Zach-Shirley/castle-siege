import { Castle } from '../src/sim/castle.ts'; import { Siege, initPhysics } from '../src/sim/world.ts'; import { buildEngine, AMMO } from '../src/sim/engines.ts';
await initPhysics();
const mk = (): Castle => { const c = new Castle(); c.box(-20, -1, -20, 40, 1, 40, 'earth'); c.ring(0, 0, 3, 1, 0, 12, 12, { merlons: true }); c.floor(-1.9, -1.9, 1.9, 1.9, 11, .3); c.wall(-8, 6, 8, 6, 0, 6, 1.4, { merlons: true }); c.banner(0, 11.3, 0); return c.join(); };
const c = mk(); console.log('blocks', c.blocks.length, 'loose', c.loose().length);
let s = new Siege(c); let t = performance.now(); for (let i = 0; i < 60 * 120; i++) s.step(); console.log('idle 2 min: fallen', s.fallen, 'broken', s.brokenJoints, (performance.now() - t).toFixed(0) + 'ms');
const vol = (label: string, shots: [number, number][], mass = 90, sp = 36, ammo = AMMO.granite): void => {
  const c = mk(), s = new Siege(c), out: string[] = []; let worst = 0, tot = 0, n = 0;
  for (const [y, z] of shots) { s.launch([-12, y + 1.2, z], [sp, -1, 0], mass, ammo); let k = 0; do { const t = performance.now(); s.step(); const d = performance.now() - t; worst = Math.max(worst, d); tot += d; n++; k++; } while ((!s.calm || k < 60) && k < 60 * 25); out.push(`${s.fallen}(${(k / 60).toFixed(0)}s)`); }
  const b = c.blocks.find(b => b.tag === 'banner')!; console.log(label, 'fallen after each', out.join(' '), 'banner drop', s.drop(b.id).toFixed(1), 'step avg', (tot / n).toFixed(1), 'worst', worst.toFixed(0), 'peak awake', s.peak, 'bodies', s.live);
};
vol('high', [[8, 0], [8, 0], [8, 0]]); vol('foot', [[1, 0], [1, 1], [1, -1], [1.5, 2]]); vol('foot heavy', [[1, 0], [1, 1.2], [1, -1.2], [1, 2], [1, 0], [2,1.5],[2,-1.5],[1,0],[2,0]], 200, 36); vol('bolt', [[1, 0], [1, 1], [1, -1]], 14, 46); vol('rubble', [[2, 0], [2, 0], [2, 0]], 90, 36, AMMO.rubble);
for (const [ty, p] of [['trebuchet', {}], ['ram', {}]] as const) { const c = mk(), s = new Siege(c); const e = buildEngine(ty, p); s.setEngine(e, { x: ty === 'ram' ? -6.8 : -106, y: 0, z: 0, yaw: 0 }); s.fire(); let k = 0; do { s.step(); k++; } while ((!s.calm || k < 60) && k < 3000); console.log(ty, 'fallen', s.fallen, 'broken', s.brokenJoints, 'hits', e.hits.length, 'secs', k / 60, 'path end', s.shots[0]?.path.slice(-3).map(v => v.toFixed(1)).join()); }

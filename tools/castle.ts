import { Castle } from '../src/sim/castle.ts'; import { Stress } from '../src/sim/stress.ts';
const c = new Castle();
c.box(-20, -1, -20, 40, 1, 40, 'earth');
c.ring(-8, 0, 3, 1, 0, 12, 12, { merlons: true }); c.floor(-10, -2, -6, 2, 0, .3);
c.wall(-5, 0, 5, 0, 0, 7, 1.4, { merlons: true });
c.wall(5.5, 0, 8, 0, 0, 4, 1.4); c.wall(13, 0, 15, 0, 0, 4, 1.4); c.arch(8, 0, 13, 0, 4, 2, .8, 1.4, 9);
let t = performance.now(); c.join(); console.log('blocks', c.blocks.length, 'bonds', c.bonds.length, 'join ms', performance.now() - t);
console.log('loose', c.loose().map(i=>c.blocks[i].c.map(v=>v.toFixed(1)).join()));
const s = new Stress(c); t = performance.now(); s.solve(5000); console.log('iters', s.iters, 'ms', performance.now() - t, 'max', Math.max(...s.ratio));
const top = [...s.ratio].map((r, i) => [r, i]).sort((a, b) => b[0] - a[0]).slice(0, 6); for (const [r, i] of top) console.log(r.toFixed(2), 'mode', s.mode[i], c.bonds[i].p.map(v => v.toFixed(1)).join(), c.bonds[i].area.toFixed(2));
// undermine: remove half the base of the tower
for (const b of c.blocks) if (b.lo[1] < 1.5 && b.c[0] < -8 && b.lo[1] >= 0 && Math.abs(b.c[2]) < 6) { for (let i = 0; i < c.bonds.length; i++) if (c.bonds[i].a === b.id || c.bonds[i].b === b.id) s.cut(i); s.remove(b.id); }
t = performance.now(); s.solve(5000); console.log('undermined iters', s.iters, 'ms', performance.now() - t, 'max', Math.max(...s.ratio), 'over', [...s.ratio].filter(r => r > 1).length);

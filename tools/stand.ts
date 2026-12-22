// Every fortress must stand still, with no loose blocks and a sensible margin of strength.
import { LEVELS, makeCastle } from '../src/sim/levels.ts'; import { Siege, initPhysics } from '../src/sim/world.ts';
await initPhysics(); let bad = 0; const secs = Number(process.argv[2] ?? 60);
for (const l of LEVELS) {
  const c = makeCastle(l), loose = c.loose(), t = performance.now(), s = new Siege(c), st = s.stress; let w = 0, wi = 0; for (let i = 0; i < st.m; i++) if (st.ratio[i] > w) { w = st.ratio[i]; wi = i; }
  const init = performance.now() - t; for (let i = 0; i < secs * 60; i++) s.step(); let over = 0; for (let i = 0; i < c.blocks.length; i++) { const a = c.blocks[i]; for (let j = 0; j < i; j++) { const b = c.blocks[j]; if (!a.box || !b.box || a.box.yaw % 1.5707 > 0.001 || b.box.yaw % 1.5707 > 0.001) continue; let d = 1e9; for (let k = 0; k < 3; k++) d = Math.min(d, Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k])); if (d > 0.06) { over++; if (over < 3) console.log('   overlap', a.mat, a.c.map(v => v.toFixed(1)).join(), '/', b.mat, b.c.map(v => v.toFixed(1)).join(), d.toFixed(2)); } } }
  const ok = !loose.length && s.fallen === 0 && w < 0.85 && !over; if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', l.id.padEnd(9), 'blocks', String(c.blocks.length).padStart(4), 'joints', c.bonds.length, 'loose', loose.length, 'fallen', s.fallen, 'peak load', w.toFixed(2), 'mode', st.mode[wi], c.bonds[wi].p.map(v => v.toFixed(1)).join(), 'it', st.iters, 'overlaps', over, init.toFixed(0) + 'ms'); s.free();
}
console.log(bad ? `${bad} bad` : 'all stand'); process.exitCode = bad ? 1 : 0;

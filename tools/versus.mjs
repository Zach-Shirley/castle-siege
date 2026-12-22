// Fair speed comparison on a busy PC: draws one build, then the other, over and over, and keeps the best and middle times.
// node tools/versus.mjs <other build url> [castle ids]
import { chromium } from 'playwright'; import { spawn } from 'node:child_process';
const here = 'http://localhost:5341/', other = process.argv[2] ?? 'https://zach-shirley.github.io/castle-siege/', ids = (process.argv[3] ?? 'watch,keep,chapel,gate,crown').split(',');
let srv = null; if (!await fetch(here).then(() => true, () => false)) { srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '5341', '--strictPort'], { stdio: 'ignore' }); for (let i = 0; i < 60 && !await fetch(here).then(() => true, () => false); i++) await new Promise(r => setTimeout(r, 150)); }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), bad = [], pages = [];
for (const u of [here, other]) { const p = await b.newPage({ viewport: { width: 1440, height: 860 } }); p.on('console', m => { if (m.type() === 'error') bad.push(m.text().slice(0, 300)); }); p.on('pageerror', e => bad.push(String(e))); await p.goto(u); await p.waitForFunction(() => window.siege); pages.push(p); }
console.log(await pages[0].evaluate(() => { const g = siege.view.gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); window.requestAnimationFrame = f => { window.nextFrame = f; return 0; }; return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })); await pages[1].evaluate(() => { window.requestAnimationFrame = f => { window.nextFrame = f; return 0; }; });
for (const id of ids) for (const mode of ['castle', 'engine']) {
  for (const p of pages) await p.evaluate(async ([id, mode]) => { const v = siege.view; if (v.level?.id !== id) siege.start(id); v.settled = true; v.sharp = 1; v.hold = 0; v.look(mode, true); for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 25)); window.nextFrame?.(performance.now()); } }, [id, mode]);
  const t = [[], []]; for (let k = 0; k < 5; k++) for (let i = 0; i < 2; i++) t[i].push(...await pages[i].evaluate(() => { const v = siege.view, g = v.gl.getContext(), px = new Uint8Array(4), o = []; for (let i = 0; i < 5; i++) { const a = performance.now(); v.gl.render(v.stage.scene, v.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (i) o.push(performance.now() - a); } return o; }));
  const f = a => { a.sort((x, y) => x - y); return `best ${a[0].toFixed(1)}  middle ${a[a.length >> 1].toFixed(1)}`; }; console.log(id.padEnd(9), mode.padEnd(7), 'here', f(t[0]), ' | other', f(t[1]), 'ms');
}
if (bad.length) { console.log('NOT VALID, drawing errors:\n' + bad[0]); process.exitCode = 1; } await b.close(); srv?.kill();

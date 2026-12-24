// Takes the small picture of every castle shown on the list. node tools/thumbs.mjs (needs the dev server on 5341)
import { launch } from './browser.mjs'; import { mkdirSync } from 'node:fs'; mkdirSync('public/thumbs', { recursive: true });
const b = await launch(); try { const p = await b.newPage({ viewport: { width: 560, height: 300 } }); await p.goto('http://localhost:5341/'); await p.waitForFunction(() => window.siege);
for (const id of await p.evaluate(() => siege.LEVELS.map(l => l.id))) { await p.evaluate(id => { siege.start(id); document.getElementById('ui').style.display = 'none'; siege.view.inset = { left: 0, right: 0, bottom: 0 }; siege.view.look('castle', true); siege.view.zoom(0.8); siege.view.hold = 99; }, id); await p.waitForTimeout(1500); await p.screenshot({ path: `public/thumbs/${id}.jpg`, type: 'jpeg', quality: 80 }); }
} finally { await b.close(); }

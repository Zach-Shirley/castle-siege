import { buildEngine, flight, dragFactor, type EngineType, type Params } from '../src/sim/engines.ts';
const show = (type: EngineType, p: Params, label = ''): void => {
  const t0 = performance.now(), e = buildEngine(type, p); if (type === 'ram') e.wallAt = 3.6; e.fire();
  while (!e.done && !(e.released && type !== 'ram' && e.truss.time > (e.released.time + .6))) e.step();
  const r = e.released, f = r && flight(r, dragFactor(e.shotMass, 2650, type === 'ballista')), pk = Math.max(...e.truss.loads(true));
  console.log(type, label, r ? `v ${r.speed.toFixed(1)} ang ${r.angle.toFixed(0)} t ${r.time.toFixed(2)} range ${f!.range.toFixed(0)} kJ ${(r.speed ** 2 * e.shotMass / 2000).toFixed(0)}` : `hits ${e.hits.map(h => h.speed.toFixed(1))}`,
    'peak', pk.toFixed(2), 'broke', e.truss.broke.map(i => e.truss.members[i].kind).join(','), 'cost', e.cost.toFixed(0), 'eff', r && type === 'trebuchet' ? (r.speed ** 2 * e.shotMass / 2 / (e.weightMass * 9.81 * e.params.short * 1.7)).toFixed(2) : '', e.notes.join(' '), (performance.now() - t0).toFixed(0) + 'ms');
};
show('trebuchet', {}); for (const pin of [10, 25, 50, 70]) show('trebuchet', { pin }, 'pin' + pin);
for (const brace of [0, 1, 3]) show('trebuchet', { brace }, 'brace' + brace);
show('trebuchet', { arm: .2 }, 'thin arm'); show('trebuchet', { cw: 12 }, 'cw12'); show('trebuchet', { cw: 12, brace: 0, timber: .12 }, 'cw12 weak');
show('mangonel', {}); for (const stop of [50, 80, 95]) show('mangonel', { stop }, 'stop' + stop); show('mangonel', { brace: 0 }, 'b0'); show('mangonel', { twist: 150 }, 't150'); show('mangonel', { arm: .11 }, 'thin');
show('ballista', {}); show('ballista', { twist: 60 }, 't60'); show('ballista', { arm: .07 }, 'thin');
show('ram', {}); show('ram', { brace: 0 }, 'b0'); show('ram', { log: 3000, timber: .1, brace: 0 }, 'weak');

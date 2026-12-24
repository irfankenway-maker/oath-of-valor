// Plays whole matches with bots only and prints balance numbers.
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
import { Match, playersOn } from '../src/sim/match.js';
import { makePersona } from '../src/sim/personas.js';
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const show = process.argv.includes('--chat'), modes = process.argv.filter((a) => a.startsWith('--mode=')).map((a) => a.slice(7));
for (const mode of modes.length ? modes : ['dom', 'tdm', 'ffa']) for (const { id } of MAP_LIST) {
  const taken = new Set(), map = loadMap(id), n = playersOn(mode, map.size); if (only.length && !only.includes(id)) continue;
  const m = new Match({ map, mode, players: Array.from({ length: n }, (_, i) => ({ p: makePersona(taken, 0.5), team: i % 2 })) });
  const t0 = performance.now(); let chat = 0, worst = 0, did = {}, by = {}, dist = [], life = [], sp = m.ents.map(() => 0);
  while (m.state !== 'over' && m.time < 330) {
    const a = performance.now(); m.step(1 / 60); worst = Math.max(worst, performance.now() - a);
    for (const v of m.vehicles) if (v.alive && v.seats[0]) v.gone = (v.gone || 0) + Math.abs(v.speed) / 60;
    for (const e of m.drain()) { if (e.t === 'chat') { chat++; if (show) console.log(`  [${m.time | 0}s] ${e.from.name}: ${e.text}`); } if (['enter', 'vboom', 'revive', 'gadget', 'supply', 'launch', 'flag', 'mark'].includes(e.t)) { const k = e.t + (e.t === 'vboom' ? `:${e.v.type}:${e.crew}` : e.t === 'gadget' ? ':' + e.kind : ''); did[k] = (did[k] || 0) + 1; } if (e.t === 'crumble') { did.broke = (did.broke || 0) + e.cells.length; if (e.fall) did.fell = (did.fell || 0) + e.cells.length; } if (e.t === 'spawn') sp[e.e.id] = m.time; if (e.t === 'kill') { by[e.w] = (by[e.w] || 0) + 1; life.push(m.time - sp[e.v.id]); if (e.a) dist.push(Math.hypot(e.a.x - e.v.x, e.a.z - e.v.z)); } }
  }
  const road = m.vehicles.map((v) => `${v.type} ${v.gone | 0}m`).join(', ');
  const ks = m.ents.map((e) => `${e.kills}/${e.deaths}`).join(' '), acc = m.ents.reduce((s, e) => s + e.hits, 0) / m.ents.reduce((s, e) => s + e.shots, 0), med = (a) => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(1);
  console.log(mode, id, 'len', m.time | 0, 'score', m.score.join('-'), 'kills', dist.length, 'acc', acc.toFixed(2), 'dist', med(dist), 'short/mid/long', [(d) => d < 18, (d) => d >= 18 && d < 40, (d) => d >= 40].map((f) => Math.round(dist.filter(f).length / dist.length * 100)).join('/'), 'life', med(life), 'chat', chat, 'ms/step', ((performance.now() - t0) / m.tick).toFixed(3), 'worst', worst.toFixed(1), JSON.stringify(did), '\n   ', ks, JSON.stringify(by), road);
}

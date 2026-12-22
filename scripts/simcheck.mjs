// Plays whole matches with bots only and prints balance numbers.
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
import { Match, playersOn } from '../src/sim/match.js';
import { makePersona } from '../src/sim/personas.js';
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const show = process.argv.includes('--chat');
for (const mode of ['tdm', 'dom', 'ffa']) for (const { id } of MAP_LIST) {
  const taken = new Set(), map = loadMap(id), n = playersOn(mode, map.size); if (only.length && !only.includes(id)) continue;
  const m = new Match({ map, mode, players: Array.from({ length: n }, (_, i) => ({ p: makePersona(taken, 0.5), team: i % 2 })) });
  const t0 = performance.now(); let chat = 0, worst = 0, streaks = {}, by = {}, dist = [], life = [], sp = m.ents.map(() => 0);
  while (m.state !== 'over' && m.time < 330) {
    const a = performance.now(); m.step(1 / 60); worst = Math.max(worst, performance.now() - a);
    for (const e of m.drain()) { if (e.t === 'chat') { chat++; if (show) console.log(`  [${m.time | 0}s] ${e.from.name}: ${e.text}`); } if (e.t === 'streak') streaks[e.kind] = (streaks[e.kind] || 0) + 1; if (e.t === 'spawn') sp[e.e.id] = m.time; if (e.t === 'kill') { by[e.w] = (by[e.w] || 0) + 1; life.push(m.time - sp[e.v.id]); if (e.a) dist.push(Math.hypot(e.a.x - e.v.x, e.a.z - e.v.z)); } }
  }
  const ks = m.ents.map((e) => `${e.kills}/${e.deaths}`).join(' '), acc = m.ents.reduce((s, e) => s + e.hits, 0) / m.ents.reduce((s, e) => s + e.shots, 0), med = (a) => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(1);
  console.log(mode, id, 'len', m.time | 0, 'score', m.score.join('-'), 'kills', dist.length, 'acc', acc.toFixed(2), 'dist', med(dist), 'life', med(life), 'chat', chat, 'ms/step', ((performance.now() - t0) / m.tick).toFixed(3), 'worst', worst.toFixed(1), JSON.stringify(streaks), '\n   ', ks, JSON.stringify(by));
}

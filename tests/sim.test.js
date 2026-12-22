import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
import { Match, playersOn, rules } from '../src/sim/match.js';
import { makePersona, zoneName } from '../src/sim/personas.js';
import { ATTACH, WEAPONS, buildWeapon, canAttach, xpFor } from '../src/sim/weapons.js';
const make = (id, mode, human = false) => { const t = new Set(), map = loadMap(id), n = playersOn(mode, map.size); return new Match({ map, mode, loadout: { primary: 'carbine', pAtt: [], secondary: 'p9', sAtt: [], perk: 'runner' }, players: Array.from({ length: n }, (_, i) => ({ p: makePersona(t, 0.5), team: i % 2, isPlayer: human && !i })) }); };
const run = (m, s, f = () => {}) => { const end = m.time + s; while (m.time < end && m.state !== 'over') { m.step(1 / 60); f(m.drain()); } };

for (const { id } of MAP_LIST) test(`${id}: spawns, flags and upstairs are all connected`, () => {
  const m = loadMap(id), a = m.nav.near(m.spawns.a[0], 0, m.spawns.a[1]), goals = [m.nav.near(m.spawns.b[0], 0, m.spawns.b[1]), ...m.flags.map((f) => m.nav.near(f.x, f.y, f.z))];
  for (const g of goals) assert.ok(m.nav.path(a, g)?.length > 5); const up = m.nav.nodes.filter((n) => n.y > 2); if (up.length > 100) assert.ok(m.nav.path(a, up[up.length >> 1]));
});
for (const mode of ['tdm', 'dom', 'ffa']) test(`${mode}: a match reaches an end with fights along the way`, () => {
  const m = make(MAP_LIST[mode.length % 3].id, mode); let kills = 0, chat = 0; run(m, 320, (es) => { for (const e of es) { if (e.t === 'kill') kills++; if (e.t === 'chat') chat++; } });
  assert.equal(m.state, 'over'); assert.ok(kills > 40, `kills ${kills}`); assert.ok(chat > 10, `chat ${chat}`); for (const e of m.ents) { assert.ok(Number.isFinite(e.x + e.y + e.z)); assert.ok(e.y > -0.5 && Math.abs(e.x) <= m.world.hw + 1 && Math.abs(e.z) <= m.world.hd + 1); }
});
test('friendly fire does nothing, enemy fire kills and scores', () => {
  const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, mate = m.ents.find((e) => e !== p && e.team === p.team), foe = m.ents.find((e) => e.team !== p.team); mate.shield = foe.shield = 0; m.hurt(mate, p, 500, 'carbine'); assert.ok(mate.alive); foe.alive || m.spawn(foe); foe.shield = 0; const s = m.score[p.team]; m.hurt(foe, p, 500, 'carbine'); assert.ok(!foe.alive); assert.equal(m.score[p.team], s + 1); assert.equal(p.kills, 1);
});
test('the player only respawns once ready', () => { const m = make('drydock', 'tdm', true); run(m, 5.2); const p = m.player; m.hurt(p, m.ents.find((e) => e.team !== p.team), 500, 'carbine'); run(m, 6); assert.ok(!p.alive); p.ready = true; m.step(1 / 60); assert.ok(p.alive); });
test('streaks are earned in order and can be used', () => { const m = make('station', 'tdm', true); run(m, 5.2); const p = m.player; for (let i = 0; i < 3; i++) { const v = m.ents.find((e) => e.team !== p.team && e.alive); v.shield = 0; m.hurt(v, p, 500, 'carbine'); } assert.deepEqual(p.streaks, ['uav']); assert.ok(m.useStreak(p, 'uav')); assert.ok(m.uavFor(p)); });
test('every weapon builds with every attachment it accepts', () => { for (const w of Object.keys(WEAPONS)) for (const a of Object.keys(ATTACH)) if (canAttach(w, a)) { const b = buildWeapon(w, [a]); assert.ok(b.mag > 0 && b.ads > 0 && b.dmg[0] >= b.dmg[1]); } assert.ok(xpFor(2) > xpFor(1)); });
test('bigger maps take more players, and nobody spawns inside anybody', () => {
  assert.deepEqual(['s', 'm', 'l'].map((s) => playersOn('tdm', s)), [12, 16, 20]); assert.equal(rules('tdm', 'l').limit, 100); assert.equal(MAP_LIST.filter((q) => q.size === 'm').length, 3); assert.equal(MAP_LIST.filter((q) => q.size === 'l').length, 3);
  for (const { id } of MAP_LIST) { const m = make(id, 'tdm'); for (const a of m.ents) for (const b of m.ents) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 0.7, `${id}: ${a.id} and ${b.id}`); }
});
for (const id of ['foundry', 'city']) test(`${id}: a full match works on a bigger map`, () => { const m = make(id, 'dom'); let kills = 0; run(m, 120, (es) => { for (const e of es) if (e.t === 'kill') kills++; }); assert.ok(kills > 50, `kills ${kills}`); });
test('zones have names', () => { for (const { id } of MAP_LIST) assert.equal(typeof zoneName(id, 0, 0), 'string'); });

test('with aim first on, a quick tap raises the sights and then fires one shot', () => {
  for (const gun of ['carbine', 'longbow', 'p9']) {
    const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, c = p.cmd; m.step(1 / 60); p.w[0] = buildWeapon(gun, []); p.w[0].ammo ??= p.w[0].mag; p.w[0].left ??= 0; p.hp = 1e6; const shots = p.shots; let at = -1; Object.assign(c, { raise: true, sprint: true, mz: 1 });
    for (let i = 0; i < 120; i++) { c.fire = i > 20 && i < 24; if (i === 22) assert.equal(p.shots, shots); const n = p.shots; m.step(1 / 60); if (p.shots > n) { assert.ok(p.ads >= 0.9, `${gun} fired at ${p.ads}`); if (at < 0) at = i; } }
    assert.ok(at > 0 && at < 21 + p.w[0].ads * 60 + 6, `${gun} fired at step ${at}`); assert.equal(p.shots, shots + 1); assert.equal(p.ads, 0); assert.ok(p.sprinting || p.hitWall);
  }
});
test('with aim first off, the shot is immediate', () => { const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, n = p.shots; p.cmd.fire = true; m.step(1 / 60); assert.equal(p.shots, n + 1); });

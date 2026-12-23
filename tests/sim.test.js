import { LIMITS, take } from '../src/pace.js';
import { SETS, assign, fresh, repair } from '../src/binds.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
import { Match, playersOn, rules } from '../src/sim/match.js';
import { LEVELS, learn, setLevel, setFree } from '../src/sim/levels.js';
import { KIND, makePersona, zoneName } from '../src/sim/personas.js';
import { ATTACH, WEAPONS, buildWeapon, canAttach, CLS, xpFor } from '../src/sim/weapons.js';
const make = (id, mode, human = false) => { const t = new Set(), map = loadMap(id), n = playersOn(mode, map.size); return new Match({ map, mode, loadout: { primary: 'carbine', pAtt: [], secondary: 'p9', sAtt: [], perk: 'runner' }, players: Array.from({ length: n }, (_, i) => ({ p: makePersona(t, 0.5), team: i % 2, isPlayer: human && !i })) }); };
const run = (m, s, f = () => {}) => { const end = m.time + s; while (m.time < end && m.state !== 'over') { m.step(1 / 60); f(m.drain()); } };

for (const { id } of MAP_LIST) test(`${id}: spawns, flags and upstairs are all connected`, () => {
  const m = loadMap(id), a = m.nav.near(m.spawns.a[0], 0, m.spawns.a[1]), goals = [m.nav.near(m.spawns.b[0], 0, m.spawns.b[1]), ...m.flags.map((f) => m.nav.near(f.x, f.y, f.z))];
  for (const g of goals) assert.ok(m.nav.path(a, g)?.length > 5); const up = m.nav.nodes.filter((n) => n.y > 2); if (up.length > 100) assert.ok(m.nav.path(a, up[up.length >> 1], 0, null, 1e6));
});
for (const mode of ['tdm', 'dom', 'ffa']) test(`${mode}: a match reaches an end with fights along the way`, () => {
  const m = make(MAP_LIST[mode.length % 3].id, mode); let kills = 0, chat = 0; run(m, 320, (es) => { for (const e of es) { if (e.t === 'kill') kills++; if (e.t === 'chat') chat++; } });
  assert.equal(m.state, 'over'); assert.ok(kills > 40, `kills ${kills}`); assert.ok(chat > 10, `chat ${chat}`); for (const e of m.ents) { assert.ok(Number.isFinite(e.x + e.y + e.z)); assert.ok(e.y > -0.5 && Math.abs(e.x) <= m.world.hw + 1 && Math.abs(e.z) <= m.world.hd + 1); }
});
test('friendly fire does nothing, enemy fire kills and scores', () => {
  const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, mate = m.ents.find((e) => e !== p && e.team === p.team), foe = m.ents.find((e) => e.team !== p.team); mate.shield = foe.shield = 0; m.hurt(mate, p, 500, 'carbine'); assert.ok(mate.alive); foe.alive || m.spawn(foe); foe.shield = 0; const s = m.score[p.team]; m.hurt(foe, p, 500, 'carbine'); assert.ok(!foe.alive); assert.equal(m.score[p.team], s + 1); assert.equal(p.kills, 1);
});
test('the player only respawns once ready', () => { const m = make('drydock', 'tdm', true); m.canRevive = () => false; run(m, 5.2); const p = m.player; m.hurt(p, m.ents.find((e) => e.team !== p.team), 500, 'carbine'); run(m, 6); assert.ok(!p.alive); p.ready = true; m.step(1 / 60); assert.ok(p.alive); });
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), big = MAP_LIST.filter((q) => q.size !== 's').map((q) => q.id);
test('only the bigger maps have vehicles, and each side has the same ones', () => {
  for (const { id, size } of MAP_LIST) { const v = make(id, 'dom').vehicles, side = (s) => v.filter((q) => q.side === s).map((q) => q.type).sort(); assert.equal(v.length > 0, size !== 's', id); assert.deepEqual(side(0), side(1)); assert.equal(v.some((q) => q.type === 'tank'), size === 'l', id); }
});
for (const id of big) test(`${id}: every vehicle can be driven off from where it is parked`, () => {
  for (let i = 0; i < make(id, 'dom').vehicles.length; i++) {
    const m = make(id, 'dom', true), p = m.player, v = m.vehicles[i], x = v.x, z = v.z; run(m, 4.2); for (const e of m.ents) if (e !== p) { e.bot = null; if (e.veh) m.leave(e, true); e.x = e.z = 0; } v.team = -1; m.enter(p, v, 0); assert.equal(p.veh, v); let far = 0;
    for (const [mz, mx] of [[1, 0], [-1, 0], [-1, 1], [1, -1], [-1, 1], [1, -1]]) { p.cmd.mz = mz; p.cmd.mx = mx; run(m, 2); far = Math.max(far, Math.hypot(v.x - x, v.z - z)); } assert.ok(far > 4, `${v.type} ${i} moved ${far.toFixed(1)} m`);
  }
});
test('Use gets into the nearest vehicle and out again, and nobody shares a seat', () => {
  const m = make('foundry', 'dom', true), p = m.player; run(m, 5.2); const v = m.vehicles.find((q) => q.side === p.team); for (const e of v.seats) if (e) m.leave(e, true); p.x = v.x + 2; p.z = v.z; assert.equal(m.usable(p).k, 'enter');
  p.cmd.use = true; m.step(1 / 60); assert.equal(p.veh, v); p.cmd.use = false; run(m, 0.3); p.cmd.use = true; m.step(1 / 60); assert.equal(p.veh, null); for (const q of m.vehicles) { const s = q.seats.filter(Boolean); assert.equal(new Set(s).size, s.length); }
});
test('one rocket is not enough for a tank, and when it goes everyone inside goes with it', () => {
  const m = make('city', 'dom', true), p = m.player; run(m, 5.2); const v = m.vehicles.find((q) => q.type === 'tank' && q.side !== p.team); let crew = v.seats.find(Boolean); if (!crew) { crew = m.ents.find((e) => e.team !== p.team && e.alive && !e.veh); m.enter(crew, v, 0); } crew.shield = 0;
  const hp = v.hp; m.hurtVehicle(v, p, 430, 'rocket'); assert.ok(v.alive && v.hp < hp); m.hurtVehicle(v, p, 1e5, 'rocket'); assert.ok(!v.alive); assert.ok(!crew.alive);
});
test('a teammate can bring somebody back before they return by themselves', () => {
  const m = make('market', 'dom', true), p = m.player; run(m, 5.2); const o = m.ents.find((e) => e !== p && e.team === p.team && e.alive), f = m.ents.find((e) => e.team !== p.team); for (const e of m.ents) if (e !== p) e.bot = null; o.shield = 0; p.shield = 99; m.hurt(o, f, 500, 'carbine'); assert.ok(m.canRevive(o)); p.x = o.x + 0.8; p.z = o.z; p.y = o.y;
  let got = 0; p.cmd.use = true; run(m, 3.4, (es) => { got += es.filter((e) => e.t === 'revive').length; }); assert.equal(got, 1); assert.ok(o.alive);
});
test('each class has its own gadget, and Conquest counts tickets down', () => {
  for (const cls of CLS) { const m = make('station', 'dom', true); run(m, 5.2); const p = m.player; p.load = { ...p.load, cls }; m.arm(p); p.shield = 99; const what = []; p.cmd.gad = true; m.step(1 / 60); p.cmd.gad = false; run(m, 1, (es) => what.push(...es)); assert.ok(p.cur === 2 || what.some((e) => e.t === 'gadget' && e.e === p) || p.gadT > 0, cls); }
  const m = make('station', 'dom'), a = [...m.score]; run(m, 90); assert.ok(m.score[0] < a[0] && m.score[1] < a[1]);
});
test('people always come back facing a real direction', () => { const m = make('villa', 'dom'); run(m, 60, () => { for (const e of m.ents) assert.equal(typeof e.yaw, 'number'); }); });
test('every weapon builds with every attachment it accepts', () => { for (const w of Object.keys(WEAPONS)) for (const a of Object.keys(ATTACH)) if (canAttach(w, a)) { const b = buildWeapon(w, [a]); assert.ok(b.mag > 0 && b.ads > 0 && b.dmg[0] >= b.dmg[1]); } assert.ok(xpFor(2) > xpFor(1)); });
test('bigger maps take more players, and nobody spawns inside anybody', () => {
  assert.deepEqual(['s', 'm', 'l'].map((s) => playersOn('tdm', s)), [16, 20, 24]); assert.equal(rules('tdm', 'l').limit, 100); assert.equal(MAP_LIST.filter((q) => q.size === 'm').length, 3); assert.equal(MAP_LIST.filter((q) => q.size === 'l').length, 3);
  for (const { id } of MAP_LIST) { const m = make(id, 'tdm'); for (const a of m.ents) for (const b of m.ents) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 0.7, `${id}: ${a.id} and ${b.id}`); }
});
for (const id of ['foundry', 'city']) test(`${id}: a full match works on a bigger map`, () => { let kills = 0; for (let i = 0; i < 3; i++) run(make(id, 'dom'), 120, (es) => { for (const e of es) if (e.t === 'kill') kills++; }); assert.ok(kills > 150, `kills ${kills} in three matches`); }); // Matches are random: one alone can be quiet.
test('zones have names', () => { for (const { id } of MAP_LIST) assert.equal(typeof zoneName(id, 0, 0), 'string'); });

test('with aim first on, a quick tap raises the sights and then fires one shot', () => {
  for (const gun of ['carbine', 'longbow', 'p9']) {
    const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, c = p.cmd; m.step(1 / 60); p.w[0] = buildWeapon(gun, []); p.w[0].ammo ??= p.w[0].mag; p.w[0].left ??= 0; p.hp = 1e6; const shots = p.shots; let at = -1; Object.assign(c, { raise: true, sprint: true, mz: 1 });
    for (let i = 0; i < 120; i++) { c.fire = i > 20 && i < 24; if (i === 22) assert.equal(p.shots, shots); const n = p.shots; m.step(1 / 60); if (p.shots > n) { assert.ok(p.ads >= 0.9, `${gun} fired at ${p.ads}`); if (at < 0) at = i; } }
    assert.ok(at > 0 && at < 21 + p.w[0].ads * 60 + 6, `${gun} fired at step ${at}`); assert.equal(p.shots, shots + 1); assert.equal(p.ads, 0); assert.ok(p.sprinting || p.hitWall);
  }
});
test('with aim first off, the shot is immediate', () => { const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, n = p.shots; p.cmd.fire = true; m.step(1 / 60); assert.equal(p.shots, n + 1); });
test('harder levels make everybody better, the other side most of all, and good matches push it up', () => {
  const ps = [0, 1].flatMap((team) => Array.from({ length: 40 }, () => ({ p: makePersona(new Set(), 0.5), team }))), avg = (t) => ps.filter((q) => q.team === t).reduce((s, q) => s + q.p.skill, 0) / 40; let was = 0, soft = 9;
  for (const l of Object.keys(LEVELS)) { const o = setLevel(l, 0, ps, 0); assert.ok(avg(1) > was && o.soft < soft, l); was = avg(1); soft = o.soft; } assert.ok(learn(0, 20, 5) > 0 && learn(0, 2, 15) < 0);
});
test('Free Play is very easy, never runs out, and nobody says anything rude', () => {
  const said = [], ps = Array.from({ length: 16 }, (_, i) => (i ? { p: makePersona(new Set(), 0.5), team: i % 2 } : { p: { name: 'Player', clan: '', skill: 0.5, level: 1, talk: 0 }, team: 0, isPlayer: true })), lv = setFree(ps, 0);
  const m = new Match({ map: loadMap('foundry'), mode: 'dom', players: ps, ease: lv.ease, soft: lv.soft, boost: lv.boost, kind: true, loadout: { cls: 'assault', primary: 'carbine', pAtt: [], secondary: 'p9', sAtt: [], perk: 'runner' } }); run(m, 5.2);
  const p = m.player, foe = m.ents.find((e) => e.team === 1); p.shield = 0; const hp = p.hp; m.hurt(p, foe, 40, 'carbine'); assert.equal(hp - p.hp, 10); p.nades = 0; m.step(1 / 60); assert.ok(p.w[0].left > 0 && p.nades > 0); m.chat.heard('you are trash');
  run(m, 200, (es) => said.push(...es.filter((e) => e.t === 'chat').map((e) => e.text.toLowerCase()))); assert.ok(said.length > 10); const all = new Set(Object.values(KIND).flat().map((t) => t.replace(/\{\w+\}/g, '').trim())); for (const t of said) assert.ok(!/\*|wtf|trash|noob|ez\b|loser|sweat/.test(t), t); assert.ok(all.size > 20);
});
test('controller layout: any action goes to any button or stick, and nothing is ever left without one', () => {
  let r = 7; const rnd = (n) => (r = (r * 48271) % 2147483647) % n;
  for (const k of ['foot', 'car']) {
    const all = fresh(), s = all[k], acts = Object.keys(SETS[k]); for (let i = 0; i < 4000; i++) { const a = acts[rnd(acts.length)], stick = a === 'move' || a === 'look', to = stick ? ['LS', 'RS', 'DP'][rnd(3)] : rnd(24), was = s[a]; const ok = assign(s, a, to); if (ok) assert.equal(s[a], to); else assert.equal(s[a], was); assert.deepEqual(repair(JSON.parse(JSON.stringify(all))), all); }
    for (const a of acts) for (let i = 0; i < 16; i++) if (a !== 'move' && a !== 'look') { const q = fresh()[k]; assert.ok(assign(q, a, i)); assert.equal(q[a], i); }
  }
  const f = fresh().foot; assert.deepEqual(assign(f, 'jump', 1), ['crouch']); assert.equal(f.crouch, 0); assert.equal(assign(f, 'jump', 16), null); assert.deepEqual(assign(f, 'move', 'RS'), ['look']); assign(f, 'move', 'DP'); assert.equal(f.gad, 23); assert.ok(assign(f, 'fire', 20));
  assert.deepEqual(repair({ foot: { jump: 1 } }), fresh()); assert.deepEqual(repair(undefined), fresh());
});
test('the frame limiter averages the chosen rate on every screen and never goes above the screen', () => {
  let t = 1e4; for (const hz of [59.94, 60, 90, 120, 144]) for (const f of LIMITS) { t += 5000; let n = 0; for (let i = 0; i < hz * 20; i++) { t += 1000 / hz; if (take(t + Math.sin(i * 7) * 0.4, f)) n++; } const want = Math.min(hz, f || hz); assert.ok(Math.abs(n / 20 - want) < want * 0.02, `${f} on ${hz} Hz gave ${n / 20}`); }
});
test('guns never run dry, special weapons do', () => {
  const m = make('foundry', 'dom', true); run(m, 5.2); const p = m.player; p.shield = 1e4; for (const w of p.w.slice(0, 2)) assert.equal(w.left, Infinity); for (let i = 0; i < 3; i++) { p.w[0].ammo = 0; p.cmd.reload = true; run(m, 4); p.cmd.reload = false; assert.equal(p.w[0].ammo, p.w[0].mag); }
  const e = m.ents.find((q) => q.cls === 'engineer'); assert.ok(Number.isFinite(e.w[2].left));
});
test('teammates revive the player, and nobody can come back while being revived', () => {
  const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player, mate = m.ents.find((e) => e !== p && e.team === p.team); for (const e of m.ents) { e.bot && (e.bot.step = () => {}); if (e !== p) e.shield = 1e4; } p.shield = 0; const spot = [p.x, p.z]; mate.x = p.x + 0.8; mate.z = p.z; mate.y = p.y;
  m.hurt(p, m.ents.find((e) => e.team !== p.team), 500, 'carbine'); assert.ok(!p.alive && m.canRevive(p)); let up = 0; for (let i = 0; i < 60 * 9 && !p.alive; i++) { p.ready = true; mate.cmd.mx = mate.cmd.mz = 0; mate.cmd.use = i > 5; mate.shield = 1e4; m.step(1 / 60); up = i; } assert.ok(p.alive); assert.ok(Math.hypot(p.x - spot[0], p.z - spot[1]) < 2, 'got up where they fell'); assert.ok(up < 60 * 3);
});
test('a teammate comes running when the player goes down', () => {
  let ok = 0; for (let k = 0; k < 6; k++) { const m = make('villa', 'dom', true); run(m, 25); const p = m.player; if (!p.alive) { ok++; continue; } const mate = m.ents.find((e) => e !== p && e.team === p.team && e.alive && !e.veh); if (!mate) { ok++; continue; } const n = m.map.nav.near(mate.x + 5, mate.y, mate.z) || mate; for (const e of m.ents) if (e.team !== p.team) e.shield = 1e4, e.x = m.map.world.hw - 3, e.bot.step = () => {}; p.shield = 0; p.x = n.x; p.y = n.y; p.z = n.z; m.hurt(p, m.ents.find((e) => e.team !== p.team), 500, 'carbine'); for (let i = 0; i < 60 * 11 && !p.alive; i++) m.step(1 / 60); if (p.alive) ok++; } assert.ok(ok >= 4, `${ok} of 6`);
});
test('every squad has a medic, and an engineer where there are vehicles', () => {
  for (const id of ['market', 'city']) { const m = make(id, 'dom'); for (const t of [0, 1]) for (const s of new Set(m.ents.filter((e) => e.team === t).map((e) => e.squad))) { const c = m.ents.filter((e) => e.team === t && e.squad === s).map((e) => e.cls); if (c.length < 3) continue; assert.ok(c.includes('support'), `${id} ${c}`); if (id === 'city') assert.ok(c.includes('engineer'), `${id} ${c}`); } }
});

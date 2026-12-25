import { POOL, camoOpen, count, daily, pick, say as sayGoal } from '../src/goals.js';
import { hold, LIMITS, Pacer, Tuner } from '../src/pace.js';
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
// A Steam Deck with its own limit on: the browser goes on ticking at one rate while the screen runs at another, with room for two waiting pictures between them.
const deck = ({ ticks = 90, screen = 60, limit = 60, told = true, probe = false, gpu = () => 6, sec = 60, off = 0, work = 6, nth = 1, room = 2, stall = 0 }) => { // nth: the Deck lets a new picture through at every nth refresh only
  const p = new Pacer(), out = [], V = nth * 1000 / screen; let q = [], t = 1000, last = 0, free = 0, seed = 7, game = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; if (told) p.hz = screen;
  for (let i = 0; i < sec * ticks; i++) { t += 1000 / ticks; const now = t + (rnd() - 0.5) * 1.4; q = q.filter((x) => x > now); if (probe && i % 1800 === 90 && !p.panel) p.probe(); if (q.length >= room) continue; const d = p.step(now, limit, work); if (!d) continue; game += d; free = Math.max(free, now) + (stall && i > 20 * ticks && i < 20.5 * ticks ? stall : gpu(rnd)); last = Math.max(last + V, off + Math.ceil((free - off) / V) * V); q.push(last); out.push({ now, show: last, d, game, wait: last - now, s: i / ticks }); }
  const o = out.slice(out.length / 6 | 0), a = o[0], z = o.at(-1), held = o.slice(1).map((x, i) => Math.round((x.show - o[i].show) / V)); const shake = Math.sqrt(o.slice(1).reduce((x, y, i) => x + (y.d - (y.show - o[i].show)) ** 2, 0) / held.length); return { p, out, held, shake, d: o.map((x) => x.d), rate: 1000 * held.length / (z.show - a.show), clock: (z.game - a.game) / (z.now - a.now) };
};
// The same, but a refresh held back by a full row comes when there is room and still carries the time of the browser's last beat, as measured in Chrome. busy: from which second, for how long, how long a picture takes the graphics chip then.
const late = ({ room = 3, ms = 6, busy = [0, 0, 0], cpu = 2, cost = 2, base = 8, limit = 60, every = 0, real = 60, hz = 60, off = 0, sec = 40, noise = 0 }) => {
  const p = new Pacer(), out = [], V = 1000 / real, T = 1000 / 90; p.hz = hz; let q = [], k = 0, free = 0, last = 0, at = 0, ready = 0, game = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (at < sec * 1000) { at = Math.max(k * T, ready); q = q.filter((x) => x > at); if (q.length >= room) { at = q.at(-room); q = q.filter((x) => x > at); } k = Math.max(k, Math.floor(at / T + 1e-9)); const now = k++ * T, hot = every ? at > 2e4 && at % (every * 1e3) < busy[1] * 1e3 : at > busy[0] * 1e3 && at < (busy[0] + busy[1]) * 1e3, d = p.step(1000 + now, limit, 6, at - now + base + noise * rnd(), at - Math.max(now, ready) + base + noise * rnd()); if (!d) continue; game += d; ready = at + (hot ? Math.max(cpu, cost) : cost); free = Math.max(free, ready) + (hot ? busy[2] : ms); last = Math.max(last + V, off + Math.ceil((free - off) / V) * V); q.push(last); out.push({ s: at / 1000, wait: last - at, show: last, d, game, at }); }
  return { out, wait: (a, b) => { const o = out.filter((x) => x.s >= a && x.s < b); return o.reduce((x, y) => x + y.wait, 0) / o.length; }, twice: (a, b) => out.filter((x, i) => i && x.s >= a && x.s < b && x.show - out[i - 1].show > V * 1.5).length };
};
test('a busy moment leaves no row of finished pictures behind', () => {
  for (const off of [0, 3, 6, 9, 12, 15]) {
    for (const [c, most] of [[{ busy: [20, 0.5, 40] }, 24], [{ busy: [20, 0.03, 40] }, 24], [{ busy: [20, 0.5, 40], ms: 11 }, 28], [{ busy: [20, 0.5, 40], room: 2 }, 24], [{ busy: [20, 0.3, 6], cpu: 60 }, 24], [{ busy: [20, 0.5, 40], room: 4 }, 36], [{ busy: [20, 0.5, 40], real: 59.94 }, 28], [{ busy: [20, 0.5, 40], cost: 10.5 }, 30], [{ busy: [0, 0.1, 40], every: 3 }, 32]]) {
      const r = late({ ...c, off }), a = r.out.filter((x) => x.s > 21); assert.ok(r.wait(21.5, 40) < most, `${JSON.stringify(c)}: shown ${r.wait(21.5, 40)} ms late`); assert.ok(c.every || Math.max(...a.map((x) => x.d)) < 19, 'no jump'); assert.ok(Math.abs(a.at(-1).game - a[0].game - a.at(-1).at + a[0].at) < 60, 'the game clock stays right');
    }
    for (const c of [{ room: 2, ms: 14 }, { room: 1 }, { noise: 3 }, { room: 2, noise: 3 }, { cost: 10 }]) assert.ok(late({ ...c, off, sec: 60 }).twice(5, 60) < 13, `${JSON.stringify(c)}: pictures left out for nothing`);
  }
  assert.ok(late({ room: 2, busy: [0, 0.012, 6], cpu: 35, every: 2, sec: 60 }).twice(20, 60) < 40, 'a small hitch now and then costs few pictures');
  assert.equal(late({ limit: 30, busy: [20, 0.5, 40] }).out.filter((x) => x.s > 22 && x.d < 33).length, 0, 'two refreshes a picture: nothing to leave out');
  assert.ok(late({ busy: [20, 0.5, 40] }).out.filter((x) => x.s > 20.6 && x.s < 25 && x.d > 18 && x.d < 19).length >= 8, 'the time comes back in small bits');
});
test('60 in the game and 60 on the Deck is an even 60, though the browser still ticks at 90', () => {
  for (const how of [{ told: true }, { told: false, probe: true }]) for (const off of [0, 4, 9, 13]) for (const limit of [60, 0, 90]) { const r = deck({ ...how, off, limit }); assert.ok(r.rate > 59.7, `${r.rate}`); assert.ok(r.held.filter((x) => x !== 1).length <= 5); assert.ok(Math.max(...r.d) < 19 && r.d.filter((x) => Math.abs(x - r.d.at(-1)) > 0.01).length <= 16); assert.ok(Math.abs(r.clock - 1) < 0.003); assert.deepEqual(r.p.shown(60), { hz: 60, rate: 60 }); }
  for (const [ticks, screen, limit, rate] of [[90, 90, 60, 45], [60, 60, 60, 60], [90, 80, 40, 40], [90, 72, 0, 72], [90, 45, 60, 45], [60, 90, 45, 45]]) { const r = deck({ ticks, screen, limit }); assert.ok(Math.abs(r.rate - rate) < 0.6, `${ticks} ticks on ${screen}, limit ${limit}: ${r.rate}`); }
  for (const [screen, nth] of [[80, 1], [90, 1], [80, 2], [90, 2], [90, 3]]) for (const limit of [0, 60, 90]) { const r = deck({ screen, nth, limit }); assert.ok(r.shake < (nth === 1 ? 5 : 1.5), `Deck at ${screen / nth}, game ${limit}: steps are ${r.shake} ms off`); assert.ok(Math.abs(r.clock - 1) < 0.01); } // the Deck's limit at 40, 45 and 30
  for (const screen of [66, 72, 80]) { const r = deck({ screen }); assert.ok(r.held.filter((x) => x !== 1).length < r.held.length * 0.03, `${screen}: ${r.rate}`); assert.ok(Math.abs(r.p.shown(60).rate - screen) < 1); }
  for (const off of [0, 2, 5, 8, 11, 14]) for (const ms of [6, 9, 11, 13, 15]) for (const told of [true, false]) { const heavy = { told, probe: !told, gpu: () => ms, work: ms, off }, r = deck(heavy); assert.ok(r.rate > 59.3, `${ms} ms a picture: ${r.rate}`); if (ms < 11) assert.ok(Math.abs(deck({ ...heavy, screen: 90 }).rate - 45) < 1.5); } // pictures that take most of a refresh
  assert.ok(deck({ room: 1 }).rate > 46); // even with no room for a waiting picture it beats every second refresh
  { const p = new Pacer(); p.probe(); p.hz = 80; let t = 1e3; for (let i = 0; i < 200; i++) p.step(t += i % 2 ? 22 : 11, 60, 5); assert.equal(p.panel, 12.5); }
  { const r = deck({ screen: 90, told: false, probe: true }); assert.ok(Math.abs(r.rate - 45) < 1.5); assert.equal(r.p.shown(60).rate, 45); } // nothing outside holds it back
  { const p = new Pacer(); let t = 1e3, n = 0; const run = (sec) => { n = 0; for (let i = 0; i < sec * 90; i++) if (p.step(t += 1000 / 90, 60, 5)) n++; return n / sec; }; run(3); assert.ok(Math.abs(run(5) - 45) < 1); p.hz = 60; assert.ok(Math.abs(run(5) - 60) < 1); p.hz = 90; assert.ok(Math.abs(run(5) - 45) < 1); } // the limit changed in the Deck's menu mid game
});

// Plays refresh times to the pacer. Returns the times it drew, and the steps it moved the game by.
const paced = (times, f) => { const p = new Pacer(), at = [], by = []; for (const t of times) { const d = p.step(t, f); if (d) { at.push(t); by.push(d); } } return { p, at, by }; };
const gaps = (a) => a.slice(1).map((x, i) => x - a[i]);
test('the frame limiter holds every frame equally long and never goes above the limit', () => {
  for (const hz of [59.94, 60, 60.1, 90, 120, 144]) for (const f of LIMITS) { let t = 1e4; const times = Array.from({ length: hz * 12 | 0 }, (_, i) => (t += 1000 / hz) + Math.sin(i * 7) * 1.5), { at } = paced(times, f), g = gaps(at.slice(60)), want = hold(f, 1000 / hz) * 1000 / hz; assert.ok(g.every((x) => Math.abs(x - want) < 4), `${f} on ${hz} Hz: ${Math.min(...g)} to ${Math.max(...g)}, wanted ${want}`); if (f) assert.ok(1000 / want < f * 1.12 && 1000 / want > 27); }
  assert.equal(hold(60, 1000 / 90), 2); assert.equal(hold(60, 1000 / 60), 1); assert.equal(hold(30, 1000 / 60), 2); assert.equal(hold(90, 1000 / 90), 1); assert.equal(hold(30, 25), 1);
});
test('a limit set outside the game moves the world evenly, on time, and is not halved', () => {
  for (const [hz, cap] of [[60, 45], [90, 60], [60, 40], [90, 45], [80, 40]]) for (const f of hz === 60 ? [0, 60] : [0]) { let t = 1e4, due = 1e4; const times = []; let n = 0; for (let i = 0; i < hz * 20; i++) { t += 1000 / hz; if (t >= due + ((n * 7) % 3 - 1) * 5) { times.push(t); due += 1000 / cap; n++; } } const { at, by } = paced(times, f), b = by.slice(60), m = b.reduce((x, y) => x + y, 0) / b.length; if (f >= cap || !f) assert.ok(at.length > times.length - 12, `${cap} on ${hz}, own ${f}`); assert.ok(b.every((x) => Math.abs(x - m) < m * 0.22), `${cap} on ${hz}: steps ${Math.min(...b)} to ${Math.max(...b)}`); const real = at.at(-1) - at[59]; assert.ok(Math.abs(b.reduce((x, y) => x + y, 0) - real) < 70); }
});
// A screen, a queue of two frames, and a game that takes cpu(random) and gpu(sharpness) milliseconds a frame.
const played = ({ hz, limit = 0, sec = 60, cpu = () => 2, gpu = () => 3, cap = 0, timer = true }) => {
  const p = new Pacer(), T = new Tuner(), out = []; let q = [], t = 1000, free = 0, done = 0, last = 0, due = 0, n = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const end = t + sec * 1000; t < end;) { const R = 1000 / (typeof hz === 'function' ? hz((t - 1000) / 1000) : hz); t += R; q = q.filter((x) => x > t + 1); if (t < free || q.length >= 2) continue; const ms = p.step(t, limit, Math.max(timer ? T.gpu : 0, 2)); if (!ms) continue; const g = gpu(T.scale, (t - 1000) / 1000); free = t + cpu(rnd); done = Math.max(free, done) + g; let up = Math.max(t + Math.ceil((done - t) / R - 1e-3) * R, last + R); if (cap) { while (up < due - 1) up += R; due = Math.max(due, up - 1000 / cap) + 1000 / cap; } q.push(last = up); if (timer && n++ % 3 === 0) T.busy(g); T.step(p.took.at(-1) || ms, p.goal); out.push({ t, s: (t - 1000) / 1000, scale: T.scale }); }
  const g = (a = sec / 2) => gaps(out.filter((o) => o.s > a).map((o) => o.t)); return { p, T, out, gaps: g, rate: (a) => 1000 / (g(a).reduce((x, y) => x + y, 0) / g(a).length) };
};
test('a limit stays even when single frames are heavy, and settles at once when the screen changes', () => {
  for (const [hz, limit, cpu] of [[90, 60, 13], [60, 45, 20], [120, 60, 10], [120, 90, 10]]) for (const share of [0.1, 0.3, 0.5, 0.7]) { const g = played({ hz, limit, cpu: (r) => (r() < share ? cpu : 5) }).gaps(5); assert.ok(Math.max(...g) - Math.min(...g) < 1, `${limit} on ${hz}, ${share} heavy: ${Math.min(...g)} to ${Math.max(...g)}`); }
  for (const [a, b, rate] of [[90, 60, 60], [60, 90, 45], [144, 60, 60], [60, 40, 40]]) { const r = played({ hz: (s) => (s < 20 ? a : b), limit: 60 }); assert.ok(Math.abs(r.rate(21) - rate) < 1, `${a} to ${b}: ${r.rate(21)}`); assert.equal(r.p.shown(60).rate, rate); }
});
test('limits set in both places do not fight', () => {
  for (const [hz, cap, limit, rate] of [[90, 45, 60, 45], [60, 30, 60, 30], [60, 60, 60, 60], [60, 30, 45, 30], [80, 40, 60, 40]]) { const r = played({ hz, cap, limit }); assert.ok(Math.abs(r.rate() - rate) < 1, `${cap} outside and ${limit} inside on ${hz}: ${r.rate()}`); }
});
test('auto graphics stays sharp under a limit, settles on a slow device, and gets the picture back', () => {
  for (const cap of [30, 45, 60]) for (const timer of [true, false]) { const r = played({ hz: 60, cap, timer, gpu: () => 6, sec: 120 }); assert.equal(r.out.at(-1).scale, 1); assert.ok(Math.min(...r.out.map((o) => o.scale)) >= (timer ? 1 : 0.86)); }
  for (const [hz, limit] of [[60, 60], [60, 0], [120, 60], [90, 60]]) for (const ms of [18, 20, 25, 32]) { const r = played({ hz, limit, sec: 200, gpu: (s) => ms * s * s }), g = r.gaps(60), late = g.filter((x) => x > r.p.goal * 1.4).length / g.length; assert.ok(late < 0.02, `${ms} ms, ${limit} on ${hz}: ${late} late`); const o = r.out.filter((x) => x.s > 60); assert.ok(o.every((x) => x.scale === o[0].scale), 'sharpness goes up and down'); }
  { const T = new Tuner(); let seed = 3, tries = 0; for (let i = 0; i < 5000; i++) { seed = (seed * 16807) % 2147483647; const was = T.scale; T.step([12.5, 25, 37.5][seed % 3], 16.7); if (T.scale < was) tries++; } assert.ok(tries <= 2 && T.scale === 1, `a rough 40 from outside: ${tries} tries, ends at ${T.scale}`); }
  const spell = (s, sec) => (sec < 20 ? 34 : 6) * s * s; for (const timer of [true, false]) { const r = played({ hz: 60, limit: 60, sec: 200, timer, gpu: spell }); assert.ok(Math.min(...r.out.map((o) => o.scale)) < 0.8); assert.equal(r.out.at(-1).scale, 1); }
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

/* ---------- walls that break ---------- */
const { Ruins, BLAST } = await import('../src/sim/ruins.js');
for (const { id } of MAP_LIST) test(`${id}: stands by itself until something breaks`, () => { const r = new Ruins(loadMap(id)); r.fresh = new Set(r.parts); r.settle(); assert.ok(r.parts.length > 100, `${r.parts.length} pieces can break`); assert.equal(r.falling.length, 0, 'nothing falls on its own'); });
test('a shell opens a wall that people can then walk through, and the next match gets the map whole', () => {
  const m = make('station', 'tdm'), w = m.world, before = w.boxes.length; m.state = 'live'; let done = false;
  for (const P of m.ruins.parts.filter((q) => q.mat === 'panel' && q.b.y0 < 0.1 && q.b.y1 > 2.2 && Math.min(q.b.x1 - q.b.x0, q.b.z1 - q.b.z0) < 0.5 && Math.max(q.b.x1 - q.b.x0, q.b.z1 - q.b.z0) > 2)) {
    const b = P.b, X = b.x1 - b.x0 > b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, at = (s) => m.map.nav.near(x + (X ? 0 : s), 0, z + (X ? s : 0)), p = at(-1.4), q = at(1.4); if (!p || !q || Math.abs(X ? p.z - z : p.x - x) > 1.8 || Math.abs(X ? q.z - z : q.x - x) > 1.8 || p.y > 0.3 || q.y > 0.3) continue;
    const long = m.map.nav.path(p, q, 0, null, 14000)?.length || 999; if (long < 12) continue; assert.ok(!w.clear(p.x, 1.2, p.z, q.x, 1.2, q.z), 'the wall blocks the view'); m.ruins.blast(x, 1.1, z, ...BLAST.cannon); for (let i = 0; i < 120; i++) m.ruins.step(1 / 60); const a = at(-1.4), c = at(1.4), now = m.map.nav.path(a, c, 0, null, 14000)?.length; assert.ok(now < long && now < 12, `the way is ${now} steps, was ${long}`); assert.ok(w.clear(a.x, 1.2, a.z, c.x, 1.2, c.z), 'and the view is open'); done = true; break;
  }
  assert.ok(done, 'found a wall to test'); assert.notEqual(w.boxes.length, before); const fresh = loadMap('station'); assert.notEqual(fresh, m.map); assert.equal(fresh.world.boxes.length, before);
});
test('what is left of a broken wall still stops people, bullets and eyes', () => {
  for (const id of ['market', 'station']) { const r = new Ruins(loadMap(id)), P = r.parts.find((q) => q.N >= 9 && q.b.y0 < 0.1 && q.tough[0] < 1e8), was = P.b.flags; r.drop([[P, 0]], 0, 0, 0, null); const left = P.cells.filter(Boolean); assert.equal(left.length, P.N - 1); for (const c of left) assert.equal(c.flags, was); assert.ok(was & 7); }
});
test('a floor comes down when the walls under it are gone, and hurts who is below', () => {
  const m = make('station', 'tdm'); m.state = 'live'; const S = m.ruins.parts.filter((p) => p.b.y0 > 2 && p.b.y1 - p.b.y0 < 0.7).sort((a, b) => b.N - a.N)[0], b = S.b, e = m.ents[0]; Object.assign(e, { x: (b.x0 + b.x1) / 2, y: 0, z: (b.z0 + b.z1) / 2, hp: 100, alive: true, shield: 0 });
  const walls = m.ruins.parts.filter((p) => p !== S && p.b.y0 < 0.3 && p.b.y1 > 2 && p.b.x0 < b.x1 + 0.4 && p.b.x1 > b.x0 - 0.4 && p.b.z0 < b.z1 + 0.4 && p.b.z1 > b.z0 - 0.4); m.ruins.drop(walls.flatMap((p) => Array.from({ length: p.N }, (_, i) => [p, i])), b.x0, 1, b.z0, null); for (let i = 0; i < 90; i++) m.stepRuins(1 / 60); assert.ok(S.left < S.N * 0.2, `${S.left} of ${S.N} left`); assert.ok(e.hp < 100, 'hurt by the pieces');
});
test('a tank drives through a wall, a scout car does not get through concrete', () => {
  for (const [type, through] of [['tank', true], ['jeep', false]]) { const m = make('airfield', 'dom'); m.state = 'live'; m.stepDevices = () => {}; const v = m.vehicles.find((q) => q.type === type), P = m.ruins.parts.find((q) => q.mat === 'concrete' && q.b.y0 < 0.1 && q.b.y1 > 0.8 && q.b.y1 < 3 && (() => { const b = q.b, X = b.x1 - b.x0 > b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; return Math.max(b.x1 - b.x0, b.z1 - b.z0) > 2 && m.world.query(x - (X ? 1.4 : 9), 0.5, z - (X ? 9 : 1.4), x + (X ? 1.4 : 9), 2, z + (X ? 9 : 1.4)).length === 1; })()); assert.ok(P, 'a wall with room on both sides');
    const b = P.b, X = b.x1 - b.x0 > b.z1 - b.z0, e = m.ents.find((q) => q.team === v.team); e.bot = null; m.ents.forEach((q) => { if (q !== e) q.alive = false; }); m.vehicles = [v]; Object.assign(v, { x: (b.x0 + b.x1) / 2 - (X ? 0 : 7), z: (b.z0 + b.z1) / 2 + (X ? 7 : 0), yaw: X ? 0 : -Math.PI / 2, vx: 0, vz: 0 }); m.enter(e, v, 0); for (let i = 0; i < 240; i++) { e.cmd.mz = 1; m.stepVehicles(1 / 60); m.stepRuins(1 / 60); }
    const past = X ? v.z < b.z0 - 1 : v.x > b.x1 + 1; assert.equal(past, through, `${type} got ${past ? 'through' : 'stopped'}`); }
});

// Squad orders.
const squad = (m) => m.squadOf(m.player), look = (p, q) => { p.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z)); p.pitch = -0.03; }, safe = (m) => { for (const e of [m.player, ...squad(m)]) e.shield = 1e9; };
test('one press sends the squad to the flag you look at, and they take it', () => {
  let ok = 0; for (let k = 0; k < 3; k++) { const m = make('market', 'dom', true); run(m, 5.2); const p = m.player, f = m.flags.find((q) => q.owner !== p.team && D(q, p) > 20); look(p, f); m.command(p); const o = m.orderOf(p); assert.equal(o.k, 'attack'); assert.equal(o.f, f); assert.ok(squad(m).length >= 2); safe(m); let said = 0; run(m, 40, (es) => { safe(m); for (const e of es) if (e.t === 'radio' && e.from.squad === p.squad) said++; }); assert.ok(said); if (f.owner === p.team) { ok++; assert.notEqual(m.orderOf(p)?.k, 'attack'); } } assert.ok(ok >= 2, `took ${ok} of 3`);
});
test('pressing again goes on to follow me, then hold here', () => {
  const m = make('market', 'tdm', true); run(m, 5.2); const p = m.player; m.command(p); const first = m.orderOf(p).k; run(m, 0.5); m.command(p); run(m, 0.5); m.command(p); assert.ok(['attack', 'follow'].includes(first)); assert.ok(m.orderOf(p)); if (first === 'attack') { assert.equal(m.orderOf(p).k, 'defend'); assert.ok(m.orderOf(p).here); }
});
test('told to follow, the squad keeps up with you while you walk about', () => {
  const ds = []; for (let k = 0; k < 3; k++) { const m = make('villa', 'dom', true); run(m, 5.2); const p = m.player, nav = m.map.nav; m.give1(p, { k: 'follow', x: p.x, y: p.y, z: p.z }); let path = null, i = 0, t = 0;
  run(m, 70, () => { safe(m); if (!path || i >= path.length) { path = nav.path(nav.near(p.x, p.y, p.z), nav.random(), 0, null, 1e6); i = 0; } const q = path?.[i]; if (q) { const d = D(q, p) || 1e-6; if (d < 0.12) i++; else { p.x += (q.x - p.x) / d * 0.07; p.z += (q.z - p.z) / d * 0.07; p.y = q.y; } } if (++t % 60 === 0 && t > 900) for (const e of squad(m)) ds.push(D(e, p)); }); } // one walk can be an unlucky one
  ds.sort((a, b) => a - b); assert.ok(ds[ds.length >> 1] < 22, `half of them within ${ds[ds.length >> 1]} m`);
});
test('no orders in Free-for-All, and an old order ends by itself', () => { let m = make('market', 'ffa', true); run(m, 5.2); m.command(m.player); assert.equal(m.orderOf(m.player), null); m = make('market', 'tdm', true); run(m, 5.2); const p = m.player; m.give1(p, { k: 'defend', here: true, x: p.x, y: p.y, z: p.z }); run(m, 125, () => { p.shield = 1e9; }); assert.ok(m.state === 'over' || !m.orderOf(p)); });
test('a saved controller layout from before squad orders keeps every button', () => {
  const old = fresh(); for (const s in old) delete old[s].order; assert.ok(assign(old.foot, 'jump', 7)); const r = repair(old); assert.equal(r.foot.jump, 7); assert.equal(r.foot.order, 13); old.foot.gad = 13; const q = repair(old); assert.equal(q.foot.gad, 13); assert.equal(q.foot.order, 15);
});

// Challenges and camos.
test('a day has the same three challenges all day, one of each group, and other days differ', () => {
  const seen = new Set(); for (let i = 1; i < 29; i++) { const day = `2027-02-${i}`, a = pick(day); assert.deepEqual(a, pick(day)); assert.deepEqual(a.map((k) => POOL[k][0]), ['gun', 'skill', 'world']); seen.add(a.join()); for (const k of a) assert.match(sayGoal(k), /\d/); } assert.ok(seen.size > 15); assert.ok(!pick('2027-02-03', 1).includes('shotgun'));
});
test('challenges count, pay once, and a finished day opens camos for good', () => {
  const P = { level: 5, guns: {} }, day = '2027-01-01'; daily(P, day); P.daily.ids = ['smg', 'head', 'walls']; const kill = (w, head) => count(P, 'kill', { w, head, medals: [] }, 1, day);
  for (let i = 0; i < 11; i++) assert.equal(kill('wasp').length, 0); kill('carbine'); assert.equal(P.daily.got.smg, 11); assert.equal(kill('wasp').length, 1); assert.equal(kill('wasp').length, 0); for (let i = 0; i < 5; i++) kill('carbine', true); assert.ok(!camoOpen(P, 'wasp', 'dawn')); const last = count(P, 'wall', {}, 99, day); assert.equal(last.length, 2); assert.equal(P.daily.owed, 2000); assert.ok(camoOpen(P, 'wasp', 'dawn')); daily(P, '2027-01-02'); assert.deepEqual(P.daily.got, {}); assert.equal(P.daily.days, 1);
});
test('camos open with kills by that gun only', () => { const P = { guns: { wasp: 30 } }; assert.ok(camoOpen(P, 'wasp', 'dune')); assert.ok(!camoOpen(P, 'wasp', 'gold')); assert.ok(!camoOpen(P, 'viper', 'wood')); assert.ok(camoOpen(P, 'viper', 'gold', true)); });

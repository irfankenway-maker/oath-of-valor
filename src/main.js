import '@fontsource/saira-extra-condensed/800.css';
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/600.css';
import './ui/style.css';
import * as THREE from 'three';
import { Match, MODES, playersOn } from './sim/match.js';
import { MAP_LIST } from './sim/maps.js';
import { calm, makePersona } from './sim/personas.js';
import { killName } from './sim/weapons.js';
import { learn, setLevel, setFree } from './sim/levels.js';
import { SHOT } from './sim/world.js'; import { WEAPONS } from './sim/weapons.js';
import { F, snap } from './view/soldier.js';
import { V as VR, snapVehicle } from './view/garage.js';
import { Stage } from './view/stage.js';
import { minimapImage, minimapPatch } from './view/worldview.js';
import { ambience, ear, engines, initAudio, play, say, setMusic, suspend, ui, vol } from './audio.js';
import { count, today } from './goals.js';
import { award, gunCamo, loadout, profile as P, save, switchFree, freePlay } from './profile.js';
import { clearInput, held, initInput, isTouch, lock, press, read, state as input, touch, release } from './input.js';
import { stickName } from './binds.js';
import { pacer } from './pace.js';
import { apply, onNews, watch } from './update.js';
import { B, initPad, mute, pad, poll, rumble } from './pad.js';
import { step as menuPad } from './ui/padnav.js';
import { badge } from './ui/icons.js';
import * as hud from './ui/hud.js';
import * as layout from './ui/layout.js';
import * as spot from './ui/deploy.js';
import * as scr from './ui/screens.js';

if (window.deck) document.documentElement.classList.add('deck');
const canvas = document.getElementById('gl'), fadeEl = document.getElementById('fade'), boot = document.getElementById('boot'), Q = new URLSearchParams(location.search);
const stage = new Stage(canvas), STEP = 1 / 60, N = F.N, R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { a = (a + Math.PI) % 6.283185; return a < 0 ? a + Math.PI : a - Math.PI; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), hudState = { v: V(), f: 0, fov: 62, over: null, scope: false, gun: null, zoom: 0 };
calm.on = freePlay;
let plan = null, mode = 'boot', m = null, chain = 0, chainAt = -9, later = [], acc = 0, prev, cur, view, T = 0, busy = false, people = [], taken = new Set(), panel = null, killsBy = {}, recT = 0, rec = [], cam3 = null, kc = null, pend = null, lit = 1, litT = 0, flip = false, endT = 0, paused = false, lookV = [0, 0], shownBoard = false, autoplay = Q.has('autoplay'), over = null, ctxLost = false;

/* ---------- menus and lobby ---------- */
const fade = async (on) => { fadeEl.classList.toggle('on', on); await sleep(on ? 330 : 30); };
const applySound = () => { vol.sfx = P.set.sfx; vol.music = P.set.music; vol.voice = P.set.voice; };
const myName = () => P.name || 'Rookie';
const me = () => ({ name: myName(), clan: '', style: 'me', level: P.level, ping: 24, skill: 0.5, talk: 0 });
function menuGun() { const l = loadout(); stage.menuGun(l.primary, l.pAtt, gunCamo(l.primary)); }
function goHome() { mode = 'menu'; m = null; people = []; bench = []; taken = new Set(); hud.show(false); spot.close(); engines([]); ambience(''); setMusic(''); setMusic(P.set.music ? 'menu' : ''); stage.setMenu('kestrel', P.cls); menuGun(); scr.home(homeCb); }
const openArmory = (back) => { mode = 'armory'; scr.armory({ gun: (g, a, c) => stage.menuGun(g, a, c), back }); };
const homeCb = { play: () => find(), maps: () => scr.maps({ back: () => scr.home(homeCb) }), settings: () => scr.settings({ back: () => scr.home(homeCb), changed, hud: hud.show, maps: true }), armory: () => openArmory(() => { mode = 'menu'; menuGun(); scr.home(homeCb); }), quit: () => window.deck?.quit(), update: apply, free: switchFree, daily: () => scr.daily({ back: () => scr.home(homeCb) }) };
// Something that may count towards today's challenges.
function goal(what, ev, n) { if (freePlay || autoplay) return; for (const g of count(P, what, ev, n)) { save(); hud.medal(g.all ? g.text : `Challenge done: ${g.text}`, med(g.all ? 40 : 25)); hud.xp(g.xp, g.all ? 'All three challenges' : 'Challenge'); ui('earn'); } }
function changed(k) { applySound(); if (k === 'fps') { frame.ask = 1000; frame.asked = 0; } if (k === 'reset') menuGun(); if (k === 'tags') layout.apply(); if (k === 'quality' || k === 'fps') stage.quality(P.set.quality); if (k === 'music') { setMusic(''); if (P.set.music && !m) setMusic('menu'); } }

let lobbyId = 0, bench = [], lastThree = [];
// Three different maps to vote on: not the one just played, and as few repeats from the last vote as possible.
const three = () => { const l = MAP_LIST.filter((q) => q.id !== P.map).map((q) => [q, R() + (lastThree.includes(q.id) ? 1 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map((q) => q[0]); lastThree = l.map((q) => q.id); return l; };
async function find(keep = false) {
  const id = ++lobbyId, my = () => id === lobbyId, md = P.mode, want = MAP_LIST.find((q) => q.id === (Q.get('map') || P.set.pick)), list = want ? [want] : three(); let size = playersOn(md, want?.size); if (!keep) { people = []; bench = []; taken = new Set(); } if (m) { m = null; hud.show(false); stage.setMenu('kestrel', P.cls); menuGun(); setMusic(P.set.music ? 'menu' : ''); engines([]); ambience(''); }
  mode = 'menu'; let votes = {}, mine = null; const L = scr.lobby({ leave: () => { lobbyId++; goHome(); }, maps: () => { lobbyId++; scr.maps({ back: () => find(true) }); }, kit: () => { lobbyId++; openArmory(() => find(true)); }, vote: (v) => { if (mine) votes[mine]--; mine = v; votes[v] = (votes[v] || 0) + 1; L.votes(votes); } }, md, list, size);
  const meP = me(), slots = Array(size).fill(null); slots[0] = meP; L.slot(0, meP, true); L.head(keep ? 'Lobby' : 'Finding players'); const fast = Q.has('fast') ? 0.05 : 1, wait = (ms) => sleep(ms * fast);
  // The same people stay between matches, apart from a few who leave.
  if (keep) { const all = [...people, ...bench]; people = all.slice(0, size - 1); bench = all.slice(size - 1); people.forEach((p, i) => { slots[i + 1] = p; L.slot(i + 1, p); }); }
  for (let i = 1; i < size && my(); i++) { if (slots[i]) continue; await wait(130 + R() * R() * 900); if (!my()) return; const p = makePersona(taken, 0.5); slots[i] = p; L.slot(i, p); ui('join'); L.head(`Finding players, ${slots.filter(Boolean).length} of ${size}`); if (R() < 0.16) L.say(p.name, ['hi', 'yo', 'gl', 'back again', 'one more then bed', 'hey all'][(R() * 6) | 0]); if (R() < 0.05 && i > 3) { const j = 1 + ((R() * (i - 1)) | 0); L.say('', `${slots[j].name} left`); taken.delete(slots[j].name); slots[j] = null; L.slot(j, null); await wait(500); const q = makePersona(taken, 0.5); if (!my()) return; slots[j] = q; L.slot(j, q); ui('join'); } }
  people = slots.slice(1); const voters = people.map((_, i) => i).sort(() => R() - 0.5), lean = list.map(() => 0.4 + R()); let left = want ? 3 : 7;
  while (left > 0) { if (!my()) return; L.head(want ? `Starting in ${left}` : `Vote for a map, ${left}`); if (left <= 3) ui('count'); for (let k = 0; k < 2 && voters.length && !want; k++) { const i = voters.pop(); if (R() < 0.75) { const w = lean.map((x) => x * R()), v = list[w.indexOf(Math.max(...w))].id; votes[v] = (votes[v] || 0) + 1; if (R() < 0.12) L.say(people[i].name, [`${MAP_LIST.find((q) => q.id === v).name.toLowerCase()} pls`, 'anything but the other one', `vote ${MAP_LIST.find((q) => q.id === v).name.toLowerCase()}`][(R() * 3) | 0]); } } if (!want) L.votes(votes); await wait(1000); left--; }
  if (!my()) return; const best = want?.id || list.map((q) => q.id).sort((a, b) => (votes[b] || 0) + (b === mine ? 0.5 : 0) - (votes[a] || 0) - (a === mine ? 0.5 : 0))[0]; L.win(best); ui('go'); L.head(MAP_LIST.find((q) => q.id === best).name); await wait(want ? 300 : 1300); if (!my()) return;
  // A bigger map won: more people join before it starts.
  const full = playersOn(md, MAP_LIST.find((q) => q.id === best).size); if (full > size) { L.grow(full); for (let i = size; i < full; i++) { const p = bench.pop() || makePersona(taken, 0.5); people.push(p); L.slot(i, p); ui('join'); L.head(`Filling up, ${i + 1} of ${full}`); await wait(90 + R() * 220); if (!my()) return; } await wait(500); if (!my()) return; }
  await start(best);
}

async function start(mapId) {
  if (busy) return; busy = true; await fade(true); scr.close(); P.map = mapId; save(); const map = await stage.setMap(mapId), md = P.mode, l = loadout(); flip = R() < 0.5;
  // Two sides of about equal skill, with the player always in blue.
  const half = (people.length + 1) / 2, pool = [...people].sort((a, b) => b.skill - a.skill), a = [], b = []; pool.forEach((p, i) => ((i % 4 === 0 || i % 4 === 3) && a.length < half ? b.length < half ? b : a : a.length < half - 1 ? a : b).push(p));
  const players = [{ p: me(), isPlayer: true, team: 0 }, ...a.map((p) => ({ p, team: 0 })), ...b.map((p) => ({ p, team: 1 }))]; while (players.filter((q) => q.team === 0).length > half) players[players.findLastIndex((q) => q.team === 0)].team = 1;
  const side = md === 'ffa' ? undefined : 0, lv = freePlay ? setFree(players, side) : setLevel(P.set.level, P.tune, players, side); m = new Match({ map, mode: md, players, flip, boost: lv.boost, kind: freePlay, ease: lv.ease * (isTouch ? 1.08 : pad.on ? 1.05 : 1), soft: lv.soft * (isTouch ? 1.06 : pad.on ? 1.04 : 1), loadout: { ...l, pAtt: [...l.pAtt], sAtt: [...l.sAtt] } });
  m.player.tapHold = isTouch; frame.ask = 2000; frame.asked = 0; stage.setMatch(m); killsBy = {}; rec = []; kc = null; cam3 = null; over = null; endT = 0; later = []; chainAt = -9; panel = null; acc = 0; cur = new Float32Array((m.ents.length + m.vehicles.length) * N); snapAll(cur); prev = cur.slice(); view = cur.slice(); hud.reset(m, plan = minimapImage(map)); hud.show(true); clearInput(); input.active = true; mode = 'play'; paused = false; lit = 1;
  if (autoplay) { const { Bot } = await import('./sim/bot.js'); const p = m.player; p.p.skill = +(Q.get('skill') || 0.6); p.p.aggro = 0.7; p.p.fav = l.primary; p.bot = new Bot(m, p); }
  setMusic(''); ambience(map.weather === 'rain' ? 'rain' : 'wind'); frame.warm = 3; stage.tune.rest(); stage.poseMen(m, cur, 0, 0.016); try { await stage.r.compileAsync(stage.scene, stage.cam); await stage.r.compileAsync(stage.vm.scene, stage.vm.cam); } catch { /* compiles on first draw */ }
  lock(canvas); if (m.state === 'count') hud.banner(m.cfg.name, `${m.cfg.blurb}`, true); if (!m.player.bot && m.state === 'count') spot.open(m, true, () => {}); busy = false; await fade(false); if (P.stats.matches < 2) hud.help(pad.on ? `${stickName(P.set.pad.foot.move)} moves, ${hud.btn('sprint')} sprints. ${hud.btn('aim')} aims, ${hud.btn('fire')} fires. ${hud.btn('use')} gets into vehicles and revives. ${hud.btn('gad')} is your gadget. ${hud.btn('order')} gives your squad an order.` : isTouch ? 'Left thumb moves, right thumb looks. The orange button aims, then fires. The flag button orders your squad.' : 'WASD to move, mouse to aim, right mouse for sights, Shift to sprint, R to reload, E for vehicles and reviving, X for your gadget, Z to order your squad.', 13000);
}
const snapAll = (a) => { const n = m.ents.length; for (let i = 0; i < n; i++) snap(m.ents[i], m, a.subarray(i * N, i * N + N)); for (const v of m.vehicles) snapVehicle(v, m, a.subarray((n + v.id) * N, (n + v.id + 1) * N)); };

function pause(on) { if (!m || mode !== 'play' || on === paused) return; paused = on; input.active = !on; document.body.classList.toggle('paused', on); clearInput(); mute(); suspend(on); if (on) { release(); suspend(false); scr.paused({ car: !!m.player.veh, resume: () => pause(false), settings: () => scr.settings({ back: () => { paused = false; pause(true); }, changed, hud: () => {} }), layout: () => scr.arrange(() => { paused = false; pause(true); }), controls: () => scr.controls({ back: () => { paused = false; pause(true); }, car: !!m.player.veh }), update: apply, leave: () => { paused = false; lobbyId++; scr.close(); fade(true).then(() => { goHome(); fade(false); }); } }); } else { scr.close(); hud.relabel(); if (!spot.deploy.on || !cam3) lock(canvas); } }
const typeSay = (t) => { if (!m) return; const p = m.player; hud.chat(p, t, false); ui('chat'); m.chat.heard(t); };

/* ---------- match events to sight and sound ---------- */
const at = (e) => ({ x: e.x, y: e.y + 1.4, z: e.z }), floorAt = (x, y, z) => { const h = m.map.world.ray(x, y + 0.3, z, 0, -1, 0, 14, SHOT); return h ? y + 0.3 - h.t : 0; };
function drawShot(e, w, ends, first) {
  const fx = stage.fx, M = stage.men[e.id], from = first ? stage.vm.muzzle(v1, stage.cam) : M.muzzlePos(v1), mine = m.friends(e, m.player); if (first) stage.vm.shot(w);
  if (!w.quiet) { fx.flashAt(from.x, from.y, from.z, first ? 3 : 5); if (!first) { fx.p(from.x, from.y, from.z, 0, 0, 0, 0.42, 0.6, 0xffd890, 1, 0.05, 1); fx.p(from.x, from.y, from.z, 0, 0.3, 0, 0.18, 1.2, 0xd8d0d0, 0.25, 0.4); } }
  ends.forEach((h, i) => { v2.set(h.x, h.y, h.z); if (i < 4 && (!w.pellets || i % 2 === 0)) fx.tracer(from, v2, mine ? 0xffe0a0 : 0xff9a60, w.scope ? 0.05 : 0.022, w.scope ? 320 : 190); if (h.ent) { const l = Math.hypot(h.x - from.x, h.z - from.z) || 1; fx.blood(h.x, h.y, h.z, (h.x - from.x) / l, (h.z - from.z) / l, h.part === 'head'); } else if (!h.sky && h.mat) { const d = Math.hypot(h.x - stage.cam.position.x, h.z - stage.cam.position.z); if (d < 34) { fx.impact(h, w.pellets ? 0.4 : 1); if (d < 16 && i === 0) play('bounce', { pos: h, gain: 0.12, rate: 1.8, vary: 0.3 }); } } });
  if (!w.pellets || first) { const s = Math.sin(e.yaw), c = Math.cos(e.yaw); if (Math.hypot(e.x - stage.cam.position.x, e.z - stage.cam.position.z) < 9) fx.casing(from.x + s * 0.5, from.y + 0.02, from.z + c * 0.5, c, -s, !!w.pellets); }
}
const gunSnd = (e, w, first) => play(w.quiet ? 'quiet' : w.snd, { pos: first ? null : at(e), gain: first ? 0.62 : 0.95, far: w.quiet ? 22 : 75, wet: first ? 0.14 : 0.3 });
const med = (p) => badge(p); const announce = (t) => say(t, { urgent: true });
// What each kind of gun sounds like while it is reloaded: sound, how far through, loudness. The times follow the hands in viewmodel.js.
// Each one ends on `magIn`, one click at one pitch. The owner does not want anything that falls at the end of a reload.
const RELOAD = { rifle: [['cloth', 0.02, 0.5], ['magOut', 0.15, 0.8], ['magIn', 0.56, 1]], shell: [['cloth', 0.02, 0.5], ['shell', 0.16, 0.8], ['shell', 0.3, 0.8], ['shell', 0.44, 0.8], ['magIn', 0.6, 0.9]], belt: [['magOut', 0.18, 0.8], ['belt', 0.4, 0.8], ['magIn', 0.62, 1]], wheel: [['shells', 0.2, 0.7], ['magIn', 0.56, 0.9]], twin: [['shells', 0.16, 0.7], ['shell', 0.4, 0.9], ['magIn', 0.62, 0.9]] };
function foley() { for (let i = 0; i < later.length; i++) { const q = later[i]; if (m.time < q.at) continue; later.splice(i--, 1); if (!q.e.alive || (!q.any && q.e.reloadT <= 0) || kc || over?.replay) continue; const mine = q.e === m.player; play(q.n, { pos: mine ? null : at(q.e), gain: q.g * (mine ? 0.75 : 0.6), far: 16, vary: 0.04 }); } }
// Bodies answer to what hit them: a push away from the shot or the blast, and a fall to match.
const HEAVY = { sniper: 0.85, fifty: 1, shotgun: 0.9, twelve: 0.8, lever: 0.8, magnum: 0.7 };
function struck({ v, a, dmg, dead, w, part, from }) {
  const M = stage.men[v.id], big = part === 'blast' || w === 'wreck' || w === 'ram' || w === 'cannon', s = from || (a && a !== v ? a : { x: v.x + Math.sin(v.yaw), z: v.z + Math.cos(v.yaw) }); let dx = v.x - s.x, dz = v.z - s.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const power = big ? Math.min(1, dmg / 130 + 0.2) : Math.max(dead ? HEAVY[WEAPONS[w]?.snd] || 0 : 0, Math.min(0.7, dmg / 75));
  if (!dead) { M.flinch(dx, dz, power, big ? 'blast' : part, m.time); return; } const W = m.map.world, clear = (x, z) => { let t = 4; for (const y of [0.35, 1.1]) { const h = W.ray(v.x, v.y + y, v.z, x, 0, z, 4, SHOT); if (h) t = Math.min(t, h.t); } return t; };
  M.die(dx, dz, power, big ? 'blast' : part, v.yaw, { x: v.vx || 0, z: v.vz || 0 }, v.x, v.z, clear, (x, z) => floorAt(x, v.y + 0.2, z));
}
function onEvent(ev) {
  const p = m.player, fx = stage.fx, t = ev.t, mine = ev.e === p, live = !kc && !over?.replay;
  if (rec.length && ['shot', 'boom', 'vshot'].includes(t)) rec[rec.length - 1].ev.push(ev);
  if (t === 'shot') { const e = ev.e; if (live) { drawShot(e, ev.w, ev.ends, mine && p.alive); gunSnd(e, ev.w, mine); if (ev.w.ammo > 0 && ev.w.act) later.push({ e, n: ev.w.act === 'bolt' ? 'boltUp' : 'pump', g: 0.8, at: m.time + (ev.w.act === 'bolt' ? 0.28 : 0.16), any: true }); if (mine) { fx.shake = Math.min(0.5, fx.shake + (ev.w.pellets || ev.w.scope ? 0.22 : 0.05)); if (ev.w.pellets || ev.w.scope) rumble(0.6, 0.5, 120); else rumble(0.08, 0.28, 45); } else if (p.alive && !m.friends(e, p)) for (const h of ev.ends) { const dx = h.x - e.x, dz = h.z - e.z, l = Math.hypot(dx, dz) || 1, k = ((p.x - e.x) * dx + (p.z - e.z) * dz) / l; if (k > 0 && k < l && Math.abs((p.x - e.x) * dz - (p.z - e.z) * dx) / l < 1.3 && !h.ent) { play('whip', { gain: 0.3, vary: 0.2 }); break; } } } }
  if (t === 'hit') {
    const { v, a } = ev; if (stage.men[v.id]) { stage.men[v.id].u.uFlash.value = 0.5; struck(ev); } if (a === p && v !== p) { hud.hitmark(ev.dead ? 'kill' : ev.head ? 'crit' : ''); const up = ev.dead ? Math.min(5, chain = m.time - chainAt < 5 ? chain + 1 : 0) : 0; if (ev.dead) chainAt = m.time; play(ev.dead ? 'kill' : ev.head ? 'head' : 'hit', { clear: true, rate: 1 + up * 0.07, vary: ev.dead ? 0 : 0.04 }); if (isTouch && P.set.buzz && ev.dead) navigator.vibrate?.(25); if (ev.dead) rumble(0.25, 0.7, 110); }
    if (v === p) { if (a && a !== p) hud.hurtFrom(a, p); fx.shake = Math.min(0.9, fx.shake + 0.22); play('thud', { gain: 0.55 }); if (isTouch && P.set.buzz) navigator.vibrate?.(35); rumble(0.55, 0.3, 130); }
  }
  if (t === 'kill') {
    hud.feed(ev); if (ev.a === p && ev.v !== p) { hud.xp(100, ev.v.name, true); killsBy[ev.w] = (killsBy[ev.w] || 0) + 1; goal('kill', ev); for (const [l, n] of ev.medals) hud.xp(n, l); if (ev.medals.length) { const big = ev.medals.reduce((a, b) => (b[1] > a[1] ? b : a)); hud.medal(big[0], med(Math.min(40, big[1] / 3 | 0) || 1)); ui('medal'); if (big[1] >= 50) announce(big[0]); } } else if (Math.hypot(ev.v.x - p.x, ev.v.z - p.z) < 25) play('land', { pos: at(ev.v), gain: 0.6 });
    if (ev.v === p) { cam3 = { t: 0, x: p.x, y: p.y + 1.5, z: p.z, yaw: p.yaw, killer: ev.a && ev.a !== p ? ev.a : null, w: ev.w, at: m.time }; hud.dead.v = true; touch.reset?.(); if (ev.a && ev.a !== p) hud.banner(`Killed by ${hud.esc(ev.a.name)}`, `${Math.max(0, Math.ceil(ev.a.hp))} health left`); }
  }
  if (t === 'xp' && mine) { if (ev.label.startsWith('Captured')) goal('flag'); hud.xp(ev.n, ev.label); ui('xp'); }
  if (t === 'flag') { const us = ev.owner === p.team; ui(us ? 'flag' : 'lost'); hud.medal(us ? `We took ${ev.name}` : `They took ${ev.name}`); announce(us ? `We have secured ${ev.name}` : `Enemy has taken ${ev.name}`); fx.p(ev.x, 2, ev.z, 0, 1, 0, 2.4, 2, us ? 0x62c4f5 : 0xff6a3d, 0.7, 0.5, 1); }
  if (t === 'capping' && ev.team !== p.team && m.flags.find((f) => f.name === ev.name)?.owner === p.team) announce(`We are losing ${ev.name}`);
  if (t === 'lead') announce(ev.team === p.team ? 'We are winning. Keep it up' : 'We are falling behind'); if (t === 'last') { announce('One minute left'); hud.medal('One minute left'); if (P.set.music) setMusic('last'); }
  if (t === 'count') { hud.count(ev.n); ui('count'); } if (t === 'live') { hud.banner({ tdm: 'Take them down', dom: 'Take the flags', ffa: 'Trust nobody' }[m.mode], ''); ui('go'); spot.close(); announce({ tdm: 'Team deathmatch. Take them down', dom: 'Conquest. Take the flags', ffa: 'Free for all. Trust nobody' }[m.mode]); }
  if (t === 'chat') { if (P.set.clean && /\*\*|wtf|trash|hell|loser/i.test(ev.text)) return; panel ? panel.say(ev.from, ev.text, ev.team) : hud.chat(ev.from, ev.text, ev.team); ui('chat'); }
  if (t === 'radio') { hud.radio(ev.from, ev.text); play('radio', { gain: 0.14 }); say(ev.text, { who: ev.from.name }); }
  if (t === 'boom' && live) { fx.boom(ev.x, ev.y, ev.z, ev.r, floorAt(ev.x, ev.y, ev.z)); play('boom', { pos: ev, gain: 1.5, far: 90, wet: 0.4 }); const d = Math.hypot(ev.x - p.x, ev.z - p.z); fx.shake = Math.max(fx.shake, clamp(1.3 - d / 16, 0, 1.2)); if (d < 18) rumble(1 - d / 20, 0.4, 320); }
  if (t === 'order' && ev.e === p) { if (ev.o) { ui('tap'); play('radio', { gain: 0.16 }); rumble(0.1, 0.3, 40); hud.ordered(ev.n ? `Squad: ${{ attack: 'attack', defend: 'defend', follow: 'follow me' }[ev.o.k]}${ev.o.k === 'follow' ? '' : ev.o.here ? ' here' : ` ${ev.o.name}`}` : 'Your squad is down'); } }
  if (t === 'crumble') { for (const e of m.ents) { const M = stage.men[e.id]; if (!e.alive && M?.go) M.go.low = floorAt(e.x + M.go.x, e.y + 0.2, e.z + M.go.z); } if (ev.by === p) goal('wall', ev, ev.cells.length); const d = stage.ruins.crumble(ev, fx, stage.cam), n = ev.cells.length; minimapPatch(m.map, plan, ev.cells); if (live) { play(ev.fall || n > 5 ? 'collapse' : 'crumble', { pos: ev, gain: Math.min(1.5, 0.5 + n * 0.06), far: ev.fall ? 80 : 50, rate: ev.cells[0].P.mat === 'wood' ? 1.25 : 1, vary: 0.12, wet: 0.3 }); if (ev.fall && n > 8) { fx.shake = Math.max(fx.shake, clamp(Math.min(1, n / 60) * (1.2 - d / 30), 0, 0.9)); if (d < 22) rumble(0.6, 0.3, 380); } } }
  if (t === 'vshot' && live) vehicleShot(ev);
  if (t === 'launch' && live) { const e = ev.e, first = mine && p.alive, f = first ? stage.vm.muzzle(v1, stage.cam) : stage.men[e.id].muzzlePos(v1); fx.flashAt(f.x, f.y, f.z, 9); fx.p(f.x, f.y, f.z, 0, 0.3, 0, 0.4, 1.8, 0xd8d0d0, 0.4, 0.7); if (first) { stage.vm.shot(ev.w); fx.shake = Math.min(0.7, fx.shake + 0.3); rumble(0.8, 0.6, 180); } if (ev.w.id === 'rocket') { const s = Math.sin(e.yaw), c = Math.cos(e.yaw); for (let i = 0; i < 5; i++) fx.p(e.x + s * 0.6, e.y + 1.5, e.z + c * 0.6, s * (4 + R() * 4), 0.4, c * (4 + R() * 4), 0.35, 1.8, 0xd8d2d2, 0.4, 0.8); } play(ev.w.snd, { pos: first ? null : at(e), gain: first ? 0.7 : 1.2, far: 90, wet: 0.3 }); }
  if (t === 'vhit') { const g = stage.rigs[ev.v.id]; if (g) g.u.uFlash.value = Math.min(0.5, 0.12 + ev.dmg / 300); if (live && ev.dmg > 20) play('clang', { pos: { x: ev.v.x, y: 1, z: ev.v.z }, gain: 0.8, far: 60, vary: 0.15 }); if (ev.a === p) { hud.hitmark(ev.dead ? 'kill' : ev.dmg > 60 ? 'crit' : ''); play(ev.dead ? 'kill' : 'hit', { clear: true, rate: 0.8 }); if (ev.dead) rumble(0.5, 0.7, 160); } if (p.veh === ev.v) { if (ev.a) hud.hurtFrom(ev.a, p); fx.shake = Math.min(0.9, fx.shake + 0.06 + ev.dmg / 500); if (ev.dmg > 20) { rumble(0.6, 0.4, 150); if (isTouch && P.set.buzz) navigator.vibrate?.(35); } } }
  if (t === 'vboom' && ev.a === p) goal('wreck'); if (t === 'revive' && ev.by === p) goal('revive');
  if (t === 'vboom' && live) { const v = ev.v, d = Math.hypot(v.x - p.x, v.z - p.z); if (!ev.a) fx.boom(v.x, v.y + 0.8, v.z, 5, floorAt(v.x, v.y + 1, v.z)); for (let i = 0; i < 22; i++) fx.shard(v.x + (R() - 0.5) * 2, v.y + 1, v.z + (R() - 0.5) * 2, (R() - 0.5) * 13, 4 + R() * 8, (R() - 0.5) * 13, 0.06 + R() * 0.12, i % 3 ? 0x3a3a46 : 0x7f6a58, 2.4, v.y); play('boom', { pos: { x: v.x, y: 1, z: v.z }, gain: 2, far: 110, wet: 0.5, rate: 0.8 }); fx.shake = Math.max(fx.shake, clamp(1.4 - d / 20, 0, 1.2)); if (v.side === p.team && d < 40) announce('Vehicle destroyed'); }
  if (t === 'over') finish(ev);
  if (!live) return; const pos = mine ? null : ev.e && at(ev.e);
  if (t === 'step') { const s = m.map.snow && Math.abs(ev.e.y) < 0.1 && m.map.world.ray(ev.e.x, 2, ev.e.z, 0, 1, 0, 9, SHOT) === null ? 'stepSnow' : ev.e.y > 0.5 ? 'stepMetal' : 'step'; play(s, { pos, gain: mine ? 0.13 : m.friends(ev.e, p) ? 0.22 : 0.6, far: ev.run ? 20 : 12, vary: 0.14 }); }
  if (t === 'land') { if (mine) { stage.vm.land = Math.min(1, ev.v / 9); fx.shake = Math.max(fx.shake, ev.v / 60); } if (ev.v > 3) play('land', { pos, gain: 0.35 }); } if (t === 'slide') play('slide', { pos, gain: 0.35 }); if (t === 'melee') play('knife', { pos, gain: 0.6 }); if (t === 'throw') { play('pin', { pos, gain: 0.45 }); if (mine) stage.vm.nade = 0.5; } if (t === 'bounce') play('bounce', { pos: ev, gain: 0.4 }); if (t === 'dry' && mine) play('dry', { gain: 0.5 });
  if (t === 'swap') { play('swap', { pos, gain: 0.3 }); if (mine) stage.vm.sw = 1; }
  if (t === 'reload') { const e = ev.e, w = e.w[e.cur], from = m.time; later = later.filter((q) => q.e !== e); for (const [n, f, g] of RELOAD[w.load || 'rifle']) later.push({ e, n, g, at: from + ev.d * f }); }
  if (t === 'enter' || t === 'leave' || t === 'seat') { play(t === 'seat' ? 'swap' : 'door', { pos, gain: 0.5, far: 25 }); if (mine) { touch.crouch = false; hudState.blend = { t: 0, x: stage.cam.position.x, y: stage.cam.position.y, z: stage.cam.position.z }; if (t === 'leave') stage.vm.sw = 1; touch.reset?.(); } }
  if (t === 'bump') { play('clang', { pos: ev.v === p.veh ? null : { x: ev.v.x, y: 1, z: ev.v.z }, gain: Math.min(0.7, ev.p * 0.07), rate: 0.7, vary: 0.2 }); if (ev.v === p.veh) { fx.shake = Math.min(0.6, fx.shake + ev.p * 0.03); rumble(0.5, 0.3, 120); } }
  if (t === 'gadget') play('drop', { pos, gain: 0.5 }); if (t === 'pulse') { fx.ping(ev.d.x, ev.d.y, ev.d.z, 18, m.friends(ev.d.by, p) ? 0x62c4f5 : 0xff6a3d); play('ping', { pos: { x: ev.d.x, y: ev.d.y, z: ev.d.z }, gain: 0.4, far: 22 }); }
  if (t === 'supply' && mine) { play('magIn', { gain: 0.5 }); hud.help('Grenades and launcher topped up', 1600); } if (t === 'mark' && ev.by === p) play('tick', { clear: true, gain: 0.5 });
  if (t === 'spark') { const g = m.gap(ev.v, ev.e.x, ev.e.z), dx = ev.v.x - ev.e.x, dz = ev.v.z - ev.e.z, l = Math.hypot(dx, dz) || 1; fx.sparks(ev.e.x + dx / l * (g + 0.35), ev.e.y + 0.8, ev.e.z + dz / l * (g + 0.35), 4); play('weld', { pos, gain: 0.35, far: 25, vary: 0.15 }); }
  if (t === 'revive') { play('revive', { pos, gain: 0.6 }); fx.p(ev.e.x, ev.e.y + 0.8, ev.e.z, 0, 0.8, 0, 0.9, 1.4, 0x9fe8a8, 0.6, 0.5, 1); }
  if ((t === 'spawn' || t === 'revive') && mine) { mute(); cam3 = null; kc = null; hud.killcam(false); hud.dead.v = false; hud.banner(null); stage.vm.sw = 1; if (spot.deploy.on) { spot.close(); clearInput(); lock(canvas); } if (t === 'revive') { hud.medal(`${ev.by.name} revived you`); ui('earn'); } }
}

// The squad order button, and what it says back.
function order() { const p = m.player; if (!p.alive || over) return; if (m.mode === 'ffa') { hud.help('No squads in Free-for-All', 1500); return; } m.command(p); }
function vehicleShot(ev) {
  const fx = stage.fx, g = stage.rigs[ev.v.id], key = ev.gun, mine = ev.v === m.player.veh, f = g.muzzle(key, v1), big = key === 'cannon'; if (Math.hypot(f.x - ev.x, f.z - ev.z) > 3) f.set(ev.x, ev.y, ev.z);
  fx.flashAt(f.x, f.y, f.z, big ? 40 : 7); fx.p(f.x, f.y, f.z, 0, 0, 0, big ? 1.7 : key === 'auto' ? 0.7 : 0.42, 0.6, 0xffd890, 1, big ? 0.09 : 0.05, 1); if (key !== 'mg' || R() < 0.3) for (let i = 0; i < (big ? 9 : 1); i++) fx.p(f.x, f.y, f.z, (R() - 0.5) * 4, 0.3 + R(), (R() - 0.5) * 4, big ? 0.7 : 0.25, 1.6, 0xcfc8c8, 0.4, big ? 1.1 : 0.5);
  if (ev.h) { v2.set(ev.h.x, ev.h.y, ev.h.z); fx.tracer(f, v2, m.friends(ev.e, m.player) ? 0xffe0a0 : 0xff9a60, 0.035, 200); if (ev.h.ent) { const l = Math.hypot(v2.x - f.x, v2.z - f.z) || 1; fx.blood(v2.x, v2.y, v2.z, (v2.x - f.x) / l, (v2.z - f.z) / l); } else if (!ev.h.sky && ev.h.mat) fx.impact(ev.h, 1.2); }
  if (key !== 'mg') g.kick = 1; play(key === 'mg' ? 'lmg' : key, { pos: ev.e === m.player ? null : { x: ev.x, y: ev.y, z: ev.z }, gain: ev.e === m.player ? (big ? 0.95 : 0.55) : big ? 2 : 1.2, far: 110, rate: key === 'mg' ? 0.86 : 1, wet: big ? 0.45 : 0.25 });
  if (mine) { fx.shake = Math.min(0.8, fx.shake + (big ? 0.55 : key === 'auto' ? 0.12 : 0.04)); if (ev.e === m.player) rumble(big ? 1 : 0.2, big ? 0.7 : 0.35, big ? 260 : 50); }
}

/* ---------- replays ---------- */
function record() { if (over && m.time - over.at > 0.7) return; const f = rec.length > 240 ? rec.shift() : { a: new Float32Array(cur.length), ev: [] }; f.t = m.time; f.ev.length = 0; f.a.set(cur); rec.push(f); }
// Follows one player's eyes through recorded frames.
function makeReplay(who, t0, t1, slowAt) { let i = rec.findIndex((f) => f.t >= t0); if (i < 0 || rec.length < 5) return null; stage.fx.clear(); const frames = rec.slice(i).map((f) => ({ t: f.t, a: f.a.slice(), ev: f.ev.slice() })); return { who, frames, i: 0, t: frames[0].t, end: Math.min(t1, frames.at(-1).t), slowAt, done: false }; }
function stepReplay(k, dt) {
  const slow = k.slowAt && k.t > k.slowAt - 0.4 && k.t < k.slowAt + 0.35; k.t += dt * (slow ? 0.24 : 1); while (k.i < k.frames.length - 2 && k.frames[k.i + 1].t <= k.t) { k.i++; for (const e of k.frames[k.i].ev) { if (e.t === 'shot') { drawShot(e.e, e.w, e.ends, e.e === k.who); gunSnd(e.e, e.w, e.e === k.who); } if (e.t === 'vshot') vehicleShot(e); if (e.t === 'boom') { stage.fx.boom(e.x, e.y, e.z, e.r, floorAt(e.x, e.y, e.z)); play('boom', { pos: e, gain: 1.3, far: 90 }); } } }
  const a = k.frames[k.i], b = k.frames[k.i + 1]; mix(a.a, b.a, clamp((k.t - a.t) / Math.max(0.001, b.t - a.t), 0, 1), view); if (k.t >= k.end) k.done = true; return slow ? 0.24 : 1;
}
function mix(a, b, t, out) {
  const n = out.length / N, men = m.ents.length; for (let i = 0; i < n; i++) {
    const o = i * N, jump = Math.abs(a[o] - b[o]) + Math.abs(a[o + 2] - b[o + 2]) > 3 || a[o + F.alive] !== b[o + F.alive] || (i < men && a[o + F.veh] !== b[o + F.veh]);
    if (i >= men) for (let j = 0; j < N; j++) { const x = a[o + j], y = b[o + j]; out[o + j] = jump || j === VR.alive ? y : j === VR.yaw || j === VR.ty || j === VR.gy ? x + wrap(y - x) * t : x + (y - x) * t; }
    else for (let j = 0; j < N; j++) { const x = a[o + j], y = b[o + j]; out[o + j] = jump || j === F.cur || j === F.alive || j === F.sprint || j === F.air || j === F.veh || j === F.seat ? y : j === F.yaw ? x + wrap(y - x) * t : j === F.shot && y < x ? y : j === F.reload && y < x ? y : x + (y - x) * t; }
  }
}

function finish(ev) { over = { at: m.time, win: m.won(m.player) && !ev.draw, draw: ev.draw, t: 0, kill: m.lastKill && m.time - m.lastKill.at < 5 ? m.lastKill : null }; setMusic(''); engines([]); spot.close(); ui(over.win ? 'win' : 'lose'); clearInput(); announce(ev.draw ? 'Draw' : over.win ? 'Victory. Good work' : 'We lost this one'); }
function results() {
  const p = m.player, r = m.ranking().indexOf(p) + 1, w = over.win, bonus = w ? 600 : 300, xp = p.score + bonus, s = P.stats; s.matches++; if (w) s.wins++; s.kills += p.kills; s.deaths += p.deaths; s.heads += p.heads; s.best = Math.max(s.best, p.best); if (!autoplay && !freePlay) P.tune = learn(P.tune, p.kills, p.deaths);
  if (w) goal('win'); const aw = award(xp, killsBy); input.active = false; release(); hud.show(false); hud.killcam(false); mode = 'end'; if (P.set.music) setMusic('menu');
  // Some people leave after a match
  const gone = people.filter(() => R() < 0.14).slice(0, 3); people = people.filter((q) => !gone.includes(q)); gone.forEach((q) => taken.delete(q.name));
  panel = scr.results({ next: () => find(true), armory: () => openArmory(() => find(true)), leave: () => fade(true).then(() => { goHome(); fade(false); }) }, m, { title: over.draw ? 'Draw' : w ? 'Victory' : 'Defeat', win: w, draw: over.draw, line: m.mode === 'ffa' ? `You finished ${r}${['th', 'st', 'nd', 'rd'][r] || 'th'}` : `${m.score[p.team]} to ${m.score[1 - p.team]}`, award: aw, xp: aw.xp, goals: !freePlay }); gone.forEach((q, i) => setTimeout(() => panel?.sys?.(`${q.name} left the lobby`), 2500 + i * 1700));
}

/* ---------- aiming ---------- */
let idle = 0; const aimS = { id: -1, yaw: 0, pit: 0, snap: 0 };
function aim(look, dt) {
  const p = m.player, S = P.set; let b = null, be = 1e9, by = 0, bp = 0, bd = 0; const seat = p.veh?.D.seats[p.seat], ride = seat && !seat.own, o = ride ? m.seatCam(p) : { x: p.x, y: p.y + p.eye, z: p.z }, ey = o.y, ry = ride ? 0 : p.ry, rp = ride ? 0 : p.rp; if (ride && !seat.gun) { hudState.over = null; p.yaw = wrap(p.yaw + look.yaw); p.pitch = clamp(p.pitch + look.pitch, -0.9, 0.5); idle = look.yaw || look.pitch ? 0 : idle + dt; if (idle > (pad.on || isTouch ? 0.5 : 1.4) && Math.abs(p.veh.speed) > 1.5) { const k = 1 - Math.exp(-dt * 2.6); p.yaw = wrap(p.yaw + wrap(p.veh.yaw - p.yaw) * k); p.pitch += (-0.12 - p.pitch) * k; } return; }
  const list = m.ents.filter((e) => e.alive && !m.friends(e, p) && !(e.shield > 0) && !(e.veh && !e.veh.D.seats[e.seat].open)); if (ride || p.cur === 2) for (const v of m.vehicles) if (v.alive && v !== p.veh && v.seats.some(Boolean) && (m.mode === 'ffa' || v.team !== p.team)) list.push(v);
  for (const e of list) { const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz); if (d > 110 || d < 0.5) continue; const ty = e.D ? e.y + e.D.h * 0.6 : e.y + e.eye * 0.76, yw = Math.atan2(-dx, -dz), pt = Math.atan2(ty - ey, d), ex = wrap(yw - p.yaw - ry), ep = pt - p.pitch - rp, er = Math.hypot(ex, ep); if (er > 0.3 || er - 0.4 / d > be) continue; if (!m.world.clear(o.x, ey, o.z, e.x, ty, e.z)) continue; b = e; be = er - 0.4 / d; by = yw; bp = pt; bd = d; }
  const on = b && be < 0.012 + 0.12 / bd; hudState.over = on ? (b.D ? { name: b.D.name } : b) : null; let y = look.yaw, q = look.pitch;
  const key = b ? (b.D ? 100 + b.id : b.id) : -1; if (b && look.pad && S.assist) {
    const h = S.pull, near = clamp(1 - be / ((0.085 + p.ads * 0.03) * (0.5 + h / 2)), 0, 1), slow = 1 - near * 0.52 * h; // h: how strong the player wants it, 1 is full.
    y *= slow; q *= slow; if (aimS.id === key) { const k = near * (look.moving || look.looking ? 0.62 : 0.3) * h; y += wrap(by - aimS.yaw) * k; q += (bp - aimS.pit) * k * 0.7; } if (look.snap && be < 0.17 * h) aimS.snap = 0.2;
    const pull = aimS.snap > 0 ? 13 * h * h : p.cmd.fire ? 3.4 * near * h : 0; if (pull) { const k = 1 - Math.exp(-pull * dt); y += wrap(by - p.yaw - ry) * k; q += (bp - p.pitch - rp) * k * 0.8; } aimS.id = key; aimS.yaw = by; aimS.pit = bp;
  } else aimS.id = -1; aimS.snap -= dt; if (S.auto && on && bd < 60) p.cmd.fire = true; p.yaw = wrap(p.yaw + y); p.pitch = ride ? clamp(p.pitch + q, -0.75, 0.55) : clamp(p.pitch + q, -1.45, 1.45);
}

/* ---------- frame ---------- */
const st = (i) => view.subarray(i * N, i * N + N);
function eyes(a, w, dt, look) {
  const c = stage.cam, fx = stage.fx, sh = fx.shake * fx.shake, t = T * 34; c.position.set(a[F.x], a[F.y] + a[F.eye] - stage.vm.land * 0.09, a[F.z]); const ph = a[F.dist] * (a[F.sprint] ? 2.75 : 3.5), run = Math.min(1, Math.hypot(a[F.vf], a[F.vs]) / 6) * (1 - a[F.ads]); c.position.y += -Math.abs(Math.cos(ph)) * 0.035 * run; hudState.roll = lerp(hudState.roll || 0, a[F.vs] * -0.0035 + (a[F.slide] > 0 ? 0.06 : 0), Math.min(1, dt * 8));
  c.rotation.set(a[F.pitch] + Math.sin(t) * sh * 0.05, a[F.yaw] + Math.sin(t * 1.3 + 2) * sh * 0.05, hudState.roll + Math.sin(t * 0.8) * sh * 0.05); const z = Math.tan(P.set.fov * Math.PI / 360) / lerp(1, w.zoom, a[F.ads] * a[F.ads] * (3 - 2 * a[F.ads])); hudState.kick = lerp(hudState.kick || 0, a[F.sprint] ? 1 : 0, Math.min(1, dt * 7)); c.fov = Math.atan(z) * 360 / Math.PI + hudState.kick * 5; hudState.fov = c.fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  if ((litT -= dt) <= 0) { litT = 0.1; lit = stage.sunAt(c.position.x, c.position.y, c.position.z); } stage.vm.setGun(w.id, w.att, w.camo); stage.vm.update(dt, a, w, look, lit, c.quaternion, T); stage.showVm = true; hudState.scope = !!w.scope || w.att.includes('acog');
}
// Behind and above the vehicle, looking where its user looks.
function rideCam(a, dt, own) {
  const c = stage.cam, fx = stage.fx, sh = fx.shake * fx.shake, t = T * 34, v = m.vehicles[a[F.veh] - 1], b = st(m.ents.length + v.id), S = v.D.seats[a[F.seat]], q = m.seatCam(null, v, a[F.yaw], a[F.pitch], { x: b[0], y: b[1], z: b[2] }), z = own && S.gun && m.player.cmd.ads ? 1 : 0; hudState.zoom = lerp(hudState.zoom, z, Math.min(1, dt * 9));
  hudState.far = hudState.seat === v && hudState.far < q.d ? Math.min(q.d, hudState.far + dt * 7) : q.d; hudState.seat = v; const k = hudState.far / Math.max(0.01, q.d), by = b[1] + v.D.cam[0]; c.position.set(b[0] + (q.x - b[0]) * k, by + (q.y - by) * k, b[2] + (q.z - b[2]) * k);
  c.rotation.set(a[F.pitch] + Math.sin(t) * sh * 0.05, a[F.yaw] + Math.sin(t * 1.3 + 2) * sh * 0.05, Math.sin(t * 0.8) * sh * 0.05); c.fov = Math.atan(Math.tan((P.set.fov + 4 + Math.min(5, Math.abs(b[VR.speed]) * 0.45)) * Math.PI / 360) / (1 + hudState.zoom * 1.1)) * 360 / Math.PI; hudState.fov = c.fov; hudState.scope = false; const e = hudState.blend; if (own && e && (e.t += dt) < 0.35) { const u = 1 - (1 - e.t / 0.35) ** 3; c.position.set(lerp(e.x, c.position.x, u), lerp(e.y, c.position.y, u), lerp(e.z, c.position.z, u)); } c.updateProjectionMatrix(); c.updateMatrixWorld();
  if (own && S.gun) { const g = S.gun === 'mg' ? VR.gy : VR.ty, yw = b[g], pt = b[g + 1], pv = m.on(v, v.D.mounts[S.gun].at), h = m.trace(m.player, pv.x, pv.y, pv.z, -Math.sin(yw) * Math.cos(pt), Math.sin(pt), -Math.cos(yw) * Math.cos(pt), 120); hudState.gun = h; }
}
const setEar = () => { const c = stage.cam; ear.x = c.position.x; ear.y = c.position.y; ear.z = c.position.z; ear.yaw = c.rotation.y; };

let kickA = 0, kickB = 0;
function simulate(dt) {
  const p = m.player; let look = { yaw: 0, pitch: 0 }; acc = Math.min(acc + dt, 0.1);
  // Drawing in between two steps of the match shows everything up to a step late. When frames keep time with the steps, as at 60 or 30 a second, creep forward until the newest step is what gets drawn.
  const beat = Math.round(dt / STEP), edge = (beat + 0.999) * STEP; if (beat && Math.abs(dt / STEP - beat) < 0.012) acc = Math.min(edge, acc + STEP * 0.05);
  if (mode === 'play' && !p.bot) { const seat = p.veh?.D.seats[p.seat]; look = read(p.cmd, seat?.gun ? hudState.zoom * 0.7 : p.ads, dt, !!p.veh); if (p.cmd.swap === 9) p.cmd.swap = p.cur === 0 ? 1 : 0; if (p.slide > 0) p.slid = true; else if (p.slid) { p.slid = false; touch.crouch = false; } if (look.chat && !isTouch) { hud.openSay(true); } if (look.order) order(); if (p.alive && !over) aim(look, dt); else if (cam3 && (p.cmd.jump || (kc && p.cmd.fire && isTouch)) && !spot.deploy.on) skip(); if (over || !p.alive) { p.cmd.jump = p.cmd.fire = p.cmd.tap = p.cmd.reload = p.cmd.nade = p.cmd.melee = p.cmd.gad = p.cmd.use = false; p.cmd.swap = -1; } const b = held('Tab') || look.score; if (b !== shownBoard) { shownBoard = b; hud.board(b); } }
  lookV = [look.yaw / Math.max(dt, 0.001), look.pitch / Math.max(dt, 0.001)];
  let first = true; while (acc >= STEP) { acc -= STEP; [prev, cur] = [cur, prev]; kickA = p.rp; m.step(STEP); kickB = p.rp; snapAll(cur); if ((recT += STEP) >= 1 / 31) { recT = 0; record(); } for (const e of m.drain()) onEvent(e); if (!m) return; foley(); if (first) { first = false; const c = p.cmd; c.reload = c.melee = c.nade = false; c.swap = -1; c.hop = c.tap = false; c.gad = false; c.jump = c.jump && (held('Space') || !!p.veh); } }
}
const skip = () => { if (kc) kc.done = true; else if (cam3 && cam3.t > 0.5) { cam3.skip = true; } };

function drawPlay(dt) {
  const p = m.player, n = p.id; mix(prev, cur, acc / STEP, view); let who = n, speed = 1, rep = null;
  if (p.alive && !p.bot) { const a = st(n); a[F.yaw] = p.yaw; a[F.pitch] = p.pitch + lerp(kickA, kickB, acc / STEP); } // your own view follows the stick or mouse at once
  if (over) {
    over.t += dt; if (!over.replay && !over.shown && over.t > 0.9 && over.kill?.a && !over.tried) { over.tried = true; const k = over.kill; over.replay = makeReplay(k.a, k.at - 2.6, k.at + 0.55, k.at); if (over.replay) { hud.banner(null); hud.killcam(true, 'Final kill', k.a, gunName(k.w)); kc = null; cam3 = null; } }
    if (over.replay && !over.replay.done) rep = over.replay; else if (!over.shown && over.t > 1.0) { over.shown = true; over.showAt = over.t; hud.killcam(false); hud.dead.v = true; hud.banner(over.draw ? 'Draw' : over.win ? 'Victory' : 'Defeat', m.mode === 'ffa' ? '' : `${m.score[p.team]} to ${m.score[1 - p.team]}`, true, over.win ? 'me' : over.draw ? '' : 'them'); }
    if (over.shown && over.t > over.showAt + 2.6 && mode === 'play') { results(); return; }
  } else if (cam3) {
    cam3.t += dt; if (!kc && !cam3.tried && (cam3.t > 1.15 || cam3.skip)) { cam3.tried = true; if (cam3.killer && !cam3.skip) { kc = makeReplay(cam3.killer, cam3.at - 2.3, cam3.at + 0.45); if (kc) { hud.banner(null); hud.killcam(true, 'Killcam', cam3.killer, gunName(cam3.w)); } } }
    if (kc?.done) { kc = null; hud.killcam(false); } if (kc) rep = kc; else if (cam3.tried && !p.ready) { if (p.bot) p.ready = true; else if (!spot.deploy.on) { hud.banner(null); release(); clearInput(); mute(); keysDown.clear(); spot.open(m, false, () => { p.ready = true; spot.close(); clearInput(); lock(canvas); }); } }
    const saver = p.helper?.alive && m.time - p.helped < 1 && m.canRevive(p) ? p.helper : null, here = saver && m.saving(p), far = saver ? Math.round(Math.hypot(saver.x - p.x, saver.z - p.z)) : 0; if (spot.deploy.on) spot.step(dt, (k) => tapped(k), saver && { name: saver.name, here, far }); if (saver && !spot.deploy.on) hud.help(here ? `${saver.name} is reviving you` : `${saver.name} is coming to revive you, ${far} m`, 500);
    if (!saver && p.ready && p.respawn > 0 && !kc) hud.help(`Back in ${Math.ceil(p.respawn)}`, 400);
  }
  if (spot.deploy.on && !cam3) if (m.state === 'count') spot.step(dt, (k) => tapped(k)); else spot.close(); keysDown.clear();
  if (rep) { speed = stepReplay(rep, dt); who = rep.who.id; }
  const a = st(who), seeing = rep ? a[F.alive] : p.alive; stage.showVm = false;
  stage.poseMen(m, view, T, dt, seeing && !(a[F.veh] && !m.vehicles[a[F.veh] - 1].D.seats[a[F.seat]].own) ? who : -1);
  hudState.gun = null; const S = a[F.veh] && m.vehicles[a[F.veh] - 1].D.seats[a[F.seat]]; if (!S || S.own) hudState.zoom = 0;
  if (seeing && S && !S.own) rideCam(a, dt * speed, !rep); else if (seeing) { hudState.seat = null; { stage.vm.setKit(m.friends(m.ents[who], p) ? 'kestrel' : 'jackal'); stage.camoOf(m.ents[who], m.ents[who].w[a[F.cur]]); eyes(a, m.ents[who].w[a[F.cur]], dt * speed, rep ? [0, 0] : lookV); } }
  else { const c = stage.cam, d = cam3 || (cam3 = { t: 0, x: a[0], y: a[1] + 1.5, z: a[2], yaw: a[3], at: m.time, tried: true }), b = 1 - Math.exp(-d.t * 3), w = m.world, bx = Math.sin(d.yaw) * 2.6 * b, bz = Math.cos(d.yaw) * 2.6 * b, l = Math.hypot(bx, bz) || 1, h = w.ray(d.x, d.y, d.z, bx / l, 0.1, bz / l, l + 0.3, SHOT), k = h ? Math.max(0, h.t - 0.3) / l : 1; c.position.set(d.x + bx * k, d.y + 0.55 * b * k, d.z + bz * k); const kx = d.killer?.alive ? d.killer : null; if (kx) d.yaw += wrap(Math.atan2(-(kx.x - d.x), -(kx.z - d.z)) - d.yaw) * Math.min(1, dt * 3.5); c.rotation.set(-0.28 * b, d.yaw, 0); c.fov = 60; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  setEar(); stage.props(m, T, dt, p.team); engines(m.vehicles.filter((v) => v.alive && v.seats[0]).map((v) => ({ id: v.id, type: v.type, x: v.x, y: v.y, z: v.z, mine: v === p.veh, load: Math.abs(v.seats[0].cmd.mz), speed: Math.min(1, Math.abs(v.speed) / v.D.max) }))); stage.fx.update(dt * speed, stage.cam); stage.ruins.update(dt * speed, stage.fx); if (!m.map.world.ray) return;
  for (const e of m.map.emitters || []) if (R() < dt * 5) { const [x, y, z] = Array.isArray(e) ? e : [e.x, e.y, e.z]; if (Math.hypot(x - stage.cam.position.x, z - stage.cam.position.z) < 45) stage.fx.p(x, y, z, 0.25, 1.1, 0.1, 0.45, 2.6, 0x4a4250, 0.3, 2.6, 0, 0.1, 0.3); }
  hudState.f++; hud.update(m, dt, stage.cam, hudState);
}
const gunName = (w) => killName(w).replace(/^(Grenade|Knife|Fall|Machine gun|Tank gun|Autocannon|Wreck)$/, (q) => q.toLowerCase());
const keysDown = new Set(), tapped = (k) => keysDown.has(k); addEventListener('keydown', (e) => { if (!e.repeat) keysDown.add(e.code); });

let manual = false, woke = false, wakeUp = () => {}; const frame = { n: 0 };
function tick(dt, draw = true) {
  T += dt; frame.n++; if (mode === 'boot' || ctxLost) return; poll(); if (pad.on && !woke) wakeUp(); if (paused && !scr.binding() && (pad.hit[B.MENU] || [B.VIEW, B.L3, B.R3].includes(P.set.pad.foot.pause) && pad.hit[P.set.pad.foot.pause])) pause(false); if (!busy) menuPad(dt);
  if (m && (mode === 'play' || mode === 'end')) { if (paused) return; if (frame.warm > 0) { frame.warm--; dt = Math.min(dt, STEP); } simulate(dt); if (m && mode === 'play') drawPlay(dt); else if (m) { const c = stage.cam, a = T * 0.06, { hw, hd } = m.world; stage.showVm = false; mix(prev, cur, 1, view); stage.poseMen(m, view, T, dt); c.position.set(Math.sin(a) * hw * 0.8, 13, Math.cos(a) * hd * 0.8); c.rotation.set(-0.42, a, 0); c.fov = 55; c.updateProjectionMatrix(); stage.props(m, T, dt, m.player.team); stage.fx.update(dt, c); } stage.arm = false; } else if (mode === 'menu' || mode === 'armory') { stage.menuFrame(T, dt, mode === 'armory'); stage.fx.update(dt, stage.cam); }
  if (draw) stage.render(T);
}
function loop(now) {
  requestAnimationFrame(loop); if (manual || document.hidden) return; const at = performance.now(), ms = pacer.step(now, P.set.fps, Math.max(frame.cpu || 0, stage.chip || stage.tune.gpu), at - now, at - Math.max(now, frame.end || 0)); if (!ms) return; const n = stage.frame, t0 = performance.now();
  tick(Math.min(ms / 1000, 0.1)); if (stage.frame !== n) { pacer.drew(now); if (window.deck && !pacer.told && m?.state === 'live' && (frame.ask -= ms) < 0 && (stage.chip || !stage.clock)) { frame.ask = 20000 * 2 ** Math.min(5, frame.asked = (frame.asked || 0) + 1); pacer.probe(); } frame.end = performance.now(); frame.cpu = lerp(frame.cpu || 0, frame.end - t0, 0.05); stage.adapt(pacer.took.at(-1) || ms, pacer.goal); } frame.ms = lerp(frame.ms || 16, ms, 0.05);
}

/* ---------- start ---------- */
async function init() {
  const bar = boot.querySelector('i'), go = (v) => { bar.style.transform = `scaleX(${v})`; }; go(0.15); applySound(); stage.quality(P.set.quality);
  hud.build({ pause: () => pause(true), say: typeSay, board: () => hud.board(), typing: (on) => { input.typing = on; if (on) { clearInput(); release(); } else if (m && mode === 'play' && !paused) lock(canvas); }, skip }); layout.apply();
  const aiming = () => mode === 'play' && !input.typing && !paused && !busy && !over && !(spot.deploy.on && cam3) && !Q.has('autoplay');
  // Losing the pointer means Esc, so pause. Not when the game let go of it, and not on a controller, which has its own pause button.
  initInput(canvas, { unlock: (freed) => { if (!aiming()) return; if (freed) lock(canvas); else if (!pad.on) pause(true); }, key: (e) => { if ((e.code === 'KeyP' || e.code === 'Escape' && e.target.tagName !== 'INPUT') && mode === 'play') pause(true); } }); document.addEventListener('padpause', () => pause(!paused)); canvas.addEventListener('click', () => { if (mode === 'play' && !paused && !(spot.deploy.on && cam3)) lock(canvas); });
  const wake = () => { initAudio(); applySound(); if (mode !== 'play' && P.set.music) { setMusic(''); setMusic('menu'); } if (isTouch && document.fullscreenEnabled && !document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); }; wakeUp = () => { woke = true; wake(); }; if (window.deck) wakeUp(); initPad(); for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (!woke) wakeUp(); else initAudio(); });
  document.addEventListener('visibilitychange', () => { suspend(document.hidden); if (document.hidden && mode === 'play' && !over) pause(true); }); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  let wl; const keepOn = () => navigator.wakeLock?.request('screen').then((x) => { wl = x; }).catch(() => {}); document.addEventListener('visibilitychange', () => !document.hidden && wl && keepOn()); addEventListener('pointerup', keepOn, { once: true });
  await document.fonts?.load?.('800 20px "Saira Extra Condensed"').catch(() => {}); go(0.4); await sleep(20); const id = MAP_LIST.some((q) => q.id === (Q.get('map') || P.map)) ? Q.get('map') || P.map : 'market'; await stage.setMap(id); go(0.8); await sleep(20); if (MODES[Q.get('mode')]) P.mode = Q.get('mode'); goHome(); stage.menuFrame(0, 0.016, false); try { await stage.r.compileAsync(stage.scene, stage.cam); } catch { /* fine */ } stage.render(0); go(1); requestAnimationFrame(loop); await sleep(250); boot.classList.add('gone'); if (Q.has('play')) find();
  watch(); onNews(hud.news); window.deck?.onScreen?.((hz) => { pacer.hz = hz; });
}
init().catch((e) => { console.error(e); boot.innerHTML = '<h1>Oath of Valor</h1><p>This device could not start the 3D graphics. Update your browser and reload.</p>'; });

// Hooks for tests: read the state as text, and step time by hand.
window.render_game_to_text = () => JSON.stringify({ mode, screen: scr.current(), paused, map: stage.map?.id, state: m?.state, clock: m && +m.clock.toFixed(1), score: m?.score, player: m && { x: +m.player.x.toFixed(2), y: +m.player.y.toFixed(2), z: +m.player.z.toFixed(2), yaw: +m.player.yaw.toFixed(3), hp: m.player.hp | 0, alive: m.player.alive, ammo: m.player.w[m.player.cur].ammo, vehicle: m.player.veh?.type || null, seat: m.player.seat, cls: m.player.cls, kills: m.player.kills, deaths: m.player.deaths }, replay: !!(kc || over?.replay && !over.replay.done), axes: 'x east, z south, y up, metres' });
window.advanceTimeFast = () => { manual = true; tick(STEP, false); };
window.advanceTime = (ms) => { manual = true; for (let t = 0; t < ms; t += 1000 / 60) tick(STEP, t + 1000 / 60 >= ms); stage.r.shadowMap.needsUpdate = true; stage.render(T); };
window.__game = { stage, get m() { return m; }, P, F, start, get ms() { return frame.ms; }, pacer, press, auto: () => { manual = false; }, set people(v) { people = v; }, make: () => makePersona(taken, 0.5), input };

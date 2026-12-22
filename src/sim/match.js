// The match: players, shooting, modes, scorestreaks. No DOM and no three.js, so it also runs in Node for tests.
import { World, moveBody, SHOT, SIGHT } from './world.js';
import { buildWeapon, STREAKS, WEAPONS } from './weapons.js';
import { Bot, wrap } from './bot.js';
import { Chatter, zoneName } from './personas.js';
const R = Math.random, D2R = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const MODES = {
  tdm: { name: 'Team Deathmatch', short: 'TDM', size: 12, limit: 75, time: 300, blurb: 'Two teams. First to the kill limit.' },
  dom: { name: 'Domination', short: 'DOM', size: 12, limit: 200, time: 300, blurb: 'Hold A, B and C. Flags score, kills help.' },
  ffa: { name: 'Free-for-All', short: 'FFA', size: 8, limit: 30, time: 300, blurb: 'Everyone for themselves. First to 30.' },
};
// Bigger maps take more players, and longer kill limits to match.
const COUNT = { s: [12, 8], m: [16, 10], l: [20, 12] }, WORD = { 12: 'Six against six', 16: 'Eight against eight', 20: 'Ten against ten', 8: 'Eight players', 10: 'Ten players' };
export const playersOn = (mode, size = 's') => COUNT[size][mode === 'ffa' ? 1 : 0];
export function rules(mode, size = 's') {
  const c = { ...MODES[mode] }, n = c.size = playersOn(mode, size); if (mode === 'tdm') c.limit = { s: 75, m: 85, l: 100 }[size];
  c.blurb = mode === 'tdm' ? `${WORD[n]}. First team to ${c.limit} kills.` : mode === 'dom' ? `${WORD[n]}. Hold A, B and C.` : `${mode === 'ffa' && n === 12 ? 'Twelve players' : WORD[n]}, no friends. First to ${c.limit}.`; return c;
}
export const TEAMS = [{ name: 'Kestrel', color: '#58b4ea' }, { name: 'Jackal', color: '#ef5a3c' }];

export class Match {
  // players: [{ p: persona, isPlayer, team }], loadout: { primary, pAtt, secondary, sAtt, perk }
  constructor({ map, mode, players, loadout, ease = 1, soft = 1, flip = false }) {
    this.soft = soft; this.sp = flip ? [map.spawns.b, map.spawns.a] : [map.spawns.a, map.spawns.b];
    this.map = map; this.world = map.world; this.mode = mode; this.cfg = rules(mode, map.size); this.reach = Math.max(map.world.hw, map.world.hd); this.ease = ease;
    this.time = 0; this.clock = this.cfg.time; this.state = 'count'; this.count = 5; this.score = [0, 0]; this.events = []; this.intel = []; this.sounds = []; this.nades = []; this.strikes = []; this.gunships = []; this.uav = {}; this.firstBlood = false; this.calloutT = 0; this.tick = 0; this.leadTeam = -1; this.leadT = 0;
    this.ents = players.map((q, id) => this.spawnEnt(q, id, loadout));
    this.player = this.ents.find((e) => e.isPlayer);
    this.flags = (flip ? [...map.flags].reverse().map((f, i) => ({ ...f, name: 'ABC'[i] })) : map.flags).map((f) => ({ ...f, owner: -1, prog: 0, cap: 0, capTeam: -1 }));
    for (const e of this.ents) this.spawn(e, true);
    this.chat = new Chatter(this);
  }
  emit(ev) { this.events.push(ev); if (this.chat && ev.t !== 'chat') this.chat.on(ev); }
  drain() { const e = this.events; this.events = []; return e; }
  byId(id) { return this.ents[id]; }
  friends(a, b) { return a === b || (this.mode !== 'ffa' && a.team === b.team); }

  spawnEnt(q, id, loadout) {
    const e = {
      id, p: q.p, name: q.p.name, team: this.mode === 'ffa' ? id : q.team, isPlayer: !!q.isPlayer, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, h: 1.8, eye: 1.64, yaw: 0, pitch: 0, rp: 0, ry: 0, hp: 100, alive: false, grounded: true,
      kills: 0, deaths: 0, assists: 0, score: 0, caps: 0, streak: 0, best: 0, heads: 0, shots: 0, hits: 0, streaks: [], earned: 0, hurtAt: -9, damage: new Map(), killedBy: {}, nades: 1, cur: 0, ads: 0, bloom: 0, cd: 0, reloadT: 0, swapT: 0, burst: 0, shield: 0, dist: 0, respawn: 0, crouch: 0, slide: 0, multi: 0, multiT: -9, meleeT: 0,
      cmd: { mx: 0, mz: 0, fire: false, ads: false, jump: false, sprint: false, crouch: false, reload: false, melee: false, nade: false, swap: -1 },
    };
    if (e.isPlayer) e.load = loadout; else {
      const w = WEAPONS[q.p.fav], att = [];
      if (R() < 0.6 && !w.scope) att.push(R() < 0.75 ? 'reddot' : 'acog'); if (R() < 0.2) att.push('suppressor');
      e.load = { primary: q.p.fav, pAtt: q.p.fav === 'breacher' ? att.filter((a) => a !== 'acog') : att, secondary: q.p.level > 9 && R() < 0.4 ? 'magnum' : 'p9', sAtt: [], perk: ['runner', 'hands', 'ghost', 'tough', 'scav'][(R() * 5) | 0] };
      e.bot = new Bot(this, Object.assign(e, { w: [buildWeapon(e.load.primary), buildWeapon('p9')] }));
    }
    return e;
  }
  arm(e) {
    e.w = [buildWeapon(e.load.primary, e.load.pAtt), buildWeapon(e.load.secondary, e.load.sAtt)]; e.perk = e.load.perk;
    if (e.perk === 'hands') for (const w of e.w) { w.reload *= 0.7; w.fast = true; }
  }

  spawn(e, first = false) {
    const nav = this.map.nav; let n;
    if (first && this.mode !== 'ffa') {
      const s = this.sp[e.team], i = this.ents.filter((o) => o.team === e.team).indexOf(e);
      for (let j = i; j < i + 24; j++) { // rows of four; skip a place that something or someone is already in
        n = nav.near(s[0] + (j % 4 - 1.5) * 1.9, 0, s[1] + ((j / 4) | 0) * -1.6 * (s[1] > 0 ? 1 : -1)); if (!this.ents.some((o) => o !== e && o.alive && Math.hypot(o.x - n.x, o.z - n.z) < 1)) break;
      }
    } else {
      let bs = -1e9;
      const foes = this.ents.filter((o) => o.alive && !this.friends(e, o)), mates = this.ents.filter((o) => o.alive && o !== e && this.friends(e, o));
      const big = this.reach > 32; for (let k = 0; k < (big ? 80 : 46); k++) {
        const q = nav.random(); if (q.y > 0.1 || q.links.length < 7) continue;
        let s = R() * 5, near = 1e9;
        for (const f of foes) { const d = Math.hypot(f.x - q.x, f.z - q.z); near = Math.min(near, d); if (d < 40 && (k % 2 === 0 || d < 24)) if (this.world.clear(f.x, f.y + f.eye, f.z, q.x, 1.4, q.z)) s -= 32; }
        s += Math.min(near, 26) * 1.7 - (near < 11 ? 40 : 0); if (big && foes.length) s -= Math.max(0, near - 28) * 1.3; // big maps: come back near the fight, not a long walk from it
        s += Math.min(6, Math.hypot(q.x, q.z) * 0.2);
        if (mates.length) s -= Math.min(...mates.map((o) => Math.hypot(o.x - q.x, o.z - q.z))) * 0.35;
        if (this.mode === 'dom') for (const f of this.flags) if (f.owner >= 0) { const d = Math.hypot(f.x - q.x, f.z - q.z); if (d < 13) s += f.owner === e.team ? 7 : -16; }
        for (const g of this.ents) if (g.alive && Math.hypot(g.x - q.x, g.z - q.z) < 1.4) s -= 30;
        if (s > bs) { bs = s; n = q; }
      }
      n ||= nav.random();
    }
    Object.assign(e, { x: n.x, y: n.y, z: n.z, vx: 0, vy: 0, vz: 0, hp: 100, alive: true, h: 1.8, eye: 1.64, pitch: 0, rp: 0, ry: 0, cur: 0, ads: 0, bloom: 0, cd: 0, reloadT: 0, swapT: 0, burst: 0, shield: first ? 0 : 1.2, nades: 1, crouch: 0, slide: 0, grounded: true, hurtAt: -9, lastHitBy: null, sprinting: false, stepped: 0 });
    e.damage.clear(); this.arm(e);
    let look = [0, 0]; if (!first) { let b = 0; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, h = this.world.ray(e.x, e.y + 1.5, e.z, -Math.sin(a), 0, -Math.cos(a), 30), d = (h ? h.t : 30) - Math.abs(wrap(a - Math.atan2(e.x, e.z))) * 3; if (d > b) { b = d; look = a; } } e.yaw = look; } else e.yaw = Math.atan2(e.x, e.z);
    e.bot?.reset(); if (!first) this.emit({ t: 'spawn', e });
  }

  callout(e, kind, o) { // short radio lines from teammates near the human
    const p = this.player; if (!p || e.isPlayer || !this.friends(e, p) || this.mode === 'ffa' || this.time < this.calloutT) return;
    this.calloutT = this.time + 5 + R() * 5;
    const z = zoneName(this.map.id, (o || e).x, (o || e).z), pick = (a) => a[(R() * a.length) | 0];
    const text = { contact: [`Contact, ${z}!`, `Enemy at ${z}!`, `I see one, ${z}!`, `${z}, ${z}!`], nade: ['Frag out!', 'Throwing frag!'], reload: ['Reloading!', 'Cover me, reloading!'], down: ['Man down!', `We lost one at ${z}!`], hit: ["I'm hit!", 'Taking fire!'] }[kind];
    const s = pick(text); this.emit({ t: 'radio', from: e, text: s[0].toUpperCase() + s.slice(1) });
  }

  step(dt) {
    this.time += dt;
    this.tick++;
    if (this.state === 'count') {
      const c = Math.ceil(this.count); this.count -= dt; if (Math.ceil(this.count) !== c && this.count > 0) this.emit({ t: 'count', n: Math.ceil(this.count) });
      if (this.count <= 0) { this.state = 'live'; this.emit({ t: 'live' }); }
    }
    this.chat.step();
    if (this.state === 'over') { for (const e of this.ents) if (e.alive) { e.cmd.mx = e.cmd.mz = 0; e.cmd.fire = false; } return; }
    if (this.state === 'live') { const c = this.clock; this.clock -= dt; if (c > 60 && this.clock <= 60) this.emit({ t: 'last' }); if (this.clock <= 0) { this.clock = 0; this.end(); return; } }
    for (const e of this.ents) {
      if (!e.alive) { if (this.state === 'live' && (e.respawn -= dt) <= 0 && (!e.isPlayer || e.ready)) this.spawn(e); continue; }
      e.bot?.step(dt); this.move(e, dt); if (this.state === 'live') this.act(e, dt);
      if (this.state === 'over') return;
    }
    this.separate();
    if (this.state !== 'live') return;
    this.stepNades(dt); this.stepStreaks(dt); if (this.mode === 'dom') this.stepFlags(dt);
    if (this.intel.length > 40) this.intel.splice(0, 20); this.sounds = this.sounds.filter((s) => this.time - s.at < 0.4);
    if ((this.leadT += dt) > 45 && this.mode !== 'ffa') { this.leadT = 0; const d = this.score[0] - this.score[1], t = d > 0 ? 0 : 1; if (Math.abs(d) > this.cfg.limit * 0.12) this.emit({ t: 'lead', team: t, up: R() < 0.5 }); }
  }

  // With `raise` on, fire brings the sights up first and the shot leaves once they are there. A quick tap still gets its shot,
  // and the sights stay up for a moment so the next tap is instant.
  trigger(e, dt) {
    const c = e.cmd; if (!c.raise) { e.aimIn = c.ads; e.trig = c.fire; e.want = e.pull = false; e.sightT = 0; return; }
    if (c.fire && !e.pull) e.want = true; e.pull = c.fire; if (e.reloadT > 0 || e.swapT > 0 || e.meleeT > 0) e.want = false;
    const up = c.fire || e.want; e.sightT = up ? 0.35 : Math.max(0, (e.sightT || 0) - dt); e.aimIn = c.ads || e.sightT > 0; e.trig = up && e.ads >= 0.9; if (e.trig) e.want = false;
  }

  move(e, dt) {
    this.trigger(e, dt); const c = e.cmd, w = e.w[e.cur], frozen = this.state === 'count';
    const ducks = c.crouch || e.slide > 0;
    e.crouch = clamp(e.crouch + (ducks ? dt : -dt) * 7, 0, 1);
    if (!ducks && e.crouch > 0 && e.h < 1.79 && !this.world.free(e.x, e.y + 0.1, e.z, 0.3, 1.7)) e.crouch = 1;
    e.h = 1.8 - e.crouch * 0.6; e.eye = 1.64 - e.crouch * 0.58;
    const run = c.sprint && c.mz > 0.5 && !e.aimIn && !c.fire && e.crouch < 0.3 && e.reloadT <= 0;
    e.sprinting = run && e.grounded;
    let l = Math.hypot(c.mx, c.mz), mx = c.mx, mz = c.mz; if (l > 1) { mx /= l; mz /= l; l = 1; }
    let sp = (run ? 6.7 : 4.7) * w.move * (e.perk === 'runner' ? 1.06 : 1) * (1 - e.ads * (w.scope ? 0.55 : 0.38)) * (1 - e.crouch * 0.5); if (frozen) sp = 0;
    const s = Math.sin(e.yaw), k = Math.cos(e.yaw), wx = (mx * k - mz * s) * sp, wz = (-mx * s - mz * k) * sp;
    if (c.crouch && !e.wasCrouch && Math.hypot(e.vx, e.vz) > 5.6 && e.grounded) { e.slide = e.perk === 'runner' ? 0.75 : 0.6; const v = 8.6 / Math.hypot(e.vx, e.vz); e.vx *= v; e.vz *= v; this.emit({ t: 'slide', e }); }
    e.wasCrouch = c.crouch;
    if (e.slide > 0) { e.slide -= dt; const f = Math.exp(-dt * 1.3); e.vx *= f; e.vz *= f; } else { const a = 1 - Math.exp(-dt * (e.grounded ? 13 : 2.4)); e.vx += (wx - e.vx) * a; e.vz += (wz - e.vz) * a; }
    if (c.jump && e.grounded && !frozen && this.time > (e.jumpAt || 0)) { e.vy = 6.5; e.grounded = false; e.slide = 0; e.jumpAt = this.time + 0.35; this.emit({ t: 'jump', e }); }
    e.hitWall = false; const ox = e.x, oz = e.z; moveBody(this.world, e, dt);
    // Climb ledges up to about chest height
    if (e.hitWall && !e.grounded && c.mz > 0.4 && e.vy < 3.2) {
      const fx = -s * 0.6, fz = -k * 0.6, top = this.world.query(e.x + fx - 0.1, e.y + 0.3, e.z + fz - 0.1, e.x + fx + 0.1, e.y + 1.35, e.z + fz + 0.1).reduce((m, b) => Math.max(m, b.y1), 0);
      if (top > e.y + 0.2 && top < e.y + 1.35 && this.world.free(e.x + fx, top + 0.05, e.z + fz, 0.3, 1.2)) { e.vy = Math.max(e.vy, Math.sqrt(2 * 19 * (top - e.y + 0.12))); e.vx = fx * 4; e.vz = fz * 4; }
    }
    if (e.landed) { if (e.landed > 13) this.hurt(e, null, (e.landed - 13) * 9, 'fall'); this.emit({ t: 'land', e, v: e.landed }); e.landed = 0; }
    const d = Math.hypot(e.x - ox, e.z - oz); e.speed = d / dt; e.dist += d;
    if (e.grounded && e.slide <= 0 && e.dist - (e.stepAt || 0) > (e.sprinting ? 2.3 : 1.75)) { e.stepAt = e.dist; if (e.crouch < 0.5) { this.emit({ t: 'step', e, run: e.sprinting }); if (e.sprinting) this.sounds.push({ x: e.x, z: e.z, at: this.time, who: e, r: 9 }); } }
  }

  act(e, dt) {
    const c = e.cmd, w = e.w[e.cur];
    if (e.shield > 0) { e.shield -= dt; if (c.fire) e.shield = 0; }
    const heal = e.perk === 'tough' ? 2.6 : 4.2; if (e.hp < 100 && this.time - e.hurtAt > heal) { e.hp = Math.min(100, e.hp + dt * 46); if (e.hp === 100) e.damage.clear(); }
    e.cd -= dt; e.meleeT -= dt; e.bloom = Math.max(0, e.bloom - dt * 7);
    if (e.swapT > 0) e.swapT -= dt;
    const aim = e.aimIn && !e.sprinting && e.reloadT <= 0 && e.swapT <= 0 && e.meleeT <= 0;
    e.ads = clamp(e.ads + (aim ? dt : -dt * 1.3) / w.ads, 0, 1);
    if (this.time - (e.shotAt || -9) > 0.09) { const f = Math.exp(-dt * 7.5); e.rp *= f; e.ry *= f; }
    if (c.swap >= 0 && c.swap !== e.cur && e.swapT <= 0) { e.cur = c.swap; e.swapT = w.fast ? 0.28 : 0.42; e.reloadT = 0; e.burst = 0; e.ads = 0; this.emit({ t: 'swap', e }); return; }
    if (e.reloadT > 0) {
      e.reloadT -= dt; if (e.reloadT <= 0) { const n = Math.min(w.mag - w.ammo, w.left); w.ammo += n; w.left -= n; this.emit({ t: 'reloaded', e }); }
    } else if ((c.reload || (w.ammo <= 0 && !e.burst)) && w.ammo < w.mag && w.left > 0 && e.swapT <= 0) { e.reloadT = w.reload; this.emit({ t: 'reload', e, d: w.reload }); if (R() < 0.12) this.callout(e, 'reload'); }
    if (c.nade && e.nades > 0 && e.meleeT <= 0) { e.nades--; this.throwNade(e); }
    if (c.melee && e.meleeT <= 0) { e.meleeT = 0.65; e.reloadT = 0; this.melee(e); if (!e.alive || this.state === 'over') return; }
    // Trigger
    const press = e.trig && !e.held; e.held = e.trig;
    if (e.reloadT > 0 || e.swapT > 0 || e.meleeT > 0.2) return;
    if (press && w.ammo <= 0) { this.emit({ t: 'dry', e }); return; }
    if (w.burst) { if (press && e.burst <= 0 && e.cd <= 0) e.burst = w.burst; if (e.burst > 0 && e.cd <= 0 && w.ammo > 0) { e.burst--; this.fire(e, w); if (e.burst === 0) e.cd = w.burstGap; } if (w.ammo <= 0) e.burst = 0; } else if ((w.auto ? e.trig : press || (e.trig && e.tapHold)) && e.cd <= 0 && w.ammo > 0) this.fire(e, w);
  }

  fire(e, w) {
    w.ammo--; e.cd = Math.max(60 / w.rpm + Math.min(0, e.cd), 0.01); e.shotAt = this.time; e.shots++;
    const spread = ((w.hip * (1 + e.crouch * -0.25 + Math.min(1, e.speed / 6) * 0.35 + (e.grounded ? 0 : 0.8)) + e.bloom) * (1 - e.ads) + w.aim * e.ads) * D2R;
    e.bloom = Math.min(3.5, e.bloom + 0.5);
    const ox = e.x, oy = e.y + e.eye, oz = e.z, n = w.pellets || 1, hits = new Map(), ends = []; let any = false;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, r = Math.sqrt(R()) * spread, yaw = e.yaw + e.ry + Math.cos(a) * r, pit = clamp(e.pitch + e.rp + Math.sin(a) * r, -1.5, 1.5);
      const dx = -Math.sin(yaw) * Math.cos(pit), dy = Math.sin(pit), dz = -Math.cos(yaw) * Math.cos(pit);
      const h = this.trace(e, ox, oy, oz, dx, dy, dz, 120); ends.push(h);
      if (h.ent) { any = true; const f = clamp((h.t - w.range[0]) / (w.range[1] - w.range[0]), 0, 1), dmg = (w.dmg[0] + (w.dmg[1] - w.dmg[0]) * f) * (h.part === 'head' ? w.head : h.part === 'legs' ? 0.9 : 1), q = hits.get(h.ent) || { d: 0, head: false }; q.d += dmg; q.head ||= h.part === 'head'; hits.set(h.ent, q); }
    }
    if (any) e.hits++;
    const g = e.isPlayer ? 1 - e.ads * 0.15 : 1; e.rp = Math.min(0.32, e.rp + w.kick[0] * D2R * g * (0.85 + R() * 0.3)); e.ry += (R() - 0.5) * 2 * w.kick[1] * D2R * g;
    this.emit({ t: 'shot', e, w, ends });
    if (!w.quiet) { this.sounds.push({ x: e.x, z: e.z, at: this.time, who: e, r: 38 }); e.pingAt = this.time; e.pingX = e.x; e.pingZ = e.z; }
    for (const [v, q] of hits) this.hurt(v, e, q.d, w.id, q.head);
  }

  // Bullet against world and bodies.
  trace(from, ox, oy, oz, dx, dy, dz, max) {
    const h = this.world.ray(ox, oy, oz, dx, dy, dz, max, SHOT); let t = h ? h.t : max, ent = null, part = null; const out = { nx: h ? h.nx : 0, ny: h ? h.ny : 0, nz: h ? h.nz : 0, mat: h ? h.box.mat : null };
    for (const v of this.ents) {
      if (v === from || !v.alive || (from && this.friends(from, v))) continue;
      const lx = v.x - ox, lz = v.z - oz, along = lx * dx + lz * dz; if (along < 0 && lx * lx + lz * lz > 1) continue;
      // head sphere
      const hy = v.y + v.eye + 0.04, cy = hy - oy, b = lx * dx + cy * dy + lz * dz, d2 = lx * lx + cy * cy + lz * lz - b * b;
      if (b > 0 && d2 < 0.0289) { const q = b - Math.sqrt(0.0289 - d2); if (q < t) { t = q; ent = v; part = 'head'; continue; } }
      // body cylinder
      const A = dx * dx + dz * dz; if (A < 1e-6) continue; const B = lx * dx + lz * dz, rr = 0.075, C = lx * lx + lz * lz - rr, disc = B * B - A * C; if (disc < 0) continue;
      const q = Math.max(0, (B - Math.sqrt(disc)) / A); if (q >= t || B < 0) continue; const y = oy + dy * q - v.y;
      if (y > 0 && y < v.eye - 0.12) { t = q; ent = v; part = y < v.eye * 0.45 ? 'legs' : 'body'; }
    }
    return { ...out, t, ent, part, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, sky: !h && !ent };
  }

  melee(e) {
    let v = null, bd = 2.2; for (const o of this.ents) { if (!o.alive || this.friends(e, o)) continue; const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(o.y - e.y) < 1.4 && Math.abs(wrap(Math.atan2(-dx, -dz) - e.yaw)) < 0.9 && this.world.clear(e.x, e.y + 1.3, e.z, o.x, o.y + 1.1, o.z)) { bd = d; v = o; } }
    this.emit({ t: 'melee', e, hit: !!v }); if (v) { if (e.isPlayer) e.yaw = Math.atan2(-(v.x - e.x), -(v.z - e.z)); this.hurt(v, e, 135, 'knife'); }
  }

  hurt(v, a, dmg, w, head = false) {
    if (!v.alive || v.shield > 0 || this.state !== 'live') return;
    if (a && a !== v && this.friends(a, v)) return;
    v.hp -= dmg; v.hurtAt = this.time; if (a) { v.lastHitBy = a.id; v.damage.set(a.id, (v.damage.get(a.id) || 0) + dmg); }
    this.emit({ t: 'hit', v, a, dmg, head, dead: v.hp <= 0, w });
    if (v.hp <= 0) this.kill(v, a, w, head); else if (R() < 0.05) this.callout(v, 'hit');
  }

  kill(v, a, w, head) {
    v.alive = false; v.hp = 0; v.deaths++; v.respawn = v.isPlayer ? 3.6 : 3 + R() * 1.6; v.ready = !v.isPlayer; v.deadAt = this.time; v.burst = 0;
    const shut = v.streak; v.streak = 0; v.earned = 0; const medals = [];
    for (const [id, d] of v.damage) { const o = this.ents[id]; if (o !== a && o !== v && d > 25 && (!a || this.friends(o, a) || true)) { o.assists++; o.score += 25; this.emit({ t: 'xp', e: o, n: 25, label: 'Assist' }); } }
    if (a && a !== v) {
      a.kills++; a.streak++; a.best = Math.max(a.best, a.streak); a.score += 100; if (head) a.heads++;
      const d = Math.hypot(a.x - v.x, a.z - v.z);
      if (this.time - a.multiT < 4) a.multi++; else a.multi = 1; a.multiT = this.time;
      if (!this.firstBlood) { this.firstBlood = true; medals.push(['First blood', 75]); }
      if (a.multi > 1) medals.push([['', '', 'Double kill', 'Triple kill', 'Fury kill', 'Frenzy kill'][Math.min(5, a.multi)] || 'Frenzy kill', 25 * a.multi]);
      if (head) medals.push(['Headshot', 25]); if (w === 'knife') medals.push(['Up close', 25]); if (d > 32 && w !== 'gunship' && w !== 'strike') medals.push(['Longshot', 30]);
      if (a.lastKiller === v.id) { medals.push(['Payback', 25]); a.lastKiller = null; } if (shut >= 4) medals.push(['Shutdown', 50]); if (a.hp < 22 && a.alive) medals.push(['Close call', 25]);
      if (this.mode === 'dom' && this.flags.some((f) => Math.hypot(f.x - v.x, f.z - v.z) < 6)) medals.push(['Flag fight', 25]);
      v.lastKiller = a.id; v.killedBy[a.id] = (v.killedBy[a.id] || 0) + 1; for (const m of medals) a.score += m[1];
      if (a.perk === 'scav') { a.nades = 1; const g = a.w[a.cur]; g.left = Math.min(g.reserve, g.left + Math.ceil(g.mag / 2)); }
      if (w !== 'gunship' && w !== 'strike') a.earned++;
      for (const k of Object.keys(STREAKS)) if (a.earned === STREAKS[k].need && w !== 'gunship' && w !== 'strike') { a.streaks.push(k); this.emit({ t: 'earned', e: a, kind: k }); }
      if (this.mode === 'tdm') this.score[a.team]++;
    }
    this.lastKill = { v, a, w, head, at: this.time };
    this.emit({ t: 'kill', v, a, w, head, medals, shut, n: a?.streak });
    if (R() < 0.2) { const mate = this.ents.find((o) => o.alive && !o.isPlayer && o !== v && this.friends(o, v)); if (mate) this.callout(mate, 'down', v); }
    if (this.mode === 'tdm' && a && this.score[a.team] >= this.cfg.limit) this.end(); if (this.mode === 'ffa' && a && a.kills >= this.cfg.limit) this.end();
  }

  throwNade(e) {
    const p = clamp(e.pitch + 0.14, -1, 1.2), v = 15, s = Math.sin(e.yaw), k = Math.cos(e.yaw);
    this.nades.push({ id: this.tick + e.id * 1e6, e, x: e.x - s * 0.4, y: e.y + e.eye - 0.1, z: e.z - k * 0.4, vx: -s * Math.cos(p) * v + e.vx * 0.4, vy: Math.sin(p) * v + 1, vz: -k * Math.cos(p) * v + e.vz * 0.4, t: 2.4 }); this.emit({ t: 'throw', e });
  }
  stepNades(dt) {
    for (const g of [...this.nades]) {
      g.t -= dt; g.vy -= 15 * dt; const sp = Math.hypot(g.vx, g.vy, g.vz);
      if (sp > 0.05) {
        const dx = g.vx / sp, dy = g.vy / sp, dz = g.vz / sp, h = this.world.ray(g.x, g.y, g.z, dx, dy, dz, sp * dt + 0.08, SHOT);
        if (h) { const t = Math.max(0, h.t - 0.08), dot = g.vx * h.nx + g.vy * h.ny + g.vz * h.nz; g.x += dx * t; g.y += dy * t; g.z += dz * t; g.vx = (g.vx - 1.45 * dot * h.nx) * 0.62; g.vy = (g.vy - 1.45 * dot * h.ny) * 0.62; g.vz = (g.vz - 1.45 * dot * h.nz) * 0.62; if (sp > 2.5) this.emit({ t: 'bounce', x: g.x, y: g.y, z: g.z }); } else { g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; }
      }
      if (g.t <= 0) { this.nades.splice(this.nades.indexOf(g), 1); this.explode(g.x, g.y + 0.15, g.z, 5.4, 145, g.e, 'frag'); if (this.state === 'over') return; }
    }
  }
  explode(x, y, z, r, dmg, by, w) {
    this.emit({ t: 'boom', x, y, z, r, w }); this.sounds.push({ x, z, at: this.time, who: by, r: 30 });
    for (const v of this.ents) {
      if (!v.alive || (v !== by && this.friends(v, by))) continue; const d = Math.hypot(v.x - x, v.y + 0.9 - y, v.z - z); if (d > r) continue;
      if (!this.world.clear(x, y, z, v.x, v.y + 1, v.z, SHOT) && !this.world.clear(x, y, z, v.x, v.y + v.eye, v.z, SHOT)) continue;
      this.hurt(v, by, dmg * (1 - (d / r) ** 1.4) * (v === by ? 0.6 : 1), w); if (this.state === 'over') return;
    }
  }

  useStreak(e, k) {
    const i = e.streaks.indexOf(k); if (i < 0 || this.state !== 'live') return false; const key = this.mode === 'ffa' ? e.id : e.team;
    if (k === 'gunship' && this.gunships.length) return false; e.streaks.splice(i, 1); e.score += 50;
    if (k === 'uav') this.uav[key] = this.time + 24;
    if (k === 'strike') {
      const foes = this.ents.filter((o) => o.alive && !this.friends(o, e)); let b = null, bs = -1;
      for (const f of foes) { let s = R(); for (const g of foes) if (Math.hypot(f.x - g.x, f.z - g.z) < 7) s += 2; const roof = this.world.ray(f.x, f.y + 1.9, f.z, 0, 1, 0, 14, SHOT); if (roof) s *= 0.3; for (const o of this.ents) if (o.alive && o !== e && this.friends(o, e) && Math.hypot(f.x - o.x, f.z - o.z) < 6) s -= 1; if (s > bs) { bs = s; b = f; } }
      if (b) this.strikes.push({ e, x: b.x, z: b.z, a: R() * 6.28, t: 2.2, n: 0 });
    }
    if (k === 'gunship') this.gunships.push({ e, t: 26, a: R() * 6.28, cd: 2.5, burst: 0, x: 60, y: 24, z: 0 });
    this.emit({ t: 'streak', kind: k, by: e }); return true;
  }
  stepStreaks(dt) {
    for (const s of [...this.strikes]) {
      s.t -= dt; if (s.t <= 0) { const o = (s.n - 3) * 3.1, x = s.x + Math.cos(s.a) * o + (R() - 0.5) * 1.5, z = s.z + Math.sin(s.a) * o + (R() - 0.5) * 1.5, h = this.world.ray(x, 13, z, 0, -1, 0, 14, SHOT); s.n++; s.t = 0.17; if (s.n > 6) this.strikes.splice(this.strikes.indexOf(s), 1); this.explode(x, h ? 13 - h.t + 0.2 : 0.2, z, 6, 170, s.e, 'strike'); if (this.state === 'over') return; }
    }
    for (const g of [...this.gunships]) {
      g.t -= dt; g.a += dt * 0.32; const far = g.t < 3 ? (3 - g.t) * 26 : g.t > 24 ? (g.t - 24) * 30 : 0, r = 23 * Math.max(1, this.reach / 32) + far; g.x = Math.cos(g.a) * r; g.z = Math.sin(g.a) * r; g.y = 19 + Math.sin(this.time * 0.8);
      if (g.t <= 0) { this.gunships.splice(this.gunships.indexOf(g), 1); continue; }
      if ((g.cd -= dt) <= 0 && g.t < 23.5 && g.t > 3) {
        if (!g.tgt?.alive || g.burst <= 0) { const seen = this.ents.filter((o) => o.alive && !this.friends(o, g.e) && o !== g.e && this.world.clear(g.x, g.y, g.z, o.x, o.y + 1.2, o.z, SHOT)); g.tgt = seen.length ? seen[(R() * seen.length) | 0] : null; g.burst = 9; g.cd = g.tgt ? 0.7 : 0.5; continue; }
        g.burst--; g.cd = g.burst ? 0.09 : 1.5; const o = g.tgt, sx = o.x + (R() - 0.5) * 1.7, sy = o.y + 0.9 + (R() - 0.5), sz = o.z + (R() - 0.5) * 1.7, l = Math.hypot(sx - g.x, sy - g.y, sz - g.z);
        const h = this.trace(g.e, g.x, g.y, g.z, (sx - g.x) / l, (sy - g.y) / l, (sz - g.z) / l, 120); this.emit({ t: 'heli', g, h }); if (h.ent) this.hurt(h.ent, g.e, 24, 'gunship'); if (this.state === 'over') return;
      }
    }
  }

  stepFlags(dt) {
    for (const f of this.flags) {
      const on = [0, 0]; let who = [null, null];
      for (const e of this.ents) if (e.alive && Math.hypot(e.x - f.x, e.z - f.z) < 3.2 && Math.abs(e.y - f.y) < 2) { on[e.team]++; who[e.team] ||= e; if (e.isPlayer) this.onFlag = f; }
      f.on = on; const t = on[0] && !on[1] ? 0 : on[1] && !on[0] ? 1 : -1; f.fight = on[0] && on[1];
      if (t >= 0 && f.owner !== t) {
        if (f.capTeam !== t) { f.capTeam = t; f.cap = 0; this.emit({ t: 'capping', name: f.name, team: t }); }
        f.cap += dt * (0.6 + on[t] * 0.4) / 4.6;
        if (f.cap >= 1) { f.owner = t; f.cap = 0; f.capTeam = -1; for (const e of this.ents) if (e.alive && e.team === t && Math.hypot(e.x - f.x, e.z - f.z) < 3.4) { e.caps++; e.score += 150; this.emit({ t: 'xp', e, n: 150, label: `Captured ${f.name}` }); } this.emit({ t: 'flag', name: f.name, owner: t, by: who[t], x: f.x, z: f.z }); }
      } else if (!f.fight && f.cap > 0) { f.cap = Math.max(0, f.cap - dt * 0.4); if (!f.cap) f.capTeam = -1; }
    }
    this.pt = (this.pt || 0) + dt; if (this.pt >= 2.6) { this.pt -= 2.6; for (const f of this.flags) if (f.owner >= 0) this.score[f.owner]++; if (Math.max(...this.score) >= this.cfg.limit) this.end(); }
  }

  separate() {
    const es = this.ents; for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j]; if (!a.alive || !b.alive || Math.abs(a.y - b.y) > 1.5) continue; let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz); if (d > 0.62) continue;
      if (d < 0.01) { dx = 0.01; dz = 0.01; } const q = (0.62 - d) * 0.5 / (d || 0.014); for (const [e, s] of [[a, -1], [b, 1]]) { const nx = e.x + dx * q * s, nz = e.z + dz * q * s; if (this.world.free(nx, e.y + 0.05, nz, 0.33, e.h - 0.1)) { e.x = nx; e.z = nz; } }
    }
  }

  ranking() { return [...this.ents].sort((a, b) => (this.mode === 'ffa' ? b.kills - a.kills || a.deaths - b.deaths : b.score - a.score)); }
  won(e) { if (this.mode === 'ffa') return this.ranking().indexOf(e) < 3; return this.score[e.team] > this.score[1 - e.team]; }
  end() { if (this.state === 'over') return; this.state = 'over'; this.emit({ t: 'over', draw: this.mode !== 'ffa' && this.score[0] === this.score[1] }); }
  uavFor(e) { return (this.uav[this.mode === 'ffa' ? e.id : e.team] || 0) > this.time; }
}

// Computer players. They use the same commands, guns, speed and recoil as the human.
import { Crew } from './crew.js';
import { Roles } from './roles.js';
const R = Math.random;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
const lerp = (a, b, t) => a + (b - a) * t, bell = () => R() + R() + R() - 1.5; // about -1.5 to 1.5, mostly near 0

const AIM = 1.15; // how far off each correction lands, as a share of their error

export class Bot {
  constructor(m, e) {
    this.m = m; this.e = e; this.p = e.p; const s = this.s = e.p.skill;
    this.react = lerp(0.62, 0.24, s); this.err0 = lerp(0.15, 0.06, s); this.err1 = lerp(0.052, 0.014, s); this.turn = lerp(3.6, 8.5, s); this.settle = lerp(1.1, 2.7, s);
    this.far = 100; this.reset();
  }
  reset() {
    this.path = null; this.i = 0; this.goal = null; this.target = null; this.seen = 0; this.lostAt = -9; this.think = R() * 0.2; this.err = this.err0; this.ex = R() * 9; this.ey = R() * 9; this.hold = 0; this.fireT = 0; this.pause = 0;
    this.yv = this.pv = this.offX = this.offY = this.aimX = this.aimY = this.aimT = 0; this.burst = 0.4; this.strafe = R() < 0.5 ? 1 : -1; this.strafeT = 0; this.last = null; this.stuck = 0; this.px = this.e.x; this.pz = this.e.z; this.seed = R() * 100; this.lookY = null; this.nadeT = 4 + R() * 12; this.duty = null; this.prey = null; this.lob = null; this.preyT = 1; this.kind = R(); this.rideT = 0; this.inV = null; this.cover = null; this.foe = null; this.watch = null; this.low = false; this.hunt = null; this.nest = null; this.hole = this.wall = null; this.breachT = 0;
  }

  goto(x, y, z, max = 14000) {
    const n = this.m.map.nav, a = n.near(this.e.x, this.e.y, this.e.z), b = n.near(x, y, z);
    if (!a || !b) return false;
    this.m.pathAt = this.m.tick; this.path = n.path(a, b, this.seed, this.around(a, b), max); this.i = 1; return !!this.path;
  }

  // What makes a route worse: places where teammates just fell, and, on the way to somewhere outside, the built-up middle of the map.
  around(a, b) {
    const d = this.s > 0.35 ? this.m.danger(this.e.team) : null, { hw, hd } = this.m.map.core, w = hw * 0.8, l = hd * 0.7, out = (n) => Math.abs(n.x) > w || Math.abs(n.z) > l; if (this.kind > 0.85 || !out(a) || !out(b) || Math.hypot(a.x - b.x, a.z - b.z) < 30) return d;
    return (n) => (Math.abs(n.x) < w && Math.abs(n.z) < l ? 0.8 : 0) + (d ? d(n) : 0);
  }

  pickGoal() {
    const { m, e, p } = this, nav = m.map.nav; this.seed = R() * 100; this.objective = null; if (this.job()) return true;
    // Snipers and people who like to sit still take a roof or a tower when one is near enough, and watch the long views from there.
    const roofs = m.map.perches; if (roofs?.length && R() < (e.cls === 'recon' ? 0.55 : p.camper ? 0.35 : 0.05)) { let b = null, bs = 60; for (let i = 0; i < 10; i++) { const n = roofs[(R() * roofs.length) | 0], d = (n.dead ? 99 : 0) + Math.hypot(n.x - e.x, n.z - e.z) + (m.ents.some((o) => o !== e && o.alive && Math.hypot(o.x - n.x, o.z - n.z) < 4) ? 40 : 0); if (d < bs) { bs = d; b = n; } } if (b && this.goto(b.x, b.y, b.z)) { this.hold = 9 + R() * 12; return true; } }
    if (m.mode === 'dom') {
      let best = null, bs = -1e9;
      for (const f of m.flags) {
        const mates = m.ents.filter((o) => o !== e && o.team === e.team && o.alive && o.bot?.objective === f).length, d = Math.hypot(f.x - e.x, f.z - e.z);
        let s = -d * (m.reach > 32 ? 0.35 : 0.5) - mates * (m.reach > 32 ? 9 : 13) + R() * 16;
        if (f.owner !== e.team) s += 24; else if (f.cap && f.capTeam !== e.team) s += 30; else s -= 6;
        if (s > bs) { bs = s; best = f; }
      }
      this.objective = best; const mine = best.owner === e.team, a = R() * 6.28, r = mine ? 3 + R() * 7 : R() * m.wide * 0.6;
      const n = nav.near(best.x + Math.cos(a) * r, best.y, best.z + Math.sin(a) * r) || nav.near(best.x, best.y, best.z);
      this.hold = mine ? 2 + R() * 4 : 6; return this.goto(n.x, n.y, n.z);
    }
    const intel = m.intel.filter((i) => m.time - i.at < 7 && !m.friends(e, i.who) && i.who !== e);
    if (intel.length && R() < 0.35 + p.aggro * 0.5) { const i = intel[(R() * intel.length) | 0]; this.hold = 0; return this.goto(i.x + (R() - 0.5) * 6, i.y, i.z + (R() - 0.5) * 6); }
    // On a big map, someone who has seen nobody for a while heads for the fight: roughly towards an enemy, like following gunfire.
    if (m.reach > 32 && m.time - this.lostAt > 4 && R() < 0.85) { const foes = m.ents.filter((o) => o.alive && !m.friends(e, o)); if (foes.length) { foes.sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)); const f = foes[(R() * Math.min(3, foes.length)) | 0], n = nav.near(f.x + (R() - 0.5) * 12, R() < 0.8 ? f.y : 0, f.z + (R() - 0.5) * 12); if (n) { this.hold = p.camper ? 2 + R() * 4 : R() * 0.8; return this.goto(n.x, n.y, n.z); } } }
    // Prefer central ground, and upstairs for campers and snipers.
    let best = null, bs = -1e9; const high = p.camper || e.w[0].scope;
    for (let k = 0; k < 7; k++) {
      const n = nav.random(), d = Math.hypot(n.x - e.x, n.z - e.z), s = -Math.hypot(n.x, n.z) * 0.5 * Math.min(1, 30 / m.reach) ** 2 - Math.abs(d - 18) * 0.4 + (n.y > 2 ? (high ? 16 : 3) : 0) + R() * 12;
      if (s > bs) { bs = s; best = n; }
    }
    this.hold = p.camper ? 4 + R() * 7 : R() < 0.4 ? 0.8 + R() * 1.8 : 0;
    return this.goto(best.x, best.y, best.z);
  }

  sees(o) {
    const { e, m } = this, dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz);
    if (d > this.far) return false;
    const off = Math.abs(wrap(Math.atan2(-dx, -dz) - e.yaw));
    if (off > (o === this.target ? 1.5 : d < 3 ? 1.9 : 0.95)) return false;
    return m.sightOf(e.x, e.y + e.eye, e.z, o.x, o.y, o.z, o.eye);
  }

  look() { // perception, about 8 times a second
    const { m, e } = this; let best = null, bs = 1e9; this.crowd = 0;
    for (const o of m.ents) {
      if (!o.alive || o === e || m.friends(e, o) || o.shield > 0 || (o.veh && !o.veh.D.seats[o.seat].open)) continue;
      if (!this.sees(o)) continue;
      if (Math.hypot(o.x - e.x, o.z - e.z) < 45) this.crowd++; const d = Math.hypot(o.x - e.x, o.z - e.z), s = d - (o.hp < 45 ? 5 : 0) - (o === this.target ? 6 : 0) - (o.id === e.lastHitBy ? 8 : 0);
      if (s < bs) { bs = s; best = o; }
    }
    if (best) {
      if (best !== this.target) {
        const d = Math.hypot(best.x - e.x, best.z - e.z), warned = m.time - e.hurtAt < 1.2 || (this.last && m.time - this.last.at < 2);
        this.target = best; this.err = this.err0 * (1 + d / 45); this.seen = (this.react * (0.75 + R() * 0.6) + d * 0.004) * (warned ? 0.6 : 1) * (best.isPlayer ? m.ease : 1); this.head = R() < (0.06 + this.s * 0.24) * (best.isPlayer ? 0.4 : 1); this.tvx = best.vx; this.tvz = best.vz; this.aimT = 0; if (best.isPlayer) { this.err *= 1.35; this.seen += d * 0.004 * m.soft; }
        if (R() < 0.12) m.callout(e, 'contact', best); if (e.cls === 'assault' && R() < 0.22) { this.lob = best; this.preyT = 0.35; }
      }
      this.last = { x: best.x, y: best.y, z: best.z, at: m.time, who: best }; this.lostAt = m.time;
      if (m.time - (best.spotT || -9) > 1.5) { best.spotT = m.time; m.intel.push({ x: best.x, y: best.y, z: best.z, at: m.time, who: best, team: e.team }); }
      this.mob = best.isPlayer && m.ents.filter((o) => o !== e && o.bot?.target === best && o.alive && Math.hypot(o.x - best.x, o.z - best.z) < bs).length > 1;
    } else if (this.target) {
      const l = this.target; this.target = null; if (l.alive && this.last) this.breach(this.last);
      if (l.alive && this.last && e.hp > 45 && R() < this.p.aggro) { this.goto(this.last.x, this.last.y, this.last.z); this.hold = 0.3; } else if (!l.alive) { this.pause = R() * 0.35; }
    }
    if (!this.target && m.time - e.hurtAt < 0.4 && e.lastHitBy != null) { // turn toward whoever is shooting
      const o = m.byId(e.lastHitBy); if (o?.alive) { this.lookY = Math.atan2(-(o.x - e.x), -(o.z - e.z)) + (R() - 0.5) * 0.3; this.lookT = m.time + 0.9; }
    }
    if (!this.target && !this.lookT) for (const s of m.sounds) if (m.time - s.at < 0.3 && !m.friends(e, s.who) && s.who !== e && Math.hypot(s.x - e.x, s.z - e.z) < s.r * (0.5 + this.s * 0.5) && R() < 0.3) { this.lookY = Math.atan2(-(s.x - e.x), -(s.z - e.z)); this.lookT = m.time + 0.7; break; }
  }

  step(dt) {
    const { m, e } = this, c = e.cmd;
    c.mx = c.mz = 0; c.fire = c.jump = c.sprint = c.crouch = c.ads = c.reload = c.melee = c.nade = c.use = c.gad = false; c.swap = -1;
    if (m.state !== 'live') { if (m.state === 'count') e.yaw += Math.sin(m.time * 0.7 + this.seed) * dt * 0.3; return; }
    if ((this.think -= dt) <= 0) { this.think = 0.11 + R() * 0.05; if (!e.veh || e.veh.D.seats[e.seat].own) { this.look(); this.lookVehicles(); this.findDuty(); this.gear(c); } }
    if (e.veh) { this.crewStep(dt, c); if (!e.veh || !e.veh.D.seats[e.seat].own) return; }
    const t0 = this.target, go = e.squad === undefined ? 0 : this.pressOn(t0), t = go === 2 ? null : t0, w = e.w[e.cur];

    let wantYaw = e.yaw, wantPitch = 0, turn = this.turn;
    if (!e.veh && this.shootLauncher(dt, c)) { wantYaw = this.wy; wantPitch = this.wp; turn *= 1.4; if (t) { if ((this.strafeT -= dt) < 0) { this.strafeT = 0.6 + R() * 0.8; this.strafe *= -1; } c.mx = this.strafe * 0.7; this.edge(c); } }
    else if (t && !(this.duty?.k === 'revive' && Math.hypot(this.duty.o.x - e.x, this.duty.o.z - e.z) < (this.duty.o.isPlayer ? 26 : 9) && Math.hypot(t.x - e.x, t.z - e.z) > (this.duty.o.isPlayer ? 10 : 13))) {
      this.duty = null; const d = Math.hypot(t.x - e.x, t.z - e.z), lead = 0.03;
      // They aim like people. A change of direction fools them for a moment. The hand flicks near the target, a bit past it or short of it, and then corrects a few times a second; the faster things move, the rougher each correction, and it trails behind.
      // Against the player also: being hit shakes them, and when several shoot at once only the nearest two have a steady hand. The rest also fire less often.
      const slack = t.isPlayer ? m.soft : 1, q = Math.min(1, dt / (t.isPlayer ? 0.18 + 0.18 * slack : 0.2)); this.tvx += (t.vx - this.tvx) * q; this.tvz += (t.vz - this.tvz) * q; const late = t.isPlayer ? 0.11 * slack : 0.08, sway = t.isPlayer ? slack * (m.time - e.hurtAt < 0.5 ? 1.5 : 1) * (this.mob ? 1.6 : 1) : 1;
      const ty = t.y + (this.head ? t.eye + 0.02 : t.eye * 0.74), tx = t.x + t.vx * lead + (late ? (this.tvx - t.vx) * late : 0), tz = t.z + t.vz * lead + (late ? (this.tvz - t.vz) * late : 0);
      this.err += (this.err1 * (1 + Math.hypot(t.vx, t.vz) * 0.13 + Math.hypot(e.vx, e.vz) * 0.06) - this.err) * Math.min(1, dt * this.settle);
      const far = this.err / (1 + Math.max(0, d - 18) / (t.isPlayer ? 38 + 60 * m.soft : 38)); // people take more care over a long shot
      wantYaw = Math.atan2(-(tx - e.x), -(tz - e.z)); wantPitch = Math.atan2(ty - (e.y + e.eye), d) - e.rp * lerp(0.3, 0.75, this.s);
      if ((this.aimT -= dt) <= 0) {
        const jump = Math.min(0.7, Math.abs(wrap(wantYaw - e.yaw))), across = ((t.vx - e.vx) * (t.z - e.z) - (t.vz - e.vz) * (t.x - e.x)) / Math.max(9, d * d), rough = far * AIM * sway + jump * 0.06 + Math.min(1.2, Math.abs(across)) * 0.02 * slack; // across: how fast they cross the view, in radians a second
        this.aimX = bell() * rough + clamp(across, -1.2, 1.2) * -0.012 * slack; this.aimY = bell() * rough * 0.6; this.aimT = (0.15 + R() * 0.26) * lerp(1.25, 0.8, this.s);
      }
      this.offX += (this.aimX - this.offX) * Math.min(1, dt * 10); this.offY += (this.aimY - this.offY) * Math.min(1, dt * 10); wantYaw += this.offX; wantPitch += this.offY;
      turn *= 1.5; this.seen -= dt;
      const off = Math.hypot(wrap(wantYaw - e.yaw), wantPitch - e.pitch);
      c.ads = d > 5 || w.scope;
      const max = w.pellets ? 17 : w.slot === 1 ? 32 : Math.min(100, w.range[1] * 1.15);
      if (this.seen < 0 && off < 0.05 + 0.5 / Math.max(2, d) && d < max && m.time - this.lostAt < 0.35 && (!w.scope || e.ads > 0.9)) {
        this.fireT -= dt;
        const rest = this.mob ? 1 + 1.6 * m.soft : 1; if (w.auto) { // bursts get shorter with distance
          if (this.fireT < -this.burst) { this.fireT = (d < 12 ? 0.08 + R() * 0.12 : 0.16 + R() * 0.3) * rest; this.burst = d < 12 ? 0.7 + R() * 1.1 : 0.2 + R() * 0.45; } c.fire = this.fireT <= 0;
        } else if (this.fireT <= 0) { c.fire = true; this.fireT = w.burst ? 0.42 : Math.max(60 / w.rpm, (0.13 + R() * 0.16) * rest) + (w.scope ? 0.25 : 0); }
      }
      if (d < 1.9 && this.seen < 0 && R() < dt * 5) c.melee = true;
      if (e.cur === 2 && e.swapT <= 0) c.swap = 0;
      // Footwork
      if ((this.strafeT -= dt) < 0) { this.strafeT = 0.35 + R() * 0.8; this.strafe = R() < 0.25 ? 0 : R() < 0.5 ? 1 : -1; this.duck = R() < 0.18 * this.s; this.adv = (d > w.range[1] * 0.8 && w.range[0] < 16) || (d > w.range[1] * 0.85 && !w.scope && !this.p.camper) ? 1 : d < 5 ? -0.4 : (R() - 0.4) * this.p.aggro; if (R() < 0.06 * this.s && d < 14) c.jump = true; }
      const crowd = this.crowd > 2 && this.s > 0.3, low = (e.hp < 38 && this.p.aggro < 0.85) || (crowd && e.hp < 75); // outnumbered or nearly down: break off
      if ((low || (w.ammo === 0 && w.left > 0)) && !this.cover) this.findCover(t);
      if (e.veh) { /* sitting */ } else if (go && !low) { this.cover = null; c.ads = d > 14; if (!this.path || this.i >= this.path.length) { if (m.pathAt !== m.tick) this.pickGoal(); } else this.follow(dt, c); } else if (this.cover) this.follow(dt, c); else { c.mx = this.strafe; c.mz = low ? -0.7 : this.adv || 0; c.crouch = this.duck; this.edge(c); }
      if (w.ammo === 0) { if (e.cur === 0 && e.w[1].ammo > 0 && d < 16) c.swap = 1; else c.reload = true; }
    } else {
      this.seen = 0; this.fireT = 0; if (!this.path) this.cover = null;
      if (e.cur > 0 && e.reloadT <= 0) c.swap = 0; else if (w.ammo < w.mag * 0.45 && w.left > 0) c.reload = true;
      // Grenade at a spot where someone was just seen
      if (this.objective && e.cls === 'assault' && !this.last && (this.nadeT < 0) && R() < dt * 2) { const f = this.objective, i = f.owner !== e.team && m.intel.find((q) => q.team === e.team && m.time - q.at < 3 && q.who.alive && Math.hypot(q.x - f.x, q.z - f.z) < 9); if (i) this.last = { x: i.x, y: i.y, z: i.z, at: m.time, who: i.who }; } // clear the flag before walking onto it
      if ((this.nadeT -= dt) < 0 && e.nades > 0 && this.last && m.time - this.last.at < 2.5 && this.last.who.alive) {
        const d = Math.hypot(this.last.x - e.x, this.last.z - e.z);
        if (d > 9 && d < 26) { e.yaw = Math.atan2(-(this.last.x - e.x), -(this.last.z - e.z)); e.pitch = clamp(d * 0.018, 0.12, 0.5); c.nade = true; this.nadeT = 14 + R() * 14; if (R() < 0.5) m.callout(e, 'nade'); }
      }
      if (e.veh) wantYaw = e.veh.yaw + Math.sin(m.time * 0.4 + this.ex) * 1.2;
      else if (this.duty && this.stepDuty(dt, c)) { wantYaw = this.face ?? e.yaw; if (e.veh) return; }
      else if (this.pause > 0) this.pause -= dt;
      else if (!this.path || this.i >= this.path.length) {
        const f = this.objective, capping = f && f.owner !== e.team && Math.hypot(f.x - e.x, f.z - e.z) < m.wide + 0.2;
        if (capping && f.owner !== e.team) { this.hold = Math.max(this.hold, 0.3); c.crouch = this.s > 0.4; }
        if ((this.hold -= dt) <= 0) { if (m.pathAt !== m.tick && !this.pickGoal()) this.pause = 0.5; /* one new route a step keeps every step short */ } else { if ((this.scanT = (this.scanT || 0) - dt) < 0) { this.scanT = 0.8 + R() * 1.2; this.scan = this.openDir(); } wantYaw = this.scan; if (this.watch) { wantYaw = Math.atan2(-(this.watch.x - e.x), -(this.watch.z - e.z)) + Math.sin(m.time * 0.55 + this.seed) * 0.38; if (this.low) c.crouch = true; c.ads = !!w.scope || e.cls === 'recon'; if (m.time - e.hurtAt < 0.3 && this.hold > 1) this.hold = 0.2; /* found out: move */ } }
      } else {
        const far = this.path[Math.min(this.path.length - 1, this.i + 5)]; wantYaw = Math.atan2(-(far.x - e.x), -(far.z - e.z)); wantPitch = clamp((far.y - e.y) * 0.12, -0.3, 0.3);
        if (this.last && m.time - this.last.at < 2.5 && this.last.who.alive) wantYaw = Math.atan2(-(this.last.x - e.x), -(this.last.z - e.z));
        else if (this.objective && this.s > 0.2) { // on the way: keep an eye on the objective, or on the last place an enemy was marked, when it is roughly ahead
          if ((this.peekT = (this.peekT || 0) - dt) < 0) { this.peekT = 1.4 + R() * 1.6; const i = m.intel.filter((q) => q.team === e.team && m.time - q.at < 5 && Math.hypot(q.x - e.x, q.z - e.z) < 90).at(-1), q = i || this.objective; this.peek = Math.hypot(q.x - e.x, q.z - e.z) > 14 ? Math.atan2(-(q.x - e.x), -(q.z - e.z)) : null; }
          if (this.peek != null && this.peekT > 0.5 && Math.abs(wrap(this.peek - wantYaw)) < 1.3) wantYaw = this.peek;
        }
        this.follow(dt, c); const near = this.last && m.time - this.last.at < 3;
        c.sprint = !near && c.mz > 0.8 && !e.reloadT && this.path.length - this.i > 5;
      }
      if (this.lookT > m.time) wantYaw = this.lookY; else this.lookT = 0;
    }
    // The hand has weight: it speeds up, slows down and swings a little past, less so in a good player.
    const w0 = t ? lerp(10, 15, this.s) : 7, sw = t ? lerp(0.66, 0.86, this.s) : 1; this.yv = clamp(this.yv + (wrap(wantYaw - e.yaw) * w0 * w0 - 2 * sw * w0 * this.yv) * dt, -turn, turn); this.pv = clamp(this.pv + ((wantPitch - e.pitch) * w0 * w0 - 2 * sw * w0 * this.pv) * dt, -turn, turn);
    e.yaw = wrap(e.yaw + this.yv * dt); e.pitch = clamp(e.pitch + this.pv * dt, -1.4, 1.4);

    // Unstick
    if ((this.stuck += dt) > 0.9) { const moved = Math.hypot(e.x - this.px, e.z - this.pz); if (moved < 0.25 && (c.mx || c.mz) && !t && !e.veh) { c.jump = true; this.path = null; this.hold = 0; } this.stuck = 0; this.px = e.x; this.pz = e.z; }
  }

  openDir() { // face the longest nearby view
    const { e, m } = this; let b = e.yaw, bs = 0;
    for (let i = 0; i < 6; i++) { const a = R() * 6.283, h = m.world.ray(e.x, e.y + e.eye, e.z, -Math.sin(a), 0, -Math.cos(a), 90), d = Math.min(70, h ? h.t : 90); if (d + R() * 22 > bs) { bs = d; b = a; } }
    return b;
  }

  edge(c) { // keep strafes on walkable ground
    const { e, m } = this, s = Math.sin(e.yaw), k = Math.cos(e.yaw), wx = c.mx * k - c.mz * s, wz = -c.mx * s - c.mz * k;
    const n = m.map.nav.near(e.x + wx * 0.8, e.y, e.z + wz * 0.8);
    if (!n || Math.hypot(n.x - e.x - wx * 0.8, n.z - e.z - wz * 0.8) > 0.6 || Math.abs(n.y - e.y) > 0.7) { this.strafe *= -1; c.mx = c.mz = 0; }
  }

  findCover(t) {
    const { e, m } = this, nav = m.map.nav; let n = nav.near(e.x, e.y, e.z), best = null, bd = 1e9; if (!n) return;
    for (let k = 0; k < 14; k++) {
      let q = n; const steps = 4 + ((R() * 9) | 0); let dir = (R() * 8) | 0;
      for (let s = 0; s < steps; s++) { const l = q.links[Math.min(q.links.length - 1, dir % Math.max(1, q.links.length))]; if (!l) break; q = l.n; if (R() < 0.2) dir = (R() * 8) | 0; }
      const d = Math.hypot(q.x - e.x, q.z - e.z);
      if (d < bd && d > 0.8 && !m.world.clear(t.x, t.y + t.eye, t.z, q.x, q.y + 1.4, q.z)) { bd = d; best = q; }
    }
    if (best && this.goto(best.x, best.y, best.z, 700)) { this.cover = best; this.hold = 1 + R() * 1.5; }
  }

  follow(dt, c) {
    const { e, m } = this, p = this.path; if (!p) return;
    if (this.i >= p.length) { this.cover = null; return; }
    // Skip ahead when the straight line is walkable.
    if ((this.smooth = (this.smooth || 0) - dt) < 0) { this.smooth = 0.25; const a = m.map.nav.near(e.x, e.y, e.z); for (let j = Math.min(p.length - 1, this.i + 9); a && j > this.i; j--) if (Math.abs(p[j].y - e.y) < 0.3 && m.map.nav.walk(a, p[j])) { this.i = j; break; } }
    let n = p[this.i], dx = n.x - e.x, dz = n.z - e.z, d = Math.hypot(dx, dz);
    if (d < 0.32) { this.i++; if (this.i >= p.length) return; n = p[this.i]; dx = n.x - e.x; dz = n.z - e.z; d = Math.hypot(dx, dz) || 1; }
    dx /= d; dz /= d; const v = m.vehicles.length && m.nearVehicle(e, 0.7, (q) => !this.duty || this.duty.v !== q); if (v) { const ax = e.x - v.x, az = e.z - v.z, l = Math.hypot(ax, az) || 1; if (dx * ax + dz * az < 0) { let tx = -az / l, tz = ax / l; if (tx * dx + tz * dz < 0) { tx = -tx; tz = -tz; } dx = dx * 0.25 + tx + ax / l * 0.2; dz = dz * 0.25 + tz + az / l * 0.2; const q = Math.hypot(dx, dz); dx /= q; dz /= q; } }
    const s = Math.sin(e.yaw), k = Math.cos(e.yaw);
    c.mx = dx * k - dz * s; c.mz = -dx * s - dz * k;
  }
}
Object.assign(Bot.prototype, Crew, Roles);

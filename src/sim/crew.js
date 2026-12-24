// What computer players do with vehicles and class gear: get in, drive, man the guns, repair, revive, use gadgets. Mixed into Bot.
import { SHOT } from './world.js';
import { GUNS, SHELLS, driveNav } from './vehicles.js';
const R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
const TASTE = { mg: { man: 0, jeep: 4 }, auto: { man: 2, jeep: -14, apc: -8, tank: 6 }, cannon: { man: 0, jeep: -22, apc: -34, tank: -40 } }; // lower is shot first

export const Crew = {
  // ---- On foot: things worth walking to. Returns true while busy with one.
  findDuty() {
    const { m, e } = this; if (this.duty || this.target || m.state !== 'live') return;
    if (m.mode !== 'ffa') { let b = null, bd = e.cls === 'support' ? 24 : 12; for (const o of m.ents) { if (o.team !== e.team || !m.canRevive(o) || Math.abs(o.y - e.y) > 2 || (o.helper && o.helper !== e && m.time - o.helped < 1.5) || (e.cls !== 'support' && this.kind < 0.5 && !o.isPlayer)) continue; const d = D2(o, e) - (o.isPlayer ? 8 : 0); if (d < bd && d < (m.time - o.deadAt < 7 ? 99 : 8)) { bd = d; b = o; } } if (b) { b.helper = e; b.helped = m.time + 1.5; if (this.goto(b.x, b.y, b.z, 900)) { this.duty = { k: 'revive', o: b, until: m.time + 9 }; return; } } }
    if (!m.vehicles.length) return;
    if (e.cls === 'engineer') { const v = m.vehicles.find((q) => q.alive && q.hp < q.D.hp * 0.8 && (!q.seats.some(Boolean) || (q.team === e.team && Math.abs(q.speed) < 1.5)) && D2(q, e) < 30); if (v && this.beside(v)) { this.duty = { k: 'mend', v, until: m.time + 14 }; return; } }
    const O = m.orderOf(e); if (O) { const v = O.k === 'follow' && O.by.veh; if (v && v !== e.veh && v.alive && m.seatFor(v, e) >= 0 && Math.abs(v.speed) < 2 && D2(v, e) < 22 && this.beside(v)) { (v.claims ||= {})[e.id] = m.time + 9; this.duty = { k: 'ride', v, until: m.time + 9 }; } return; }
    if (this.rideT > m.time) return; this.rideT = m.time + 1.5 + R() * 2; const early = m.time - (m.liveAt ?? 0) < 8; let b = null, bs = early ? 24 : 16;
    for (const v of m.vehicles) {
      if (!v.alive || v.hp < v.D.hp * 0.3 || Math.abs(v.speed) > 1.2 || m.seatFor(v, e) < 0) continue; v.claims ||= {}; const free = v.seats.filter((s) => !s).length - Object.entries(v.claims).filter(([id, t]) => t > m.time && +id !== e.id).length; if (free <= 0 || (early && free < 2 && v.D.seats.length > 2)) continue;
      if (this.keep(v)) continue; const d = D2(v, e) - (v.type === 'jeep' ? 0 : 4) - (v.seats[0] ? 3 : 0) + (e.cls === 'recon' ? 14 : e.cls === 'engineer' ? -7 : e.cls === 'support' ? 6 : 0); if (d < bs) { bs = d; b = v; }
    }
    if (b && R() < (early ? 0.85 : 0.7) && this.beside(b)) { b.claims[e.id] = m.time + 9; this.duty = { k: 'ride', v: b, until: m.time + 9 }; }
  },
  // The person playing gets first go at the wheel of the nearest vehicle of their own.
  keep(v) { const { m, e } = this, p = m.player; if (!p?.alive || p.veh || v.seats[0] || !m.friends(e, p) || m.time - (m.liveAt ?? 0) > 9) return false; return !m.vehicles.some((q) => q !== v && q.side === v.side && !q.seats[0] && D2(q, p) < D2(v, p)) && v.side === p.team; },
  beside(v) { const n = this.m.map.nav.near(v.x + (this.e.x - v.x) * 0.3, 0, v.z + (this.e.z - v.z) * 0.3); return n && this.goto(n.x, n.y, n.z, 1500); },
  stepDuty(dt, c) {
    const { m, e } = this, q = this.duty; if (!q) return false; const o = q.o || q.v, drop = () => { this.duty = null; this.path = null; this.hold = 0; if (q.v?.claims) delete q.v.claims[e.id]; return false; };
    if (m.time > q.until || (q.k === 'revive' ? !m.canRevive(o) : !o.alive)) return drop();
    if (q.k === 'ride') { if (m.seatFor(o, e) < 0 || Math.abs(o.speed) > 3 || this.keep(o)) return drop(); if (m.gap(o, e.x, e.z) < 1.6 && Math.abs(o.y - e.y) < 1.6) { m.enter(e, o); this.duty = null; this.path = null; return true; } }
    const near = q.k === 'revive' ? D2(o, e) < 1.7 : q.k === 'mend' && m.gap(o, e.x, e.z) < 1.5;
    if (near) { if (q.k === 'mend' && o.hp >= o.D.hp) return drop(); this.face = Math.atan2(-(o.x - e.x), -(o.z - e.z)); c.crouch = q.k === 'revive'; const u = e.useWas ? e.useK : m.usable(e); if (e.useDone) return drop(); c.use = q.k === 'revive' ? u?.k === 'revive' : !!u?.mend; if (!c.use && !e.useWas) return drop(); if (q.k === 'revive') { o.helper = e; o.helped = m.time + 1; } return true; }
    if (!this.path || this.i >= this.path.length) { const s = Math.sin(e.yaw), k = Math.cos(e.yaw), d = D2(o, e) || 1, dx = (o.x - e.x) / d, dz = (o.z - e.z) / d; c.mx = dx * k - dz * s; c.mz = -dx * s - dz * k; this.face = Math.atan2(-dx, -dz); return true; }
    this.follow(dt, c); c.sprint = c.mz > 0.8 && !e.reloadT; const far = this.path[Math.min(this.path.length - 1, this.i + 4)] || o; this.face = Math.atan2(-(far.x - e.x), -(far.z - e.z)); return true;
  },
  // Crates and sensors.
  gear(c) {
    const { m, e } = this; if (e.gadT > 0 || e.w[2] || m.state !== 'live') return;
    if (e.cls === 'support') { if (R() < 0.25 && m.ents.some((o) => o !== e && o.team === e.team && !o.alive && m.canRevive(o) && D2(o, e) < 5)) { c.gad = true; return; } const f = this.objective; if (f && D2(f, e) < 7 && (f.fight || f.owner !== e.team) && R() < 0.12) { c.gad = true; return; } if (!this.target && (e.hp < 60 || (R() < 0.1 && m.ents.some((o) => o !== e && o.alive && !o.veh && m.friends(o, e) && D2(o, e) < 6 && (o.hp < 60 || (o.w[2] && o.w[2].left < 1)))))) c.gad = true; } else if (this.watch && !this.last && R() < 0.97) return; else if (R() < (this.objective && D2(this.objective, e) < 12 ? 0.08 : 0.015) || (this.last && m.time - this.last.at < 2 && R() < 0.15)) c.gad = true;
  },
  // Launchers: rockets are kept for vehicles, the grenade launcher is also for groups and people behind cover.
  lookVehicles() {
    const { m, e } = this; this.prey = null; if (!m.vehicles.length) return; const armed = e.w[2] && e.w[2].ammo + e.w[2].left > 0; let bd = 85;
    for (const v of m.vehicles) { if (!v.alive || !v.seats.some(Boolean) || (m.mode === 'ffa' ? v.seats.includes(e) : v.team === e.team)) continue; const d = D2(v, e); if (d > bd || Math.abs(wrap(Math.atan2(-(v.x - e.x), -(v.z - e.z)) - e.yaw)) > (d < 18 ? 2.4 : 1.1) || !m.world.clear(e.x, e.y + e.eye, e.z, v.x, v.y + 1.2, v.z)) continue; bd = d; this.prey = v; if (v.D.armor < 0.2 && !this.target && !armed && d < 30 && !this.cover && R() < 0.12) this.findCover({ x: v.x, y: v.y, z: v.z, eye: 1.7 }); }
    if (!armed || !this.prey) this.preyT = 0.5 + (1 - this.s) * 0.9 + R() * 0.5;
  },
  shootLauncher(dt, c) {
    const { m, e } = this, w = e.w[2]; if (!w || w.ammo + w.left <= 0) { this.lob = null; return false; } let t = this.prey; const d0 = this.target ? D2(this.target, e) : 99; if (t && (D2(t, e) < 6 || d0 < 11 || (w.id === 'thumper' && t.D.armor < 0.01))) t = null;
    if (!t && this.lob && this.lob === this.target && d0 > 10 && d0 < 40) t = this.lob; if (!t && this.hole) { if (m.time > this.hole.until || d0 < 40) this.hole = null; else t = this.hole; } if (!t) { this.lob = null; return false; }
    if (e.cur !== 2) { if (e.swapT <= 0) c.swap = 2; } const S = SHELLS[w.proj], d = D2(t, e), f = d / S.v, soft = t.isPlayer ? m.soft : 1, x = t.x + t.vx * f * 0.9, z = t.z + t.vz * f * 0.9, y = t.D ? t.y + t.D.h * 0.5 : t.y + 0.3, k = m.time * 1.3, er = (0.05 - this.s * 0.035) * soft;
    this.wy = Math.atan2(-(x - e.x), -(z - e.z)) + Math.sin(k + this.ex) * er; this.wp = Math.atan2(y - e.y - e.eye + S.grav * 0.5 * f * f, d) + Math.sin(k * 1.2 + this.ey) * er * 0.6 - (w.proj === 'thumper' ? 0.05 : 0.01); c.ads = true; this.preyT -= dt;
    if (e.cur === 2 && w.ammo > 0 && this.preyT < 0 && e.ads > 0.85 && Math.abs(wrap(this.wy - e.yaw)) < 0.03 + 0.5 / d && Math.abs(this.wp - e.pitch) < 0.05) { c.fire = !e.held; if (c.fire) { this.preyT = 0.4 + R() * 0.6; if (!t.D) this.lob = this.hole = null; } } return true;
  },

  // ---- In a vehicle
  crewStep(dt, c) {
    const { m, e } = this, v = e.veh, S = v.D.seats[e.seat], T = m.time; this.duty = null; this.path = null; c.jump = false;
    if (this.inV !== v || this.inS !== e.seat) { this.inV = v; this.inS = e.seat; this.way = null; this.foe = null; this.waitT = T + (e.seat === 0 ? 2 + R() * 2.5 : 0); this.jamN = 0; this.back = 0; this.soloT = T; this.dest = null; this.moveT = T; }
    if ((this.vthink = (this.vthink || 0) - dt) <= 0) { this.vthink = 0.16 + R() * 0.08; if (S.gun) this.lookOut(v, S); if (this.exitNow(v, S)) return; }
    if (S.gun) this.gun(dt, c, v, S); else if (e.seat === 0) { e.yaw = v.yaw; e.pitch = 0; } if (e.seat === 0) this.drive(dt, c, v);
  },
  exitNow(v, S) {
    const { m, e } = this, T = m.time, driver = v.seats[0], hot = v.hp < v.D.hp * 0.25; if (m.state !== 'live') return false; const out = () => { this.rideT = T + (hot ? 3 : 9) + R() * 5; if (m.leave(e)) { this.hold = 0; return true; } return false; };
    if (hot && T - v.hitAt < 3 && !driver?.isPlayer && R() < (e.cls === 'engineer' ? 0.25 : v.type === 'jeep' ? 0.06 : 0.03)) return out(); if (hot && T - v.hitAt > 3 && e.cls === 'engineer' && Math.abs(v.speed) < 1 && !this.foe) return out(); if (this.jamN > 5) { this.jamN = 0; return out(); }
    const O = m.orderOf(e); if (O?.k === 'follow' && O.by.alive && O.by !== e && O.by.veh !== v && v.type !== 'tank' && !driver?.isPlayer && Math.abs(v.speed) < 4 && D2(O.by, v) < 16) return out();
    if (driver) this.soloT = T; else if (T - this.soloT > (S.gun && this.foe ? 9 : 2.5)) { if (!m.swapSeat(e, 0)) return out(); return true; }
    if (e.seat > 0 && !S.gun && m.mode === 'dom' && Math.abs(v.speed) < 2.5) { const f = m.flags.find((q) => D2(q, v) < 9 && (q.owner !== e.team || q.capTeam === 1 - e.team)); if (f && R() < 0.3) { if (out()) { this.objective = f; this.goto(f.x, f.y, f.z); this.hold = 6; return true; } } }
    if (e.seat > 0 && !S.gun && driver?.bot && Math.abs(v.speed) < 0.5 && T - this.moveT > 9 && T - v.emptyAt > 9 && R() < 0.05) return out(); if (Math.abs(v.speed) > 1) this.moveT = T; return false;
  },
  lookOut(v, S) {
    const { m, e } = this, taste = TASTE[S.gun], y = v.y + v.D.mounts[S.gun].at[1]; let best = null, bs = 1e9; const see = (o, h) => m.sightOf(v.x, y, v.z, o.x, o.y, o.z, h);
    for (const o of m.ents) { if (!o.alive || o === e || m.friends(e, o) || o.shield > 0 || (o.veh && !o.veh.D.seats[o.seat].open) || o.veh === v) continue; const d = D2(o, v); if (d > 85) continue; const s = d + taste.man - (o === this.foe ? 9 : 0) - (o.id === e.lastHitBy ? 5 : 0) + (o.crouch > 0.5 ? 6 : 0); if (s < bs && see(o, o.eye)) { bs = s; best = o; } }
    for (const u of m.vehicles) { if (u === v || !u.alive || taste[u.type] === undefined || !u.seats.some(Boolean) || (m.mode === 'ffa' ? false : u.team === e.team)) continue; const d = D2(u, v), s = d + taste[u.type] - (u === this.foe ? 9 : 0); if (d < 90 && s < bs && see(u, u.D.h * 0.7)) { bs = s; best = u; } }
    if (!best && this.foe?.alive && this.foe.D === undefined && GUNS[S.gun].shell && this.foeAt && R() < (0.3 + this.s * 0.5) * (this.foe.isPlayer ? 0.35 : 1)) { const f = { ...this.foeAt, isPlayer: this.foe.isPlayer }; if (this.thin(v.x, y, v.z, f.x, f.y + 1, f.z)) this.wall = { x: f.x, y: f.y, z: f.z, vx: 0, vz: 0, eye: 1.6, alive: true, isPlayer: f.isPlayer, until: m.time + 1.6 + R() }; } if (best) { this.wall = null; this.foeAt = { x: best.x, y: best.y, z: best.z }; } /* a shell through a wall goes where they were last seen, not where they are */
    if (best !== this.foe) { this.foe = best; if (best) { const d = D2(best, v), me = best.isPlayer || best.seats?.some((o) => o?.isPlayer); this.foeErr = d * (0.09 - this.s * 0.04) * (me ? m.soft : 1); this.foeT = this.react * (1.1 + R() * 0.8) * (me ? m.ease : 1); if (best.D === undefined && m.time - (best.spotT || -9) > 1.5) { best.spotT = m.time; m.intel.push({ x: best.x, y: best.y, z: best.z, at: m.time, who: best, team: e.team }); } } }
  },
  // Is the first thing in the way something that breaks?
  thin(ax, ay, az, bx, by, bz) { const l = Math.hypot(bx - ax, by - ay, bz - az) || 1, h = this.m.world.ray(ax, ay, az, (bx - ax) / l, (by - ay) / l, (bz - az) / l, l, SHOT); return h?.box.P && h.t > 7 && h.box.P.tough[0] < 1e6 ? { x: ax + (bx - ax) / l * h.t, y: ay + (by - ay) / l * h.t, z: az + (bz - az) / l * h.t } : null; },
  // Someone went behind a wall: a launcher opens the wall.
  breach(l) { const { m, e } = this, w = e.w[2]; if (!w || w.ammo + w.left <= 0 || m.time < (this.breachT || 0) || R() > (0.25 + this.s * 0.5) * (l.who?.isPlayer ? 0.35 : 1) || (w.id === 'rocket' && m.vehicles.some((v) => v.alive && v.team !== e.team && v.seats.some(Boolean)) && w.left < 2)) return; const d = Math.hypot(l.x - e.x, l.z - e.z); if (d < 9 || d > 55) return; const h = this.thin(e.x, e.y + e.eye, e.z, l.x, l.y + 1, l.z); if (h) { this.breachT = m.time + 9; this.hole = { x: h.x, y: h.y - 0.3, z: h.z, vx: 0, vz: 0, until: m.time + 2.6 }; this.preyT = 0.3; } },
  gun(dt, c, v, S) {
    if (this.wall && this.m.time > this.wall.until) this.wall = null; const { m, e } = this, f = this.foe || this.wall, W = GUNS[S.gun]; if (!f || !f.alive) { const a = e.seat === 0 ? v.yaw : v.yaw + Math.sin(m.time * 0.35 + this.ex) * 1.5; e.yaw = wrap(e.yaw + clamp(wrap(a - e.yaw), -1.4 * dt, 1.4 * dt)); e.pitch *= 0.95; e.aimAt = null; return; }
    const d = Math.max(3, D2(f, v)), sh = W.shell && SHELLS[W.shell], t = sh ? d / sh.v : 0, man = f.D === undefined, me = man ? f.isPlayer : f.seats.some((o) => o?.isPlayer), rest = d * (0.036 - this.s * 0.02) * (1 + Math.hypot(f.vx, f.vz) * 0.1 + Math.abs(v.speed) * 0.09) * (me ? m.soft * (man ? 1.3 : 1) : 1); this.foeErr += (rest - this.foeErr) * Math.min(1, dt * this.settle * 0.8); const k = m.time * 1.7;
    e.aimAt = { x: f.x + f.vx * t + Math.sin(k + this.ex) * this.foeErr, y: man ? f.y + (S.gun === 'cannon' ? 0.4 : f.eye * 0.7) + Math.sin(k * 1.3 + this.ey) * this.foeErr * 0.4 : f.y + f.D.h * 0.55, z: f.z + f.vz * t + Math.cos(k * 0.9 + this.ey) * this.foeErr };
    const y = v.y + v.D.mounts[S.gun].at[1], wy = Math.atan2(-(e.aimAt.x - v.x), -(e.aimAt.z - v.z)); e.yaw = wrap(e.yaw + clamp(wrap(wy - e.yaw), -5 * dt, 5 * dt)); e.pitch = clamp(Math.atan2(e.aimAt.y - y, d), -0.6, 0.6); this.foeT -= dt;
    if (this.foeT < 0 && e.onTarget && !m.ents.some((o) => o !== e && o.alive && !o.veh && m.friends(o, e) && d > 3 && this.inWay(v, o, wy, d))) { if (S.gun === 'mg') { if ((this.burstT = (this.burstT || 0) - dt) < -1.3) this.burstT = 0.35 + R() * 0.5; c.fire = this.burstT <= 0; } else if (S.gun === 'auto') { if ((this.burstT = (this.burstT || 0) - dt) < -1.6) this.burstT = 0.7 + R() * 0.6; c.fire = this.burstT <= 0; } else c.fire = d > 5; }
  },
  inWay(v, o, yaw, d) { const dx = o.x - v.x, dz = o.z - v.z, l = Math.hypot(dx, dz); return l < Math.min(d, 7) && l > 1.5 && Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)) < 0.14; },

  // Where the driver takes the vehicle.
  route(v) {
    const { m, e } = this, nav = driveNav(m.map, v.type); let x, z; this.dest = null; const O = m.orderOf(e);
    if (O) { this.dest = O.f || null; x = O.x; z = O.z; } else if (m.mode === 'dom') { let bs = -1e9; for (const f of m.flags) { const mates = m.vehicles.filter((o) => o !== v && o.alive && o.team === v.team && o.seats[0]?.bot?.dest === f).length, d = D2(f, v), own = f.owner === e.team, s = (own ? (f.cap > 0 ? 26 : -12) : 28) - d * 0.32 - mates * 16 + R() * 14 - (own && d < 9 ? 30 : 0); if (s > bs) { bs = s; this.dest = f; } } x = this.dest.x; z = this.dest.z; } else { const foes = m.ents.filter((o) => o.alive && !m.friends(e, o)); const f = foes[(R() * foes.length) | 0]; if (f) { x = f.x; z = f.z; } else { x = (R() - 0.5) * 20; z = (R() - 0.5) * 40; } }
    const avoid = m.vehicles.filter((o) => o !== v && (o.alive || m.time - o.deadAt < 14) && Math.abs(o.speed) < 1).map((o) => ({ x: o.x, z: o.z, r: o.D.hl + v.D.hw + 0.3 })); m.pathAt = m.tick; const p = nav.path(v.x, v.z, x, z, avoid, R() * 9); if (!p || p.length < 2) { this.way = null; this.waitT = m.time + 2; return; } this.way = p; this.wi = 0; this.stay = m.mode === 'dom' ? 3 + R() * 4 : R() * 2; this.slowT = 0;
  },
  drive(dt, c, v) {
    const { m, e } = this, T = m.time; if (T < this.waitT && !v.seats.every(Boolean) && Object.values(v.claims || {}).some((t) => t > T)) { c.jump = true; return; }
    if (!this.way) { c.jump = true; if (T > this.waitT && m.pathAt !== m.tick) this.route(v); return; } const nav = driveNav(m.map, v.type), p = this.way, tk = v.D.tracks;
    while (this.wi < p.length - 1 && Math.hypot(p[this.wi].x - v.x, p[this.wi].z - v.z) < 2.2) this.wi++; let j = this.wi; const look = 2 + Math.abs(v.speed) * 0.45; while (j < p.length - 1 && Math.hypot(p[j].x - v.x, p[j].z - v.z) < look) j++; const q = p[j], left = p.length - this.wi, end = Math.hypot(p[p.length - 1].x - v.x, p[p.length - 1].z - v.z);
    if (end < 2.6 || (left < 3 && end < 3.6)) { // there: hold the flag, let people out, move on
      c.jump = true; const f = this.dest; this.stay -= dt; if (f && f.owner !== e.team && D2(f, v) < m.wide + 1 && this.stay > -14) { if (e.seat === 0 && !v.D.seats[0].gun && !v.seats[1] && (m.ents.some((o) => o.alive && !m.friends(o, e) && D2(o, v) < 30))) m.swapSeat(e, 1); return; } if (this.stay <= 0) this.way = null; return;
    }
    const wy = Math.atan2(-(q.x - v.x), -(q.z - v.z)), d = wrap(wy - v.yaw), a = Math.abs(d), far = p[Math.min(p.length - 1, j + 5)], bend = Math.abs(wrap(Math.atan2(-(far.x - q.x), -(far.z - q.z)) - wy)); if (this.back > 0) { this.back -= dt; c.mz = -0.9; c.mx = tk ? this.backS : -Math.sign(-d) || this.backS; return; }
    if (tk) { c.mx = clamp(-d * 2.6, -1, 1); c.mz = a > 0.75 ? 0 : 1 - a * 0.8; } else { if (a > 2.1 && this.jamN < 3) { this.back = 0.9; this.backS = R() < 0.5 ? 1 : -1; } c.mx = clamp(-d * 2.3, -1, 1); c.mz = clamp(1 - a * 0.55 - (Math.abs(v.speed) > 6 ? bend * 0.45 : 0), 0.42, 1); if (Math.abs(v.speed) > 7.5 && (a > 0.5 || bend > 0.9 || end < 7)) c.jump = true; }
    if (end < 6) c.mz = Math.min(c.mz, 0.55); const foe = this.foe; if (foe && v.D.seats[0].gun && D2(foe, v) < 62 && foe.alive) c.mz *= (foe.D || v.type === 'tank') && Math.sin(T * 0.7 + this.ex) > -0.3 ? 0.15 : 0.65;
    // Someone or something in front
    const s = Math.sin(v.yaw), k = Math.cos(v.yaw); for (const u of m.vehicles) { if (u === v || !u.alive || u.team !== v.team) continue; const dx = u.x - v.x, dz = u.z - v.z, ah = -(dx * s + dz * k), sd = Math.abs(dx * k - dz * s); if (ah > 0 && ah < v.D.hl + u.D.hl + 2 && sd < v.D.hw + u.D.hw && v.id > u.id) { c.mz = Math.min(c.mz, 0.1); this.slowT += dt; if (this.slowT > 2.5) { this.slowT = 0; this.way = null; this.waitT = 0; this.back = 0.8; this.backS = R() < 0.5 ? 1 : -1; } } }
    if (Math.abs(v.speed) < 0.45 && Math.abs(c.mz) > 0.3) { if ((this.still = (this.still || 0) + dt) > 1.1) { this.still = 0; this.jamN++; this.back = 0.8 + R() * 0.9; this.backS = R() < 0.5 ? 1 : -1; if (this.jamN % 2 === 0) { this.way = null; this.waitT = 0; } } } else { this.still = 0; if (Math.abs(v.speed) > 3) this.jamN = Math.max(0, this.jamN - dt * 0.5); }
  },
};

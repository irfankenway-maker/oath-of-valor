// Vehicles: driving, collision, seats, guns and damage. No DOM and no three.js.
// Forward is -z in a vehicle's own space, like everyone's view direction. Seats and mounts are [right, up, back] in metres.
import { SHOT, SOLID } from './world.js';
const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const CLIMB = 0.46; // kerbs and snow banks up to this height are driven over

// gun: which mounted gun the seat fires. open: the person can be seen and shot. own: fires their own weapon.
export const VEHICLES = {
  jeep: { name: 'Coyote', kind: 'Scout car', hw: 0.88, hl: 1.8, h: 1.12, hp: 400, mass: 1, max: 12.5, back: 6, acc: 13, turn: 2.5, grip: 5.5, armor: 0.3, wait: 22, cam: [2.2, 5.2], nav: 1.02,
    seats: [{ name: 'Driver', at: [-0.4, 0.42, 0.05], open: true }, { name: 'Gunner', at: [0, 0.62, 0.95], open: true, gun: 'mg' }, { name: 'Passenger', at: [0.4, 0.42, 0.05], open: true, own: true }], mounts: { mg: { at: [0, 1.95, 0.75], len: 1.1, slew: 7 } } },
  apc: { name: 'Bison', kind: 'Troop carrier', hw: 1.12, hl: 2.5, h: 1.85, hp: 850, mass: 3, max: 8.6, back: 4.5, acc: 7, turn: 1.65, grip: 9, armor: 0.05, wait: 34, cam: [3.1, 6.4], nav: 1.3,
    seats: [{ name: 'Driver', at: [-0.4, 0.7, -1.2], gun: 'auto' }, { name: 'Gunner', at: [0.4, 0.7, 0.2], gun: 'mg' }, { name: 'Passenger', at: [-0.4, 0.7, 1.4] }, { name: 'Passenger', at: [0.4, 0.7, 1.4] }], mounts: { auto: { at: [0, 2.12, -0.25], len: 2, slew: 3.6 }, mg: { at: [0.45, 2.35, 1.2], len: 0.9, slew: 7 } } },
  tank: { name: 'Mammoth', kind: 'Battle tank', hw: 1.2, hl: 2.6, h: 1.75, hp: 1100, mass: 6, max: 6.8, back: 4, acc: 5.5, turn: 1.25, grip: 11, armor: 0, tracks: true, wait: 45, cam: [3.3, 7], nav: 1.38,
    seats: [{ name: 'Driver', at: [-0.4, 0.6, -1], gun: 'cannon' }, { name: 'Gunner', at: [0.4, 0.8, 0.4], gun: 'mg' }], mounts: { cannon: { at: [0, 1.85, 0.15], len: 3.1, slew: 1.9 }, mg: { at: [0.55, 2.6, 0.5], len: 0.9, slew: 7 } } },
};
export const GUNS = {
  mg: { name: 'Machine gun', rpm: 560, dmg: 27, veh: 9, spread: 0.9, heat: 0.036, cool: 0.14 },
  auto: { name: 'Autocannon', rpm: 210, shell: 'auto', heat: 0.13, cool: 0.2 },
  cannon: { name: 'Main gun', rpm: 21, shell: 'cannon', heat: 0, cool: 1 },
};
// Things that fly and burst. veh: damage to a vehicle on a direct hit.
export const SHELLS = {
  rocket: { v: 58, grav: 1.5, r: 3.8, dmg: 125, veh: 430, life: 2.4 }, thumper: { v: 34, grav: 12, r: 4.3, dmg: 118, veh: 140, life: 4 },
  cannon: { v: 105, grav: 2.5, r: 4.6, dmg: 160, veh: 340, life: 2 }, auto: { v: 120, grav: 2, r: 1.7, dmg: 48, veh: 27, life: 1.4 },
};
const CHEW = { wood: 0.22, fabric: 0.5, panel: 0.16, plaster: 0.13, corrugated: 0.13, tile: 0.1, brick: 0.07, sand: 0.06, concrete: 0.04 }; // what a mounted machine gun does to walls
// What each vehicle drives straight through, by toughness, and how fast it has to hit it.
const PLOUGH = { jeep: [62, 5], apc: [96, 3.4], tank: [999, 1.3] };
const LINEUP = { s: [], m: ['jeep', 'jeep', 'apc'], l: ['jeep', 'jeep', 'apc', 'tank'] };

// A coarse grid of where a vehicle's middle can go, with room on every side.
export class DriveNav {
  constructor(world, r) {
    this.w = world; this.r = r; const nx = this.nx = Math.floor(world.hw * 2), nz = this.nz = Math.floor(world.hd * 2), N = nx * nz; this.cost = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      this.cost[k] = this.room(k);
    }
    // Keep the largest connected part.
    const id = new Int32Array(N); let best = 0, size = 0, n = 0; for (let s = 0; s < N; s++) { if (!this.cost[s] || id[s]) continue; n++; let c = 0; const q = [s]; id[s] = n; while (q.length) { const k = q.pop(); c++; this.each(k, (m) => { if (this.cost[m] && !id[m]) { id[m] = n; q.push(m); } }, 4); } if (c > size) { size = c; best = n; } }
    for (let k = 0; k < N; k++) if (id[k] !== best) this.cost[k] = 0; this.size = size; this.g = new Float32Array(N); this.from = new Int32Array(N); this.mark = new Int32Array(N); this.run = 0;
  }
  room(k) { const { w: world, r } = this, x = this.x(k), z = this.z(k), q = r + 0.7; let near = Math.min(world.hw - Math.abs(x), world.hd - Math.abs(z)); for (const b of world.query(x - q, CLIMB, z - q, x + q, 1.9, z + q, SOLID)) near = Math.min(near, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))); return near < r ? 0 : near < q ? 1.7 : 1; }
  // Something here broke: there may be a new way through. Only places that join the part already in use count.
  patch(x0, z0, x1, z1) {
    const m = this.r + 0.8, i0 = clamp(Math.floor(x0 - m + this.w.hw), 0, this.nx - 1), i1 = clamp(Math.floor(x1 + m + this.w.hw), 0, this.nx - 1), j0 = clamp(Math.floor(z0 - m + this.w.hd), 0, this.nz - 1), j1 = clamp(Math.floor(z1 + m + this.w.hd), 0, this.nz - 1), born = new Map(), q = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i, c = this.room(k); if (this.cost[k]) { this.cost[k] = c; } else if (c) born.set(k, c); }
    for (const k of born.keys()) this.each(k, (n) => { if (this.cost[n]) q.push(k); }, 4); while (q.length) { const k = q.pop(); if (!born.has(k)) continue; this.cost[k] = born.get(k); born.delete(k); this.each(k, (n) => { if (born.has(n)) q.push(n); }, 4); }
  }
  x(k) { return -this.w.hw + (k % this.nx) + 0.5; }
  z(k) { return -this.w.hd + ((k / this.nx) | 0) + 0.5; }
  each(k, f, n = 8) { const i = k % this.nx, j = (k / this.nx) | 0; for (let q = 0; q < n; q++) { const a = i + [1, -1, 0, 0, 1, 1, -1, -1][q], b = j + [0, 0, 1, -1, 1, -1, 1, -1][q]; if (a >= 0 && b >= 0 && a < this.nx && b < this.nz) f(b * this.nx + a, q > 3 ? 1.414 : 1); } }
  near(x, z, max = 9) {
    const i = clamp(Math.floor(x + this.w.hw), 0, this.nx - 1), j = clamp(Math.floor(z + this.w.hd), 0, this.nz - 1); for (let r = 0; r <= max; r++) { let b = -1, bd = 1e9; for (let q = j - r; q <= j + r; q++) for (let p = i - r; p <= i + r; p++) { if (p < 0 || q < 0 || p >= this.nx || q >= this.nz || Math.max(Math.abs(p - i), Math.abs(q - j)) !== r) continue; const k = q * this.nx + p; if (this.cost[k]) { const d = Math.hypot(this.x(k) - x, this.z(k) - z); if (d < bd) { bd = d; b = k; } } } if (b >= 0) return b; } return -1;
  }
  // avoid: [{x, z, r}] places to go around, such as wrecks and parked vehicles.
  path(ax, az, bx, bz, avoid = [], seed = 0) {
    const a = this.near(ax, az), b = this.near(bx, bz, 14); if (a < 0 || b < 0) return null; const run = ++this.run * 2, { g, from, mark, cost } = this, X = this.x(b), Z = this.z(b), H = [[0, a]]; g[a] = 0; mark[a] = run; from[a] = -1;
    while (H.length) {
      const [, k] = H[0], l = H.pop(); if (H.length) { let i = 0; H[0] = l; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= l[0]) break; H[i] = H[c]; H[c] = l; i = c; } }
      if (mark[k] === run + 1) continue; mark[k] = run + 1;
      if (k === b) { const o = []; for (let q = k; q >= 0; q = from[q]) o.push({ x: this.x(q), z: this.z(q) }); return o.reverse(); }
      this.each(k, (m, d) => { if (!cost[m] || mark[m] === run + 1) return; if (d > 1) { const i = k % this.nx, j = m % this.nx, row = k - i, row2 = m - j; if (!cost[row + j] || !cost[row2 + i]) return; }
        const x = this.x(m), z = this.z(m); let c = d * cost[m] * (1 + 0.5 * (Math.sin((x * 0.13 | 0) * 12.99 + (z * 0.13 | 0) * 78.2 + seed) * 0.5 + 0.5)); for (const o of avoid) if (Math.abs(o.x - x) < o.r && Math.abs(o.z - z) < o.r) c += 9; const n = g[k] + c;
        if (mark[m] !== run || n < g[m]) { mark[m] = run; g[m] = n; from[m] = k; const f = n + Math.hypot(x - X, z - Z) * 1.1; let i = H.push([f, m]) - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } } });
    }
    return null;
  }
  clear(ax, az, bx, bz) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l * 2); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = Math.floor(z + this.w.hd) * this.nx + Math.floor(x + this.w.hw); if (!this.cost[k]) return false; } return true; }
}
export const driveNav = (map, type) => ((map.drive ||= {})[type] ||= new DriveNav(map.world, VEHICLES[type].nav));

// Everything below is mixed into Match.
export const Garage = {
  setupVehicles(on = true) {
    this.vehicles = []; this.shells = []; if (!on) return; const l = LINEUP[this.map.size] || [];
    for (const t of [0, 1]) { // parked beside the start, in the open, facing the middle
      const s = this.sp[t], used = this.vehicles; l.forEach((type) => {
        const nav = driveNav(this.map, type), D = VEHICLES[type];
        // Headings with nine clear metres in front, so nobody has to back out of a parking space.
        const ways = (x, z) => Array.from({ length: 16 }, (_, i) => i / 16 * Math.PI * 2).filter((q) => nav.clear(x, z, x - Math.sin(q) * 9, z - Math.cos(q) * 9)); let best = -1, bs = 1e9;
        for (let k = 0; k < nav.cost.length; k++) { if (nav.cost[k] !== 1) continue; const x = nav.x(k), z = nav.z(k), d = Math.hypot(x - s[0], z - s[1]); if (d < 5 || d > 26 || used.some((v) => Math.hypot(v.x - x, v.z - z) < 6.5)) continue; const sc = d + (Math.abs(x - s[0]) < 5 ? 5 : 0) + Math.abs(Math.abs(z) - Math.abs(s[1])) * 0.5; if (sc < bs && ways(x, z).length) { bs = sc; best = k; } }
        if (best < 0) return; const x = nav.x(best), z = nav.z(best), p = nav.path(x, z, 0, 0), q = p?.[Math.min(p.length - 1, 7)] || { x: 0, z: 0 }; const to = Math.atan2(-(q.x - x), -(q.z - z)); used.push(this.newVehicle(type, t, x, z, ways(x, z).sort((a, b) => Math.abs(wrap(a - to)) - Math.abs(wrap(b - to)))[0], D));
      });
    }
  },
  newVehicle(type, side, x, z, yaw, D = VEHICLES[type]) {
    const v = { id: this.vehicles.length, type, D, side, home: [x, z, yaw], seats: D.seats.map(() => null), heat: {}, cd: {}, gun: {} }; this.park(v); return v;
  },
  park(v) {
    const [x, z, yaw] = v.home; Object.assign(v, { x, y: 0, z, yaw, vx: 0, vz: 0, pitch: 0, roll: 0, hp: v.D.hp, alive: true, team: this.mode === 'ffa' ? -1 : v.side, speed: 0, dist: 0, steer: 0, hitAt: -9, emptyAt: this.time, deadAt: 0, by: null, shotAt: -9, mgAt: -9, bump: 0, claim: 0 });
    v.claims = {}; v.jam = null; v.seats.fill(null); for (const [k] of Object.entries(v.D.mounts)) { v.gun[k] = { yaw, pitch: 0 }; v.heat[k] = 0; v.cd[k] = 0; }
  },
  // Point in the world from a point on the vehicle.
  on(v, p) { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return { x: v.x + p[0] * c + p[2] * s, y: v.y + p[1] - Math.sin(v.pitch) * p[2], z: v.z - p[0] * s + p[2] * c }; },
  seatFor(v, e) { if (!v.alive || (v.seats.some(Boolean) && (this.mode === 'ffa' || v.team !== e.team))) return -1; return v.seats.indexOf(null); },
  // Distance from a point to the side of a vehicle.
  gap(v, x, z) { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z, a = Math.abs(dx * c - dz * s) - v.D.hw, b = Math.abs(dx * s + dz * c) - v.D.hl; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)); },
  nearVehicle(e, max = 1.9, f = () => true) { let b = null, bd = max; for (const v of this.vehicles) { if (!v.alive || Math.abs(v.y - e.y) > 1.6 || !f(v)) continue; const d = this.gap(v, e.x, e.z); if (d < bd) { bd = d; b = v; } } return b; },

  enter(e, v, seat = this.seatFor(v, e)) {
    if (seat < 0 || v.seats[seat] || !v.alive) return false; if (!v.seats.some(Boolean)) v.team = e.team; v.seats[seat] = e; Object.assign(e, { veh: v, seat, ads: 0, reloadT: 0, burst: 0, slide: 0, crouch: 0, vx: 0, vz: 0, vy: 0, sprinting: false, h: 1.8, cur: e.cur === 2 ? 0 : e.cur, held: true }); this.sit(e); this.emit({ t: 'enter', e, v, seat }); return true;
  },
  // Out to a free place beside the vehicle.
  leave(e, force = false) {
    const v = e.veh; if (!v) return true; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), w = v.D.hw + 0.55, l = v.D.hl + 0.6, side = v.D.seats[e.seat].at[0] > 0 ? 1 : -1; let to = null;
    for (const [a, b] of [[side * w, 0], [-side * w, 0], [side * w, l * 0.6], [-side * w, l * 0.6], [side * w, -l * 0.6], [-side * w, -l * 0.6], [0, l], [0, -l]]) { const x = v.x + a * c + b * s, z = v.z - a * s + b * c, n = this.map.nav.near(x, 0, z); if (n && Math.hypot(n.x - x, n.z - z) < 0.9 && Math.abs(n.y - v.y) < 0.9 && this.world.clear(v.x, v.y + 1.3, v.z, n.x, n.y + 1.3, n.z, SOLID)) { to = n; break; } }
    if (!to) { if (!force) return false; to = this.map.nav.near(v.x, 0, v.z) || { x: v.x, y: 0, z: v.z }; }
    v.seats[e.seat] = null; if (!v.seats.some(Boolean)) { v.emptyAt = this.time; if (this.mode === 'ffa') v.team = -1; } Object.assign(e, { veh: null, seat: -1, x: to.x, y: to.y, z: to.z, vx: v.vx * 0.3, vz: v.vz * 0.3, vy: 0, eye: 1.64, h: 1.8, grounded: true, held: true, aimAt: null }); e.pitch = clamp(e.pitch, -0.6, 0.6); this.emit({ t: 'leave', e, v }); return true;
  },
  // Moves to the next seat. A computer player in it changes places.
  swapSeat(e, to = -1) {
    const v = e.veh, n = v.seats.length; for (let i = 1; i < n; i++) { const j = to >= 0 ? to : (e.seat + i) % n, o = v.seats[j]; if (o && (!o.bot || !e.isPlayer)) { if (to >= 0) return false; continue; } v.seats[e.seat] = o; if (o) { o.seat = e.seat; o.held = true; } v.seats[j] = e; e.seat = j; e.held = true; this.emit({ t: 'seat', e, v }); return true; } return false;
  },
  sit(e) {
    const v = e.veh, S = v.D.seats[e.seat], p = this.on(v, S.at); e.x = p.x; e.y = p.y; e.z = p.z; e.eye = S.own ? 1.12 : S.gun && S.open ? 1.5 : S.open ? 1.12 : 1; e.vx = v.vx; e.vz = v.vz; e.grounded = true; e.speed = Math.abs(v.speed); if (S.own) e.yaw = wrap(e.yaw + (v.yaw - (e.vyaw ?? v.yaw))); e.vyaw = v.yaw;
  },
  // Where the camera sits for someone in a vehicle, and what it looks at. The guns aim there, so the crosshair is honest.
  seatCam(e, v = e.veh, yaw = e.yaw, pitch = e.pitch, at = v) {
    const [up, far] = v.D.cam, p = pitch - 0.05, by = at.y + up, dx = Math.sin(yaw) * Math.cos(p), dy = -Math.sin(p), dz = Math.cos(yaw) * Math.cos(p), h = this.world.ray(at.x, by, at.z, dx, dy, dz, far + 0.3, SHOT), d = h ? Math.max(0.8, h.t - 0.3) : far; return { x: at.x + dx * d, y: Math.max(0.4, by + dy * d), z: at.z + dz * d, d };
  },
  aimPoint(e) {
    const c = this.seatCam(e), p = e.pitch, dx = -Math.sin(e.yaw) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(e.yaw) * Math.cos(p), k = c.d + 1.5, h = this.trace(e, c.x + dx * k, c.y + dy * k, c.z + dz * k, dx, dy, dz, 120); return h;
  },

  // Guns on the vehicle follow what their user looks at, no faster than they can turn.
  crew(e, dt) {
    const v = e.veh, S = v.D.seats[e.seat], c = e.cmd; this.sit(e); if (!S.gun) return; const G = v.gun[S.gun], M = v.D.mounts[S.gun], W = GUNS[S.gun], piv = this.on(v, M.at), a = e.aimAt || (e.isPlayer ? this.aimPoint(e) : { x: piv.x - Math.sin(e.yaw) * 30, y: piv.y, z: piv.z - Math.cos(e.yaw) * 30 });
    const dx = a.x - piv.x, dy = a.y - piv.y, dz = a.z - piv.z, l = Math.hypot(dx, dz), wy = l > 1 ? Math.atan2(-dx, -dz) : e.yaw, wp = clamp(Math.atan2(dy + (W.shell ? SHELLS[W.shell].grav * 0.5 * (l / SHELLS[W.shell].v) ** 2 : 0), Math.max(1, l)), -0.32, 0.6), m = M.slew * dt;
    G.yaw = wrap(G.yaw + clamp(wrap(wy - G.yaw), -m, m)); G.pitch += clamp(wp - G.pitch, -m, m); e.onTarget = Math.abs(wrap(wy - G.yaw)) < 0.05;
    v.cd[S.gun] -= dt; v.heat[S.gun] = Math.max(0, v.heat[S.gun] - dt * W.cool); if (v.heat[S.gun] >= 1) v.jam = S.gun; if (v.jam === S.gun && v.heat[S.gun] < 0.35) v.jam = null;
    if (c.fire && !e.held && v.cd[S.gun] <= 0 && v.jam !== S.gun && this.state === 'live') this.mounted(e, v, S.gun, G, M, W, piv); if (!c.fire) e.held = false;
  },
  mounted(e, v, key, G, M, W, piv) {
    v.cd[key] = 60 / W.rpm; v.heat[key] += W.heat; if (v.heat[key] > 1) v.heat[key] = 1.0001; const sp = (W.spread || 0.25) * Math.PI / 180, a = R() * 6.283, r = Math.sqrt(R()) * sp, y = G.yaw + Math.cos(a) * r, p = G.pitch + Math.sin(a) * r, dx = -Math.sin(y) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(y) * Math.cos(p), ox = piv.x + dx * M.len, oy = piv.y + dy * M.len, oz = piv.z + dz * M.len;
    e.shots++; e.pingAt = this.time; e.pingX = v.x; e.pingZ = v.z; this.sounds.push({ x: v.x, z: v.z, at: this.time, who: e, r: 40 }); if (key === 'mg') v.mgAt = this.time; else v.shotAt = this.time;
    if (W.shell) { this.launch(W.shell, e, ox, oy, oz, dx, dy, dz); this.emit({ t: 'vshot', e, v, gun: key, x: ox, y: oy, z: oz }); if (key === 'cannon') { v.vx -= dx * 0.9; v.vz -= dz * 0.9; } return; }
    const h = this.trace(e, ox, oy, oz, dx, dy, dz, 120); this.emit({ t: 'vshot', e, v, gun: key, x: ox, y: oy, z: oz, h }); if (h.ent) { e.hits++; this.hurt(h.ent, e, W.dmg * (h.part === 'head' ? 1.4 : 1) * clamp(1.25 - h.t / 90, 0.55, 1), 'mg', h.part === 'head'); } else if (h.veh) this.hurtVehicle(h.veh, e, W.veh * (h.veh.type === 'jeep' ? 1 : h.veh.type === 'apc' ? 0.35 : 0.1), 'mg'); else if (h.box?.P) this.ruins.hit(h.box, h.x, h.y, h.z, W.dmg * CHEW[h.mat], e);
  },

  launch(kind, e, x, y, z, dx, dy, dz) { const S = SHELLS[kind]; this.shells.push({ id: this.shellId = (this.shellId || 0) + 1, kind, e, x, y, z, vx: dx * S.v, vy: dy * S.v, vz: dz * S.v, t: S.life }); },
  stepShells(dt) {
    for (const g of [...this.shells]) {
      const S = SHELLS[g.kind]; g.t -= dt; g.vy -= S.grav * dt; const sp = Math.hypot(g.vx, g.vy, g.vz), dx = g.vx / sp, dy = g.vy / sp, dz = g.vz / sp, h = this.trace(g.e, g.x, g.y, g.z, dx, dy, dz, sp * dt), hit = h.ent || h.veh || h.mat; g.x = h.x; g.y = h.y; g.z = h.z;
      if (hit || g.t <= 0) { this.shells.splice(this.shells.indexOf(g), 1); if (h.ent || h.veh) g.e.hits++; if (h.veh) this.hurtVehicle(h.veh, g.e, S.veh, g.kind); this.explode(g.x - dx * 0.15, g.y - dy * 0.15 + 0.05, g.z - dz * 0.15, S.r, S.dmg, g.e, g.kind, S.veh * 0.45, h.veh); if (this.state === 'over') return; }
    }
  },

  hurtVehicle(v, a, dmg, w) {
    if (!v.alive || dmg <= 0 || this.state !== 'live' || (a && v.team >= 0 && v.seats.some(Boolean) && (a.team === v.team))) return; if (this.boost) dmg *= (v.seats.some((o) => o?.isPlayer) ? this.boost.armour : 1) * (a?.isPlayer ? this.boost.dmg : 1); v.hp -= dmg; v.hitAt = this.time; if (a) v.by = a; this.emit({ t: 'vhit', v, a, dmg, w, dead: v.hp <= 0 }); if (v.hp <= 0) this.blow(v, a, w);
  },
  blow(v, a, w) {
    v.alive = false; v.hp = 0; v.deadAt = this.time; const crew = v.seats.filter(Boolean), foe = a && crew.some((o) => !this.friends(a, o)); v.seats.fill(null); this.emit({ t: 'vboom', v, a, w, crew: crew.length });
    if (a && (foe || (v.team >= 0 && v.team !== a.team))) { a.score += 150; a.wrecks = (a.wrecks || 0) + 1; this.emit({ t: 'xp', e: a, n: 150, label: `${v.D.name} destroyed` }); }
    for (const o of crew) { o.veh = null; o.seat = -1; o.aimAt = null; o.y = v.y; o.shield = 0; if (a && this.friends(a, o)) this.kill(o, null, 'wreck'); else this.kill(o, a, 'wreck'); o.gone = true; if (this.state === 'over') return; }
    if (a) this.explode(v.x, v.y + 0.6, v.z, 5.4, 90, a, 'wreck', 90, v);
  },

  stepVehicles(dt) {
    for (const v of this.vehicles) {
      const D = v.D; if (!v.alive) { if (this.time - v.deadAt > D.wait) { if (!this.vehicles.some((o) => o !== v && Math.hypot(o.x - v.home[0], o.z - v.home[1]) < 4) && !this.ents.some((e) => e.alive && Math.hypot(e.x - v.home[0], e.z - v.home[1]) < 3)) this.park(v); } continue; }
      const e = v.seats[0], live = this.state === 'live'; if (!v.seats.some(Boolean) && this.time - v.emptyAt > 40 && Math.hypot(v.x - v.home[0], v.z - v.home[1]) > 6 && !this.ents.some((o) => o.alive && Math.hypot(o.x - v.x, o.z - v.z) < 14)) { this.park(v); continue; }
      if (!e && Math.abs(v.vx) + Math.abs(v.vz) < 0.02 && !v.moved) continue; v.moved = false;
      const th = e && live ? clamp(e.cmd.mz, -1, 1) : 0, st = e && live ? clamp(e.cmd.mx, -1, 1) : 0, brake = !e || (e.cmd.jump && live); v.steer += (st - v.steer) * Math.min(1, dt * 7);
      let s = Math.sin(v.yaw), c = Math.cos(v.yaw), f = -(v.vx * s + v.vz * c), l = v.vx * c - v.vz * s; const top = th < 0 ? D.back : D.max, lim = top * Math.abs(th);
      if (th && (f * th < 0)) f += th * D.acc * 2.2 * dt; else if (th && Math.abs(f) < lim) f += th * D.acc * (1.05 - Math.abs(f) / top) * dt; else f -= Math.sign(f) * Math.min(Math.abs(f), (th ? 4 : 5.5) * dt); if (brake) f -= Math.sign(f) * Math.min(Math.abs(f), (D.tracks ? 14 : 10) * dt);
      l *= Math.exp(-dt * (brake && e && !D.tracks ? 1.8 : D.grip)); const spin = D.tracks ? v.steer * D.turn * (f < -0.6 ? -1 : 1) : v.steer * D.turn * clamp(f / 4.2, -1, 1) * (1 - 0.32 * Math.min(1, Math.abs(f) / D.max)); v.yaw = wrap(v.yaw - spin * dt);
      s = Math.sin(v.yaw); c = Math.cos(v.yaw); v.vx = -f * s + l * c; v.vz = -f * c - l * s; v.x += v.vx * dt; v.z += v.vz * dt; this.block(v); this.ground(v, dt);
      s = Math.sin(v.yaw); c = Math.cos(v.yaw); v.speed = -(v.vx * s + v.vz * c); v.slip = Math.abs(v.vx * c - v.vz * s); v.dist += v.speed * dt; this.ram(v, dt); if (this.state === 'over') return;
    }
    for (const e of this.ents) if (e.veh) this.sit(e);
  },
  // The hull as a row of circles, pushed out of walls and other vehicles. Pushing the nose turns the vehicle, so it slides along walls.
  rounds(v) { const D = v.D, L = D.hl - D.hw, n = Math.max(2, Math.ceil(L * 2 / (D.hw * 1.1)) + 1); return Array.from({ length: n }, (_, i) => -L + L * 2 * i / (n - 1)); },
  shove(v, off, nx, nz, d) { // off: metres behind the middle
    v.x += nx * d; v.z += nz * d; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), side = nx * c - nz * s; v.yaw = wrap(v.yaw + side * off * d * 0.35 / v.D.hl); const n = v.vx * nx + v.vz * nz; if (n < 0) { v.vx -= n * nx * 1.05; v.vz -= n * nz * 1.05; v.moved = true; } return -n;
  },
  block(v) {
    const r = v.D.hw, w = this.world, R0 = v.round ||= this.rounds(v); let bump = 0;
    for (let it = 0; it < 3; it++) { let any = false; for (const o of R0) {
      const x = v.x + Math.sin(v.yaw) * o, z = v.z + Math.cos(v.yaw) * o; for (const b of w.query(x - r, v.y + CLIMB, z - r, x + r, v.y + v.D.h, z + r, SOLID)) {
        const px = clamp(x, b.x0, b.x1), pz = clamp(z, b.z0, b.z1); let dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), pen; if (d > r) continue;
        if (d < 1e-4) { const q = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], i = q.indexOf(Math.min(...q)); dx = i === 0 ? -1 : i === 1 ? 1 : 0; dz = i === 2 ? -1 : i === 3 ? 1 : 0; pen = q[i] + r; } else { dx /= d; dz /= d; pen = r - d; } if (pen < 1e-4) continue; any = true;
        if (b.P && this.ruins && this.state === 'live') { const [power, sp] = PLOUGH[v.type], n = -(v.vx * dx + v.vz * dz); if (n > sp) { const X = x - dx * 0.5, Z = z - dz * 0.5; if (this.ruins.crush({ x0: X - r, y0: v.y + 0.1, z0: Z - r, x1: X + r, y1: v.y + v.D.h + 0.35, z1: Z + r }, power, v.seats[0])) { const k = 1 - 0.5 / v.D.mass; v.vx *= k; v.vz *= k; bump = Math.max(bump, 4); break; } } }
        bump = Math.max(bump, this.shove(v, o, dx, dz, pen + 0.002)); break;
      }
    } if (!any) break; }
    for (const u of this.vehicles) { if (u === v || (!u.alive && this.time - u.deadAt > 14) || Math.hypot(u.x - v.x, u.z - v.z) > v.D.hl + u.D.hl + 0.5) continue; const U = u.round ||= this.rounds(u); for (const o of R0) for (const q of U) {
      const x = v.x + Math.sin(v.yaw) * o, z = v.z + Math.cos(v.yaw) * o, X = u.x + Math.sin(u.yaw) * q, Z = u.z + Math.cos(u.yaw) * q, d = Math.hypot(x - X, z - Z) || 0.01, pen = v.D.hw + u.D.hw - d; if (pen <= 0) continue; const nx = (x - X) / d, nz = (z - Z) / d, k = u.D.mass / (u.D.mass + v.D.mass);
      bump = Math.max(bump, this.shove(v, o, nx, nz, pen * k)); this.shove(u, q, -nx, -nz, pen * (1 - k)); u.moved = true;
    } }
    const { hw, hd } = w; v.x = clamp(v.x, -hw + r, hw - r); v.z = clamp(v.z, -hd + r, hd - r); if (bump > 3.5 && this.time - (v.bumpAt || -9) > 0.4) { v.bumpAt = this.time; this.emit({ t: 'bump', v, p: bump }); }
  },
  ground(v, dt) {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), a = v.D.hw * 0.8, b = v.D.hl * 0.72, H = []; for (const [i, j] of [[-a, -b], [a, -b], [-a, b], [a, b]]) { const x = v.x + i * c + j * s, z = v.z - i * s + j * c; let t = 0; for (const q of this.world.query(x - 0.12, 0.01, z - 0.12, x + 0.12, v.y + CLIMB, z + 0.12, SOLID)) if (q.y1 <= v.y + CLIMB + 0.02) t = Math.max(t, q.y1); H.push(t); }
    const k = Math.min(1, dt * 11), y = (H[0] + H[1] + H[2] + H[3]) / 4, p = Math.atan2((H[0] + H[1] - H[2] - H[3]) / 2, b * 2), r = Math.atan2((H[1] + H[3] - H[0] - H[2]) / 2, a * 2); v.y += (y - v.y) * k; v.pitch += (p - v.pitch) * k; v.roll += (r - v.roll) * k;
  },
  // People on foot are pushed aside. Enemies in front of a moving vehicle are run over.
  ram(v) {
    const D = v.D, s = Math.sin(v.yaw), c = Math.cos(v.yaw), sp = Math.abs(v.speed), who = v.seats[0]; for (const e of this.ents) {
      if (!e.alive || e.veh || Math.abs(e.y - v.y) > D.h) continue; const dx = e.x - v.x, dz = e.z - v.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const a = dx * c - dz * s, b = dx * s + dz * c, ox = D.hw + 0.32 - Math.abs(a), oz = D.hl + 0.32 - Math.abs(b); if (ox <= 0 || oz <= 0) continue;
      const foe = who && !this.friends(who, e); if (foe && sp > 3.6 && b * v.speed < 0.5 && !(e.ramT > this.time)) { e.ramT = this.time + 0.5; this.hurt(e, who, 30 + (sp - 3.6) * (D.mass > 2 ? 40 : 21), 'ram'); if (this.state === 'over') return; if (!e.alive) continue; }
      let mx, mz; if (ox < oz || (sp > 1 && ox < oz * 2.4)) { const q = (a < 0 ? -1 : 1) * ox; mx = q * c; mz = -q * s; } else { const q = (b < 0 ? -1 : 1) * oz; mx = q * s; mz = q * c; }
      const X = e.x + mx, Z = e.z + mz; if (this.world.free(X, e.y + 0.1, Z, 0.3, 1.5)) { e.x = X; e.z = Z; } else if (foe && sp > 1.5) this.hurt(e, who, 60 * 0.1, 'ram');
    }
  },
  pushOut() { for (const v of this.vehicles) if (v.alive || this.time - v.deadAt < 14) if (!(Math.abs(v.vx) + Math.abs(v.vz) > 0.02)) this.ram(v); },
  // Ray against hulls. Returns the nearest closer than t.
  rayVehicles(from, ox, oy, oz, dx, dy, dz, t) {
    let best = null; for (const v of this.vehicles) {
      if ((!v.alive && this.time - v.deadAt > 14) || (from && from.veh === v)) continue; const D = v.D, X = ox - v.x, Z = oz - v.z, along = -(X * dx + Z * dz); if (along < -3.5 || along - 3.5 > t || X * X + Z * Z - along * along > 12) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), lx = X * c - Z * s, lz = X * s + Z * c, ax = dx * c - dz * s, az = dx * s + dz * c, ly = oy - v.y;
      let a = 0, b = t, n = 0; for (const [o, d, m0, m1, i] of [[lx, ax, -D.hw, D.hw, 1], [ly, dy, 0.12, D.h, 2], [lz, az, -D.hl, D.hl, 3]]) { if (Math.abs(d) < 1e-7) { if (o < m0 || o > m1) { a = 1; b = 0; } continue; } let p = (m0 - o) / d, q = (m1 - o) / d; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; n = i * (d > 0 ? -1 : 1); } b = Math.min(b, q); }
      if (a <= b && a < t) { t = a; const k = Math.sign(n), i = Math.abs(n); best = { t, veh: v, nx: i === 1 ? c * k : i === 3 ? s * k : 0, ny: i === 2 ? k : 0, nz: i === 1 ? -s * k : i === 3 ? c * k : 0 }; }
    } return best;
  },
};

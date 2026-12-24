// What computer players set out to do: a plan per squad, and a different job in it for each class. Mixed into Bot. Fighting itself is in bot.js.
import { SHOT, SIGHT } from './world.js';
const R = Math.random, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const Roles = {
  squad() { const { m, e } = this; return m.ents.filter((o) => o.team === e.team && o.squad === e.squad); },
  // The person everyone else in the squad moves with: the player when they are in it, otherwise the first one standing.
  lead() { const l = this.squad(); return l.find((o) => o.isPlayer && o.alive) || l.find((o) => o.alive && o.cls !== 'recon' && !o.veh) || this.e; },

  // One flag for the whole squad. Squads spread out, come back for a flag that is being taken, and follow the player's choice.
  order() {
    const { m, e } = this, key = `${e.team}:${e.squad}`, P = m.plans ||= {}, old = P[key], boss = this.lead(), near = (f) => D2(f, boss), O = m.orderOf(e); if (O?.f) return O.f;
    if (boss.isPlayer) { // where the player is, or where they are heading
      const s = -Math.sin(boss.yaw), c = -Math.cos(boss.yaw); let b = null, bs = 1e9; for (const f of m.flags) { const d = near(f), on = d < m.wide + 8 ? -40 : 0, front = ((f.x - boss.x) * s + (f.z - boss.z) * c) / (d || 1); const q = d * (1.25 - front * 0.6) + on + (f.owner === e.team && !(f.cap > 0) ? 22 : 0); if (q < bs) { bs = q; b = f; } } return b;
    }
    if (old && m.time < old.until && !(old.f.owner === e.team && !(old.f.cap > 0) && !old.f.fight && m.time > old.at + 5)) return old.f;
    const own = m.flags.filter((f) => f.owner === e.team).length; let best = null, bs = -1e9;
    for (const f of m.flags) {
      const others = Object.entries(P).filter(([k, q]) => k !== key && k[0] === key[0] && q.f === f && q.until > m.time).length, foes = m.intel.filter((i) => i.team === e.team && m.time - i.at < 6 && D2(i, f) < 14).length;
      let s = -near(f) * 0.34 - others * 46 - (f === m.flags[2] ? 16 : 0) - (old?.f === f ? 8 : 0) + R() * 14; if (f.owner !== e.team) s += f.owner < 0 ? 30 : 24; else if (f.cap > 0 || f.fight) s += 38; else s += own * 2 > m.flags.length && foes ? 14 : -10; s += Math.min(3, foes) * (f.owner === e.team ? 4 : -2); if (s > bs) { bs = s; best = f; }
    }
    P[key] = { f: best, at: m.time, until: m.time + 24 + R() * 10 }; return best;
  },

  // A standing place near (x, z), better when something chest high stands between it and where trouble comes from.
  post(x, y, z, r, watch) {
    const { m, e } = this, nav = m.map.nav, w = m.world; let best = null, bs = -1e9;
    for (let i = 0; i < 9; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * r, n = nav.near(x + Math.cos(a) * d, y, z + Math.sin(a) * d); if (!n || Math.abs(n.y - y) > 1.5 || Math.hypot(n.x - x, n.z - z) > r + 0.5) continue; let s = R() * 2 - (m.ents.some((o) => o !== e && o.alive && D2(o, n) < 1.6) ? 6 : 0);
      if (watch) { const l = D2(watch, n) || 1, dx = (watch.x - n.x) / l, dz = (watch.z - n.z) / l; if (w.ray(n.x, n.y + 0.6, n.z, dx, 0, dz, 1.5, SHOT) && !w.ray(n.x, n.y + 1.35, n.z, dx, 0, dz, 5, SHOT)) s += 5; }
      if (s > bs) { bs = s; best = n; }
    }
    return best;
  },
  // Go to a place, then watch a direction from it, low if there is cover to be low behind.
  take(n, watch, hold, low = 0.6) { if (!n || !this.goto(n.x, n.y, n.z)) return false; this.hold = hold; this.watch = watch && { x: watch.x, z: watch.z }; this.low = R() < low; return true; },
  // Where the enemy most likely comes from: people seen lately, else their side of the map.
  threat(at) { const { m, e } = this; let x = 0, z = 0, n = 0; for (const i of m.intel) if (i.team === e.team && m.time - i.at < 9 && D2(i, at) < 70) { x += i.x; z += i.z; n++; } if (n) return { x: x / n, z: z / n }; const s = m.sp[1 - e.team]; return { x: s[0] + (R() - 0.5) * 50, z: s[1] }; },

  // Recon: a place 26 to 75 metres off with a clear view of the objective, high up if there is one.
  overwatch(f) {
    const { m, e } = this, roofs = m.map.perches || [], home = m.sp[e.team]; let best = null, bs = -1e9;
    for (let i = 0; i < 26; i++) {
      const n = i < 14 && roofs.length ? roofs[(R() * roofs.length) | 0] : m.map.nav.random(), d = D2(n, f); if (n.dead || d < 24 || d > 80 || D2(n, e) > 75) continue; if (!m.world.clear(n.x, n.y + 1.5, n.z, f.x, f.y + 1.2, f.z, SIGHT)) continue;
      const s = (n.y > 2.4 ? 16 : 0) - D2(n, e) * 0.35 - Math.abs(d - 46) * 0.2 - Math.hypot(n.x - home[0], n.z - home[1]) * 0.08 - (this.nest && D2(this.nest, n) < 9 ? 14 : 0) - (m.ents.some((o) => o !== e && o.alive && o.team === e.team && D2(o, n) < 5) ? 12 : 0) + R() * 5; if (s > bs) { bs = s; best = n; }
    }
    if (best) this.nest = { x: best.x, z: best.z }; return best;
  },
  // A place on this side of the objective, 24 to 60 metres from it, that can see it.
  overlook(f, gap) {
    const { m, e } = this; let best = null, bs = -1e9; const a0 = Math.atan2(e.x - f.x, e.z - f.z);
    for (let i = 0; i < 16; i++) {
      const a = a0 + (R() - 0.5) * 1.9, d = 24 + R() * Math.min(36, Math.max(4, gap - 22)), n = m.map.nav.near(f.x + Math.sin(a) * d, f.y, f.z + Math.cos(a) * d); if (!n || !m.world.clear(n.x, n.y + 1.5, n.z, f.x, f.y + 1.3, f.z, SIGHT)) continue;
      const l = D2(n, f) || 1, low = m.world.ray(n.x, n.y + 0.6, n.z, (f.x - n.x) / l, 0, (f.z - n.z) / l, 1.6, SHOT), s = (low ? 14 : 0) - D2(n, e) * 0.3 + d * 0.15 + R() * 5; if (s > bs) { bs = s; best = n; }
    }
    return best;
  },
  // Engineer: a place with a clear shot at an enemy vehicle, not too close to it.
  ambush() {
    const { m, e } = this, w = e.w[2]; if (!w || w.ammo + w.left <= 0) return false; const v = m.vehicles.filter((q) => q.alive && q.team !== e.team && q.seats.some(Boolean) && D2(q, e) < 85 && (q.markT > m.time || D2(q, e) < 60)).sort((a, b) => D2(a, e) - D2(b, e))[0]; if (!v) return false;
    if (m.ents.filter((o) => o !== e && o.alive && o.bot?.hunt === v).length > 1) return false; const a0 = Math.atan2(e.x - v.x, e.z - v.z);
    for (let i = 0; i < 12; i++) { const a = a0 + (R() - 0.5) * 2, d = 18 + R() * 26, n = m.map.nav.near(v.x + Math.sin(a) * d, 0, v.z + Math.cos(a) * d); if (n && D2(n, v) > 14 && m.world.clear(n.x, n.y + 1.5, n.z, v.x, v.y + 1.2, v.z, SIGHT)) { if (this.take(n, v, 5 + R() * 3, 0.7)) { this.hunt = v; return true; } return false; } } return false;
  },

  // With an order to carry out and a way to go: 1 keeps moving while shooting, 2 runs past a far target.
  pressOn(t) {
    const { m, e } = this, O = m.orderOf(e); if (!O || O.by === e || e.veh || !O.by.alive && O.k === 'follow') return 0; const d = D2(O, e); if (d < (O.k === 'follow' ? 11 : O.f ? m.wide : 8) || this.duty) return 0;
    return t && d > 20 && D2(t, e) > 22 && m.time - e.hurtAt > 1.2 ? 2 : 1;
  },
  // The player gave the squad an order that isn't about a flag.
  obey(O) {
    const { m, e } = this, b = O.by, t = this.threat(O); if (O.k === 'follow') { if (!b.alive || b === e) return false; const s = -Math.sin(b.yaw), c = -Math.cos(b.yaw), k = b.veh ? 0 : 2.5; return this.take(this.post(b.x + s * k, b.y, b.z + c * k, b.veh ? 8 : 5, t), t, 0.8 + R() * 0.8, 0.3); }
    const hold = O.k === 'defend'; return this.take(this.post(O.x, O.y, O.z, hold ? 9 : 6, t), t, hold ? 6 + R() * 6 : 3 + R() * 3, hold ? 0.75 : 0.45);
  },

  // Returns true when it found something to do.
  job() {
    const { m, e, p } = this; this.watch = null; this.low = false; this.hunt = null; if (m.mode === 'ffa' || e.squad === undefined) return false; const dom = m.mode === 'dom', f = dom ? this.order() : null; this.objective = f; const boss = this.lead(), O = m.orderOf(e);
    // Badly hurt with a medic station close by: go and stand at it.
    if (e.hp < 55) { const d = m.devices.find((q) => q.kind === 'crate' && m.friends(q.by, e) && D2(q, e) < 26); if (d && this.take(m.map.nav.near(d.x + R() * 2 - 1, d.y, d.z + R() * 2 - 1), this.threat(d), 2.5, 1)) return true; }
    if (O && !O.f && this.obey(O)) return true;
    if (e.cls === 'engineer' && !O && this.ambush()) return true;
    if (e.cls === 'recon') {
      const lost = dom && m.flags.filter((q) => q.owner === e.team).length < m.flags.length * 0.3; const at = f || (() => { const t = this.threat(e); return m.map.nav.near(t.x, 0, t.z) || { x: 0, y: 0, z: 0 }; })();
      if (!(lost && R() < 0.5) && R() < 0.85) { const n = this.overwatch(at); if (n && this.take(n, at, 10 + R() * 10, 0.75)) { if (dom && D2(n, f) > 26) this.objective = null; return true; } }
    }
    if (e.cls === 'support') { // stays with whoever is closest to the fight, a few steps behind
      const l = m.ents.filter((o) => o !== e && o.team === e.team && o.alive && !o.veh && D2(o, e) < 60), ref = f || this.threat(e), a = (!O && boss !== e && boss.alive && !boss.veh && D2(boss, e) < 70 ? boss : null) || l.sort((x, y) => D2(x, ref) + (x.hp > 60) * 8 - D2(y, ref) - (y.hp > 60) * 8)[0];
      if (a) { const on = f && D2(a, f) < m.wide + 6, t = this.threat(a), g = D2(t, a) || 1, n = on ? this.post(f.x, f.y, f.z, m.wide + 2, t) : this.post(a.x + (a.x - t.x) / g * 4, a.y, a.z + (a.z - t.z) / g * 4, 3.5, t); if (this.take(n, t, 1 + R() * 1.6, 0.4)) return true; }
    }
    if (dom) {
      // Look before going in: stop outside, behind something with a view of the flag, and shoot whoever is on it first.
      const gap = D2(e, f); if (gap > 30 && this.eyed !== f && R() < 0.4 + 0.3 * (1 - p.aggro) + this.s * 0.15) { this.eyed = f; const n = this.overlook(f, gap); if (n && this.take(n, f, 3 + R() * 4, 0.6)) return true; }
      if (gap < 20) this.eyed = null;
      const own = f.owner === e.team, t = this.threat(f), r = own ? m.wide + 7 : e.cls === 'assault' ? m.wide * 0.55 : m.wide * 0.85, n = this.post(f.x, f.y, f.z, r, t);
      return this.take(n, t, own ? (f.cap > 0 || f.fight ? 2 : 4 + R() * 6) : 6, own ? 0.7 : 0.35);
    }
    // Team Deathmatch: move as a squad, spread out around the one in front.
    if (boss !== e && !p.camper && R() < 0.75) {
      const to = boss.bot?.path?.at(-1), s = -Math.sin(boss.yaw), c = -Math.cos(boss.yaw), q = to || { x: boss.x + s * 7, y: boss.y, z: boss.z + c * 7 }; if (D2(q, e) < 80) return this.take(this.post(q.x, q.y, q.z, 8, this.threat(q)), this.threat(q), 0.6 + R() * 1.8, 0.4);
    }
    return false;
  },
};

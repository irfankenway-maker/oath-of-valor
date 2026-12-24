// Orders for the player's squad, given with one button: attack or defend what you look at, follow me, or hold here. Mixed into Match.
import { SHOT } from './world.js';
import { zoneName } from './personas.js';
const R = Math.random, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => { a = (a + Math.PI) % 6.283185; return a < 0 ? a + Math.PI : a - Math.PI; }, one = (l) => l[(R() * l.length) | 0];

export const Orders = {
  squadOf(e) { return this.mode === 'ffa' ? [] : this.ents.filter((o) => o !== e && o.team === e.team && o.squad === e.squad); },
  // The order that stands for this person's squad, if any.
  orderOf(e) { const o = this.orders?.get(`${e.team}:${e.squad}`); return o && !o.over ? o : null; },

  // What the player looks at: a flag close to the middle of the view, otherwise the ground or wall they point at.
  lookSpot(e) {
    let f = null, bs = 0.3; for (const q of this.flags || []) { const d = D2(q, e), off = Math.abs(wrap(Math.atan2(-(q.x - e.x), -(q.z - e.z)) - e.yaw)); if (d < this.wide) return { f: q, x: q.x, y: q.y, z: q.z }; const s = off + d / 900; if (s < bs) { bs = s; f = q; } } if (f) return { f, x: f.x, y: f.y, z: f.z };
    const p = Math.min(-0.015, e.pitch), h = this.world.ray(e.x, e.y + e.eye, e.z, -Math.sin(e.yaw) * Math.cos(p), Math.sin(p), -Math.cos(e.yaw) * Math.cos(p), 110, SHOT), t = h ? Math.max(0, h.t - 0.6) : 60, n = this.map.nav.near(e.x - Math.sin(e.yaw) * Math.cos(p) * t, Math.max(0, e.y + e.eye + Math.sin(p) * t - 1), e.z - Math.cos(e.yaw) * Math.cos(p) * t); return n && D2(n, e) > 7 ? { x: n.x, y: n.y, z: n.z } : null;
  },

  // One press gives the order that fits what you look at. Pressing again soon goes on to the next one.
  command(e) {
    if (this.mode === 'ffa' || this.state !== 'live' || !e.alive || this.time < (e.orderT || 0)) return; e.orderT = this.time + 0.25;
    const s = this.lookSpot(e), own = s?.f && s.f.owner === e.team && !(s.f.cap > 0), old = this.orderOf(e), again = this.time - (e.orderAt ?? -9) < 3; e.orderAt = this.time; const list = [...(s ? [{ k: own ? 'defend' : 'attack', ...s }] : []), { k: 'follow', x: e.x, y: e.y, z: e.z }, { k: 'defend', x: e.x, y: e.y, z: e.z, here: true }];
    e.orderN = again ? ((e.orderN || 0) + 1) % list.length : 0; let o = list[e.orderN]; if (!again && old && old.k === o.k && old.f === o.f && (o.f || D2(o, old) < 8)) { e.orderN = (e.orderN + 1) % list.length; o = list[e.orderN]; }
    this.give1(e, o);
  },
  give1(e, o) {
    Object.assign(o, { by: e, at: this.time, team: e.team, name: o.f ? o.f.name : zoneName(this.map.id, o.x, o.z) }); (this.orders ||= new Map()).set(`${e.team}:${e.squad}`, o); const l = this.squadOf(e).filter((q) => q.alive);
    for (const q of l) if (q.bot && q.veh) { q.bot.way = null; q.bot.waitT = 0; } else if (q.bot) Object.assign(q.bot, { path: null, hold: R() * 0.35, duty: null, watch: null, low: false, hunt: null, eyed: null, cover: null }); this.emit({ t: 'order', e, o, n: l.length }); const a = l.length && one(l); if (!a) return;
    this.calloutT = Math.max(this.calloutT, this.time + 4); this.answer = { at: this.time + 0.45 + R() * 0.35, o, e: a, text: one(o.k === 'follow' ? ['On you', 'Right behind you', 'Copy, sticking with you'] : o.here ? ['Copy, holding here', 'Digging in', 'Nobody gets past us'] : o.k === 'defend' ? [`Copy, holding ${o.name}`, `We'll keep ${o.name}`, `Defending ${o.name}`] : [`On it, moving to ${o.name}`, `Copy, going for ${o.name}`, `Pushing ${o.name}`]) };
  },
  stepOrders(dt) {
    const q = this.answer; if (q && this.time >= q.at) { this.answer = null; if (this.orderOf(q.o.by) === q.o && q.e.alive) this.emit({ t: 'radio', from: q.e, text: q.text }); }
    if (!this.orders || (this.orderTick = (this.orderTick || 0) - dt) > 0) return; this.orderTick = 0.4;
    for (const o of this.orders.values()) {
      if (o.over) continue; const by = o.by, men = this.squadOf(by).filter((m) => m.alive), near = men.filter((m) => D2(m, o) < 10).length, done = () => { o.over = true; this.emit({ t: 'order', e: by, o: null }); };
      if (o.k === 'follow') { o.x = by.x; o.y = by.y; o.z = by.z; if (by.alive) for (const m of men) { const b = m.bot, end = b?.path?.at(-1); if (b && m.veh && m.seat === 0 && b.way && D2(b.way.at(-1), by) > 18) b.way = null; if (b && !m.veh && !b.duty && D2(end || m, by) > 9) { b.path = null; b.cover = null; b.hold = 0; } } continue; }
      if (o.f && o.k === 'attack') { if (o.f.owner === o.team) { if (near) { this.give(by, 50, 'Order carried out'); if (men[0]) this.emit({ t: 'radio', from: one(men), text: one([`${o.name} is ours`, `We have ${o.name}`, `${o.name} secured`]) }); } o.k = 'defend'; o.at = this.time - 65; } continue; }
      if (o.k === 'attack') { if (near && !o.there) { o.there = this.time; this.give(by, 25, 'Order carried out'); } if (this.time - (o.there ?? this.time) > 25 || this.time - o.at > 80) done(); continue; }
      if (this.time - o.at > (o.here ? 120 : 90) || (o.f && o.f.owner !== o.team && !near && this.time - o.at > 5)) done();
    }
  },
};

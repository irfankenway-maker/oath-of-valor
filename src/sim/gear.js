// What classes do besides shooting: gadgets, repairs, revives, marking enemies, and the one Use button. Mixed into Match.
import { CLASSES, DROP } from './weapons.js';
import { SHOT } from './world.js';
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const DOWN = 12; // seconds in which someone can be revived
export const REVIVE = { medic: 0.5, other: 1.5 }; // seconds of holding Use

export const Gear = {
  side(e) { return this.mode === 'ffa' ? e.id : e.team; },
  give(e, n, label) { e.score += n; this.emit({ t: 'xp', e, n, label }); },
  // Marks an enemy for a whole team, on the map and over their head.
  mark(v, by, secs = 4) { if (!v.alive || v.perk === 'ghost' || (v.veh && !v.veh.D.seats[v.seat].open)) return false; const k = this.side(by), was = v.marks[k] > this.time; v.marks[k] = Math.max(v.marks[k] || 0, this.time + secs); v.markBy[k] = by; if (!was) this.emit({ t: 'mark', v, by }); return !was; },
  marked(v, e) { return (v.marks[this.side(e)] || 0) > this.time; },

  // The gadget button.
  gadget(e) {
    const k = CLASSES[e.cls].gadget, w = e.w[2]; if (e.veh || this.state !== 'live') return false;
    if (w) { if (e.swapT > 0) return false; if (e.cur === 2) e.cmd.swap = 0; else if (w.ammo + w.left > 0) e.cmd.swap = 2; else { this.emit({ t: 'dry', e }); return false; } return true; }
    if (e.gadT > 0) { this.emit({ t: 'dry', e }); return false; } const G = DROP[k]; e.gadT = G.wait;
    if (k === 'crate') { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), h = this.world.ray(e.x, e.y + 0.5, e.z, -s, 0, -c, 1.1, SHOT), d = h ? Math.max(0.1, h.t - 0.35) : 0.9, x = e.x - s * d, z = e.z - c * d, f = this.world.ray(x, e.y + 0.6, z, 0, -1, 0, 4, SHOT); this.drop(k, x, f ? e.y + 0.6 - f.t : e.y, z, e); } else {
      const p = e.pitch + 0.05, dx = -Math.sin(e.yaw) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(e.yaw) * Math.cos(p), h = this.world.ray(e.x, e.y + e.eye, e.z, dx, dy, dz, 26, SHOT), t = h ? Math.max(0.2, h.t - 0.12) : 26, x = e.x + dx * t, z = e.z + dz * t, y = e.y + e.eye + dy * t, f = h && h.ny > 0.5 ? null : this.world.ray(x, y, z, 0, -1, 0, 14, SHOT); this.drop(k, x, f ? Math.max(0, y - f.t) : Math.max(0, y - 0.1), z, e);
    }
    this.emit({ t: 'gadget', e, kind: k }); return true;
  },
  drop(kind, x, y, z, by) { this.devices = this.devices.filter((d) => d.by !== by); this.devices.push({ kind, x, y, z, by, t: DROP[kind].life, pulse: 0.6, saves: 2, had: new Map() }); },
  stepDevices(dt) {
    for (const d of [...this.devices]) {
      d.t -= dt; if (d.t <= 0) { this.devices.splice(this.devices.indexOf(d), 1); continue; } const r = DROP[d.kind].r;
      if (d.kind === 'crate') for (const e of this.ents) {
        // Whoever goes down beside a medic station gets back up on their own after a moment.
        if (this.mode !== 'ffa' && !e.alive && e.team === d.by.team && d.saves > 0 && this.canRevive(e) && D2(e, d) < r && Math.abs(e.y - d.y) < 2) { e.savedAt = this.time; e.helped = this.time; e.helper = d.by; if (this.time - e.deadAt > 2.5) { d.saves--; this.revive(e, d.by, 70); continue; } }
        if (!e.alive || e.veh || !this.friends(d.by, e) || D2(e, d) > r || Math.abs(e.y - d.y) > 2) continue; if (e.hp < 100) { e.hp = Math.min(100, e.hp + dt * 40); if (e !== d.by) { e.fed = (e.fed || 0) + dt * 40; if (e.fed > 50) { e.fed = 0; this.give(d.by, 20, 'Healing'); } } if (e.hp >= 100) e.damage.clear(); }
        if (this.time - (d.had.get(e.id) ?? -99) < 8) continue; let got = false; const w = e.w[2]; if (w && w.left < w.reserve) { w.left++; got = true; } if (e.nades < 1) { e.nades = 1; got = true; } if (got) { d.had.set(e.id, this.time); this.emit({ t: 'supply', e, by: d.by }); if (e !== d.by) this.give(d.by, 20, 'Resupply'); }
      } else if ((d.pulse -= dt) <= 0) { d.pulse = 1.6; this.emit({ t: 'pulse', d }); let n = 0; for (const e of this.ents) if (e.alive && !this.friends(d.by, e) && D2(e, d) < r && this.mark(e, d.by, 2.4)) n++; if (n && !d.paid) { d.paid = true; this.give(d.by, 20, 'Enemies marked'); } }
    }
  },

  // What the Use button would do right now.
  usable(e) {
    if (!e.alive) return null; if (e.veh) return { k: 'exit', v: e.veh }; if (this.state !== 'live') return null; let b = null, bd = 2.3;
    if (this.mode !== 'ffa') for (const o of this.ents) if (this.canRevive(o) && o !== e && o.team === e.team && Math.abs(o.y - e.y) < 1.4) { const d = D2(o, e); if (d < bd) { bd = d; b = o; } } if (b) return { k: 'revive', o: b };
    const mend = e.cls === 'engineer' ? this.nearVehicle(e, 2.4, (v) => v.hp < v.D.hp && (!v.seats.some(Boolean) || v.team === e.team)) : null, v = this.nearVehicle(e, 2, (q) => this.seatFor(q, e) >= 0); return v ? { k: 'enter', v, mend } : mend ? { k: 'repair', v: mend, mend } : null;
  },
  // Someone hands are on stays there: they cannot come back elsewhere, and their time does not run out.
  saving(o) { return !o.alive && this.time - (o.savedAt ?? -9) < 0.3; },
  canRevive(o) { return !o.alive && !o.gone && this.state === 'live' && (this.time - o.deadAt < DOWN || this.saving(o)) && o.respawnAt !== this.time; },
  use(e, dt) {
    const c = e.cmd, on = !!c.use, press = on && !e.useWas, up = !on && e.useWas; e.useWas = on; if (press) { e.useT = 0; e.useK = this.usable(e); e.useDone = false; } const u = e.useK; e.doing = null; if (!u) return;
    if (on) {
      e.useT += dt; if (e.useDone) return;
      if (u.k === 'exit') { e.useDone = true; this.leave(e); } else if (u.k === 'enter' && !u.mend) { e.useDone = true; this.enter(e, u.v); }
      else if (u.k === 'revive') { if (!this.canRevive(u.o) || D2(u.o, e) > 2.6) { e.useK = null; return; } const need = e.cls === 'support' ? REVIVE.medic : REVIVE.other; u.o.savedAt = this.time; e.doing = { k: 'revive', o: u.o, p: Math.min(1, e.useT / need) }; if (!u.o.helped || this.time - u.o.helped > 1) { u.o.helped = this.time; u.o.helper = e; } u.o.helped = this.time; if (e.useT >= need) { e.useDone = true; this.revive(u.o, e); } } else if (u.mend && e.useT > 0.28) this.mend(e, u.mend, dt);
    } else if (up) { if (!e.useDone && u.k === 'enter' && e.useT <= 0.28) this.enter(e, u.v); e.useK = null; }
  },
  mend(e, v, dt) {
    if (!v.alive || v.hp >= v.D.hp || this.gap(v, e.x, e.z) > 2.8) { e.useDone = true; return; } const n = Math.min(v.D.hp - v.hp, dt * 95); v.hp += n; e.doing = { k: 'repair', v, p: v.hp / v.D.hp }; e.mended = (e.mended || 0) + n; if (e.mended >= 150) { e.mended -= 150; this.give(e, 30, 'Repair'); } if (this.time - (e.sparkAt || -9) > 0.12) { e.sparkAt = this.time; this.emit({ t: 'spark', e, v }); }
  },
  revive(o, by, hp = by.cls === 'support' ? 100 : 55) {
    const n = this.map.nav.near(o.x, o.y, o.z) || o; Object.assign(o, { alive: true, hp, x: n.x, y: n.y, z: n.z, vx: 0, vy: 0, vz: 0, shield: 1.2, h: 1.8, crouch: 0, eye: 1.64, ads: 0, reloadT: 0, swapT: 0.4, grounded: true, hurtAt: this.time, ready: false }); o.deaths = Math.max(0, o.deaths - 1); o.damage.clear(); o.bot?.reset(); if (this.mode === 'dom') this.score[o.team]++; by.revives = (by.revives || 0) + 1; this.emit({ t: 'revive', e: o, by }); this.give(by, 100, `Revived ${o.name}`);
  },
  // When the player goes down, the best placed teammate comes for them, whatever their class.
  stepHelp() {
    const p = this.player; if (this.tick % 15 || !p || p.bot || this.mode === 'ffa' || !this.canRevive(p) || this.saving(p)) return; const b = p.helper?.bot; if (p.helper?.alive && b?.duty?.o === p) { p.helped = this.time; return; }
    const l = this.ents.filter((e) => e.bot && e.alive && e.team === p.team && !e.veh && Math.abs(e.y - p.y) < 4.5 && D2(e, p) < 38 && this.time - (e.bot.gaveUp ?? -9) > 3).sort((x, y) => D2(x, p) - D2(y, p) + (y.cls === 'support') * 10 - (x.cls === 'support') * 10 + (!!x.bot.target - !!y.bot.target) * 7);
    for (const e of l.slice(0, 2)) if (e.bot.goto(p.x, p.y, p.z, 4000)) { e.bot.duty = { k: 'revive', o: p, until: this.time + 11 }; p.helper = e; p.helped = this.time; return; } else e.bot.gaveUp = this.time;
  },
  stepMarks(e) { // Recon: whoever is in the sights gets marked
    if (e.cls !== 'recon' || e.ads < 0.7 || e.veh || (this.tick + e.id) % 8) return; const p = e.pitch + e.rp, y = e.yaw + e.ry, h = this.trace(e, e.x, e.y + e.eye, e.z, -Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p), 110); if (h.ent) { if (this.mark(h.ent, e, 5)) this.give(e, 10, 'Marked'); } else if (h.veh?.seats.some(Boolean)) h.veh.markT = this.time + 5;
  },
};

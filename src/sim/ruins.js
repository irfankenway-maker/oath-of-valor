// Walls, floors, roofs and cover that break. No DOM and no three.js.
// Nothing about the maps changes until something is hit: every solid box of a soft material is read as a grid of cells of about 1.1 m,
// the same grid the mesh was drawn with. When a cell goes, the box is swapped for the cells that are left, whatever has lost its
// footing falls a moment later, and the walking and driving maps are redrawn around the hole.
import { SHOT, SOLID } from './world.js';
const SEG = 1.1, TILE = 4, R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// How much a cell takes before it goes, and the share of a bullet's damage that counts.
export const TOUGH = { plaster: [70, 0.022], brick: [95, 0], wood: [46, 0.055], panel: [60, 0.03], concrete: [150, 0], corrugated: [55, 0.03], sand: [85, 0.02], tile: [60, 0.02], fabric: [26, 0.2] };
const STIFF = [1e9, 0]; // beams and railings never break, but come down with what held them
// What an explosion does to what stands around it: reach and strength.
export const BLAST = { frag: [2.3, 95], thumper: [2.5, 125], rocket: [2.9, 210], cannon: [3.5, 330], auto: [1.3, 48], wreck: [3.2, 150] };
const LEAN = 0.36; // share of its footing a piece needs to stay up

export const soft = (b, w) => {
  if (b.keep || !(TOUGH[b.mat] || (b.mat === 'metal' && b.y0 > 0.5)) || !(b.flags & SHOT) || !(b.flags & SOLID)) return false;
  if (b.x0 < -w.hw || b.x1 > w.hw || b.z0 < -w.hd || b.z1 > w.hd) return false; // the edge of the map
  if (b.y1 < 0.4) return false; // paving
  const x = b.x1 - b.x0, y = b.y1 - b.y0, z = b.z1 - b.z0, t = Math.min(x, z); return !(t > 1.65 && y > 1.2);
};

export class Ruins {
  constructor(map) {
    const w = this.w = map.world; this.map = map; this.parts = []; this.falling = []; this.todo = new Set(); this.out = []; this.fresh = new Set(); this.count = 0;
    for (const f of map.flags || []) if (f.y > 0.3) for (const b of w.boxes) if (Math.abs(b.y1 - f.y) < 0.1 && b.x0 < f.x + 5 && b.x1 > f.x - 5 && b.z0 < f.z + 5 && b.z1 > f.z - 5) b.keep = true; // a flag upstairs keeps its floor
    for (const b of w.boxes) if (soft(b, w)) {
      const s = b.seg || SEG, n = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0].map((l) => Math.max(1, Math.min(60, Math.round(l / s)))), P = { id: this.parts.length, b, flags: b.flags, n, N: n[0] * n[1] * n[2], mat: b.mat, tough: TOUGH[b.mat] || STIFF, hp: null, gone: null, left: n[0] * n[1] * n[2], cells: null, touch: [] };
      b.P = P; b.i = -1; this.parts.push(P);
    }
    this.touches();
  }
  // What each piece rests on or is fixed to, with the area they share. Things standing on top of it do not count.
  touches() {
    const e = 0.06; for (const A of this.parts) {
      const a = A.b; for (const b of [...this.w.query(a.x0 - e, a.y0 - e, a.z0 - e, a.x1 + e, a.y1 + e, a.z1 + e, SOLID)]) {
        if (b === a || b.mat === 'none' || b.y0 >= a.y1 - 0.08) continue;
        const r = { x0: Math.max(a.x0 - e, b.x0), y0: Math.max(a.y0 - e, b.y0), z0: Math.max(a.z0 - e, b.z0), x1: Math.min(a.x1 + e, b.x1), y1: Math.min(a.y1 + e, b.y1), z1: Math.min(a.z1 + e, b.z1) }, d = [r.x1 - r.x0, r.y1 - r.y0, r.z1 - r.z0].sort((p, q) => q - p);
        A.touch.push({ o: b.P || null, r, w: d[0] * d[1] });
      }
      A.base = A.touch.reduce((s, t) => s + t.w, 0);
    }
    for (const A of this.parts) for (const t of A.touch) if (t.o) (t.o.holds ||= new Set()).add(A);
  }
  cell(P, i) { // box of one cell
    const { b, n } = P, x = i % n[0], y = ((i / n[0]) | 0) % n[1], z = (i / (n[0] * n[1])) | 0, w = (b.x1 - b.x0) / n[0], h = (b.y1 - b.y0) / n[1], d = (b.z1 - b.z0) / n[2];
    return { x0: b.x0 + x * w, y0: b.y0 + y * h, z0: b.z0 + z * d, x1: b.x0 + (x + 1) * w, y1: b.y0 + (y + 1) * h, z1: b.z0 + (z + 1) * d };
  }
  side(P, i, k) { // neighbour of a cell: k 0..5 is -x +x -y +y -z +z. -1 when there is none
    const n = P.n, x = i % n[0], y = ((i / n[0]) | 0) % n[1], z = (i / (n[0] * n[1])) | 0;
    if (k === 0) return x ? i - 1 : -1; if (k === 1) return x < n[0] - 1 ? i + 1 : -1; if (k === 2) return y ? i - n[0] : -1; if (k === 3) return y < n[1] - 1 ? i + n[0] : -1; if (k === 4) return z ? i - n[0] * n[1] : -1; return z < n[2] - 1 ? i + n[0] * n[1] : -1;
  }
  each(P, r, f) { // cells of a piece that overlap a region
    const { b, n } = P, g = (v, a, l, m) => clamp(Math.floor((v - a) / l * m), 0, m - 1), W = b.x1 - b.x0, H = b.y1 - b.y0, D = b.z1 - b.z0, q = 1e-4;
    const x0 = g(r.x0 + q, b.x0, W, n[0]), x1 = g(r.x1 - q, b.x0, W, n[0]), y0 = g(r.y0 + q, b.y0, H, n[1]), y1 = g(r.y1 - q, b.y0, H, n[1]), z0 = g(r.z0 + q, b.z0, D, n[2]), z1 = g(r.z1 - q, b.z0, D, n[2]);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(x + n[0] * (y + n[1] * z));
  }

  // An explosion. Returns how many cells broke.
  blast(x, y, z, r, power, by = null) {
    const seen = new Set(), broke = []; for (const b of [...this.w.query(x - r, y - r, z - r, x + r, y + r, z + r, SOLID)]) {
      const P = b.P; if (!P || seen.has(P) || !P.left || P.tough === STIFF) continue; seen.add(P);
      this.each(P, { x0: x - r, y0: y - r, z0: z - r, x1: x + r, y1: y + r, z1: z + r }, (i) => {
        if (P.gone?.[i]) return; const c = this.cell(P, i), d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - y, 0, y - c.y1), Math.max(c.z0 - z, 0, z - c.z1)); if (d < r && this.wear(P, i, power * (1 - d / r))) broke.push([P, i]);
      });
    }
    return this.drop(broke, x, y, z, by);
  }
  // One spot of one piece: a bullet, or the nose of a vehicle.
  hit(b, x, y, z, dmg, by = null) { const P = b?.P; if (!P || dmg <= 0) return 0; let i = b.i; if (i < 0) this.each(P, { x0: x, y0: y, z0: z, x1: x, y1: y, z1: z }, (k) => { i = k; }); return !P.gone?.[i] && this.wear(P, i, dmg) ? this.drop([[P, i]], x, y, z, by) : 0; }
  bullet(b, x, y, z, dmg, by) { const t = b?.P && b.P.tough[1]; return t ? this.hit(b, x, y, z, dmg * t, by) : 0; }
  wear(P, i, dmg) { P.hp ||= new Float32Array(P.N).fill(P.tough[0]); return (P.hp[i] -= dmg) <= 0; }

  drop(list, x, y, z, by, fall = false) {
    if (!list.length) return 0; this.w.dirty = true; const cells = [], per = new Map(); for (const [P, i] of list) { if (P.gone?.[i]) continue; if (!per.has(P)) per.set(P, []); per.get(P).push(i); }
    for (const [P, ids] of per) {
      const first = !P.gone; P.gone ||= new Uint8Array(P.N); for (const i of ids) { P.gone[i] = 1; P.left--; const c = this.cell(P, i); cells.push({ P, i, ...c }); }
      if (first) { this.w.remove(P.b); P.cells = Array.from({ length: P.N }, (_, i) => { if (P.gone[i]) return null; const c = this.cell(P, i), q = this.w.add(c.x0, c.y0, c.z0, c.x1, c.y1, c.z1, P.b.mat, P.flags); q.P = P; q.i = i; return q; }); } else for (const i of ids) if (P.cells[i]) { this.w.remove(P.cells[i]); P.cells[i] = null; }
      this.fresh.add(P); for (const q of P.holds || []) this.fresh.add(q);
    }
    if (!cells.length) return 0; this.by = by; this.count += cells.length; this.checkIn ??= 9; for (const c of cells) if (c.y0 < 8) for (const a of [c.x0, c.x1]) for (const b of [c.z0, c.z1]) this.todo.add(`${Math.floor(a / TILE)},${Math.floor(b / TILE)}`);
    this.out.push({ t: 'crumble', cells, x, y, z, by, fall }); return cells.length;
  }

  // Floors and roofs: how many cells each cell is from the nearest thing that carries it, as built or as it stands now.
  reach(P, now) {
    const D = new Int16Array(P.N).fill(-1), q = [], e = 0.06; for (const t of P.touch) { if (now && t.o && !t.o.left) continue; this.each(P, t.r, (i) => {
      if (D[i] === 0 || (now && P.gone?.[i])) return; if (now && t.o?.gone) { const c = this.cell(P, i); let on = false; this.each(t.o, { x0: Math.max(t.r.x0, c.x0 - e), y0: t.r.y0, z0: Math.max(t.r.z0, c.z0 - e), x1: Math.min(t.r.x1, c.x1 + e), y1: t.r.y1, z1: Math.min(t.r.z1, c.z1 + e) }, (j) => { if (!t.o.gone[j]) on = true; }); if (!on) return; } D[i] = 0; q.push(i); }); }
    for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = this.side(P, q[h], k); if (j >= 0 && D[j] < 0 && !(now && P.gone?.[j])) { D[j] = D[q[h]] + 1; q.push(j); } } return D;
  }
  // Which loose bodies are left of each piece, and which of them have lost what holds them up.
  settle() {
    const label = (P) => { // connected groups of cells that are left
      if (!P.gone) return (P.comp = null); const C = P.comp = new Int16Array(P.N).fill(-1); let n = 0; for (let s = 0; s < P.N; s++) { if (P.gone[s] || C[s] >= 0) continue; const q = [s]; C[s] = n; while (q.length) { const i = q.pop(); for (let k = 0; k < 6; k++) { const j = this.side(P, i, k); if (j >= 0 && !P.gone[j] && C[j] < 0) { C[j] = n; q.push(j); } } } n++; } P.groups = n;
    };
    // Everything that hangs together with what just changed.
    const set = new Set(), q = [...this.fresh]; this.fresh.clear(); while (q.length) { const P = q.pop(); if (set.has(P) || !P.left) continue; set.add(P); label(P); for (const t of P.touch) if (t.o && !set.has(t.o)) q.push(t.o); for (const o of P.holds || []) if (!set.has(o)) q.push(o); }
    const root = new Map(), id = (P, g) => P.id * 4096 + g, find = (a) => { let r = a; while (root.get(r) !== r) { r = root.get(r); if (r === undefined) return a; } while (root.get(a) !== r) { const n = root.get(a); root.set(a, r); a = n; } return r; }, join = (a, b) => { for (const v of [a, b]) if (!root.has(v)) root.set(v, v); root.set(find(a), find(b)); }; root.set(-1, -1);
    const own = new Map(); const put = (k, w) => own.set(k, (own.get(k) || 0) + w);
    for (const P of set) for (const t of P.touch) { if (t.o && !t.o.left) continue;
      if (!P.gone && !t.o?.gone) { put(id(P, 0), t.w); join(id(P, 0), t.o ? id(t.o, 0) : -1); continue; }
      const mine = []; if (P.gone) this.each(P, t.r, (i) => mine.push(i)); else mine.push(-1); const w = t.w / mine.length;
      for (const i of mine) { if (i >= 0 && P.gone[i]) continue; const k = id(P, i < 0 ? 0 : P.comp[i]); if (!t.o) { put(k, w); join(k, -1); continue; } if (!t.o.gone) { put(k, w); join(k, id(t.o, 0)); continue; }
        let r = t.r; if (i >= 0) { const c = this.cell(P, i), e = 0.06; r = { x0: Math.max(r.x0, c.x0 - e), y0: Math.max(r.y0, c.y0 - e), z0: Math.max(r.z0, c.z0 - e), x1: Math.min(r.x1, c.x1 + e), y1: Math.min(r.y1, c.y1 + e), z1: Math.min(r.z1, c.z1 + e) }; }
        let n = 0, on = 0; this.each(t.o, r, (j) => { n++; if (!t.o.gone[j]) { on++; join(k, id(t.o, t.o.comp[j])); } }); if (on) put(k, w * on / n); }
    }
    for (const P of set) {
      const G = P.gone ? P.groups : 1, size = new Array(G).fill(0); if (P.gone) { for (const c of P.comp) if (c >= 0) size[c]++; } else size[0] = P.N;
      for (let g = 0; g < G; g++) { const k = id(P, g), held = root.has(k) && find(k) === find(-1), need = P.base * LEAN * size[g] / P.N; if (P.base < 0.001) continue; if (held && (own.get(k) || 0) >= need) {
          if (g || P.b.y1 - P.b.y0 > 0.75 || P.b.y0 < 1.8 || P.n[0] * P.n[2] < 6) continue; const was = P.was ||= this.reach(P, false), is = this.reach(P, true), sag = []; for (let i = 0; i < P.N; i++) if (!P.gone?.[i] && is[i] > Math.max(2, was[i] + 1)) sag.push([P, i]); if (sag.length) this.falling.push({ cells: sag, t: 0.15 + R() * 0.3 }); continue;
        }
        const cells = []; for (let i = 0; i < P.N; i++) if (!P.gone || P.comp[i] === g) cells.push([P, i]); this.falling.push({ cells, t: 0.12 + R() * 0.22 }); }
    }
  }
  // Runs every step. hurt(cells, by) is told what came down. A little work at a time, so no step runs long.
  step(dt, hurt) {
    if (this.checkIn !== undefined && !this.falling.length && (this.checkIn -= 1) <= 0) { this.checkIn = undefined; this.settle(); }
    if (this.falling.length) { let now = this.falling.filter((f) => (f.t -= dt) <= 0).slice(0, 5); if (now.length) { this.falling = this.falling.filter((f) => !now.includes(f)); const list = now.flatMap((f) => f.cells), c = list[(list.length / 2) | 0], b = this.cell(...c), by = this.by; if (this.drop(list, (b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2, by, true)) hurt?.(this.out[this.out.length - 1].cells, by); } }
    if (this.todo.size) { const [k] = this.todo, [a, b] = k.split(',').map((v) => v * TILE); this.todo.delete(k); this.map.nav.patch(a, b, a + TILE, b + TILE); for (const d of Object.values(this.map.drive || {})) d.patch(a, b, a + TILE, b + TILE); }
  }
  // The hull of something heavy goes through: every cell in the way that is no tougher than `power` breaks.
  crush(r, power, by) { const list = [], seen = new Set(); for (const b of [...this.w.query(r.x0, r.y0, r.z0, r.x1, r.y1, r.z1, SOLID)]) { const P = b.P; if (!P || seen.has(P) || P.tough[0] > power) continue; seen.add(P); this.each(P, r, (i) => { if (!P.gone?.[i]) list.push([P, i]); }); } return this.drop(list, (r.x0 + r.x1) / 2, r.y0 + 0.6, (r.z0 + r.z1) / 2, by); }
  drain() { const o = this.out; this.out = []; return o; }
}

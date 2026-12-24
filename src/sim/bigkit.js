// Larger pieces for the bigger maps: whole buildings, roofs, trains, trees, a plane, street furniture.
import { SHOT, SIGHT, SOLID } from './world.js';
import { ALL, Kit, LOW, hex, keep } from './kit.js';

export class BigKit extends Kit {
  // Pitched roof. The ridge runs along `axis`; the bullet shape is a few boxes kept just inside the slopes.
  gable(x0, z0, x1, z1, y, rise, axis, mat, tint, wall, wt, over = 0.55) {
    const X = axis === 'x', [u0, u1, v0, v1] = X ? [x0, x1, z0, z1] : [z0, z1, x0, x1], vm = (v0 + v1) / 2, half = (v1 - v0) / 2, P = (u, h, v) => (X ? [u, h, v] : [v, h, u]);
    const t = this.tone(tint, 0.05), low = y - over * rise / half, up = rise * (1 + over / half), L = u1 - u0 + over * 2;
    for (const s of [1, -1]) {
      const o = P(s > 0 ? u0 - over : u1 + over, low, vm + s * (half + over)), a = P(s * L, 0, 0), b = P(0, up, -s * (half + over));
      if (X) this.mesh.quad(mat, o, a, b, t, { seg: 1.8 }); else { const e = P(s > 0 ? u1 + over : u0 - over, low, vm + s * (half + over)); this.mesh.quad(mat, e, P(-s * L, 0, 0), b, t, { seg: 1.8 }); }
      const f = vm + s * (half + over), q = [P(u0 - over, low - 0.14, f - 0.05), P(u1 + over, low + 0.02, f + 0.05)]; this.mesh.box('wood', ...q[0], ...q[1], hex(0x5a4634), { seg: 4 });
    }
    for (const [u, d] of [[u0, -1], [u1, 1]]) this.mesh.tri(wall, P(u, y, v0), P(u, y, v1), P(u, y + rise, vm), P(d, 0, 0), hex(wt));
    for (let i = 0; i < 4; i++) { const w = half * (1 - (i + 1) / 4); if (w > 0.05) this.world.add(...P(u0, y + rise * i / 4, vm - w), ...P(u1, y + rise * (i + 1) / 4, vm + w), 'wood', ALL); }
  }

  // Barrel roof over a hangar, open or walled at each end. ends: { lo, hi } = null for open or a door [from, to, top].
  arch(x0, z0, x1, z1, y, rise, axis, tint, ends = {}, wt = tint) {
    const X = axis === 'x', [u0, u1, v0, v1] = X ? [x0, x1, z0, z1] : [z0, z1, x0, x1], c = (v0 + v1) / 2, r = (v1 - v0) / 2, n = 10, P = (u, h, v) => (X ? [u, h, v] : [v, h, u]), t = this.tone(tint, 0.04);
    const pt = (i) => { const a = Math.PI * i / n; return [c - r * Math.cos(a), y + rise * Math.sin(a)]; };
    for (let i = 0; i < n; i++) {
      const [a, ha] = pt(i), [b, hb] = pt(i + 1), L = u1 - u0;
      for (const [off, s] of [[0.12, 1], [0, -1]]) { const o = P(s > 0 === X ? u1 : u0, ha + off, a), e = P((s > 0 === X ? -1 : 1) * L, 0, 0), f = P(0, hb - ha, b - a); if (s < 0) this.mesh.quad('corrugated', o, e, f, t.map((q) => q * 0.8), { seg: 2.4, uv: 0.35 }); else this.mesh.quad('corrugated', o, e, f, t, { seg: 2.4, uv: 0.35 }); }
      this.world.add(...P(u0, Math.min(ha, hb) + 0.02, a), ...P(u1, Math.max(ha, hb) + 0.1, b), 'metal', ALL);
      for (const [k, u, d] of [['lo', u0, 1], ['hi', u1, -1]]) {
        const door = ends[k]; if (!door) continue; const [p, q, top] = door, h = Math.min(ha, hb), w = (f, g, y0) => { if (g - f > 0.05) this.box('corrugated', ...P(Math.min(u, u + d * 0.2), y0, f), ...P(Math.max(u, u + d * 0.2), h, g), wt, { vary: 0 }); };
        w(a, Math.min(b, Math.max(a, c + p)), 0); w(Math.max(a, Math.min(b, c + q)), b, 0); if (b > c + p && a < c + q && h > top) w(Math.max(a, c + p), Math.min(b, c + q), top);
        for (const uu of [u, u + d * 0.2]) this.mesh.tri('corrugated', P(uu, h, a), P(uu, h, b), P(uu, Math.max(ha, hb), hb > ha ? b : a), P(uu === u ? -d : d, 0, 0), hex(wt));
      }
    }
    for (let i = 0; i <= (u1 - u0) / 5; i++) for (let j = 0; j < n; j++) { const [a, ha] = pt(j), [b, hb] = pt(j + 1), u = u0 + 0.5 + i * ((u1 - u0 - 1) / Math.floor((u1 - u0) / 5)); this.mesh.quad('metal', P(u - 0.1, ha - 0.12, a), P(0.2, 0, 0), P(0, hb - ha, b - a), hex(0x4a5258), { seg: 4 }); }
  }

  // A whole building: walls with doors where you say and windows in between, floors, stairs, lamps and a roof.
  // doors/up: { n, s, e, w } lists of distances from the north or west end (or full openings). stairs: one per climb.
  house(x0, z0, x1, z1, o) {
    const { mat = 'plaster', tint, trim = 0x4a4038, ft = 0x9a7a55, floor = 'wood', H = 3.2, floors = 1, doors = {}, up = {}, stairs = [], roof = 'flat', rt = 0x8a8f92, rmat = 'tile', rise = 2.2, axis = x1 - x0 > z1 - z0 ? 'x' : 'z', blind = '', lamp = 0xffd2a0, power = 1.4, gap = 3.6, rooms = [], glass = false, voids = [] } = o;
    const holes = stairs.map((s) => this.foot(s, H)); this.patch(o.ground || 'tile', x0, z0, x1, z1, o.gt || 0xa89c8c, 0.02, 0.5);
    for (let f = 0; f < floors; f++) {
      const y = f * H, set = f ? up : doors;
      for (const side of 'nsew') {
        const X = side === 'n' || side === 's', L = X ? x1 - x0 : z1 - z0, open = (set[side] || []).map((d) => (typeof d === 'number' ? { at: d, w: 1.6, top: 2.35 } : d));
        if (!blind.includes(side)) { const n = Math.floor(L / gap), own = [...open]; for (let i = 0; i < n; i++) { const at = L * (i + 0.5) / n; if (own.every((d) => Math.abs(d.at - at) > d.w / 2 + 1.2)) open.push({ at, w: glass ? 2.2 : 1.4, sill: glass ? 0.8 : 1.0, top: glass ? 2.5 : 2.25 }); } }
        this.wall(mat, X ? 'x' : 'z', side === 'n' ? z0 : side === 's' ? z1 : side === 'w' ? x0 : x1, X ? x0 : z0, X ? x1 : z1, y, H, tint, open, 0.32, trim);
      }
      if (f) this.slab(floor, x0, z0, x1, z1, y, 0.2, ft, [...(holes[f - 1] ? [holes[f - 1]] : []), ...(voids[f - 1] || [])]);
      const nx = Math.max(1, Math.round((x1 - x0) / 7.4)), nz = Math.max(1, Math.round((z1 - z0) / 7.4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const lx = x0 + (x1 - x0) * (i + 0.5) / nx, lz = z0 + (z1 - z0) * (j + 0.5) / nz; if (voids.some(([a, b, c, d]) => lx > a && lx < c && lz > b && lz < d)) continue; /* no ceiling there */ this.lamp(lx, y + H - 0.3, lz, lamp, power, 8.5, [0.6, 0.07, 0.25]); }
    }
    for (const [f, ax, fixed, a, b, ...ds] of rooms) this.wall(mat, ax, fixed, a, b, f * H, H - 0.2, o.inner || tint, ds.map((d) => (typeof d === 'number' ? { at: d, w: 1.6, top: 2.35 } : d)), 0.2);
    stairs.forEach((s, f) => {
      this.stairs(s.mat || (floor === 'wood' ? 'wood' : 'concrete'), s.x, s.z, s.dir, f * H, H, s.w || 1.4, s.tint || ft, 0.36); const [a, b, c, d] = holes[f], y = (f + 1) * H, zv = s.dir === 'n' || s.dir === 's';
      if (zv) { if (a - x0 > 0.7) this.rail('z', a - 0.04, b, d, y); if (x1 - c > 0.7) this.rail('z', c + 0.04, b, d, y); this.rail('x', s.dir === 'n' ? d : b, a, c, y); } else { if (b - z0 > 0.7) this.rail('x', b - 0.04, a, c, y); if (z1 - d > 0.7) this.rail('x', d + 0.04, a, c, y); this.rail('z', s.dir === 'w' ? c : a, b, d, y); }
    });
    const y = floors * H, top = [...(holes[floors - 1] ? [holes[floors - 1]] : []), ...(voids[floors - 1] || [])];
    if (roof === 'gable') { this.slab(mat, x0, z0, x1, z1, y + 0.02, 0.2, o.inner || tint); this.gable(x0, z0, x1, z1, y, rise, axis, rmat, rt, mat, tint); } else {
      this.slab(o.top || 'concrete', x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, y, 0.22, rt, top); const h = roof === 'deck' ? 0.95 : 0.55, q = roof === 'none' ? 0 : h, fl = { flags: LOW, vary: 0 };
      if (q) { this.box(mat, x0 - 0.2, y, z0 - 0.2, x1 + 0.2, y + q, z0 + 0.1, tint, fl); this.box(mat, x0 - 0.2, y, z1 - 0.1, x1 + 0.2, y + q, z1 + 0.2, tint, fl); this.box(mat, x0 - 0.2, y, z0, x0 + 0.1, y + q, z1, tint, fl); this.box(mat, x1 - 0.1, y, z0, x1 + 0.2, y + q, z1, tint, fl); }
    }
  }
  // Runs a builder with everything it places raised by dy.
  lift(dy, f) { const G = this.mesh.groups, from = {}, n = this.world.boxes.length; for (const m of Object.keys(G)) from[m] = G[m].p.length; f(); for (const m of Object.keys(G)) for (let i = (from[m] || 0) + 1; i < G[m].p.length; i += 3) { G[m].p[i] += dy; G[m].q[i] += dy; } for (const b of this.world.boxes.slice(n)) { b.y0 += dy; b.y1 += dy; } }
  foot({ x, z, dir, w = 1.4 }, H) { const L = Math.round(H / 0.27) * 0.36, h = w / 2 + 0.05; return dir === 'n' ? [x - h, z - L, x + h, z + 0.1] : dir === 's' ? [x - h, z - 0.1, x + h, z + L] : dir === 'e' ? [x - 0.1, z - h, x + L, z + h] : [x - L, z - h, x + 0.1, z + h]; }

  // Upper storeys nobody enters: a solid block with bands of glass, some of them lit.
  tower(x0, z0, x1, z1, y0, y1, tint, lit = 0.3, step = 3) {
    this.box('concrete', x0, y0, z0, x1, y1, z1, tint, { seg: 4, vary: 0 }); const e = 0.05;
    for (let y = y0 + 0.8; y + 1.6 < y1; y += step) {
      for (const [ax, L] of [['x', x1 - x0], ['z', z1 - z0]]) { const n = Math.max(2, Math.floor(L / 2.6)); for (let i = 0; i < n; i++) for (const s of [0, 1]) { const on = this.rnd() < lit, a = (ax === 'x' ? x0 : z0) + L * (i + 0.12) / n, b = a + L * 0.76 / n, m = on ? 'glow' : 'glass', c = hex(on ? [0xffc070, 0xffdba0, 0xbfe0ff][(this.rnd() * 3) | 0] : 0x22344a).map((v) => v * (on ? 0.6 : 1)); if (ax === 'x') { const z = s ? z1 : z0; this.mesh.quad(m, s ? [a, y, z + e] : [b, y, z - e], [(s ? 1 : -1) * (b - a), 0, 0], [0, 1.6, 0], c, { seg: 9 }); } else { const x = s ? x1 : x0; this.mesh.quad(m, s ? [x + e, y, b] : [x - e, y, a], [0, 0, (s ? -1 : 1) * (b - a)], [0, 1.6, 0], c, { seg: 9 }); } } }
    }
  }

  // Smooth ramp climbing toward dir, `run` metres long.
  ramp(mat, x, z, dir, y, rise, width, run, tint) {
    const n = Math.round(rise / 0.16), [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], h = width / 2, t = hex(tint);
    for (let i = 0; i < n; i++) { const a = run * i / n, b = run * (i + 1) / n, top = y + rise * (i + 1) / n - 0.04; this.world.add(Math.min(x + dx * a, x + dx * b) - (dx ? 0 : h), y, Math.min(z + dz * a, z + dz * b) - (dz ? 0 : h), Math.max(x + dx * a, x + dx * b) + (dx ? 0 : h), top, Math.max(z + dz * a, z + dz * b) + (dz ? 0 : h), mat, ALL); }
    const sx = dz, sz = -dx; // across the slope
    this.mesh.quad(mat, [x + sx * h, y, z + sz * h], [dx * run, rise, dz * run], [-sx * width, 0, -sz * width], t, { seg: 1.4 }); if (this.lastUp(mat) < 0) this.flip(mat);
    for (const s of [1, -1]) this.mesh.tri(mat, [x + sx * h * s, y, z + sz * h * s], [x + dx * run + sx * h * s, y, z + dz * run + sz * h * s], [x + dx * run + sx * h * s, y + rise, z + dz * run + sz * h * s], [sx * s, 0, sz * s], t);
    this.mesh.quad(mat, [x + dx * run - sx * h, y, z + dz * run - sz * h], [sx * width, 0, sz * width], [0, rise, 0], t);
  }
  lastUp(mat) { const n = this.mesh.g(mat).n; return n[n.length - 2]; }
  flip(mat) { const g = this.mesh.g(mat); let k = g.n.length - 3; const y = g.n[k + 1]; while (k >= 0 && g.n[k + 1] === y) { g.n[k] *= -1; g.n[k + 1] *= -1; g.n[k + 2] *= -1; k -= 3; } }

  // ---- trees and plants
  cypress(x, z, h = 6) { this.solid(x, 0, z, 0.5, h * 0.8, 0.5, 'wood', LOW); this.solid(x, 0.3, z, 0.95, h * 0.7, 0.95, 'wood', SIGHT); this.mesh.lathe('wood', x, 0, z, [[0.14, 0], [0.12, 0.5]], hex(0x5a4634), { sides: 6 }); this.mesh.lathe('leaf', x, 0.25, z, [[0.2, 0], [0.62, h * 0.18], [0.58, h * 0.5], [0.32, h * 0.8], [0, h]], this.tone(0x3f6136, 0.12), { sides: 8, jitter: 0.12 }); }
  pine(x, z, h = 6, snow = true) {
    this.solid(x, 0, z, 0.45, h * 0.6, 0.45, 'wood', LOW); this.solid(x, h * 0.18, z, h * 0.4, h * 0.13, h * 0.4, 'wood', SIGHT); this.solid(x, h * 0.31, z, h * 0.3, h * 0.24, h * 0.3, 'wood', SIGHT); this.mesh.lathe('wood', x, 0, z, [[0.2, 0], [0.15, h * 0.3]], hex(0x4c3a30), { sides: 6 });
    for (let k = 0; k < 4; k++) { const r = h * 0.27 * (1 - k * 0.2), y = h * (0.17 + k * 0.19), g = this.tone(k % 2 ? 0x3a6350 : 0x315646, 0.1); this.mesh.lathe('leaf', x, y, z, [[r * 0.4, 0.08], [r, 0], [0, h * 0.28]], g, { sides: 8, jitter: 0.1 }); if (snow) this.mesh.lathe('snow', x, y + h * 0.045, z, [[r * 0.8, 0.02], [0, h * 0.25]], hex(0xeef4fb), { sides: 8, jitter: 0.14 }); }
  }
  tree(x, z, h = 5.5, tint = 0x5f8a3c) {
    this.solid(x, 0, z, 0.45, h * 0.7, 0.45, 'wood', LOW); this.mesh.lathe('wood', x, 0, z, [[0.24, 0], [0.16, h * 0.3], [0.13, h * 0.6]], hex(0x6b523c), { sides: 7 });
    for (const [a, b, c, r] of [[0, h * 0.72, 0, 0.3], [0.5, h * 0.6, 0.3, 0.22], [-0.5, h * 0.62, -0.25, 0.23], [0.1, h * 0.58, -0.55, 0.2], [-0.2, h * 0.86, 0.2, 0.2]]) { const R = h * r; this.mesh.lathe('leaf', x + a * h * 0.28, b, z + c * h * 0.28, [[0, -R * 0.75], [R * 0.72, -R * 0.45], [R, 0], [R * 0.75, R * 0.5], [0, R * 0.8]], this.tone(tint, 0.16), { sides: 7, jitter: 0.12 }); }
  }
  hedge(x0, z0, x1, z1, h = 1.45, tint = 0x4f7338) { this.box('leaf', x0, 0, z0, x1, h, z1, tint, { sound: 'wood', vary: 0.12, seg: 0.9 }); }
  planter(x, z, w, d, tint = 0xb8b2a6, green = 0x5b7f3c) { this.cbox('concrete', x, 0, z, w, 0.6, d, tint, { flags: LOW }); this.solid(x, 0.6, z, w - 0.2, 0.45, d - 0.2, 'wood', LOW); const n = Math.max(2, Math.round(Math.max(w, d) / 0.7)); for (let i = 0; i < n; i++) { const q = -0.5 + (i + 0.5) / n; this.mesh.lathe('leaf', x + (w > d ? q * w : 0), 0.6, z + (w > d ? 0 : q * d), [[0.36, 0], [0.42, 0.25], [0.2, 0.5], [0, 0.55]], this.tone(green, 0.2), { sides: 6, jitter: 0.15 }); } }
  logs(x, z, dir, n = 4, L = 4.6, snow = false) { const X = dir === 'x', w = n * 0.5; this.solid(x, 0, z, X ? L : w, n * 0.42, X ? w : L, 'wood', LOW); for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const o = -w / 2 + 0.25 + i * 0.5 + r * 0.25; this.mesh.lathe('wood', X ? x : x + o, 0.24 + r * 0.42, X ? z + o : z, [[0, -L / 2], [0.24, -L / 2], [0.25, L / 2], [0, L / 2]], this.tone(0x8a6442, 0.16), { sides: 7, axis: X ? 'x' : 'z' }); } if (snow) this.mesh.box('snow', x - (X ? L / 2.1 : 0.3), n * 0.42, z - (X ? 0.3 : L / 2.1), x + (X ? L / 2.1 : 0.3), n * 0.42 + 0.14, z + (X ? 0.3 : L / 2.1), hex(0xeef4fb), { seg: 3 }); }

  // ---- railway; everything runs north-south
  track(x, z0, z1) { this.patch('asphalt', x - 1.7, z0, x + 1.7, z1, 0x7d7268, 0.03, 0.4); for (let z = z0 + 0.6; z < z1; z += 1.3) this.mesh.box('wood', x - 1.15, 0, z - 0.13, x + 1.15, 0.09, z + 0.13, this.tone(0x5c4a3a, 0.15), { seg: 4 }); for (const s of [-0.72, 0.72]) this.mesh.box('metal', x + s - 0.05, 0.08, z0, x + s + 0.05, 0.2, z1, hex(0x9a8f86), { seg: 6 }); }
  bogies(x, z, L) { for (const s of [-1, 1]) for (const a of [-0.55, 0.55]) for (const q of [-0.76, 0.76]) this.mesh.lathe('metal', x + q, 0.52, z + s * (L / 2 - 1.5) + a, [[0, -0.07], [0.36, -0.07], [0.36, 0.07], [0, 0.07]], hex(0x55504c), { sides: 9, axis: 'x' }); this.mesh.box('metal', x - 1.1, 0.7, z - L / 2, x + 1.1, 0.95, z + L / 2, hex(0x2e2c2e), { seg: 3 }); }
  boxcar(x, z, tint, open = false) {
    const L = 10, W = 2.8, H = 3.9, t = this.tone(tint, 0.08), d = t.map((c) => c * 0.6), h = W / 2; this.bogies(x, z, L);
    if (open) { this.world.add(x - h, 0.35, z - L / 2, x + h, 1.05, z + L / 2, 'wood', ALL); this.mesh.box('wood', x - h, 0.93, z - L / 2, x + h, 1.05, z + L / 2, hex(0x6e5538)); for (const s of [-1, 1]) for (const e of [-1, 1]) { const a = e < 0 ? z - L / 2 : z + 1.4, b = e < 0 ? z - 1.4 : z + L / 2; this.box('wood', x + s * h - (s > 0 ? 0.1 : 0), 1.05, a, x + s * h + (s > 0 ? 0 : 0.1), H - 0.2, b, tint, { sound: 'wood' }); } for (const s of [-1, 1]) this.box('wood', x - h, 1.05, z + s * (L / 2 - 0.05) - 0.05, x + h, H - 0.2, z + s * (L / 2 - 0.05) + 0.05, tint); this.box('metal', x - h - 0.05, H - 0.2, z - L / 2, x + h + 0.05, H, z + L / 2, 0x5a5650); for (const s of [-1, 1]) this.cbox('wood', x + s * (h + 0.45), 0, z, 0.8, 0.5, 2.2, 0x8a6a44, { flags: LOW }); this.lamp(x, H - 0.3, z, 0xffd2a0, 0.5, 5, null); }
    else { this.world.add(x - h, 0.35, z - L / 2, x + h, H, z + L / 2, 'metal'); this.world.add(x - h, 0, z - L / 2, x + h, 0.35, z + L / 2, 'metal', SOLID); this.mesh.box('wood', x - h, 0.93, z - L / 2, x + h, H - 0.15, z + L / 2, t); this.mesh.box('metal', x - h - 0.05, H - 0.15, z - L / 2 - 0.05, x + h + 0.05, H, z + L / 2 + 0.05, hex(0x5a5650)); for (const s of [-1, 1]) this.mesh.box('corrugated', x + s * h - 0.06, 1.05, z - 1.35, x + s * h + 0.06, H - 0.3, z + 1.35, d); }
    for (const s of [-1, 1]) for (const e of [-1, 1]) for (const q of [L / 2 - 0.08, 1.5, 3.2]) this.mesh.box('metal', x + s * h - 0.05, 0.95, z + e * q - 0.07, x + s * h + 0.05, H - 0.1, z + e * q + 0.07, d, { seg: 4 });
  }
  flatcar(x, z, L = 10) { this.solid(x, 0, z, 2.7, 1.05, L, 'metal', LOW); this.bogies(x, z, L); this.mesh.box('wood', x - 1.35, 0.92, z - L / 2, x + 1.35, 1.05, z + L / 2, hex(0x6e5538)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) this.mesh.box('metal', x + s * 1.32 - 0.04, 1.05, z - L / 2 + 1 + i * (L - 2) / 3, x + s * 1.32 + 0.04, 1.6, z - L / 2 + 1.1 + i * (L - 2) / 3, hex(0x3a3a3e), { seg: 4 }); }
  tanker(x, z, tint) { const L = 9.6; this.world.add(x - 1.3, 0, z - L / 2, x + 1.3, 3.6, z + L / 2, 'metal'); this.bogies(x, z, L); this.mesh.lathe('metal', x, 2.3, z, [[0, -L / 2], [1.1, -L / 2 + 0.1], [1.35, -L / 2 + 0.5], [1.35, L / 2 - 0.5], [1.1, L / 2 - 0.1], [0, L / 2]], this.tone(tint, 0.05), { sides: 16, axis: 'z' }); for (const a of [-2.6, 0, 2.6]) this.mesh.lathe('metal', x, 2.3, z + a, [[1.35, -0.09], [1.41, -0.07], [1.41, 0.07], [1.35, 0.09]], hex(0x3a3a3e), { sides: 16, axis: 'z' }); this.mesh.lathe('metal', x, 3.6, z, [[0.4, 0], [0.4, 0.3], [0, 0.34]], hex(0x5a5650), { sides: 10 }); }
  loco(x, z, tint, stripe) {
    const L = 13, t = hex(tint), s2 = hex(stripe), P = (m, a, b, c, d, e, f, col, o) => this.mesh.box(m, x + a, b, z + c, x + d, e, z + f, col, o); this.world.add(x - 1.45, 0, z - L / 2, x + 1.45, 3.4, z + L / 2, 'metal'); this.world.add(x - 1.45, 3.4, z + 1.5, x + 1.45, 4.2, z + 4.6, 'metal'); this.bogies(x, z, L);
    P('carpaint', -1.45, 0.95, -6.5, 1.45, 1.3, 6.5, s2); P('carpaint', -1.1, 1.3, -6.2, 1.1, 3.3, 1.5, t); P('metal', -0.8, 3.3, -5.4, 0.8, 3.55, 0.6, hex(0x3a3a3e)); P('carpaint', -1.45, 1.3, 1.5, 1.45, 4.1, 4.6, t); P('metal', -1.55, 4.1, 1.3, 1.55, 4.25, 4.8, hex(0x3a3a3e)); P('carpaint', -1.1, 1.3, 4.6, 1.1, 2.7, 6.2, t); P('glass', -1.48, 2.7, 2, 1.48, 3.7, 4.1, hex(0x1c2a33)); P('glass', -1.15, 2.8, 4.62, 1.15, 3.7, 4.66, hex(0x1c2a33)); P('glass', -1.15, 3.4, 1.44, 1.15, 3.8, 1.5, hex(0x1c2a33));
    for (let i = 0; i < 6; i++) P('metal', -1.13, 1.6, -5.6 + i * 1.1, 1.13, 2.8, -5.1 + i * 1.1, hex(0x33353a), { seg: 4 }); P('paint', -1.12, 1.35, -6.24, 1.12, 1.9, -6.2, s2); for (const q of [-0.7, 0.7]) this.glows.push({ x: x + q, y: 2.6, z: z - 6.26, w: 0.26, h: 0.26, d: 0.08, color: 0xffe6b0 });
    for (const q of [-1.42, 1.42]) this.mesh.box('metal', x + q - 0.03, 2.2, z - 6.4, x + q + 0.03, 2.26, z + 1.4, hex(0xe8dcc8), { seg: 6 });
  }

  // ---- aircraft
  cargoPlane(x, z, tint = 0x7f8a86) { // nose to the north, ramp down to the south; the hold is open to walk through
    const t = this.tone(tint, 0.03), dk = t.map((c) => c * 0.7), n = 10, R = 2.3, cy = 2.75, Z0 = z - 9, Z1 = z + 9, fl = 1.05, pt = (i, r) => { const a = Math.PI * 2 * i / n + Math.PI / n; return [x + Math.sin(a) * r, cy - Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { const [ax, ay] = pt(i, R), [bx, by] = pt(i + 1, R), [cx, cy2] = pt(i, R - 0.14), [dx, dy] = pt(i + 1, R - 0.14); this.mesh.quad('panel', [ax, ay, Z0], [bx - ax, by - ay, 0], [0, 0, Z1 - Z0], t, { seg: 1.6 }); this.mesh.quad('panel', [cx, cy2, Z1], [dx - cx, dy - cy2, 0], [0, 0, Z0 - Z1], dk, { seg: 1.6 }); }
    this.box('metal', x - 1.75, fl - 0.15, Z0, x + 1.75, fl, Z1, 0x5a6066); for (const s of [-1, 1]) { this.world.add(x + s * 2.0 - 0.3, 0.5, Z0, x + s * 2.0 + 0.3, 4.6, Z1, 'metal'); this.box('metal', x + s * 1.5 - 0.28, fl, Z0 + 1, x + s * 1.5 + 0.28, fl + 0.45, Z1 - 2.5, 0xa8452c, { flags: LOW }); } this.world.add(x - 1.9, 4.6, Z0, x + 1.9, 5.1, Z1, 'metal'); this.world.add(x - 1.6, 0.4, Z0 + 0.5, x + 1.6, fl - 0.15, Z1, 'metal');
    this.mesh.lathe('panel', x, cy, Z0, [[2.3, 0], [2.15, -1.6], [1.5, -3.4], [0.6, -4.3], [0, -4.5]].reverse(), t, { sides: n, axis: 'z' }); this.world.add(x - 1.6, 0.8, Z0 - 3.4, x + 1.6, 4.4, Z0, 'metal'); this.mesh.box('glass', x - 1.35, 3.5, Z0 - 2.5, x + 1.35, 4.1, Z0 - 1.6, hex(0x1c2a33));
    this.ramp('metal', x, Z1 + 3.4, 'n', 0, fl, 3.2, 3.4, 0x5a6066); this.mesh.rbox('panel', x, 5.1, Z1 + 2.6, 2.6, 0.9, 6.6, 0, t, { pitch: 0.12 }); this.mesh.rbox('panel', x, 8, Z1 + 5.2, 0.35, 5.6, 2.8, 0, t, { pitch: 0.3 }); this.mesh.box('panel', x - 5.4, 5.6, Z1 + 4, x + 5.4, 5.85, Z1 + 6.4, t); this.solid(x, 4.9, Z1 + 2.6, 2.2, 0.8, 6, 'metal', SHOT | SIGHT);
    this.mesh.box('panel', x - 14, 4.95, z - 4.6, x + 14, 5.35, z - 0.6, t); this.world.add(x - 14, 4.95, z - 4.6, x + 14, 5.35, z - 0.6, 'metal'); this.mesh.box('paint', x - 14, 5.36, z - 1.3, x + 14, 5.38, z - 0.9, hex(0x3a4650), { seg: 6 });
    for (const s of [-10, -5.6, 5.6, 10]) { this.mesh.lathe('metal', x + s, 4.7, z - 4.6, [[0, -1.9], [0.3, -1.6], [0.62, -1], [0.62, 1.6], [0.3, 2.8], [0, 3]], dk, { sides: 9, axis: 'z' }); this.world.add(x + s - 0.6, 4.1, z - 6.2, x + s + 0.6, 5.2, z - 2, 'metal', SHOT | SIGHT); for (let k = 0; k < 4; k++) this.mesh.rbox('metal', x + s, 4.7, z - 6.35, 0.22, 3.6, 0.07, 0, hex(0x24272c), { roll: k * Math.PI / 4, seg: 4 }); }
    for (const s of [-1, 1]) { this.cbox('metal', x + s * 2.2, 0, z - 1, 0.9, 1.7, 3.4, tint, { flags: LOW }); for (const q of [-0.8, 0.8]) this.wheel(x + s * 2.4, 0.5, z - 1 + q, 0.5, 0.4, 'x'); } this.wheel(x, 0.4, Z0 - 1.4, 0.4, 0.5, 'x'); this.solid(x, 0, Z0 - 1.4, 0.6, 0.9, 0.9, 'rubber', LOW);
    for (const q of [-5, 0, 5]) this.lamp(x, 4.35, z + q, 0xff9a70, 0.8, 6, [0.5, 0.06, 0.2]);
  }
  chopper(x, z, tint = 0x4f5d49) { const t = hex(tint), P = (m, a, b, c, d, e, f, col, o) => this.mesh.box(m, x + a, b, z + c, x + d, e, z + f, col, o); this.solid(x, 0, z - 0.5, 2, 2.3, 5, 'metal'); this.solid(x, 1.3, z + 4.6, 0.6, 0.9, 5, 'metal', LOW); this.mesh.lathe('carpaint', x, 1.45, z - 0.4, [[0, -3.2], [0.7, -2.8], [1.05, -1.6], [1.05, 1.4], [0.5, 2.6], [0, 2.8]], t, { sides: 9, axis: 'z' }); this.mesh.lathe('carpaint', x, 1.7, z + 4.4, [[0.42, -2.6], [0.16, 2.6], [0, 2.7]], t, { sides: 7, axis: 'z' }); P('carpaint', -0.08, 1.7, 6.2, 0.08, 3.1, 7.1, t); P('carpaint', -1.1, 1.9, 6.1, 1.1, 2, 6.7, t); P('glass', -0.75, 1.5, -2.9, 0.75, 2.15, -1.7, hex(0x1c2a33)); P('metal', -0.35, 2.4, -0.9, 0.35, 2.9, 0.9, hex(0x33383a)); P('metal', -5.2, 2.95, -0.55, 5.2, 3, -0.25, hex(0x24272c), { seg: 6 }); P('metal', -0.15, 2.95, -5.6, 0.15, 3, 4.8, hex(0x24272c), { seg: 6 }); for (const s of [-1, 1]) { P('metal', s * 1 - 0.05, 0, -2.2, s * 1 + 0.05, 0.1, 1.6, hex(0x24272c), { seg: 5 }); P('metal', s * 0.9 - 0.04, 0.1, -1.3, s * 0.9 + 0.04, 0.7, -1.2, hex(0x24272c), { seg: 5 }); P('metal', s * 0.9 - 0.04, 0.1, 0.7, s * 0.9 + 0.04, 0.7, 0.8, hex(0x24272c), { seg: 5 }); } }
  fighter(x, z, face = 1, tint = 0x6f7c8a) { // face 1: nose to the west
    const t = hex(tint), f = -face, P = (m, a, b, c, d, e, g, col, o) => this.mesh.box(m, Math.min(x + a * f, x + d * f), b, z + c, Math.max(x + a * f, x + d * f), e, z + g, col, o); this.solid(x, 0.7, z, 12, 1.5, 1.7, 'metal', LOW); this.solid(x, 0, z, 2, 0.7, 1.2, 'metal', LOW); this.solid(x - 1.8 * f, 1.3, z, 3.6, 0.3, 8.4, 'metal', LOW);
    this.mesh.lathe('carpaint', x, 1.5, z, (f > 0 ? [[0, -5.2], [0.6, -5.1], [0.85, -3], [0.9, 0.5], [0.6, 3.6], [0.2, 5.8], [0, 6.4]] : [[0, -6.4], [0.2, -5.8], [0.6, -3.6], [0.9, -0.5], [0.85, 3], [0.6, 5.1], [0, 5.2]]), t, { sides: 9, axis: 'x' }); P('glass', 1.6, 2, -0.38, 3.6, 2.55, 0.38, hex(0x1c2a33)); P('carpaint', -4.4, 1.4, -4.4, -0.8, 1.52, 4.4, t); P('carpaint', -2.4, 1.38, -2.4, 0.9, 1.54, 2.4, t); P('carpaint', -5.6, 1.45, -2.3, -4.2, 1.55, 2.3, t); for (const s of [-0.75, 0.75]) P('carpaint', -5.2, 1.6, s - 0.05, -3.4, 3.4, s + 0.05, t); P('metal', -5.4, 1.1, -0.5, -5.1, 1.9, 0.5, hex(0x24272c)); for (const [a, b] of [[3, 0], [-1.4, 1], [-1.4, -1]]) { this.wheel(x + a * f, 0.3, z + b, 0.3, 0.2, 'z'); P('metal', a - 0.05, 0.3, b - 0.05, a + 0.05, 1.3, b + 0.05, hex(0xc8ccd0), { seg: 4 }); }
  }

  // ---- streets
  bus(x, z, dir, tint) {
    const X = dir === 'x', yaw = X ? Math.PI / 2 : 0, L = 9.6, t = this.tone(tint, 0.03), P = (lx, ly, lz, w, h, d, m, c, o) => this.mesh.rbox(m, X ? x + lz : x + lx, ly, X ? z - lx : z + lz, w, h, d, yaw, c, { seg: 2.4, ...o }); this.solid(x, 0, z, X ? L : 2.5, 3, X ? 2.5 : L, 'metal');
    P(0, 1.0, 0, 2.5, 1.2, L, 'carpaint', t); P(0, 2.75, 0, 2.5, 0.5, L, 'carpaint', t); P(0, 2.05, 0, 2.42, 0.95, L - 0.16, 'glass', hex(0x1c2c3a)); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) P(s * 1.23, 2.05, -4 + i * 1.6, 0.06, 0.95, 0.12, 'carpaint', t, { seg: 5 }); P(s * 0.85, 0.85, L / 2 + 0.02, 0.4, 0.2, 0.05, 'paint', hex(0xf2ecd8)); P(s * 0.95, 0.9, -L / 2 - 0.02, 0.3, 0.2, 0.05, 'paint', hex(0x9a1f18)); } P(0, 2.8, L / 2 + 0.03, 1.5, 0.3, 0.05, 'glow', hex(0xffb547)); for (const a of [-3, 3]) for (const s of [-1, 1]) this.wheel(X ? x + a : x + s * 1.12, 0.48, X ? z + s * 1.12 : z + a, 0.48, 0.28, X ? 'z' : 'x');
  }
  bench(x, z, dir) { const X = dir === 'x'; this.solid(x, 0, z, X ? 1.8 : 0.5, 0.5, X ? 0.5 : 1.8, 'wood', LOW); this.mesh.box('wood', x - (X ? 0.9 : 0.25), 0.42, z - (X ? 0.25 : 0.9), x + (X ? 0.9 : 0.25), 0.5, z + (X ? 0.25 : 0.9), hex(0x8a6a44), { seg: 3 }); for (const s of [-0.7, 0.7]) this.mesh.box('metal', x + (X ? s : 0) - 0.05, 0, z + (X ? 0 : s) - 0.05, x + (X ? s : 0) + 0.05, 0.42, z + (X ? 0 : s) + 0.05, hex(0x3a3f44), { seg: 3 }); }
  signal(x, z, dx = 0, dz = 1) { this.solid(x, 0, z, 0.2, 3.6, 0.2, 'metal', LOW); this.mesh.box('metal', x - 0.06, 0, z - 0.06, x + 0.06, 3.4, z + 0.06, hex(0x33383c), { seg: 4 }); this.mesh.box('metal', x - 0.16, 2.7, z - 0.16, x + 0.16, 3.7, z + 0.16, hex(0x24282c), { seg: 4 }); [0xff3b2a, 0xffb52a, 0x3cff7a].forEach((c, i) => { const a = 3.5 - i * 0.3; this.mesh.box('glow', x + dx * 0.17 - 0.08, a - 0.08, z + dz * 0.17 - 0.08, x + dx * 0.17 + 0.08, a + 0.08, z + dz * 0.17 + 0.08, hex(c).map((v) => v * (i ? 0.25 : 1)), { seg: 4 }); }); }
  crossing(x0, z0, x1, z1, across) { const n = Math.round((across === 'x' ? x1 - x0 : z1 - z0) / 1.1); for (let i = 0; i < n; i++) { if (across === 'x') { const a = x0 + i * 1.1; this.patch('paint', a, z0, a + 0.55, z1, 0xd8d4c8, 0.03); } else { const a = z0 + i * 1.1; this.patch('paint', x0, a, x1, a + 0.55, 0xd8d4c8, 0.03); } } }
  dashes(axis, fixed, from, to, tint = 0xd8d4c8, w = 0.18, on = 2.2, off = 2.6) { for (let a = from; a < to; a += on + off) { const b = Math.min(to, a + on); if (axis === 'z') this.patch('paint', fixed - w / 2, a, fixed + w / 2, b, tint, 0.03); else this.patch('paint', a, fixed - w / 2, b, fixed + w / 2, tint, 0.03); } }
  neon(x, y, z, w, h, d, color, power = 0.8) { this.mesh.box('glow', x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, hex(color), { seg: 6 }); this.lamps.push({ x, y, z, c: hex(color).map((v) => v * power), r: 7 }); }
  parasol(x, z, tint) { this.solid(x, 0, z, 0.16, 2.3, 0.16, 'metal', LOW); this.mesh.lathe('metal', x, 0, z, [[0.3, 0], [0.3, 0.06], [0.035, 0.08], [0.035, 2.4]], hex(0xd8d4c8), { sides: 7 }); this.mesh.lathe('fabric', x, 2.1, z, [[1.5, 0], [0.8, 0.3], [0, 0.5]], hex(tint), { sides: 8 }); }
  table(x, z) { this.solid(x, 0, z, 0.8, 0.75, 0.8, 'wood', LOW); this.mesh.lathe('wood', x, 0, z, [[0.25, 0], [0.05, 0.06], [0.05, 0.7], [0.45, 0.72], [0.45, 0.77], [0, 0.77]], hex(0xa88a62), { sides: 9 }); for (const [a, b] of [[0.75, 0.2], [-0.7, -0.3]]) { this.mesh.box('wood', x + a - 0.2, 0.42, z + b - 0.2, x + a + 0.2, 0.48, z + b + 0.2, hex(0x6f4e31), { seg: 3 }); this.mesh.box('wood', x + a - 0.17, 0, z + b - 0.17, x + a + 0.17, 0.42, z + b + 0.17, hex(0x5a4028), { seg: 3 }); } }
  coil(x, z, axis = 'z', r = 0.85, y = 0) { this.solid(x, y, z, axis === 'z' ? r * 1.9 : 1.3, r * 2, axis === 'z' ? 1.3 : r * 1.9, 'metal', LOW); this.mesh.lathe('metal', x, y + r, z, [[0.3, -0.65], [r, -0.65], [r, 0.65], [0.3, 0.65], [0.3, -0.65]], this.tone(0x8f9aa4, 0.1), { sides: 16, axis }); }
  pile(x, z, r, h, tint) { this.solid(x, 0, z, r * 1.5, h * 0.55, r * 1.5, 'sand', h > 2 ? ALL : LOW); this.solid(x, h * 0.55, z, r * 0.8, h * 0.3, r * 0.8, 'sand', h > 2 ? ALL : LOW); this.mesh.lathe('sand', x, -0.05, z, [[r * 1.15, 0], [r * 0.85, h * 0.35], [r * 0.45, h * 0.75], [0, h]], hex(tint), { sides: 11, jitter: 0.12 }); }
  pipe(x0, z0, x1, z1, y, r, tint) { const X = z0 === z1, L = X ? x1 - x0 : z1 - z0; this.mesh.lathe('metal', X ? (x0 + x1) / 2 : x0, y, X ? z0 : (z0 + z1) / 2, [[r, -L / 2], [r, L / 2]], hex(tint), { sides: 8, axis: X ? 'x' : 'z' }); }
  fountain(x, z, stone = 0xd6c4a2) { this.solid(x, 0, z, 3.6, 0.7, 3.6, 'concrete', LOW); this.solid(x, 0.7, z, 0.8, 1.6, 0.8, 'concrete', LOW); this.mesh.lathe('concrete', x, 0, z, [[2, 0], [2.05, 0.6], [2.05, 0.7], [1.8, 0.7], [1.75, 0.45], [0, 0.45]], hex(stone), { sides: 10 }); this.mesh.lathe('concrete', x, 0.4, z, [[0.35, 0], [0.28, 0.9], [0.9, 1.15], [0.95, 1.25], [0.3, 1.2], [0.2, 1.8], [0, 1.95]], hex(stone), { sides: 12 }); this.mesh.lathe('water', x, 0.46, z, [[1.8, 0], [0, 0.01]], hex(0x3a8b93), { sides: 16 }); }
}
keep(BigKit, ['cypress', 'pine', 'tree', 'planter', 'fountain', 'signal', 'loco', 'cargoPlane', 'chopper', 'fighter', 'bus']);

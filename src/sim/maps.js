// The three maps, written with a small building kit. Units are metres; x east, z south.
import { World, SOLID, SHOT, SIGHT } from './world.js';
import { Mesher } from './mesh.js';
import { Nav } from './nav.js';

const hex = (h) => { // sRGB hex to linear rgb
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return [f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)];
};
const ALL = SOLID | SHOT | SIGHT;
const LOW = SOLID | SHOT; // you can see over or through it

class Kit {
  constructor(hw, hd, seed = 1) {
    this.world = new World(hw, hd); this.mesh = new Mesher(); this.lamps = []; this.signs = []; this.seed = seed; this.glows = []; this.emitters = [];
    this.world.add(-hw - 12, -1, -hd - 12, hw + 12, 0, hd + 12, 'ground');
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  tone(c, v = 0.08) { const k = 1 + (this.rnd() - 0.5) * 2 * v; const t = typeof c === 'number' ? hex(c) : c; return t.map((x) => x * k); }

  ground(mat, tint, ext = 12) {
    const { hw, hd } = this.world;
    this.mesh.quad(mat, [-hw - ext, 0, hd + ext], [2 * (hw + ext), 0, 0], [0, 0, -2 * (hd + ext)], hex(tint), { seg: 1.5, uv: 0.25 });
  }
  patch(mat, x0, z0, x1, z1, tint, y = 0.015, uv = 0.25) { this.mesh.quad(mat, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], hex(tint), { seg: 1.2, uv }); }

  // Solid box from corner coordinates.
  box(mat, x0, y0, z0, x1, y1, z1, tint, o = {}) {
    const f = o.flags ?? ALL;
    if (f) this.world.add(x0, y0, z0, x1, y1, z1, o.sound || mat, f);
    if (!o.hidden) this.mesh.box(mat, x0, y0, z0, x1, y1, z1, this.tone(tint, o.vary ?? 0.06), o);
  }
  // Same, from centre and size.
  cbox(mat, x, y, z, w, h, d, tint, o) { this.box(mat, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, tint, o); }
  solid(x, y, z, w, h, d, sound = 'concrete', flags = ALL) { this.world.add(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, sound, flags); }

  // Straight wall with openings [{at, w, sill, top}] where at is the distance from the wall start.
  wall(mat, axis, fixed, from, to, y, h, tint, open = [], th = 0.3, trim = null) {
    const put = (a, b, y0, y1) => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return;
      if (axis === 'x') this.box(mat, a, y0, fixed - th / 2, b, y1, fixed + th / 2, tint, { vary: 0 });
      else this.box(mat, fixed - th / 2, y0, a, fixed + th / 2, y1, b, tint, { vary: 0 });
    };
    let p = from;
    for (const o of [...open].sort((a, b) => a.at - b.at)) {
      const a = from + o.at - o.w / 2, b = a + o.w, sill = y + (o.sill || 0), top = y + (o.top || 2.3);
      put(p, a, y, y + h); put(a, b, y, sill); put(a, b, top, y + h); p = b;
      if (trim) {
        const t = 0.1, q = th / 2 + 0.05, tr = (x0, y0, x1, y1) => (axis === 'x'
          ? this.mesh.box('paint', x0, y0, fixed - q, x1, y1, fixed + q, hex(trim)) : this.mesh.box('paint', fixed - q, y0, x0, fixed + q, y1, x1, hex(trim)));
        const i = 0.015; tr(a - t, sill, a + i, top + t); tr(b - i, sill, b + t, top + t); tr(a, top - i, b, top + t);
        if (o.sill) tr(a - t, sill - t, b + t, sill + i);
      }
    }
    put(p, to, y, y + h);
  }

  // Floor slab with rectangular holes [x0,z0,x1,z1].
  slab(mat, x0, z0, x1, z1, y, th, tint, holes = []) {
    let rects = [[x0, z0, x1, z1]];
    for (const [a, b, c, d] of holes) {
      const next = [];
      for (const [p, q, r, s] of rects) {
        if (a >= r || c <= p || b >= s || d <= q) { next.push([p, q, r, s]); continue; }
        if (q < b) next.push([p, q, r, b]);
        if (d < s) next.push([p, d, r, s]);
        const m = Math.max(q, b), n = Math.min(s, d);
        if (p < a) next.push([p, m, a, n]);
        if (c < r) next.push([c, m, r, n]);
      }
      rects = next;
    }
    for (const [a, b, c, d] of rects) this.box(mat, a, y - th, b, c, y, d, tint, { vary: 0, uv: 0.5 });
  }

  // Staircase starting at (x,z) climbing toward dir ('n','s','e','w').
  stairs(mat, x, z, dir, y, rise, width, tint, run = 0.32) {
    const n = Math.round(rise / 0.27), h = rise / n;
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir];
    for (let i = 0; i < n; i++) {
      const a = i * run, b = (i + 1) * run, top = y + h * (i + 1), lo = Math.max(y, top - 0.6);
      const xs = dx ? [x + dx * a, x + dx * b] : [x - width / 2, x + width / 2];
      const zs = dz ? [z + dz * a, z + dz * b] : [z - width / 2, z + width / 2];
      this.box(mat, Math.min(...xs), lo, Math.min(...zs), Math.max(...xs), top, Math.max(...zs), tint, { vary: 0.04, seg: 1.5 });
    }
    return n * run;
  }

  rail(axis, fixed, from, to, y, tint = 0x39424a) {
    const a = axis === 'x', L = to - from, m = 'metal';
    const b = (p, q, y0, y1, t = 0.03) => (a ? this.mesh.box(m, p, y0, fixed - t, q, y1, fixed + t, hex(tint), { seg: 3 }) : this.mesh.box(m, fixed - t, y0, p, fixed + t, y1, q, hex(tint), { seg: 3 }));
    b(from, to, y + 0.98, y + 1.05); b(from, to, y + 0.5, y + 0.54);
    const n = Math.max(1, Math.round(L / 1.4));
    for (let i = 0; i <= n; i++) { const p = from + L * i / n; b(p - 0.03, p + 0.03, y, y + 1); }
    if (a) this.world.add(from, y, fixed - 0.05, to, y + 1.05, fixed + 0.05, 'metal', SOLID);
    else this.world.add(fixed - 0.05, y, from, fixed + 0.05, y + 1.05, to, 'metal', SOLID);
  }

  container(x, z, dir, tint, y = 0, open = false) {
    const L = 6, W = 2.44, H = 2.6, t = this.tone(tint, 0.12);
    const w = dir === 'x' ? L : W, d = dir === 'x' ? W : L;
    const fr = t.map((c) => c * 0.55);
    if (open) {
      const th = 0.08, m = 'corrugated';
      const add = (a, b, c, e, f, g) => { this.world.add(a, b, c, e, f, g, 'metal'); this.mesh.box(m, a, b, c, e, f, g, t, { uv: 0.4 }); };
      add(x - w / 2, y + H - th, z - d / 2, x + w / 2, y + H, z + d / 2);
      if (dir === 'x') { add(x - w / 2, y, z - d / 2, x + w / 2, y + H, z - d / 2 + th); add(x - w / 2, y, z + d / 2 - th, x + w / 2, y + H, z + d / 2); }
      else { add(x - w / 2, y, z - d / 2, x - w / 2 + th, y + H, z + d / 2); add(x + w / 2 - th, y, z - d / 2, x + w / 2, y + H, z + d / 2); }
      this.mesh.box('wood', x - w / 2, y, z - d / 2, x + w / 2, y + 0.05, z + d / 2, hex(0x6b5236));
      this.world.add(x - w / 2, y, z - d / 2, x + w / 2, y + 0.05, z + d / 2, 'wood', SOLID);
    } else {
      this.world.add(x - w / 2, y, z - d / 2, x + w / 2, y + H, z + d / 2, 'metal');
      this.mesh.box('corrugated', x - w / 2 + 0.04, y + 0.12, z - d / 2 + 0.04, x + w / 2 - 0.04, y + H - 0.06, z + d / 2 - 0.04, t, { uv: 0.4 });
      // door bars
      for (const s of [-0.6, -0.25, 0.25, 0.6]) {
        if (dir === 'x') this.mesh.box('metal', x + w / 2 - 0.02, y + 0.2, z + s - 0.025, x + w / 2 + 0.05, y + H - 0.2, z + s + 0.025, hex(0x9aa0a0), { seg: 3 });
        else this.mesh.box('metal', x + s - 0.025, y + 0.2, z + d / 2 - 0.02, x + s + 0.025, y + H - 0.2, z + d / 2 + 0.05, hex(0x9aa0a0), { seg: 3 });
      }
    }
    // corner posts and rails
    const e = 0.09;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.mesh.box('metal', x + sx * (w / 2 - e / 2) - e / 2, y, z + sz * (d / 2 - e / 2) - e / 2, x + sx * (w / 2 - e / 2) + e / 2, y + H, z + sz * (d / 2 - e / 2) + e / 2, fr, { seg: 3 });
    for (const yy of [y, y + H - 0.12]) for (const s of [-1, 1]) {
      if (dir === 'x') this.mesh.box('metal', x - w / 2, yy, z + s * (d / 2 - 0.05) - 0.05, x + w / 2, yy + 0.12, z + s * (d / 2 - 0.05) + 0.05, fr, { seg: 3 });
      else this.mesh.box('metal', x + s * (w / 2 - 0.05) - 0.05, yy, z - d / 2, x + s * (w / 2 - 0.05) + 0.05, yy + 0.12, z + d / 2, fr, { seg: 3 });
    }
  }

  crate(x, z, s = 1.1, y = 0, tint = 0x9a7446) {
    this.solid(x, y, z, s, s, s, 'wood', s > 1.5 ? ALL : LOW);
    const t = this.tone(tint, 0.15), h = s / 2, b = 0.09;
    this.mesh.box('wood', x - h + 0.03, y + 0.03, z - h + 0.03, x + h - 0.03, y + s - 0.03, z + h - 0.03, t, { uv: 0.8 });
    const f = t.map((c) => c * 0.72);
    for (const a of [-1, 1]) for (const c of [-1, 1]) {
      this.mesh.box('wood', x + a * (h - b / 2) - b / 2, y, z + c * (h - b / 2) - b / 2, x + a * (h - b / 2) + b / 2, y + s, z + c * (h - b / 2) + b / 2, f, { seg: 3 });
      const yy = c < 0 ? y : y + s - b;
      this.mesh.box('wood', x - h, yy, z + a * (h - b / 2) - b / 2, x + h, yy + b, z + a * (h - b / 2) + b / 2, f, { seg: 3 });
      this.mesh.box('wood', x + a * (h - b / 2) - b / 2, yy, z - h, x + a * (h - b / 2) + b / 2, yy + b, z + h, f, { seg: 3 });
    }
  }

  barrel(x, z, tint = 0x2f6f8f, y = 0) {
    this.solid(x, y, z, 0.56, 0.9, 0.56, 'metal', LOW);
    this.mesh.lathe('metal', x, y, z, [[0.28, 0], [0.29, 0.03], [0.275, 0.06], [0.275, 0.28], [0.295, 0.3], [0.275, 0.32], [0.275, 0.58], [0.295, 0.6], [0.275, 0.62], [0.275, 0.84], [0.29, 0.87], [0.28, 0.9], [0.25, 0.88], [0, 0.88]], this.tone(tint, 0.15), { sides: 12 });
  }

  barrier(x, z, dir, tint = 0xb4b2aa, L = 2.4) {
    const w = dir === 'x' ? L : 0.6, d = dir === 'x' ? 0.6 : L;
    this.solid(x, 0, z, w, 0.95, d, 'concrete', LOW);
    const t = this.tone(tint), q = (a, b, y0, y1) => (dir === 'x' ? this.mesh.box('concrete', x - L / 2, y0, z - a, x + L / 2, y1, z + a, t) : this.mesh.box('concrete', x - a, y0, z - L / 2, x + a, y1, z + L / 2, t));
    q(0.3, 0, 0, 0.22); q(0.2, 0, 0.22, 0.42); q(0.12, 0, 0.42, 0.95);
  }

  sandbags(x, z, dir, n = 5, rows = 3, tint = 0xa08a62) {
    const L = n * 0.55, w = dir === 'x' ? L : 0.5, d = dir === 'x' ? 0.5 : L;
    this.solid(x, 0, z, w, rows * 0.24 + 0.1, d, 'sand', LOW);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) {
      const o = -L / 2 + 0.28 + i * 0.55 + (r % 2) * 0.27, j = (this.rnd() - 0.5) * 0.05;
      const px = dir === 'x' ? x + o : x + j, pz = dir === 'x' ? z + j : z + o;
      this.mesh.lathe('fabric', px, r * 0.24 + 0.14, pz, [[0, -0.27], [0.12, -0.25], [0.155, -0.12], [0.16, 0], [0.155, 0.12], [0.12, 0.25], [0, 0.27]], this.tone(tint, 0.14), { sides: 8, axis: dir === 'x' ? 'x' : 'z' });
    }
  }

  wheel(x, y, z, r, w, axis) {
    this.mesh.lathe('rubber', x, y, z, [[0, -w / 2], [r * 0.9, -w / 2], [r, -w / 2 + 0.04], [r, w / 2 - 0.04], [r * 0.9, w / 2], [0, w / 2]], hex(0x1a1a1c), { sides: 14, axis });
    this.mesh.lathe('metal', x, y, z, [[0, -w / 2 - 0.02], [r * 0.55, -w / 2 - 0.02], [r * 0.55, w / 2 + 0.02], [0, w / 2 + 0.02]], hex(0x7d8184), { sides: 10, axis });
  }

  car(x, z, dir, tint, wreck = false) {
    const X = dir === 'x', L = 4.3, W = 1.8;
    this.solid(x, 0, z, X ? L : W, 0.95, X ? W : L, 'metal', LOW);
    this.solid(X ? x - 0.2 : x, 0.95, X ? z : z - 0.2, X ? 2.2 : 1.5, 0.55, X ? 1.5 : 2.2, 'metal', LOW);
    const t = wreck ? hex(0x33302c) : this.tone(tint, 0.05), yaw = X ? Math.PI / 2 : 0;
    const P = (lx, ly, lz, w, h, d, m, c, o) => this.mesh.rbox(m, X ? x + lz : x + lx, ly, X ? z - lx : z + lz, w, h, d, yaw, c, { seg: 2, ...o });
    P(0, 0.52, 0, W, 0.42, L, 'carpaint', t); P(0, 0.78, 1.45, W * 0.94, 0.12, 1.3, 'carpaint', t, { pitch: 0.06 }); P(0, 0.79, -1.7, W * 0.94, 0.12, 0.8, 'carpaint', t);
    P(0, 1.46, -0.25, W * 0.76, 0.06, 1.6, 'carpaint', t);
    P(0, 1.12, -0.22, W * 0.8, 0.62, 1.7, wreck ? 'metal' : 'glass', hex(wreck ? 0x15130f : 0x18242c));
    P(0, 1.13, 0.86, W * 0.78, 0.05, 0.86, wreck ? 'metal' : 'glass', hex(0x1c2a33), { pitch: 0.85 });
    P(0, 1.13, -1.18, W * 0.78, 0.05, 0.75, wreck ? 'metal' : 'glass', hex(0x1c2a33), { pitch: -1.0 });
    P(0, 0.4, L / 2, W * 0.98, 0.2, 0.12, 'rubber', hex(0x222426)); P(0, 0.4, -L / 2, W * 0.98, 0.2, 0.12, 'rubber', hex(0x222426));
    for (const s of [-1, 1]) { P(s * 0.66, 0.62, L / 2 + 0.01, 0.34, 0.14, 0.04, 'paint', hex(0xe8ead8)); P(s * 0.66, 0.64, -L / 2 - 0.01, 0.34, 0.14, 0.04, 'paint', hex(0x8f1d16)); }
    for (const a of [-1.35, 1.35]) for (const s of [-1, 1]) this.wheel(X ? x + a : x + s * 0.82, wreck ? 0.26 : 0.33, X ? z + s * 0.82 : z + a, 0.33, 0.22, X ? 'z' : 'x');
    if (wreck) this.emitters.push({ kind: 'smoke', x: X ? x + 1.4 : x, y: 1, z: X ? z : z + 1.4 });
  }

  truck(x, z, dir, tint, load = 0x8d8f86) {
    const X = dir === 'x', yaw = X ? Math.PI / 2 : 0;
    const P = (lx, ly, lz, w, h, d, m, c, o) => this.mesh.rbox(m, X ? x + lz : x + lx, ly, X ? z - lx : z + lz, w, h, d, yaw, c, { seg: 1.6, ...o });
    const t = this.tone(tint, 0.05);
    this.solid(x, 0, z, X ? 7 : 2.4, 1.15, X ? 2.4 : 7, 'metal', LOW);
    this.solid(X ? x + 2.5 : x, 0, X ? z : z + 2.5, X ? 1.9 : 2.3, 2.5, X ? 2.3 : 1.9, 'metal');
    this.solid(X ? x - 1.1 : x, 1.1, X ? z : z - 1.1, X ? 4.6 : 2.3, 1.75, X ? 2.3 : 4.6, 'metal');
    P(0, 0.85, 0, 1.1, 0.3, 7, 'metal', hex(0x24272a)); P(0, 1.55, 2.5, 2.3, 1.5, 1.8, 'carpaint', t); P(0, 2.4, 2.35, 2.2, 0.25, 1.5, 'carpaint', t);
    P(0, 1.9, 3.42, 2.0, 0.65, 0.05, 'glass', hex(0x1a2830)); P(0, 0.7, 3.45, 2.3, 0.35, 0.2, 'rubber', hex(0x222426)); P(0, 1.2, 3.42, 1.5, 0.35, 0.06, 'rubber', hex(0x1b1d1f));
    for (const s of [-1, 1]) { P(s * 1.16, 1.95, 2.6, 0.03, 0.55, 0.9, 'glass', hex(0x1a2830)); P(s * 0.9, 0.95, 3.44, 0.3, 0.2, 0.06, 'paint', hex(0xe8ead8)); }
    P(0, 1.1, -1.1, 2.35, 0.14, 4.6, 'wood', hex(0x54412c)); P(0, 2.0, -1.1, 2.3, 1.65, 4.6, 'fabric', this.tone(load, 0.05));
    for (const a of [-2.7, -1.5, 2.4]) for (const s of [-1, 1]) this.wheel(X ? x + a : x + s * 0.98, 0.48, X ? z + s * 0.98 : z + a, 0.48, 0.32, X ? 'z' : 'x');
  }

  lamp(x, y, z, color, power, r = 9, bulb = [0.3, 0.08, 0.9]) {
    this.lamps.push({ x, y: y - 0.15, z, c: hex(color).map((v) => v * power), r });
    if (bulb) this.glows.push({ x, y, z, w: bulb[0], h: bulb[1], d: bulb[2], color });
  }
  pole(x, z, h, color, power, dx = 1, dz = 0) {
    this.solid(x, 0, z, 0.24, h, 0.24, 'metal', LOW);
    this.mesh.lathe('metal', x, 0, z, [[0.2, 0], [0.2, 0.3], [0.09, 0.4], [0.06, h]], hex(0x4a5258), { sides: 8 });
    this.mesh.box('metal', Math.min(x, x + dx * 1.3) - 0.04, h - 0.1, Math.min(z, z + dz * 1.3) - 0.04, Math.max(x, x + dx * 1.3) + 0.04, h, Math.max(z, z + dz * 1.3) + 0.04, hex(0x4a5258), { seg: 3 });
    this.lamp(x + dx * 1.3, h - 0.12, z + dz * 1.3, color, power, 14, [dx ? 0.7 : 0.3, 0.1, dz ? 0.7 : 0.3]);
  }

  palm(x, z, h = 5.5) {
    this.solid(x, 0, z, 0.4, h, 0.4, 'wood', LOW);
    const lx = (this.rnd() - 0.5) * 0.9, lz = (this.rnd() - 0.5) * 0.9, n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.mesh.lathe('wood', x + lx * t * t, t * h, z + lz * t * t, [[0.21 - t * 0.07, 0], [0.16 - t * 0.05, h / n]], this.tone(0x80674a, 0.12), { sides: 8 });
    }
    const cx = x + lx, cz = z + lz;
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * Math.PI * 2 + this.rnd() * 0.3, L = 0.85, up = i % 2 ? 0.55 : 0.15, g = this.tone(i % 3 ? 0x5f7a35 : 0x7d8a3f, 0.2);
      let px = cx, py = h, pz = cz, pitch = up;
      for (let s = 0; s < 3; s++) {
        const nx = px + Math.cos(a) * L * Math.cos(pitch), ny = py + Math.sin(pitch) * L, nz = pz + Math.sin(a) * L * Math.cos(pitch);
        const w0 = [0.12, 0.38, 0.3][s], w1 = [0.38, 0.3, 0.03][s], sx = -Math.sin(a), sz = Math.cos(a);
        for (const side of [1, -1]) {
          const G = this.mesh.g('leaf'), b = G.p.length / 3, dp = 0.16;
          G.p.push(px, py, pz, nx, ny, nz, nx + sx * side * w1, ny - dp * w1 * 3, nz + sz * side * w1, px + sx * side * w0, py - dp * w0 * 3, pz + sz * side * w0);
          for (let k = 0; k < 4; k++) { G.n.push(0, 1, 0); G.c.push(...g); }
          G.q.push(px, py + 0.1, pz, nx, ny + 0.1, nz, nx, ny + 0.1, nz, px, py + 0.1, pz);
          G.u.push(0, 0, 1, 0, 1, 1, 0, 1); G.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
        px = nx; py = ny; pz = nz; pitch -= 0.62;
      }
    }
  }

  // Cloth canopy on poles. slope drops toward +z or +x.
  awning(x0, z0, x1, z1, y, drop, tint, axis = 'z', stripe = 0xe9dcc0) {
    const n = Math.max(2, Math.round((axis === 'z' ? x1 - x0 : z1 - z0) / 0.6));
    for (let i = 0; i < n; i++) {
      const t = hex(i % 2 ? stripe : tint);
      if (axis === 'z') {
        const a = x0 + (x1 - x0) * i / n, w = (x1 - x0) / n;
        this.mesh.quad('fabric', [a, y - drop, z1], [w, 0, 0], [0, drop, z0 - z1], t); this.mesh.quad('fabric', [a, y, z0], [w, 0, 0], [0, -drop, z1 - z0], t);
        this.mesh.quad('fabric', [a, y - drop - 0.25, z1], [w, 0, 0], [0, 0.25, 0], t); this.mesh.quad('fabric', [a + w, y - drop - 0.25, z1], [-w, 0, 0], [0, 0.25, 0], t);
      } else {
        const a = z0 + (z1 - z0) * i / n, w = (z1 - z0) / n;
        this.mesh.quad('fabric', [x0, y, a + w], [x1 - x0, -drop, 0], [0, 0, -w], t); this.mesh.quad('fabric', [x0, y, a], [x1 - x0, -drop, 0], [0, 0, w], t);
        this.mesh.quad('fabric', [x1, y - drop - 0.25, a + w], [0, 0, -w], [0, 0.25, 0], t); this.mesh.quad('fabric', [x1, y - drop - 0.25, a], [0, 0, w], [0, 0.25, 0], t);
      }
    }
  }
  post(x, z, h, tint = 0x6b5236) { this.mesh.box('wood', x - 0.05, 0, z - 0.05, x + 0.05, h, z + 0.05, hex(tint), { seg: 3 }); }

  stall(x, z, w, d, tint, fruit = 0xd9822b) {
    this.box('wood', x - w / 2, 0, z - d / 2, x + w / 2, 0.95, z + d / 2, 0x8a6a44, { flags: LOW });
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.post(x + a * w / 2, z + b * (d / 2 + 0.3), 2.5);
    this.awning(x - w / 2 - 0.3, z - d / 2 - 0.6, x + w / 2 + 0.3, z + d / 2 + 0.6, 2.75, 0.35, tint);
    const n = Math.floor(w / 0.7);
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + (i + 0.5) * w / n, c = [fruit, 0x7f9c2f, 0xb8322a, 0xe0b84c][i % 4];
      this.mesh.box('wood', cx - 0.3, 0.95, z - 0.3, cx + 0.3, 1.08, z + 0.3, hex(0x6b5030), { seg: 3 });
      for (let k = 0; k < 9; k++) this.mesh.lathe('paint', cx - 0.18 + (k % 3) * 0.18, 1.1 + (k === 4 ? 0.05 : 0), z - 0.18 + Math.floor(k / 3) * 0.18, [[0, -0.09], [0.08, -0.05], [0.095, 0], [0.08, 0.05], [0, 0.09]], this.tone(c, 0.2), { sides: 6 });
    }
  }

  tank(x, z, r, h, tint) {
    this.solid(x, 0, z, r * 1.75, h, r * 1.75, 'metal');
    this.mesh.lathe('metal', x, 0, z, [[r, 0], [r, h - 0.3], [r * 0.92, h - 0.08], [r * 0.3, h + 0.2], [0, h + 0.2]], hex(tint), { sides: 24 });
    for (const y of [0.4, h * 0.5, h - 0.5]) this.mesh.lathe('metal', x, y, z, [[r, 0], [r + 0.05, 0.02], [r + 0.05, 0.12], [r, 0.14]], hex(tint).map((c) => c * 0.7), { sides: 24 });
  }

  rock(x, z, r, h, tint, mat = 'snow') {
    this.solid(x, 0, z, r * 1.5, h * 0.9, r * 1.5, mat === 'snow' ? 'snow' : 'concrete', h > 1.5 ? ALL : LOW);
    this.mesh.lathe(mat, x, -0.1, z, [[r * 1.1, 0], [r, h * 0.35], [r * 0.82, h * 0.7], [r * 0.45, h * 0.95], [0, h]], hex(tint), { sides: 10, jitter: 0.12 });
  }

  sign(x, y, z, w, h, face, text, o = {}) { this.signs.push({ x, y, z, w, h, face, text, ...o }); }

  bounds(mat, tint, h, th = 0.6) {
    const { hw, hd } = this.world;
    this.box(mat, -hw - th, 0, -hd - th, hw + th, h, -hd, tint); this.box(mat, -hw - th, 0, hd, hw + th, h, hd + th, tint);
    this.box(mat, -hw - th, 0, -hd, -hw, h, hd, tint); this.box(mat, hw, 0, -hd, hw + th, h, hd, tint);
    // Invisible ceiling of the play space so nobody can leave over a wall.
    for (const [a, b, c, d] of [[-hw - 1, -hd - 1, hw + 1, -hd], [-hw - 1, hd, hw + 1, hd + 1], [-hw - 1, -hd, -hw, hd], [hw, -hd, hw + 1, hd]]) this.world.add(a, h, b, c, 14, d, 'none', SOLID);
  }
}

// ---------------------------------------------------------------- Dry Dock
function dryDock() {
  const k = new Kit(23, 29, 7);
  k.ground('asphalt', 0x7d8287); k.bounds('concrete', 0x8d928f, 4.2);
  const RED = 0xa8402c, BLU = 0x2c5f86, GRN = 0x3f7a5c, YEL = 0xc99a35, GRY = 0x8b9196;
  // Central warehouse, 18 x 14, with an L-shaped gantry.
  const W = 0x9a5b45;
  k.patch('concrete', -9, -7, 9, 7, 0x9a9c98, 0.02);
  k.wall('brick', 'x', -7, -9, 9, 0, 5.6, W, [{ at: 4.5, w: 2.6, top: 2.7 }, { at: 13.6, w: 3.2, sill: 1.1, top: 2.6 }, { at: 9, w: 5, sill: 3.9, top: 5 }], 0.35, 0x3e4a50);
  k.wall('brick', 'x', 7, -9, 9, 0, 5.6, W, [{ at: 13.5, w: 2.6, top: 2.7 }, { at: 4.4, w: 3.2, sill: 1.1, top: 2.6 }, { at: 9, w: 5, sill: 3.9, top: 5 }], 0.35, 0x3e4a50);
  k.wall('brick', 'z', -9, -7, 7, 0, 5.6, W, [{ at: 7, w: 2.4, top: 2.6 }, { at: 3, w: 2, sill: 3.9, top: 5 }, { at: 11, w: 2, sill: 3.9, top: 5 }], 0.35, 0x3e4a50);
  k.wall('brick', 'z', 9, -7, 7, 0, 5.6, W, [{ at: 7, w: 4, top: 3.2 }, { at: 2.6, w: 1.8, sill: 1.1, top: 2.4 }, { at: 11.4, w: 1.8, sill: 1.1, top: 2.4 }], 0.35, 0x3e4a50);
  k.slab('corrugated', -9.6, -7.6, 9.6, 7.6, 5.85, 0.25, 0x5b666c, [[-4, -4, 4, -1.4], [-4, 1.4, 4, 4]]);
  for (const x of [-4.2, 4.2]) { k.cbox('metal', x, 0, -3.4, 0.3, 5.6, 0.3, 0x49545a); k.cbox('metal', x, 0, 3.4, 0.3, 5.6, 0.3, 0x49545a); k.mesh.box('metal', x - 0.1, 5.2, -7, x + 0.1, 5.6, 7, hex(0x49545a)); }
  k.slab('metal', -8.8, -6.8, -5.4, 6.8, 2.9, 0.14, 0x5d676c, [[-8.8, 2.6, -7.4, 6.6]]);
  k.stairs('metal', -8.1, 6.55, 'n', 0, 2.9, 1.3, 0x5d676c, 0.36);
  k.rail('z', -5.45, -6.8, 6.8, 2.9, 0xc99a35); k.rail('z', -7.4, 2.7, 6.6, 2.9, 0xc99a35);
  k.crate(-6.3, -5.6, 1.1, 2.9); k.crate(6.6, -5.4, 1.4); k.crate(5.3, -5.7, 1.0); k.crate(6.5, -5.4, 0.9, 1.4);
  k.cbox('wood', 1.6, 0, 3.6, 3.2, 1.05, 0.9, 0x7c6142, { flags: LOW }); k.crate(-1.6, -3.6, 1.2); k.crate(-0.3, -3.8, 1.0);
  k.barrel(7.9, 5.9, 0xa8402c); k.barrel(7.3, 6.2, 0x2f6f8f); k.barrel(-3.6, 5.9, 0xc99a35);
  // forklift
  k.solid(6, 0, 3.4, 1.3, 1.4, 2.2, 'metal', LOW); k.mesh.box('carpaint', 5.4, 0.3, 2.6, 6.6, 1.0, 4.4, hex(0xd9a021)); k.mesh.box('metal', 5.45, 1, 2.8, 5.53, 2.2, 2.88, hex(0x222222)); k.mesh.box('metal', 6.47, 1, 2.8, 6.55, 2.2, 2.88, hex(0x222222)); k.mesh.box('metal', 5.4, 2.15, 2.7, 6.6, 2.25, 4, hex(0x222222)); k.mesh.box('metal', 5.6, 0, 2.3, 5.7, 2.4, 2.4, hex(0x333333)); k.mesh.box('metal', 6.3, 0, 2.3, 6.4, 2.4, 2.4, hex(0x333333));
  for (const x of [5.5, 6.5]) for (const z of [2.9, 4.1]) k.wheel(x, 0.28, z, 0.28, 0.2, 'x');
  for (const z of [-3.5, 3.5]) { k.lamp(0, 4.9, z, 0xffd9a0, 1.5, 11, [1.6, 0.08, 0.3]); } k.lamp(-7, 5, 0, 0xffd9a0, 0.9, 8, [0.3, 0.08, 1.2]);
  // West container lanes
  k.container(-19.6, -17, 'z', BLU); k.container(-19.6, -17, 'z', RED, 2.6); k.container(-15.4, -14.6, 'z', RED, 0, true);
  k.container(-19.8, -8.6, 'z', GRN); k.container(-13.4, -5.5, 'z', YEL); k.container(-18.2, -1, 'x', GRY, 0, true); k.container(-18.2, -1, 'x', BLU, 2.6);
  k.container(-13.4, 5.2, 'z', BLU); k.container(-19.8, 7.8, 'z', RED); k.container(-19.8, 7.8, 'z', GRY, 2.6); k.container(-15, 14.6, 'z', GRN, 0, true); k.container(-19.6, 17, 'z', YEL);
  k.crate(-16.4, 4.6, 1.2); k.crate(-17.2, -11.2, 1.1); k.barrel(-16.6, 9.7); k.barrel(-17.3, 9.9, 0xa8402c);
  // East quay: crane legs, truck, barriers
  for (const z of [-11, 11]) { k.cbox('metal', 19.5, 0, z, 1.1, 9, 1.1, 0xd08a2a); k.cbox('metal', 13.5, 0, z, 1.1, 9, 1.1, 0xd08a2a); k.mesh.box('metal', 13, 8.6, z - 0.5, 20, 9.4, z + 0.5, hex(0xd08a2a)); }
  k.mesh.box('metal', 16, 9.4, -16, 17, 10.4, 16, hex(0xd08a2a)); k.mesh.box('metal', 15.2, 8.9, -3, 17.8, 10.8, 1, hex(0x7f8a90));
  k.truck(15.6, 0.6, 'z', 0x355c7d); k.barrier(12, -9.4, 'x'); k.barrier(19.4, -5.2, 'x'); k.barrier(12.4, 8.4, 'x'); k.barrier(20.4, 5.8, 'x');
  k.crate(20.8, 0.4, 1.3); k.crate(20.9, 1.6, 1.0); k.car(16.6, -16.2, 'z', 0xc8c4b8); k.car(16.4, 17.4, 'x', 0x7d2f2a, true);
  k.container(20.4, -20.6, 'x', GRY); k.container(19.4, 23.8, 'x', BLU);
  // North and south yards
  k.container(-4, -17.4, 'x', RED); k.container(5, -14.4, 'x', BLU, 0, true); k.container(4, 17.4, 'x', GRN); k.container(-5, 14.4, 'x', YEL, 0, true);
  k.sandbags(1, -11.4, 'x', 5); k.sandbags(-1, 11.4, 'x', 5); k.crate(9.6, -18.6, 1.4); k.crate(-9.6, 18.6, 1.4); k.crate(10.8, -17.9, 1); k.crate(-10.8, 17.9, 1);
  k.barrier(-9, -22, 'z'); k.barrier(9, 22, 'z'); k.barrier(-3, -22.6, 'x'); k.barrier(3, 22.6, 'x'); k.barrel(12.2, -13.4); k.barrel(-9.2, 12.4, 0xc99a35);
  k.pole(-11, -20, 6.5, 0xffb562, 2.4, 1); k.pole(11, 20, 6.5, 0xffb562, 2.4, -1); k.pole(11.4, -4, 6.5, 0xffb562, 2.2, 1); k.pole(-10.8, 9.6, 6, 0xffb562, 2.2, -1); k.pole(-22, -5, 6, 0xffb562, 1.8, 1);
  k.sign(0, 4.4, 7.2, 5.2, 0.9, 's', 'SHED 4', { bg: '#1d2b33', fg: '#f3c33c' }); k.sign(0, 4.4, -7.2, 5.2, 0.9, 'n', 'SHED 4', { bg: '#1d2b33', fg: '#f3c33c' });
  k.sign(-22.97, 2.4, 3, 6, 1.6, 'e', 'NORTH QUAY  2', { fg: '#e9e5d6' }); k.sign(6, 2.4, -28.97, 8, 1.6, 's', 'KEEP CLEAR', { fg: '#e4b23a' }); k.sign(-6, 2.4, 28.97, 8, 1.6, 'n', 'DRY DOCK 9', { fg: '#e9e5d6' });
  return finish(k, {
    id: 'drydock', name: 'Dry Dock', blurb: 'Tight container lanes around a brick shed. Wet, dark and close.', wet: true,
    sun: { dir: [0.62, 0.46, 0.3], color: 0xff9a5c, power: 2.5 }, sky: { sunny: 0xffa35e, away: 0x6d6f9e, mid: 0x4a5690, top: 0x1a2350, cloud: 0.8, tint: 0xff7d5a }, ambient: { sky: 0x8f97dc, power: 0.72, ground: 0x5a5478 },
    fog: { density: 0.013 }, weather: 'rain', backdrop: 'port', exposure: 1.12,
    spawns: { a: [0, 26], b: [0, -26] }, flags: [[2, 20.2], [0, 0], [-2, -20.2]], outline: 0x2a3a45,
  });
}

// ---------------------------------------------------------------- Qasr Market
function market() {
  const k = new Kit(25, 30, 19);
  k.ground('sand', 0xcdb088); k.bounds('plaster', 0xcaa678, 5);
  const P1 = 0xdcc09a, P2 = 0xc99f74, P3 = 0xe5d3b3, P4 = 0xb98a63, T = 0x3f7f86;
  k.patch('tile', -7, -9, 7, 9, 0xcdb99a, 0.02, 0.35);
  // Fountain
  k.solid(0, 0, 0, 3.6, 0.7, 3.6, 'concrete', LOW); k.solid(0, 0.7, 0, 0.8, 1.6, 0.8, 'concrete', LOW);
  k.mesh.lathe('concrete', 0, 0, 0, [[2, 0], [2.05, 0.6], [2.05, 0.7], [1.8, 0.7], [1.75, 0.45], [0, 0.45]], hex(0xd6c4a2), { sides: 8 });
  k.mesh.lathe('concrete', 0, 0.4, 0, [[0.35, 0], [0.28, 0.9], [0.9, 1.15], [0.95, 1.25], [0.3, 1.2], [0.2, 1.8], [0, 1.95]], hex(0xd6c4a2), { sides: 12 });
  k.mesh.lathe('water', 0, 0.46, 0, [[1.8, 0], [0, 0.01]], hex(0x3a8b93), { sides: 16 });
  // West hotel: two floors, balcony over the square
  const HX0 = -21, HX1 = -10, HZ0 = -8, HZ1 = 8;
  const fl = (y, east, west, ns) => {
    k.wall('plaster', 'z', HX1, HZ0, HZ1, y, 3.2, P1, east, 0.35, T); k.wall('plaster', 'z', HX0, HZ0, HZ1, y, 3.2, P1, west, 0.35, T);
    k.wall('plaster', 'x', HZ0, HX0, HX1, y, 3.2, P1, ns, 0.35, T); k.wall('plaster', 'x', HZ1, HX0, HX1, y, 3.2, P1, ns, 0.35, T);
  };
  k.patch('tile', HX0, HZ0, HX1, HZ1, 0xb8a58c, 0.02, 0.5);
  fl(0, [{ at: 4, w: 1.6 }, { at: 8, w: 2, sill: 1, top: 2.3 }, { at: 12, w: 1.6 }], [], [{ at: 8.4, w: 1.6 }, { at: 3.6, w: 1.4, sill: 1.1, top: 2.3 }]);
  fl(3.2, [{ at: 3.4, w: 1.4, sill: 0.9, top: 2.3 }, { at: 8, w: 2, top: 2.4 }, { at: 12.6, w: 1.4, sill: 0.9, top: 2.3 }], [], [{ at: 7.5, w: 1.4, sill: 0.95, top: 2.3 }]);
  k.slab('wood', HX0, HZ0, HX1, HZ1, 3.2, 0.2, 0x8c6d4a, [[HX0 + 0.2, -1.8, HX0 + 1.8, 2.6]]);
  k.stairs('concrete', HX0 + 1, 2.5, 'n', 0, 3.2, 1.5, 0xb8a58c, 0.36); k.rail('z', HX0 + 1.85, -1.4, 2.6, 3.2); k.rail('x', 2.65, HX0 + 0.2, HX0 + 1.8, 3.2);
  k.slab('plaster', HX0 - 0.2, HZ0 - 0.2, HX1 + 0.2, HZ1 + 0.2, 6.6, 0.2, P2); for (const z of [HZ0, HZ1]) k.box('plaster', HX0 - 0.2, 6.6, z - 0.2, HX1 + 0.2, 7.2, z + 0.2, P1); k.box('plaster', HX1 - 0.2, 6.6, HZ0, HX1 + 0.2, 7.2, HZ1, P1);
  k.slab('wood', HX1 + 0.17, -3, HX1 + 1.9, 3, 3.2, 0.18, 0x7a5b3c); k.rail('z', HX1 + 1.85, -3, 3, 3.2, 0x6b5236); k.rail('x', -2.95, HX1 + 0.2, HX1 + 1.9, 3.2, 0x6b5236); k.rail('x', 2.95, HX1 + 0.2, HX1 + 1.9, 3.2, 0x6b5236);
  k.cbox('wood', -15.5, 0, 0, 0.9, 1.05, 4, 0x6f4e31, { flags: LOW }); k.wall('plaster', 'x', 3.4, -18, HX1, 0, 3, P3, [{ at: 4, w: 1.6 }], 0.2); k.wall('plaster', 'x', -3.4, -18, HX1, 3.2, 3.2, P3, [{ at: 4.5, w: 1.6 }], 0.2);
  k.cbox('fabric', -12, 0, -6.6, 2.2, 0.75, 1, 0x9c4a3c, { flags: LOW }); k.cbox('wood', -14, 3.2, 6.6, 2.4, 0.8, 1, 0x6f4e31, { flags: LOW }); k.crate(-19.5, -6.4, 1.1); k.crate(-12, 4.6, 1);
  for (const [x, y, z] of [[-14, 2.8, -4], [-14, 2.8, 5.6], [-15, 6, 0], [-14, 6, -5.8]]) k.lamp(x, y, z, 0xffc978, 1.1, 8, [0.25, 0.25, 0.25]);
  // East shops with an alley between them
  const shop = (x0, z0, x1, z1, c, door, tint2) => {
    k.wall('plaster', 'z', x0, z0, z1, 0, 3.4, c, door.w || [], 0.35, tint2); k.wall('plaster', 'z', x1, z0, z1, 0, 3.4, c, door.e || [], 0.35, tint2);
    k.wall('plaster', 'x', z0, x0, x1, 0, 3.4, c, door.n || [], 0.35, tint2); k.wall('plaster', 'x', z1, x0, x1, 0, 3.4, c, door.s || [], 0.35, tint2);
    k.slab('plaster', x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, 3.6, 0.22, P2); k.box('plaster', x0 - 0.2, 3.6, z0 - 0.2, x0 + 0.15, 4.2, z1 + 0.2, c); k.box('plaster', x0, 3.6, z1 - 0.15, x1 + 0.2, 4.2, z1 + 0.2, c); k.box('plaster', x0, 3.6, z0 - 0.2, x1 + 0.2, 4.2, z0 + 0.15, c);
    k.patch('tile', x0, z0, x1, z1, 0xa89880, 0.02, 0.5); k.lamp((x0 + x1) / 2, 3.1, (z0 + z1) / 2, 0xffc978, 1.3, 8, [0.25, 0.25, 0.25]);
  };
  shop(10.5, -11.5, 18.5, -2, P3, { w: [{ at: 2.6, w: 1.5 }, { at: 6.6, w: 2.4, sill: 1, top: 2.4 }], s: [{ at: 5.5, w: 1.5 }], n: [{ at: 4, w: 1.5 }], e: [{ at: 6, w: 1.4, sill: 1, top: 2.3 }] }, 0xa8492f);
  shop(10.5, 2, 18.5, 11.5, P2, { w: [{ at: 7, w: 1.5 }, { at: 3, w: 2.4, sill: 1, top: 2.4 }], n: [{ at: 2.8, w: 1.5 }], s: [{ at: 4, w: 1.5 }], e: [{ at: 3.6, w: 1.4, sill: 1, top: 2.3 }] }, 0x2f6d8a);
  k.cbox('wood', 14.5, 0, -7.4, 3, 1, 0.8, 0x6f4e31, { flags: LOW }); k.cbox('wood', 14.8, 0, 7.4, 3, 1, 0.8, 0x6f4e31, { flags: LOW }); k.crate(17.4, -10.4, 1.2); k.crate(11.7, 10.4, 1.1); k.cbox('wood', 18, 0, 6, 0.5, 2.1, 2.6, 0x5c4228);
  k.awning(8.4, -11, 10.4, -6.6, 2.9, 0.5, 0xa8492f, 'x'); k.awning(8.4, 3.2, 10.4, 7, 2.9, 0.5, 0x2f6d8a, 'x');
  // awnings are single sheets hung from the wall side; mirror so they slope to the square
  // North arch wall, south courtyard
  for (const s of [-1, 1]) {
    k.wall('plaster', 'x', s * 15.5, -25, -8.5, 0, 3.6, P4, [{ at: 9, w: 2.4, top: 2.8 }], 0.5); k.wall('plaster', 'x', s * 15.5, 6, 25, 0, 3.6, P4, [{ at: 12.5, w: 2.4, top: 2.8 }], 0.5);
    k.cbox('plaster', -8.5, 0, s * 15.5, 0.9, 5, 0.9, P1); k.cbox('plaster', 6, 0, s * 15.5, 0.9, 5, 0.9, P1); k.box('plaster', -8.9, 4.1, s * 15.5 - 0.4, 6.4, 5, s * 15.5 + 0.4, P1);
  }
  k.stall(-4.6, -11.6, 3, 1.1, 0xa8492f); k.stall(3.8, -12, 3, 1.1, T); k.stall(4.4, 11.8, 3, 1.1, 0xc58a2c, 0xb8322a); k.stall(-4, 12.2, 3, 1.1, 0x8a3b52);
  k.car(-13, -12, 'x', 0x5a7f8c); k.car(13.6, 14, 'x', 0xb8a57c); k.car(1, -21, 'x', 0x33302c, true); k.truck(-16, 21.4, 'x', 0xa88b57, 0x8b7a52); k.car(6, 21.5, 'z', 0x8f3a2c);
  k.sandbags(-6.6, 4.4, 'z', 5); k.sandbags(6.6, -3.6, 'z', 5); k.crate(-7.2, -5.6, 1.2); k.crate(7.4, 1.4, 1.1); k.barrel(9.6, -1.2, 0x4a6b3a); k.barrel(9.7, 1.1, 0xa8492f);
  k.crate(21.6, 0.4, 1.3); k.crate(21.4, 1.8, 1); k.crate(22.8, -13, 1.4); k.sandbags(21.6, -7, 'x', 4); k.sandbags(21.6, 7.6, 'x', 4);
  k.crate(-22.8, -11.8, 1.4); k.crate(-22.8, 12, 1.3); k.sandbags(-15, 11.6, 'z', 4); k.barrel(-20, 13.6, 0x2f6f8f);
  k.crate(12, -20, 1.4); k.crate(13.2, -19.6, 1); k.crate(-12, -21, 1.4); k.barrier(18, -22, 'z', 0xc9b58e); k.barrier(16, 22, 'z', 0xc9b58e); k.sandbags(-4, 20.4, 'x', 5); k.sandbags(-6, -19, 'x', 4);
  k.palm(-8.2, 9.6, 6); k.palm(8, -13.4, 5.5); k.palm(7.8, 13.6, 6.4); k.palm(-8.4, -10.6, 5.2); k.palm(20, 20, 6); k.palm(-21, -20, 6.4); k.palm(22, -25, 5.6); k.palm(-6, 25.6, 6);
  k.sign(-9.8, 5.9, 0, 5, 0.8, 'e', 'HOTEL QASR', { bg: '#2d6b72', fg: '#f6e6c3' }); k.sign(10.27, 3.9, -6.8, 3.6, 0.7, 'w', 'SPICES', { bg: '#8c3a24', fg: '#f6e6c3' }); k.sign(10.27, 3.9, 6.8, 3.6, 0.7, 'w', 'TEXTILES', { bg: '#24586f', fg: '#f6e6c3' });
  // strings of pennants across the square
  for (const z of [-5, 5]) for (let i = 0; i < 22; i++) { const x = -9.6 + i * 0.92, y = 4.4 - Math.sin(i / 21 * Math.PI) * 0.9; k.mesh.box('fabric', x, y - 0.32, z - 0.01, x + 0.34, y, z + 0.01, hex([0xa8492f, 0xe9dcc0, T, 0xd9a53a][i % 4]), { seg: 3 }); }
  return finish(k, {
    id: 'market', name: 'Qasr Market', blurb: 'A sunlit square with a hotel balcony watching over it.',
    sun: { dir: [0.62, 0.62, 0.36], color: 0xffd08a, power: 2.6 }, sky: { sunny: 0xffe0a0, away: 0xf2b98f, mid: 0x5fb3c4, top: 0x1f6fa8, cloud: 0.45, tint: 0xfff0d8 }, ambient: { sky: 0xa79fe0, power: 0.74, ground: 0xc98f6a },
    fog: { density: 0.0068 }, weather: 'dust', backdrop: 'town', exposure: 0.92,
    spawns: { a: [0, 27], b: [0, -27] }, flags: [[-1, 17.8], [0, 3.6], [1, -17.8]], outline: 0x5a4a34,
  });
}

// ---------------------------------------------------------------- Station Zero
function station() {
  const k = new Kit(26, 29, 41);
  k.ground('snow', 0xe6edf4); k.bounds('snow', 0xdfe8f0, 3.4, 1.6);
  const PAN = 0xb9c4c9, ORG = 0xc4562b, DK = 0x3c4850, LAB = 0xd6dcdc;
  // Central lab: 20 x 16 cross corridors, four rooms, upper lookout
  const X0 = -10, X1 = 10, Z0 = -8, Z1 = 8;
  k.patch('tile', X0, Z0, X1, Z1, 0x9aa5a8, 0.02, 0.6);
  k.wall('panel', 'x', Z0, X0, X1, 0, 3.2, PAN, [{ at: 10, w: 2.4, top: 2.6 }, { at: 4, w: 2.4, sill: 1.05, top: 2.3 }, { at: 16.5, w: 2.4, sill: 1.05, top: 2.3 }], 0.35, ORG);
  k.wall('panel', 'x', Z1, X0, X1, 0, 3.2, PAN, [{ at: 10, w: 2.4, top: 2.6 }, { at: 4, w: 2.4, sill: 1.05, top: 2.3 }, { at: 16.5, w: 2.4, sill: 1.05, top: 2.3 }], 0.35, ORG);
  k.wall('panel', 'z', X0, Z0, Z1, 0, 3.2, PAN, [{ at: 8, w: 2.2, top: 2.6 }, { at: 3, w: 2, sill: 1.05, top: 2.3 }], 0.35, ORG);
  k.wall('panel', 'z', X1, Z0, Z1, 0, 3.2, PAN, [{ at: 8, w: 2.2, top: 2.6 }, { at: 13, w: 2, sill: 1.05, top: 2.3 }], 0.35, ORG);
  k.wall('panel', 'x', -2, X0, -2.4, 0, 3, LAB, [{ at: 4, w: 1.6 }], 0.2, DK); k.wall('panel', 'x', -2, 2.4, X1, 0, 3, LAB, [{ at: 3.6, w: 2.6, sill: 1.05, top: 2.3 }], 0.2, DK);
  k.wall('panel', 'x', 2, X0, -2.4, 0, 3, LAB, [{ at: 3.6, w: 2.6, sill: 1.05, top: 2.3 }], 0.2, DK); k.wall('panel', 'x', 2, 2.4, X1, 0, 3, LAB, [{ at: 3.8, w: 1.6 }], 0.2, DK);
  k.wall('panel', 'z', -2.4, Z0, -2, 0, 3, LAB, [{ at: 3, w: 1.6 }], 0.2, DK); k.wall('panel', 'z', 2.4, Z0, -2, 0, 3, LAB, [{ at: 3, w: 1.6 }], 0.2, DK);
  k.wall('panel', 'z', -2.4, 2, Z1, 0, 3, LAB, [{ at: 3, w: 1.6 }], 0.2, DK); k.wall('panel', 'z', 2.4, 2, Z1, 0, 3, LAB, [{ at: 3, w: 1.6 }], 0.2, DK);
  // roof with a stair up to the lookout over the east rooms
  k.slab('metal', X0 - 0.2, Z0 - 0.2, X1 + 0.2, Z1 + 0.2, 3.2, 0.2, 0x8b979c, [[4.3, 6.1, 8.7, 7.7]]);
  k.stairs('metal', 4.4, 6.9, 'e', 0, 3.2, 1.4, 0x5d676c, 0.36); k.rail('x', 6.05, 4.3, 8.4, 3.2, ORG); k.rail('z', 4.25, 6.05, 7.8, 3.2, ORG);
  k.wall('panel', 'x', -4.4, 2, X1, 3.2, 2.7, PAN, [{ at: 4, w: 4, sill: 1, top: 2.1 }], 0.25, ORG); k.wall('panel', 'z', 2, -4.4, 8, 3.2, 2.7, PAN, [{ at: 3, w: 1.6 }, { at: 9, w: 2.6, sill: 1, top: 2.1 }], 0.25, ORG);
  k.wall('panel', 'z', X1, -4.4, 8, 3.2, 2.7, PAN, [{ at: 6, w: 6, sill: 1, top: 2.1 }], 0.25, ORG); k.wall('panel', 'x', 8, 2, X1, 3.2, 2.7, PAN, [{ at: 4, w: 3, sill: 1, top: 2.1 }], 0.25, ORG);
  k.slab('metal', 1.7, -4.7, X1 + 0.3, 8.3, 6.1, 0.2, 0x8b979c); k.box('snow', 1.6, 6.1, -4.8, X1 + 0.4, 6.32, 8.4, 0xeaf1f7, { flags: SOLID });
  k.box('panel', X0 - 0.2, 3.2, Z0 - 0.2, X1 + 0.2, 4.15, Z0 + 0.05, PAN, { flags: LOW }); k.box('panel', X0 - 0.2, 3.2, Z0, X0 + 0.05, 4.15, Z1 + 0.2, PAN, { flags: LOW }); k.box('panel', X0, 3.2, Z1 - 0.05, 2, 4.15, Z1 + 0.2, PAN, { flags: LOW }); k.box('panel', X1 - 0.05, 3.2, Z0, X1 + 0.2, 4.15, -4.4, PAN, { flags: LOW });
  k.cbox('metal', -5.6, 3.2, 0.5, 2.4, 1.3, 1.8, 0x7e8a90); k.cbox('metal', -7, 3.2, -5, 1.4, 1, 1.4, 0x7e8a90, { flags: LOW });
  // Radar dome on the roof
  k.solid(-4.4, 3.2, 5, 3, 3.4, 3, 'metal'); k.mesh.lathe('paint', -4.4, 3.2, 5, [[1.5, 0], [1.5, 0.6], [2, 0.7], [2.15, 1.7], [1.9, 2.7], [1.3, 3.5], [0.5, 3.95], [0, 4]], hex(0xdfe6ea), { sides: 20 });
  // room contents
  const desk = (x, z, w, d) => { k.cbox('paint', x, 0, z, w, 0.95, d, 0x7b878c, { flags: LOW }); k.glows.push({ x, y: 1.2, z, w: w > d ? 0.7 : 0.06, h: 0.42, d: w > d ? 0.06 : 0.7, color: 0x54c7e0 }); k.lamps.push({ x, y: 1.4, z, c: hex(0x54c7e0).map((v) => v * 0.35), r: 3 }); };
  desk(-6, -5.6, 2.4, 0.9); desk(6.4, -5.8, 2.4, 0.9); desk(-8.6, 5, 0.9, 2.4); desk(6.2, 3.9, 2.4, 0.8); k.cbox('metal', -8.9, 0, -6.6, 1, 2.1, 1.6, DK); k.cbox('metal', 9, 0, -3.4, 0.9, 2.1, 1.6, DK); k.crate(-4, 6.6, 1); k.crate(0, 0.4, 1.05, 0, 0x5d7280);
  for (const [x, z] of [[0, -5], [0, 5], [-6, 0], [6, 0], [-6, -5], [6, -5], [-6, 5], [6, 5]]) k.lamp(x, 2.92, z, x === 0 || z === 0 ? 0xffd2a0 : 0xe4f1ff, 1.0, 7, [1.2, 0.06, 0.25]);
  k.lamp(6, 5.8, 2, 0xffd2a0, 1, 7, [1.2, 0.06, 0.25]);
  // North fuel depot
  k.tank(-12, -17, 2, 4.4, 0xc4562b); k.tank(-17.4, -17, 2, 4.4, 0xd6dcdc); k.tank(-14.7, -21.6, 2, 4.4, 0xd6dcdc); k.container(3, -14.6, 'x', 0xc4562b, 0, true); k.container(10.6, -17.4, 'z', 0x2c5f86); k.barrier(-4, -15.4, 'x', 0xc3ccd2);
  k.sandbags(-0.5, -19.4, 'x', 5, 3, 0xaab4bb); k.crate(5, -20, 1.4, 0, 0x5d7280); k.crate(6.3, -20.4, 1, 0, 0x5d7280); k.rock(-7, -21.5, 1.6, 1.5, 0xe6edf4); k.rock(16.6, -22, 2.3, 2.6, 0xe0e8f0);
  // South helipad and vehicles
  k.patch('concrete', -5, 15, 6, 26, 0x7f898e, 0.02); k.sign(0.5, 0.05, 20.5, 6, 6, 'up', 'H', { fg: '#e4b23a', ring: true });
  k.truck(-9.5, 17.6, 'z', ORG, 0xcfd6d8); k.container(12, 16.4, 'z', 0xd6dcdc); k.container(5, 14, 'x', 0x2c5f86); k.barrier(-3, 13, 'x', 0xc3ccd2); k.crate(8, 21, 1.4, 0, 0x5d7280); k.crate(8.8, 22.3, 1, 0, 0x5d7280); k.sandbags(1, 24.6, 'x', 5, 3, 0xaab4bb); k.rock(-16.6, 22, 2.3, 2.6, 0xe0e8f0); k.rock(16, 24, 1.6, 1.5, 0xe6edf4);
  // East garage
  k.wall('panel', 'z', 16, -7, 7, 0, 4, ORG, [{ at: 3.6, w: 3.4, top: 3 }, { at: 10.6, w: 3.4, top: 3 }], 0.3, DK); k.wall('panel', 'x', -7, 16, 26, 0, 4, ORG, [{ at: 5, w: 1.6 }], 0.3, DK); k.wall('panel', 'x', 7, 16, 26, 0, 4, ORG, [{ at: 5, w: 1.6 }], 0.3, DK);
  k.slab('metal', 15.7, -7.3, 26, 7.3, 4.2, 0.2, 0x8b979c); k.patch('concrete', 16, -7, 26, 7, 0x7f898e, 0.02); k.car(21.4, 0, 'x', 0xc9a02c); k.crate(24.8, -5.4, 1.4); k.crate(24.8, 5.4, 1.4); k.barrel(17, 0, 0xc4562b); k.barrel(17.1, 0.7, 0x2f6f8f); k.lamp(21, 3.8, -3, 0xe4f1ff, 1.3, 9, [1.4, 0.08, 0.3]); k.lamp(21, 3.8, 3, 0xe4f1ff, 1.3, 9, [1.4, 0.08, 0.3]);
  // West ice trench
  k.rock(-15, -6.4, 2, 2.4, 0xd6e4ee); k.rock(-20.6, -2, 2.4, 2.8, 0xd6e4ee); k.rock(-15.4, 4.6, 1.9, 2.2, 0xd6e4ee); k.rock(-21, 7.4, 1.8, 1.4, 0xe6edf4); k.rock(-20.4, -10.6, 1.8, 1.4, 0xe6edf4); k.sandbags(-17.6, 1.4, 'x', 4, 3, 0xaab4bb); k.crate(-13, 0.6, 1.2, 0, 0x5d7280); k.rock(-14, 11.4, 1.7, 1.5, 0xe6edf4);
  k.barrier(13, -10.4, 'x', 0xc3ccd2); k.barrier(13, 10.4, 'x', 0xc3ccd2); k.crate(13.2, -1, 1.2, 0, 0x5d7280); k.crate(13.4, 2.4, 1, 0, 0x5d7280); k.barrel(11, 5.9, 0xc4562b); k.barrel(-11, -5.9, 0xc4562b);
  // antenna mast
  k.solid(20.5, 0, 14.5, 1.2, 8, 1.2, 'metal', SOLID); for (const a of [-1, 1]) for (const b of [-1, 1]) k.mesh.box('metal', 20.5 + a * 0.5 - 0.05, 0, 14.5 + b * 0.5 - 0.05, 20.5 + a * 0.5 + 0.05, 16, 14.5 + b * 0.5 + 0.05, hex(0xb0452b), { seg: 2 });
  for (let y = 1; y < 16; y += 1.5) k.mesh.box('metal', 20, y, 14, 21, y + 0.06, 15, hex(y % 3 < 1.5 ? 0xe6e6e6 : 0xb0452b), { seg: 3 }); k.glows.push({ x: 20.5, y: 16.2, z: 14.5, w: 0.3, h: 0.3, d: 0.3, color: 0xff3020 });
  k.pole(-11.6, -11, 5.5, 0xbfe0ff, 2, 1); k.pole(12.4, 12.6, 5.5, 0xbfe0ff, 2, -1); k.pole(-22.4, 13, 5.5, 0xbfe0ff, 2, 1); k.pole(22, -13, 5.5, 0xbfe0ff, 2, -1);
  k.sign(-5.6, 2.75, 8.2, 3, 0.55, 's', 'LAB BLOCK', { fg: '#c4562b' }); k.sign(5.6, 2.75, -8.2, 3, 0.55, 'n', 'STATION ZERO', { fg: '#c4562b' }); k.sign(15.82, 3.5, 0, 3, 0.7, 'w', 'GARAGE', { fg: '#f0f3f4' });
  return finish(k, {
    id: 'station', name: 'Station Zero', blurb: 'A polar lab at blue hour. Warm corridors, cold open ground.',
    sun: { dir: [-0.6, 0.34, 0.5], color: 0xffa877, power: 1.9 }, sky: { sunny: 0xffb48c, away: 0x9d9fd8, mid: 0x5f74c4, top: 0x16235c, cloud: 0.5, tint: 0xff9fa0, aurora: true }, ambient: { sky: 0x8ea2f0, power: 0.8, ground: 0xb6bdf0 },
    fog: { density: 0.0105 }, weather: 'snow', backdrop: 'ice', exposure: 0.95,
    spawns: { a: [0, 26.4], b: [0, -26.4] }, flags: [[0.5, 20.5], [0, 2.4], [-1.5, -17.3]], outline: 0x3a4d63,
  });
}

function finish(k, meta) {
  return { ...meta, world: k.world, mesh: k.mesh, lamps: k.lamps, glows: k.glows, signs: k.signs, emitters: k.emitters };
}

const MAKERS = { drydock: dryDock, market, station };
export const MAP_LIST = [
  { id: 'drydock', name: 'Dry Dock' }, { id: 'market', name: 'Qasr Market' }, { id: 'station', name: 'Station Zero' },
];
const cache = {};
export function loadMap(id) {
  if (cache[id]) return cache[id];
  const m = MAKERS[id]();
  m.nav = new Nav(m.world, { x: m.spawns.a[0], z: m.spawns.a[1] });
  m.flags = m.flags.map(([x, z], i) => { const n = m.nav.near(x, 0, z); return { name: 'ABC'[i], x: n.x, y: n.y, z: n.z }; });
  return (cache[id] = m);
}
export { hex };

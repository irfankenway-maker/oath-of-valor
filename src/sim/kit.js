// The building kit every map is made with. Units are metres; x east, z south.
import { World, SOLID, SHOT, SIGHT } from './world.js';
import { Mesher } from './mesh.js';
import { outskirts } from './outskirts.js';

export const hex = (h) => { // sRGB hex to linear rgb
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return [f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)];
};
export const ALL = SOLID | SHOT | SIGHT;
export const LOW = SOLID | SHOT; // you can see over or through it

export class Kit {
  // hw and hd are half the size of the middle part, the one a map file draws. The open ground around it comes on top.
  constructor(hw, hd, seed = 1) {
    const [gx, gz] = hw < 30 ? [20, 24] : hw < 40 ? [26, 30] : [28, 34]; this.core = { hw, hd }; hw += gx; hd += gz; this.world = new World(hw, hd); this.mesh = new Mesher(); this.lamps = []; this.signs = []; this.seed = seed; this.glows = []; this.emitters = [];
    this.world.add(-hw - 12, -1, -hd - 12, hw + 12, 0, hd + 12, 'ground');
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  tone(c, v = 0.08) { const k = 1 + (this.rnd() - 0.5) * 2 * v; const t = typeof c === 'number' ? hex(c) : c; return t.map((x) => x * k); }

  ground(mat, tint, ext = 12) {
    const { hw, hd } = this.world;
    const w = 2 * (hw + ext) / 3, d = 2 * (hd + ext) / 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.mesh.quad(mat, [-hw - ext + i * w, 0, hd + ext - j * d], [w, 0, 0], [0, 0, -d], hex(tint), { seg: 1.6, uv: 0.25 });
  }
  patch(mat, x0, z0, x1, z1, tint, y = 0.015, uv = 0.25) { this.mesh.quad(mat, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], hex(tint), { seg: 1.2, uv }); }

  // Solid box from corner coordinates.
  box(mat, x0, y0, z0, x1, y1, z1, tint, o = {}) {
    const f = o.flags ?? ALL;
    if (f) { const b = this.world.add(x0, y0, z0, x1, y1, z1, o.sound || mat, f); if (o.seg) b.seg = o.seg; }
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
    const { hw, hd } = this.world; this.edge = [mat, tint, h, th];
    this.box(mat, -hw - th, 0, -hd - th, hw + th, h, -hd, tint); this.box(mat, -hw - th, 0, hd, hw + th, h, hd + th, tint);
    this.box(mat, -hw - th, 0, -hd, -hw, h, hd, tint); this.box(mat, hw, 0, -hd, hw + th, h, hd, tint);
    // Invisible ceiling of the play space so nobody can leave over a wall.
    for (const [a, b, c, d] of [[-hw - 1, -hd - 1, hw + 1, -hd], [-hw - 1, hd, hw + 1, hd + 1], [-hw - 1, -hd, -hw, hd], [hw, -hd, hw + 1, hd]]) this.world.add(a, h, b, c, 14, d, 'none', SOLID);
  }
}

// Trees, and other things that would look wrong with a piece missing, never break.
export const keep = (C, names) => { for (const n of names) { const f = C.prototype[n]; C.prototype[n] = function (...a) { const i = this.world.boxes.length, r = f.apply(this, a); for (const b of this.world.boxes.slice(i)) b.keep = true; return r; }; } };
keep(Kit, ['palm', 'pole', 'car', 'truck', 'tank', 'rock', 'stairs']);

export function finish(k, meta) {
  if (k.unused?.().length) throw new Error(`${meta.id}: nothing to leave out at ${k.unused()}`);
  return { ...outskirts(k, meta), core: k.core, world: k.world, mesh: k.mesh, lamps: k.lamps, glows: k.glows, signs: k.signs, emitters: k.emitters };
}

// Collects static geometry per material as plain arrays, so the light bake can run in Node.
export class Mesher {
  constructor() { this.groups = {}; }
  g(mat) { return (this.groups[mat] ||= { p: [], n: [], u: [], c: [], i: [], q: [] }); }

  // Tessellated quad: origin o, edges a and b, normal = a x b.
  quad(mat, o, a, b, tint, { seg = 1.1, uv = 0.5, u0 = null } = {}) {
    const g = this.g(mat);
    const la = Math.hypot(...a), lb = Math.hypot(...b);
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const nl = Math.hypot(...n) || 1; n = n.map((v) => v / nl);
    const sa = Math.max(1, Math.min(60, Math.round(la / seg))), sb = Math.max(1, Math.min(60, Math.round(lb / seg)));
    const base = g.p.length / 3;
    const ax = Math.abs(n[1]) > 0.7 ? 1 : Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2;
    const cx = o[0] + (a[0] + b[0]) / 2, cy = o[1] + (a[1] + b[1]) / 2, cz = o[2] + (a[2] + b[2]) / 2;
    for (let j = 0; j <= sb; j++) for (let i = 0; i <= sa; i++) {
      const s = i / sa, t = j / sb;
      const p = [o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t];
      g.p.push(...p); g.n.push(...n); g.c.push(tint[0], tint[1], tint[2]);
      // Bake samples start slightly inside the face so seams do not go black.
      const m = Math.min(0.12, la / sa / 3, lb / sb / 3), d = Math.hypot(cx - p[0], cy - p[1], cz - p[2]) || 1;
      g.q.push(p[0] + (cx - p[0]) / d * m, p[1] + (cy - p[1]) / d * m, p[2] + (cz - p[2]) / d * m);
      if (u0) g.u.push(u0[0] + (u0[2] - u0[0]) * s, u0[1] + (u0[3] - u0[1]) * t);
      else g.u.push(...(ax === 1 ? [p[0] * uv, p[2] * uv] : ax === 0 ? [p[2] * uv, p[1] * uv] : [p[0] * uv, p[1] * uv]));
    }
    const w = sa + 1;
    for (let j = 0; j < sb; j++) for (let i = 0; i < sa; i++) {
      const k = base + j * w + i;
      g.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
    }
  }

  // Flat triangle, for gable ends. The normal points along out.
  tri(mat, a, b, c, out, tint, uv = 0.5) {
    const g = this.g(mat), k = g.p.length / 3, m = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3);
    for (const p of [a, b, c]) { g.p.push(...p); g.n.push(...out); g.c.push(...tint); g.q.push(...p.map((v, q) => v + (m[q] - v) * 0.1)); g.u.push(...(Math.abs(out[0]) > 0.5 ? [p[2] * uv, p[1] * uv] : [p[0] * uv, p[1] * uv])); }
    g.i.push(k, k + 1, k + 2);
  }

  box(mat, x0, y0, z0, x1, y1, z1, tint, o = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    this.quad(mat, [x0, y0, z1], [w, 0, 0], [0, h, 0], tint, o);
    this.quad(mat, [x1, y0, z0], [-w, 0, 0], [0, h, 0], tint, o);
    this.quad(mat, [x1, y0, z1], [0, 0, -d], [0, h, 0], tint, o);
    this.quad(mat, [x0, y0, z0], [0, 0, d], [0, h, 0], tint, o);
    this.quad(mat, [x0, y1, z1], [w, 0, 0], [0, 0, -d], tint, o);
    if (y0 > 0.02) this.quad(mat, [x0, y0, z0], [w, 0, 0], [0, 0, d], tint, o);
  }

  // Box turned about its own centre: yaw (y axis) then pitch (local x axis).
  rbox(mat, cx, cy, cz, w, h, d, yaw, tint, o = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
    const r = (x, y, z) => {
      const x1 = x * cr - y * sr, y1 = x * sr + y * cr;
      const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
      return [x1 * c + z2 * s, y2, -x1 * s + z2 * c];
    };
    const X = r(w, 0, 0), Y = r(0, h, 0), Z = r(0, 0, d);
    const at = (a, b, e) => { const v = r(a * w / 2, b * h / 2, e * d / 2); return [cx + v[0], cy + v[1], cz + v[2]]; };
    const neg = (v) => [-v[0], -v[1], -v[2]];
    this.quad(mat, at(-1, -1, 1), X, Y, tint, o); this.quad(mat, at(1, -1, -1), neg(X), Y, tint, o);
    this.quad(mat, at(1, -1, 1), neg(Z), Y, tint, o); this.quad(mat, at(-1, -1, -1), Z, Y, tint, o);
    this.quad(mat, at(-1, 1, 1), X, neg(Z), tint, o); this.quad(mat, at(-1, -1, -1), X, Z, tint, o);
  }

  // Surface of revolution; profile is [[radius, y], ...] from bottom to top. axis 'x' lays it down.
  lathe(mat, cx, cy, cz, profile, tint, { sides = 14, axis = 'y', uv = 0.5, squash = 1, jitter = 0 } = {}) {
    const g = this.g(mat);
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      const base = g.p.length / 3, l = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l;
      const vs = Math.max(1, Math.round(l / 1.2));
      for (let v = 0; v <= vs; v++) for (let s = 0; s <= sides; s++) {
        const a = s / sides * Math.PI * 2, t = v / vs, jit = 1 + jitter * Math.sin((s % sides) * 7.3 + (k + t) * 3.7);
        const r = (r0 + (r1 - r0) * t) * jit, y = y0 + (y1 - y0) * t;
        let p = [Math.cos(a) * r, y, Math.sin(a) * r * squash], n = [Math.cos(a) * nr, ny, Math.sin(a) * nr];
        if (axis === 'x') { p = [p[1], p[0], p[2]]; n = [n[1], n[0], n[2]]; }
        if (axis === 'z') { p = [p[0], p[2], p[1]]; n = [n[0], n[2], n[1]]; }
        const q = [cx + p[0], cy + p[1], cz + p[2]];
        g.p.push(...q); g.n.push(...n); g.c.push(...tint); g.q.push(...q);
        g.u.push(a * Math.max(r0, r1, 0.3) * uv, y * uv);
      }
      const flip = axis !== 'y';
      const w = sides + 1;
      for (let v = 0; v < vs; v++) for (let s = 0; s < sides; s++) {
        const q = base + v * w + s;
        if (flip) g.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
        else g.i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1);
      }
    }
  }
}

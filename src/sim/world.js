// Collision world: axis-aligned boxes in a 2D hash grid. DOM-free so it runs in Node.
export const SOLID = 1; // blocks movement
export const SHOT = 2; // blocks bullets
export const SIGHT = 4; // blocks line of sight
const CELL = 4;

export class World {
  constructor(halfW, halfD) {
    this.hw = halfW; this.hd = halfD;
    this.boxes = [];
    this.nx = Math.ceil((halfW * 2 + 24) / CELL); this.nz = Math.ceil((halfD * 2 + 24) / CELL);
    this.ox = -halfW - 12; this.oz = -halfD - 12;
    this.grid = Array.from({ length: this.nx * this.nz }, () => []);
    this.stamp = 0;
    this.hit = { t: 0, box: null, nx: 0, ny: 0, nz: 0 };
    this.found = [];
  }

  add(x0, y0, z0, x1, y1, z1, mat = 'concrete', flags = SOLID | SHOT | SIGHT) {
    const b = { x0, y0, z0, x1, y1, z1, mat, flags, s: 0 };
    this.boxes.push(b);
    const [a0, a1, c0, c1] = this.range(x0, z0, x1, z1);
    for (let i = a0; i <= a1; i++) for (let j = c0; j <= c1; j++) this.grid[j * this.nx + i].push(b);
    return b;
  }

  remove(b) {
    b.flags = 0; const k = this.boxes.indexOf(b); if (k >= 0) this.boxes.splice(k, 1); const [a0, a1, c0, c1] = this.range(b.x0, b.z0, b.x1, b.z1);
    for (let i = a0; i <= a1; i++) for (let j = c0; j <= c1; j++) { const l = this.grid[j * this.nx + i], q = l.indexOf(b); if (q >= 0) l.splice(q, 1); }
  }

  range(x0, z0, x1, z1) {
    const c = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
    return [
      c(Math.floor((x0 - this.ox) / CELL), this.nx), c(Math.floor((x1 - this.ox) / CELL), this.nx),
      c(Math.floor((z0 - this.oz) / CELL), this.nz), c(Math.floor((z1 - this.oz) / CELL), this.nz),
    ];
  }

  // Boxes overlapping a volume. The returned array is reused between calls.
  query(x0, y0, z0, x1, y1, z1, mask = SOLID) {
    const out = this.found; out.length = 0;
    const s = ++this.stamp;
    const [a0, a1, c0, c1] = this.range(x0, z0, x1, z1);
    for (let j = c0; j <= c1; j++) for (let i = a0; i <= a1; i++) {
      for (const b of this.grid[j * this.nx + i]) {
        if (b.s === s) continue;
        b.s = s;
        if ((b.flags & mask) && b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 && b.z0 < z1 && b.z1 > z0) out.push(b);
      }
    }
    return out;
  }

  free(x, y, z, r, h) {
    return this.query(x - r, y, z - r, x + r, y + h, z + r).length === 0;
  }

  // Nearest hit along a unit ray, or null. Result object is reused.
  ray(ox, oy, oz, dx, dy, dz, max, mask = SHOT) {
    const h = this.hit; h.t = max; h.box = null;
    const s = ++this.stamp;
    let i = Math.floor((ox - this.ox) / CELL), j = Math.floor((oz - this.oz) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(CELL / dx) : Infinity, tdz = dz ? Math.abs(CELL / dz) : Infinity;
    let tx = dx ? ((i + (dx > 0 ? 1 : 0)) * CELL + this.ox - ox) / dx : Infinity;
    let tz = dz ? ((j + (dz > 0 ? 1 : 0)) * CELL + this.oz - oz) / dz : Infinity;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let enter = 0;
    while (enter <= h.t && i >= 0 && j >= 0 && i < this.nx && j < this.nz) {
      const list = this.grid[j * this.nx + i];
      for (let k = 0; k < list.length; k++) {
        const b = list[k];
        if (b.s === s || !(b.flags & mask)) continue;
        b.s = s;
        let t0 = (b.x0 - ox) * ix, t1 = (b.x1 - ox) * ix, ax = 0;
        if (t0 > t1) { const q = t0; t0 = t1; t1 = q; }
        let u0 = (b.y0 - oy) * iy, u1 = (b.y1 - oy) * iy;
        if (u0 > u1) { const q = u0; u0 = u1; u1 = q; }
        if (u0 > t0) { t0 = u0; ax = 1; }
        if (u1 < t1) t1 = u1;
        if (t0 > t1) continue;
        u0 = (b.z0 - oz) * iz; u1 = (b.z1 - oz) * iz;
        if (u0 > u1) { const q = u0; u0 = u1; u1 = q; }
        if (u0 > t0) { t0 = u0; ax = 2; }
        if (u1 < t1) t1 = u1;
        if (t0 > t1 || t0 < 0 || t0 >= h.t) continue;
        h.t = t0; h.box = b;
        h.nx = ax === 0 ? -Math.sign(dx) : 0; h.ny = ax === 1 ? -Math.sign(dy) : 0; h.nz = ax === 2 ? -Math.sign(dz) : 0;
      }
      if (tx < tz) { enter = tx; tx += tdx; i += si; } else { enter = tz; tz += tdz; j += sj; }
    }
    return h.box ? h : null;
  }

  // True when nothing blocks the segment.
  clear(ax, ay, az, bx, by, bz, mask = SIGHT) {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return true;
    return !this.ray(ax, ay, az, dx / l, dy / l, dz / l, l, mask);
  }
}

export const STEP = 0.56;

// Moves a body {x,y,z,vx,vy,vz,h,grounded} through the world with step-up and step-down.
export function moveBody(w, e, dt, r = 0.33) {
  for (let axis = 0; axis < 2; axis++) {
    const d = (axis ? e.vz : e.vx) * dt;
    if (!d) continue;
    const nx = axis ? e.x : e.x + d, nz = axis ? e.z + d : e.z;
    const hits = w.query(nx - r, e.y + 0.02, nz - r, nx + r, e.y + e.h, nz + r);
    if (!hits.length) { e.x = nx; e.z = nz; continue; }
    let top = 0;
    for (const b of hits) top = Math.max(top, b.y1);
    const up = top - e.y;
    if (up <= (e.grounded ? STEP : 0.3) && w.free(nx, top + 0.02, nz, r, e.h - 0.05)) {
      e.x = nx; e.z = nz; e.y = top; e.stepped = (e.stepped || 0) + up;
    } else { e.hitWall = true; if (axis) e.vz = 0; else e.vx = 0; }
  }
  const was = e.grounded;
  e.vy -= 19 * dt;
  const dy = e.vy * dt;
  if (dy <= 0) {
    const snap = was && e.vy <= 0 ? STEP : 0;
    const hits = w.query(e.x - r, e.y + dy - snap, e.z - r, e.x + r, e.y + 0.05, e.z + r);
    let top = -Infinity;
    for (const b of hits) if (b.y1 <= e.y + 0.06) top = Math.max(top, b.y1);
    if (top > -Infinity) {
      if (!was) e.landed = -e.vy;
      else if (e.y - top > 0.05) e.stepped = (e.stepped || 0) + top - e.y;
      e.y = top; e.vy = 0; e.grounded = true;
    } else { e.y += dy; e.grounded = false; }
  } else {
    const hits = w.query(e.x - r, e.y + e.h, e.z - r, e.x + r, e.y + e.h + dy, e.z + r);
    if (hits.length) e.vy = 0; else e.y += dy;
    e.grounded = false;
  }
  if (e.y < -5) { e.y = 0.1; e.vy = 0; }
}

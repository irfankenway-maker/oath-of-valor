// Bakes sky light, one sun bounce and lamps into per-vertex colour. Output: public/bake/<map>.bin (3 bytes per vertex).
import fs from 'node:fs';
import { loadMap, MAP_LIST, hex } from '../src/sim/maps.js';
import { SHOT } from '../src/sim/world.js';
const only = process.argv.includes('--if-missing');
const N = 72, MAX = 14;
const dirs = [];
for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, r = Math.sqrt(u), a = i * 2.399963; dirs.push([r * Math.cos(a), Math.sqrt(1 - u), r * Math.sin(a)]); }
const ALB = { ground: null, brick: [0.35, 0.16, 0.1], plaster: [0.62, 0.46, 0.3], wood: [0.25, 0.16, 0.08], metal: [0.25, 0.25, 0.25], panel: [0.5, 0.52, 0.54], snow: [0.8, 0.84, 0.88], concrete: [0.4, 0.4, 0.38], sand: [0.5, 0.38, 0.22], corrugated: [0.2, 0.22, 0.24], fabric: [0.4, 0.25, 0.18] };
fs.mkdirSync('public/bake', { recursive: true });
const want = process.argv.slice(2).filter((a) => a[0] !== '-');
for (const { id } of MAP_LIST) {
  if (want.length && !want.includes(id)) continue;
  const out = `public/bake/${id}.bin`;
  const m = loadMap(id), w = m.world;
  const total = Object.values(m.mesh.groups).reduce((s, g) => s + g.p.length / 3, 0);
  if (only && fs.existsSync(out) && fs.statSync(out).size === total * 3) continue;
  const t0 = Date.now();
  const sl = Math.hypot(...m.sun.dir), S = m.sun.dir.map((v) => v / sl), sc = hex(m.sun.color).map((v) => v * m.sun.power);
  const sky = hex(m.ambient.sky).map((v) => v * m.ambient.power), gr = hex(m.ambient.ground);
  const fill = m.size === 's' ? 0 : 0.11; // big buildings have rooms the short rays never light
  const buf = Buffer.alloc(total * 3); let o = 0;
  for (const [mat, g] of Object.entries(m.mesh.groups)) for (let v = 0; v < g.p.length / 3; v++) {
    const nx = g.n[v * 3], ny = g.n[v * 3 + 1], nz = g.n[v * 3 + 2], e = 0.03;
    const px = g.q[v * 3] + nx * e, py = Math.max(0.01, g.q[v * 3 + 1] + ny * e), pz = g.q[v * 3 + 2] + nz * e;
    // tangent frame
    const ux = Math.abs(ny) > 0.9 ? 1 : 0, uy = ux ? 0 : 1;
    let tx = uy * nz, ty = -ux * nz, tz = ux * ny - uy * nx; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let r = 0, gg = 0, b = 0;
    for (const [a, c, d] of dirs) {
      const dx = tx * a + nx * c + bx * d, dy = ty * a + ny * c + by * d, dz = tz * a + nz * c + bz * d;
      const h = w.ray(px, py, pz, dx, dy, dz, MAX, SHOT);
      if (!h) {
        if (dy > -0.02) { const k = 0.65 + 0.35 * dy; r += sky[0] * k; gg += sky[1] * k; b += sky[2] * k; } else { r += gr[0] * 0.25; gg += gr[1] * 0.25; b += gr[2] * 0.25; }
      } else {
        const hx = px + dx * h.t + h.nx * 0.03, hy = py + dy * h.t + h.ny * 0.03, hz = pz + dz * h.t + h.nz * 0.03, al = ALB[h.box.mat] || (h.box.mat === 'ground' ? gr : ALB.metal);
        const cs = h.nx * S[0] + h.ny * S[1] + h.nz * S[2], up = 0.16 + 0.1 * h.ny;
        let k = 0; if (cs > 0 && !w.ray(hx, hy, hz, S[0], S[1], S[2], 60, SHOT)) k = cs;
        const near = Math.min(1, h.t / 1.2);
        r += al[0] * (sc[0] * k + sky[0] * up * near); gg += al[1] * (sc[1] * k + sky[1] * up * near); b += al[2] * (sc[2] * k + sky[2] * up * near);
      }
    }
    r /= N; gg /= N; b /= N; r += fill * sky[0]; gg += fill * sky[1]; b += fill * sky[2];
    for (const l of m.lamps) {
      const lx = l.x - px, ly = l.y - py, lz = l.z - pz, d = Math.hypot(lx, ly, lz); if (d > l.r) continue;
      const cs = Math.max(0, (lx * nx + ly * ny + lz * nz) / d) * 0.85 + 0.15; let k = 0;
      for (const [ox, oz] of [[0, 0], [0.35, 0.2], [-0.35, -0.2], [0.2, -0.35], [-0.2, 0.35]]) if (w.clear(px, py, pz, l.x + ox, l.y, l.z + oz, SHOT)) k += 0.2;
      k *= cs * (1 - (d / l.r) ** 2) ** 2 * 2.2 / (1 + d * d * 0.16);
      r += l.c[0] * k; gg += l.c[1] * k; b += l.c[2] * k;
    }
    for (const c of [r, gg, b]) buf[o++] = Math.min(255, Math.round(Math.sqrt(Math.max(0, c) / 2) * 255));
  }
  fs.writeFileSync(out, buf);
  console.log(id, total, 'verts', Date.now() - t0, 'ms');
}

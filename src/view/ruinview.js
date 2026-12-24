// What the player sees when something breaks: the hole with ragged edges, chunks that fly, land and stay, dust, and lamps and signs that go with their wall.
// The map itself is a few big fixed meshes, so triangles of a broken piece are folded away in place instead of rebuilding anything.
import * as THREE from 'three';
import { patch } from './env.js';
import { material, MATS } from './worldview.js';
import { DUST } from './fx.js';
import { SHOT } from '../sim/world.js';
const R = Math.random, r2 = (a) => (R() - 0.5) * 2 * a, SLOT = 54, SLOTS = 760, CH = 520, AX = ['x', 'y', 'z'];
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), E = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const lo = (b, k) => (k === 0 ? b.x0 : k === 1 ? b.y0 : b.z0), hi = (b, k) => (k === 0 ? b.x1 : k === 1 ? b.y1 : b.z1);

export class RuinView {
  constructor(map, group) {
    this.map = map; this.w = map.world; this.group = group; this.blocks = group.userData.blocks.map((mesh) => ({ mesh, hash: null })); this.scars = null; this.live = [];
    // Chunks: thrown by the break, then they lie where they land. The oldest are used again when there are too many.
    const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const h = (k) => { const n = Math.sin(p.getX(i) * 91.7 + p.getY(i) * 47.3 + p.getZ(i) * 13.1 + k * 7.7) * 4375.5; return (n - Math.floor(n) - 0.5) * 0.6; }; p.setXYZ(i, p.getX(i) + h(0), p.getY(i) + h(1), p.getZ(i) + h(2)); } g.computeVertexNormals();
    const m = this.chunks = new THREE.InstancedMesh(g, patch(new THREE.MeshLambertMaterial({ emissive: 0x100c10 })), CH); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; for (let i = 0; i < CH; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, c.set(0xffffff)); } m.count = 0; this.ci = 0; this.flying = new Map(); group.add(m);
  }
  hashOf(B) {
    if (B.hash) return B.hash; const P = B.mesh.geometry.attributes.position.array, H = B.hash = new Map(); for (let t = 0; t < P.length; t += 9) { const x = (P[t] + P[t + 3] + P[t + 6]) / 3, z = (P[t + 2] + P[t + 5] + P[t + 8]) / 3, k = Math.floor(x / 2 + 2048) * 4096 + Math.floor(z / 2 + 2048), l = H.get(k); if (l) l.push(t); else H.set(k, [t]); } return H;
  }
  // Folds away the triangles that belong to a broken cell. Returns their average colour and light.
  hide(cell) {
    const pad = cell.P.b.loose || 0.14, x0 = cell.x0 - pad, x1 = cell.x1 + pad, y0 = cell.y0 - pad, y1 = cell.y1 + pad, z0 = cell.z0 - pad, z1 = cell.z1 + pad, col = [0, 0, 0], light = [0, 0, 0]; let n = 0;
    for (const B of this.blocks) {
      const bs = B.mesh.geometry.boundingSphere; if (Math.hypot(bs.center.x - x0, bs.center.z - z0) > bs.radius + 3) continue; const H = this.hashOf(B), A = B.mesh.geometry.attributes, P = A.position.array, C = A.color.array, L = A.aBake.array;
      for (let i = Math.floor(x0 / 2 + 2048); i <= Math.floor(x1 / 2 + 2048); i++) for (let j = Math.floor(z0 / 2 + 2048); j <= Math.floor(z1 / 2 + 2048); j++) { const l = H.get(i * 4096 + j); if (!l) continue; let k = 0;
        for (const t of l) {
          const x = (P[t] + P[t + 3] + P[t + 6]) / 3, y = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, z = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
          if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1 || Math.max(P[t + 1], P[t + 4], P[t + 7]) < 0.06 || this.w.query(x - 0.015, y - 0.015, z - 0.015, x + 0.015, y + 0.015, z + 0.015, SHOT).some((b) => b.mat !== 'none')) { l[k++] = t; continue; }
          for (let a = 0; a < 3; a++) { col[a] += C[t + a]; light[a] += L[t + a]; } n++; for (let a = 3; a < 9; a++) P[t + a] = P[t + a % 3]; A.position.addUpdateRange(t, 9); B.dirty = true;
        } l.length = k; }
    }
    return n ? { col: col.map((a) => a / n), light: light.map((a) => a / n) } : null;
  }

  // Ragged edges stick out of what is left around a hole. Each one has a slot, given back when its own cell breaks.
  scarMesh() {
    if (this.scars) return this.scars; const g = new THREE.BufferGeometry(), N = SLOT * SLOTS, at = (k, a, z, nm) => g.setAttribute(k, new THREE.BufferAttribute(a, z, nm).setUsage(THREE.DynamicDrawUsage)); at('position', new Float32Array(N * 3), 3); at('normal', new Int8Array(N * 3), 3, true); at('color', new Uint8Array(N * 3), 3, true); at('aBake', new Uint8Array(N * 3), 3, true); at('aUv', new Float32Array(N * 2), 2); at('aMat', new Uint8Array(N), 1);
    const mesh = new THREE.Mesh(g, material()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.setDrawRange(0, 0); this.group.add(mesh); return (this.scars = { mesh, g, free: [], next: 0, owner: Array(SLOTS).fill(null), of: new Map(), top: 0 });
  }
  wipe(S, k) { const key = S.owner[k]; if (key === null) return; S.of.get(key)?.delete(k); S.owner[k] = null; S.g.attributes.position.array.fill(0, k * SLOT * 3, (k + 1) * SLOT * 3); S.g.attributes.position.addUpdateRange(k * SLOT * 3, SLOT * 3); S.free.push(k); }
  scar(P, i, side, c0, look) { // on the face of standing cell i that looks at the hole
    const S = this.scarMesh(); let k; if (S.free.length) k = S.free.pop(); else if (S.top < SLOTS) k = S.top++; else { k = S.next = (S.next + 1) % SLOTS; this.wipe(S, k); S.free.pop(); }
    const key = P.id * 8192 + i; S.owner[k] = key; if (!S.of.has(key)) S.of.set(key, new Set()); S.of.get(key).add(k);
    const ax = side >> 1, sg = side & 1 ? 1 : -1, A = [0, 1, 2].filter((a) => a !== ax), l = A.map((a) => hi(c0, a) - lo(c0, a)), t = l[0] >= l[1] ? A[0] : A[1], u = t === A[0] ? A[1] : A[0], base = sg > 0 ? hi(c0, ax) : lo(c0, ax), T0 = lo(c0, t), T1 = hi(c0, t), U0 = lo(c0, u), U1 = hi(c0, u), deep = Math.min(0.42, (hi(c0, ax) - lo(c0, ax)) * 0.42);
    const pt = [0, 0.2 + R() * 0.22, 0.58 + R() * 0.22, 1].map((f) => [T0 + (T1 - T0) * f, base + sg * deep * (0.12 + R() * 0.88)]), a = S.g.attributes, at = k * SLOT; let o = at;
    const V = (tt, dd, uu) => { const r = [0, 0, 0]; r[t] = tt; r[ax] = dd; r[u] = uu; return r; }, tri = (p, w, z, tone) => { const e = [0, 1, 2].map((n) => w[n] - p[n]), f = [0, 1, 2].map((n) => z[n] - p[n]); let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; if (tone.out) { const d = nx * tone.out[0] + ny * tone.out[1] + nz * tone.out[2]; if (d < 0) { nx = -nx; ny = -ny; nz = -nz; } }
      for (const r of [p, w, z]) { a.position.array.set(r, o * 3); a.normal.array.set([nx * 127, ny * 127, nz * 127], o * 3); for (let n = 0; n < 3; n++) { a.color.array[o * 3 + n] = Math.min(255, look.col[n] * tone.k); a.aBake.array[o * 3 + n] = look.light[n]; } a.aUv.array[o * 2] = (Math.abs(nx) > 0.7 ? r[2] : r[0]) * 0.5; a.aUv.array[o * 2 + 1] = (Math.abs(ny) > 0.7 ? r[2] : r[1]) * 0.5; a.aMat.array[o] = look.mat; o++; } };
    const ou = (n) => { const r = [0, 0, 0]; r[u] = n; return r; }, od = [0, 0, 0]; od[ax] = sg;
    for (let n = 0; n < 3; n++) { const [t0, d0] = pt[n], [t1, d1] = pt[n + 1]; for (const [uu, dir] of [[U0, -1], [U1, 1]]) { const tone = { k: 0.97, out: ou(dir) }; tri(V(t0, base, uu), V(t1, base, uu), V(t0, d0, uu), tone); tri(V(t1, base, uu), V(t1, d1, uu), V(t0, d0, uu), tone); } const cut = { k: 0.8 + R() * 0.1, out: od }; tri(V(t0, d0, U0), V(t1, d1, U0), V(t0, d0, U1), cut); tri(V(t1, d1, U0), V(t1, d1, U1), V(t0, d0, U1), cut); }
    for (const n of ['position', 'normal', 'color', 'aBake', 'aUv', 'aMat']) a[n].addUpdateRange(at * a[n].itemSize, SLOT * a[n].itemSize); S.g.setDrawRange(0, S.top * SLOT);
  }

  chunk(x, y, z, vx, vy, vz, a, b, d, col) { const [sy, sx, sz] = [a, b, d].sort((p, q) => p - q); /* they come to rest on their flattest side */ const i = this.ci; this.ci = (i + 1) % CH; this.chunks.count = Math.max(this.chunks.count, i + 1); this.flying.set(i, { x, y, z, vx, vy, vz, sx, sy, sz, rx: r2(0.5), ry: r2(3), rz: r2(0.5), wx: r2(5), wy: r2(3), wz: r2(5), t: 0 }); this.chunks.setColorAt(i, c.setRGB(...col)); this.chunks.instanceColor.needsUpdate = true; }

  crumble(ev, fx, cam) {
    const near = Math.hypot(ev.x - cam.position.x, ev.z - cam.position.z), looks = new Map(), S = this.scarMesh();
    for (const cell of ev.cells) { const l = this.hide(cell), had = looks.get(cell.P); if (l) { cell.P.look = { ...l, mat: Math.max(0, MATS.indexOf(cell.P.mat)) }; looks.set(cell.P, cell.P.look); } else if (!had && cell.P.look) looks.set(cell.P, cell.P.look); const own = S.of.get(cell.P.id * 8192 + cell.i); if (own) for (const k of [...own]) this.wipe(S, k); }
    const G = this.group.userData; for (const cell of ev.cells) {
      const { P, i } = cell, look = looks.get(P); if (look && P.left) for (let k = 0; k < 6; k++) { const j = this.map.ruins.side(P, i, k); if (j >= 0 && !P.gone[j]) this.scar(P, j, k ^ 1, this.map.ruins.cell(P, j), look); }
      const inside = (g, pad) => g.x > cell.x0 - pad && g.x < cell.x1 + pad && g.y > cell.y0 - pad && g.y < cell.y1 + pad * 0.5 && g.z > cell.z0 - pad && g.z < cell.z1 + pad; for (const g of G.signs) if (g.visible && inside(g.position, 0.35)) g.visible = false; G.lamps?.forEach((g, n) => { if (!g.off && inside(g, 0.5)) { g.off = true; G.dark(n); } });
    }
    // Chunks and dust. A big collapse is told with fewer, larger pieces.
    const n = ev.cells.length, step = Math.max(1, n / 46); for (let a = 0; a < n; a += step) {
      const b = ev.cells[a | 0], look = b.P.look, base = look ? look.col.map((w) => (w / 255) ** 2) : c.set(DUST[b.P.mat] || 0xb8b0b0).toArray(), w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, X = (b.x0 + b.x1) / 2, Y = (b.y0 + b.y1) / 2, Z = (b.z0 + b.z1) / 2, dx = X - ev.x, dz = Z - ev.z, l = Math.hypot(dx, dz) || 1, big = ev.fall ? 1 : 0.55, num = ev.fall ? 2 : near < 60 ? 3 : 1;
      for (let k = 0; k < num; k++) { const f = big * (0.35 + R() * 0.4), tone = 0.75 + R() * 0.35, push = ev.fall ? 0.5 : 1.5 + R() * 4; this.chunk(b.x0 + w * R(), b.y0 + h * R(), b.z0 + d * R(), dx / l * push + r2(1.4), ev.fall ? -R() : 1 + R() * 3.4, dz / l * push + r2(1.4), Math.max(0.09, Math.min(w, 1.2) * f), Math.max(0.09, Math.min(h, 1.2) * f), Math.max(0.09, Math.min(d, 1.2) * f), base.map((q) => q * tone)); }
      if (near < 90) { const col = DUST[b.P.mat] === 0xffc070 ? 0x9a9aa8 : DUST[b.P.mat] || 0xb8b0b0; fx.p(X, Y, Z, dx / l * 1.2 + r2(1), ev.fall ? -1.2 : 0.6 + R(), dz / l * 1.2 + r2(1), 0.9 + R() * 0.7, 1.6, col, 0.5, 1.2 + R() * 1.2, 0, ev.fall ? 0.1 : 0.2, 1.8); }
    }
    if (ev.fall && n > 6) { const bx = ev.cells.reduce((a, b) => [Math.min(a[0], b.x0), Math.max(a[1], b.x1), Math.min(a[2], b.z0), Math.max(a[3], b.z1)], [1e9, -1e9, 1e9, -1e9]); this.dust = { bx, t: 0.35, k: Math.min(20, 6 + n / 6), col: DUST[ev.cells[0].P.mat] === 0xffc070 ? 0xa8a4a0 : DUST[ev.cells[0].P.mat] || 0xb8b0b0 }; }
    fx.unmark?.(ev.cells);
    for (const B of this.blocks) if (B.dirty) { B.dirty = false; const a = B.mesh.geometry.attributes.position, l = a.updateRanges; if (l.length > 40) { let x = 1e9, y = 0; for (const e of l) { x = Math.min(x, e.start); y = Math.max(y, e.start + e.count); } a.clearUpdateRanges(); a.addUpdateRange(x, y - x); } a.needsUpdate = true; }
    if (this.scars) for (const a of Object.values(this.scars.g.attributes)) a.needsUpdate = true; G.sky?.(ev.cells); return near;
  }

  update(dt, fx) {
    if (this.dust && (this.dust.t -= dt) <= 0) { const { bx, k, col } = this.dust; this.dust = null; for (let i = 0; i < k; i++) { const x = bx[0] + R() * (bx[1] - bx[0]), z = bx[2] + R() * (bx[3] - bx[2]); fx.p(x, 0.4 + R(), z, r2(2.4), 0.5 + R() * 0.8, r2(2.4), 1.5 + R(), 2, col, 0.5, 2.2 + R() * 1.6, 0, 0.12, 1.4); } }
    if (!this.flying.size) return; for (const [i, p] of this.flying) {
      p.t += dt; p.vy -= 14 * dt; const low = p.sy * 0.36, ny = p.y + p.vy * dt; if (p.vy < 0) { const h = this.w.ray(p.x, p.y + 0.3, p.z, 0, -1, 0, 0.3 - p.vy * dt + low, SHOT); if (h) { p.y = p.y + 0.3 - h.t + low; if (p.vy < -3.4) { p.vy *= -0.24; p.vx *= 0.5; p.vz *= 0.5; } else p.rest = true; } else p.y = ny; } else p.y = ny; if (p.y < low) { p.y = low; p.rest = p.vy > -3.4; p.vy *= -0.24; p.vx *= 0.5; p.vz *= 0.5; }
      p.x += p.vx * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt; if (p.rest || p.t > 5) { const flat = (a) => Math.round(a / Math.PI) * Math.PI + r2(0.16); p.rx = flat(p.rx); p.rz = flat(p.rz); this.flying.delete(i); }
      this.chunks.setMatrixAt(i, M.compose(v.set(p.x, p.y, p.z), q.setFromEuler(E.set(p.rx, p.ry, p.rz)), s.set(p.sx, p.sy, p.sz)));
    } this.chunks.instanceMatrix.needsUpdate = true;
  }
}

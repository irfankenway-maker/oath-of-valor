// Turns a map into a few draw calls (one per 24 m block, so what is behind you is skipped) of faceted, light-baked geometry plus lamps, signs, a backdrop and weather.
import * as THREE from 'three';
import { patch, U } from './env.js';
import { Mesher } from '../sim/mesh.js';
import { hex } from '../sim/maps.js';
export const MATS = ['asphalt', 'concrete', 'brick', 'plaster', 'wood', 'corrugated', 'metal', 'panel', 'tile', 'snow', 'sand', 'fabric', 'paint', 'carpaint', 'glass', 'rubber', 'leaf', 'water', 'glow'];
const VARY = { snow: 0.06, sand: 0.07, asphalt: 0.06, leaf: 0.12, plaster: 0.025, concrete: 0.05, brick: 0.03, carpaint: 0.05, metal: 0.05, fabric: 0.05, glow: 0 };
const BUMP = { snow: 0.09, sand: 0.07 };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function flatten(groups, bake, cell = 0) {
  // Which block each triangle belongs to, and how many each block holds.
  const key = (g, i) => (cell ? Math.floor((g.p[g.i[i] * 3] + 4096) / cell) * 4096 + Math.floor((g.p[g.i[i] * 3 + 2] + 4096) / cell) : 0), parts = new Map();
  for (const g of Object.values(groups)) for (let i = 0; i < g.i.length; i += 3) { const q = key(g, i), n = parts.get(q); if (n) n.n++; else parts.set(q, { n: 1 }); }
  for (const q of parts.values()) Object.assign(q, { P: new Float32Array(q.n * 9), N: new Int8Array(q.n * 9), C: new Uint8Array(q.n * 9), B: new Uint8Array(q.n * 9), T: new Float32Array(q.n * 6), M: new Uint8Array(q.n * 3), o: 0 });
  let base = 0, k = 0;
  for (const [mat, g] of Object.entries(groups)) {
    const id = MATS.indexOf(mat), vary = VARY[mat] ?? 0.03, bump = BUMP[mat] || 0;
    for (let i = 0; i < g.i.length; i += 3, k++) {
      const a = g.i[i], b = g.i[i + 1], c = g.i[i + 2], p = g.p, part = parts.get(key(g, i)), { P, N, C, B, T, M } = part; let o = part.o;
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * g.n[a * 3] + ny * g.n[a * 3 + 1] + nz * g.n[a * 3 + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (bump && ny > 0.7) { nx += (hash(k) - 0.5) * bump * 2; nz += (hash(k + 0.5) - 0.5) * bump * 2; const q = Math.hypot(nx, ny, nz); nx /= q; ny /= q; nz /= q; }
      const tone = 1 + (hash(k * 1.7) - 0.5) * 2 * vary;
      for (const v of [a, b, c]) {
        for (let q = 0; q < 3; q++) { P[o * 3 + q] = p[v * 3 + q]; C[o * 3 + q] = Math.min(255, Math.sqrt(Math.max(0, g.c[v * 3 + q] * tone)) * 255); B[o * 3 + q] = bake ? bake[(base + v) * 3 + q] : 150; }
        N[o * 3] = nx * 127; N[o * 3 + 1] = ny * 127; N[o * 3 + 2] = nz * 127; T[o * 2] = g.u[v * 2]; T[o * 2 + 1] = g.u[v * 2 + 1]; M[o] = id; o++;
      }
      part.o = o;
    }
    base += g.p.length / 3;
  }
  return [...parts.values()].map(({ P, N, C, B, T, M }) => {
    const geo = new THREE.BufferGeometry(), at = (n, a, s, z) => geo.setAttribute(n, new THREE.BufferAttribute(a, s, z));
    at('position', P, 3); at('normal', N, 3, true); at('color', C, 3, true); at('aBake', B, 3, true); at('aUv', T, 2); at('aMat', M, 1); geo.computeBoundingSphere(); return geo;
  });
}

let worldMat;
export function material() {
  if (worldMat) return worldMat;
  worldMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), 'world');
  const f = worldMat.onBeforeCompile; // colours are stored as square roots to keep dark tones smooth in 8 bits
  worldMat.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= vColor.rgb;'); };
  return worldMat;
}

let halo;
export function haloTexture() {
  if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.45)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (halo = new THREE.CanvasTexture(c));
}

// All lamp halos in one draw call.
function halos(list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = list.length;
  const a = new Float32Array(list.length * 4), c = new Float32Array(list.length * 3); list.forEach((q, i) => { a.set([q.x, q.y, q.z, Math.max(q.w, q.d) * 1.6 + 0.9], i * 4); c.set(hex(q.color), i * 3); }); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(c, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: haloTexture() } }, vertexShader: 'attribute vec4 aAt; attribute vec3 aCol; varying vec3 vC; varying vec2 vQ; void main(){ vC = aCol; vQ = position.xy + 0.5; vec4 p = viewMatrix * vec4(aAt.xyz, 1.0); p.xy += position.xy * aAt.w; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying vec2 vQ; void main(){ gl_FragColor = vec4(vC, texture2D(map, vQ).a * 0.55);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return mesh;
}

function signMesh(s) {
  const c = document.createElement('canvas'), k = 96; c.width = Math.min(1024, s.w * k); c.height = Math.min(1024, s.h * k); const x = c.getContext('2d');
  if (s.bg) { x.fillStyle = s.bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = s.fg; x.lineWidth = 5; x.strokeRect(9, 9, c.width - 18, c.height - 18); }
  if (s.ring) { x.strokeStyle = s.fg; x.lineWidth = 34; x.beginPath(); x.arc(c.width / 2, c.height / 2, c.width * 0.43, 0, 7); x.stroke(); }
  x.fillStyle = s.fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = c.height * (s.bg ? 0.66 : s.ring ? 0.62 : 0.86); x.font = `800 ${f}px "Saira Extra Condensed"`; const w = x.measureText(s.text).width; if (w > c.width * 0.88) { f *= c.width * 0.88 / w; x.font = `800 ${f}px "Saira Extra Condensed"`; } x.fillText(s.text, c.width / 2, c.height * 0.53);
  if (!s.bg) { x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { x.globalAlpha = 0.5; x.beginPath(); const a = Math.random() * c.width, b = Math.random() * c.height, r = 3 + Math.random() * 12; x.moveTo(a, b - r); x.lineTo(a + r, b + r * 0.6); x.lineTo(a - r * 0.8, b + r * 0.5); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), patch(new THREE.MeshLambertMaterial({ map: t, transparent: !s.bg, opacity: s.bg ? 1 : 0.85, polygonOffset: true, polygonOffsetFactor: -2 }))); m.position.set(s.x, s.y, s.z);
  if (s.face === 'n') m.rotation.y = Math.PI; if (s.face === 'e') m.rotation.y = Math.PI / 2; if (s.face === 'w') m.rotation.y = -Math.PI / 2; if (s.face === 'up') m.rotation.x = -Math.PI / 2; return m;
}

function backdrop(kind, map) {
  const m = new Mesher(), { hw, hd } = map.world; let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, col = (h, v = 0.15) => hex(h).map((c) => c * (1 + (r() - 0.5) * 2 * v));
  const ring = (n, a, b, f) => { for (let i = 0; i < n; i++) { const an = (i + r() * 0.7) / n * 6.283, d = a + r() * (b - a); let x = Math.cos(an) * (d + hw), z = Math.sin(an) * (d + hd); const k = Math.min((hw + a + 1) / Math.abs(x), (hd + a + 1) / Math.abs(z)); if (k > 1) { x *= k; z *= k; } f(x, z, an, i); } }; // never inside the walls, corners included
  const gm = { port: ['asphalt', 0x6a6690], town: ['sand', 0xd0a06c], ice: ['snow', 0xdfe4fa], works: ['sand', map.id === 'foundry' ? 0x4a4a5c : 0x9a8a70], hills: ['sand', 0x86a050], base: ['sand', 0xc9a878], city: ['asphalt', 0x7a7c88], alps: ['snow', 0xe4ebf4] }[kind]; m.quad(gm[0], [-260, -0.06, 260], [520, 0, 0], [0, 0, -520], hex(gm[1]), { seg: 14, uv: 0.1 });
  if (kind === 'port') {
    ring(34, 6, 16, (x, z, a, i) => { const h = 1 + (r() * 3 | 0), dx = r() < 0.5; for (let k = 0; k < h; k++) m.box('corrugated', x - (dx ? 3 : 1.2), k * 2.6, z - (dx ? 1.2 : 3), x + (dx ? 3 : 1.2), k * 2.6 + 2.55, z + (dx ? 1.2 : 3), col([0xa8402c, 0x2c5f86, 0x3f7a5c, 0xc99a35, 0x8b9196][(i + k) % 5]), { uv: 0.4, seg: 6 }); });
    ring(5, 26, 40, (x, z) => { const c = col(0xd8682f); for (const a of [-5, 5]) for (const b of [-4, 4]) m.rbox('metal', x + a, 13, z + b, 1.1, 26, 1.1, 0, c, { seg: 9 }); m.box('metal', x - 6, 24, z - 5, x + 6, 26, z + 5, c, { seg: 9 }); m.box('metal', x - 24, 26, z - 1.4, x + 16, 28, z + 1.4, c, { seg: 9 }); m.rbox('metal', x - 8, 33, z, 0.6, 18, 0.6, 0, c, { roll: 1.0, seg: 9 }); m.box('metal', x - 0.6, 26, z - 0.6, x + 0.6, 40, z + 0.6, c, { seg: 9 }); });
    m.quad('water', [hw + 60, 0.2, 260], [200, 0, 0], [0, 0, -520], hex(0x2b3a78), { seg: 20 });
    m.box('metal', hw + 62, 0, -70, hw + 84, 13, 60, col(0x7a2f3a), { seg: 12 }); m.box('metal', hw + 62, 13, -66, hw + 84, 14, 58, col(0xe0d8cc), { seg: 12 }); m.box('paint', hw + 64, 14, -62, hw + 82, 32, -48, col(0xe8dfd6), { seg: 8 }); for (let i = 0; i < 24; i++) m.box('corrugated', hw + 63 + (i % 3) * 7, 14 + (i % 4) * 2.6, -40 + (i / 3 | 0) * 12, hw + 69 + (i % 3) * 7, 16.6 + (i % 4) * 2.6, -30 + (i / 3 | 0) * 12, col([0xa8402c, 0x2c5f86, 0xc99a35][i % 3]), { seg: 9, uv: 0.4 });
    ring(16, 90, 160, (x, z) => { if (x > hw + 40) return; const h = 12 + r() * 34, w = 7 + r() * 9; m.box('paint', x - w, 0, z - w, x + w, h, z + w, col(0x5b5a92), { seg: 20 }); });
  }
  if (kind === 'town') {
    ring(46, 5, 34, (x, z, a, i) => { const h = 4 + r() * 6, w = 3 + r() * 3.4, d = 3 + r() * 3.4, c = col([0xdcc09a, 0xc99f74, 0xe5d3b3, 0xd9a883][i % 4]); m.box('plaster', x - w, 0, z - d, x + w, h, z + d, c, { seg: 4 }); m.box('plaster', x - w - 0.15, h, z - d - 0.15, x + w + 0.15, h + 0.5, z + d + 0.15, c.map((q) => q * 0.85), { seg: 6 }); for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, yy = 2 + (k >> 1) * 2.6; if (yy + 1.2 < h) { m.box('glass', x + s * w * 0.45 - 0.45, yy, z - d - 0.05, x + s * w * 0.45 + 0.45, yy + 1.2, z + d + 0.05, hex(0x2c3f55), { seg: 9 }); m.box('glass', x - w - 0.05, yy, z + s * d * 0.45 - 0.45, x + w + 0.05, yy + 1.2, z + s * d * 0.45 + 0.45, hex(0x2c3f55), { seg: 9 }); } } if (r() < 0.3) m.lathe('paint', x, h + 0.4, z, [[1.7, 0], [1.75, 0.5], [1.3, 1.4], [0.5, 2], [0, 2.2]], col(0x3f9a9a), { sides: 10 }); });
    ring(3, 30, 44, (x, z) => { m.lathe('plaster', x, 0, z, [[1.8, 0], [1.5, 15], [2.1, 15.4], [2.1, 16.4], [1.1, 16.6], [1, 20], [0, 24]], col(0xe9d6b2), { sides: 8 }); });
    ring(26, 95, 180, (x, z) => { const h = 18 + r() * 34, w = 22 + r() * 26; m.lathe('sand', x, -1, z, [[w, 0], [w * 0.82, h * 0.4], [w * 0.62, h * 0.75], [w * 0.55, h], [0, h * 1.02]], col(0xc9683f, 0.2), { sides: 9, jitter: 0.14, uv: 0.1 }); });
  }
  if (kind === 'ice') {
    ring(30, 5, 26, (x, z) => { const s = 1.5 + r() * 3; m.lathe('snow', x, -0.2, z, [[s * 1.2, 0], [s, s * 0.5], [s * 0.5, s * 1.1], [0, s * 1.3]], col(0xd2dcf8, 0.08), { sides: 7, jitter: 0.2 }); });
    ring(34, 60, 190, (x, z) => { const h = 26 + r() * 62, w = 20 + r() * 28; m.lathe('paint', x, -1, z, [[w, 0], [w * 0.7, h * 0.32], [w * 0.42, h * 0.62]], col(0x55609c, 0.16), { sides: 8, jitter: 0.2 }); m.lathe('snow', x, -1, z, [[w * 0.43, h * 0.61], [w * 0.2, h * 0.84], [0, h]], col(0xf0f2ff, 0.05), { sides: 8, jitter: 0.2 }); });
    ring(26, 12, 50, (x, z) => { const h = 3 + r() * 4; m.lathe('wood', x, 0, z, [[0.2, 0], [0.16, 1]], hex(0x4a3a35), { sides: 5 }); for (let k = 0; k < 3; k++) m.lathe('leaf', x, 0.7 + k * h * 0.25, z, [[h * 0.3 * (1 - k * 0.25), 0], [0, h * 0.42]], col(k % 2 ? 0x3f6a72 : 0x35565f), { sides: 7 }); });
  }
  if (kind === 'works') { // factories, gas holders and tall chimneys
    const night = map.id === 'foundry'; ring(30, 7, 22, (x, z, a, i) => { const h = 5 + r() * 7, w = 4 + r() * 4, d = 4 + r() * 4, c = col([0x8a5442, 0x6a7078, 0x9a7a5c, 0x54636c][i % 4]); m.box(i % 4 ? 'corrugated' : 'brick', x - w, 0, z - d, x + w, h, z + d, c, { seg: 5, uv: 0.4 }); for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, y = 1.6 + (k >> 1) * 2.8; if (y + 1.2 < h) { const lit = night && r() < 0.5, g = hex(lit ? 0xffa850 : 0x24303a); m.box(lit ? 'glow' : 'glass', x + s * w * 0.45 - 0.9, y, z - d - 0.05, x + s * w * 0.45 + 0.9, y + 1.1, z + d + 0.05, g, { seg: 9 }); m.box(lit ? 'glow' : 'glass', x - w - 0.05, y, z + s * d * 0.45 - 0.9, x + w + 0.05, y + 1.1, z + s * d * 0.45 + 0.9, g, { seg: 9 }); } } });
    ring(9, 14, 40, (x, z) => { const h = 22 + r() * 16; m.lathe('brick', x, 0, z, [[2, 0], [1.2, h], [1.5, h + 0.2], [1.5, h + 1]], col(0x9a5a46), { sides: 10, uv: 0.4 }); for (const q of [0.7, 0.84]) m.lathe('paint', x, h * q, z, [[2 - 0.8 * q + 0.04, 0], [1.98 - 0.8 * q, 1.6]], hex(0xe4dcd0), { sides: 10 }); if (night) m.box('glow', x - 0.3, h + 1, z - 0.3, x + 0.3, h + 1.5, z + 0.3, hex(0xff3020), { seg: 9 }); });
    ring(6, 26, 50, (x, z) => { const w = 8 + r() * 5, h = 14 + r() * 8; m.lathe('metal', x, 0, z, [[w, 0], [w, h], [w * 0.6, h + 2.4], [0, h + 3]], col(0x6f7f86), { sides: 16 }); }); ring(20, 90, 190, (x, z) => { const h = 14 + r() * 26, w = 9 + r() * 10; m.box('paint', x - w, 0, z - w, x + w, h, z + w, col(night ? 0x2a2c4c : 0x8f8c98), { seg: 20 }); });
  }
  if (kind === 'hills') { // farmland, cypress lines, stone houses, a lake
    ring(60, 4, 26, (x, z, a, i) => { if (i % 3) { const h = 5 + r() * 4; m.lathe('leaf', x, 0, z, [[0.2, 0], [0.7, h * 0.2], [0.6, h * 0.5], [0, h]], col(0x42683a), { sides: 7, jitter: 0.12 }); } else { const h = 4 + r() * 2.4; m.lathe('wood', x, 0, z, [[0.24, 0], [0.16, h * 0.5]], hex(0x6b523c), { sides: 5 }); m.lathe('leaf', x, h * 0.7, z, [[0, -h * 0.3], [h * 0.36, -h * 0.12], [h * 0.4, h * 0.06], [h * 0.22, h * 0.3], [0, h * 0.36]], col(0x6d9440), { sides: 7, jitter: 0.16 }); } });
    ring(9, 20, 60, (x, z) => { const w = 4 + r() * 3, d = 3 + r() * 2, h = 3.6 + r() * 2.4; m.box('plaster', x - w, 0, z - d, x + w, h, z + d, col(0xe8cfa2), { seg: 5 }); m.quad('tile', [x - w - 0.5, h - 0.2, z + d + 0.5], [w * 2 + 1, 0, 0], [0, 2.2, -d - 0.5], hex(0xc4663f), { seg: 5 }); m.quad('tile', [x + w + 0.5, h - 0.2, z - d - 0.5], [-w * 2 - 1, 0, 0], [0, 2.2, d + 0.5], hex(0xc4663f), { seg: 5 }); m.tri('plaster', [x - w, h, z - d], [x - w, h, z + d], [x - w, h + 1.9, z], [-1, 0, 0], hex(0xe8cfa2)); m.tri('plaster', [x + w, h, z - d], [x + w, h, z + d], [x + w, h + 1.9, z], [1, 0, 0], hex(0xe8cfa2)); });
    for (let i = 0; i < 14; i++) { const x = -hw - 30 - i * 3.4; m.box('leaf', x, 0, -60, x + 0.9, 1.3, 40, col(0x6b8a38), { seg: 20 }); } m.quad('water', [hw + 70, 0.05, 200], [140, 0, 0], [0, 0, -400], hex(0x3a86b0), { seg: 20 });
    ring(34, 80, 200, (x, z) => { const h = 12 + r() * 40, w = 30 + r() * 34; m.lathe('paint', x, -2, z, [[w, 0], [w * 0.8, h * 0.4], [w * 0.5, h * 0.8], [0, h]], col([0x7f9c4c, 0x93a858, 0x6f9060][(r() * 3) | 0], 0.12), { sides: 10, jitter: 0.12, uv: 0.1 }); });
  }
  if (kind === 'base') { // a wide desert air base
    ring(14, 12, 30, (x, z, a, i) => { const w = 8 + r() * 4; for (let k = 0; k < 6; k++) { const q = Math.PI * k / 6, e = Math.PI * (k + 1) / 6; m.quad('corrugated', [x - w * Math.cos(q), 6 * Math.sin(q), z + 7], [w * (Math.cos(q) - Math.cos(e)), 6 * (Math.sin(e) - Math.sin(q)), 0], [0, 0, -14], col([0x8f9a86, 0xa89a7c][i % 2], 0.05), { seg: 7, uv: 0.3 }); } m.box('metal', x - w * 0.8, 0, z - 6.8, x + w * 0.8, 4, z + 6.8, hex(0x4a5250), { seg: 8 }); });
    ring(12, 30, 60, (x, z) => { m.lathe('metal', x, 0, z, [[4, 0], [4, 5], [2, 6.4], [0, 6.6]], col(0xd8d2c4), { sides: 12 }); }); ring(2, 34, 50, (x, z) => { m.box('plaster', x - 2.4, 0, z - 2.4, x + 2.4, 17, z + 2.4, col(0xd8c8a4), { seg: 6 }); m.box('glass', x - 3.6, 17, z - 3.6, x + 3.6, 20, z + 3.6, hex(0x24303c), { seg: 6 }); m.box('plaster', x - 4, 20, z - 4, x + 4, 20.8, z + 4, col(0xd8c8a4), { seg: 6 }); });
    ring(30, 100, 190, (x, z) => { const h = 16 + r() * 40, w = 24 + r() * 28; m.lathe('sand', x, -1, z, [[w, 0], [w * 0.8, h * 0.4], [w * 0.62, h * 0.72], [w * 0.5, h], [0, h * 1.03]], col(0xb8704a, 0.18), { sides: 9, jitter: 0.15, uv: 0.1 }); });
  }
  if (kind === 'alps') { // more of the village, forest and big mountains
    ring(18, 6, 24, (x, z, a, i) => { const w = 3.4 + r() * 2, d = 3 + r() * 1.6, h = 3.4 + r() * 2.6, c = col([0x8a5a3a, 0xe4d8c0, 0x9c6a44][i % 3], 0.08); m.box(i % 3 === 1 ? 'plaster' : 'wood', x - w, 0, z - d, x + w, h, z + d, c, { seg: 4 }); for (const s of [1, -1]) m.quad('snow', [x - s * (w + 0.7), h - 0.5, z + s * (d + 0.8)], [s * (w * 2 + 1.4), 0, 0], [0, 3.4, -s * (d + 0.8)], hex(0xf0f5fb), { seg: 4 }); for (const s of [1, -1]) m.tri('wood', [x + s * w, h, z - d], [x + s * w, h, z + d], [x + s * w, h + 2.8, z], [s, 0, 0], c); for (const s of [-1, 1]) m.box('glow', x + s * w * 0.45 - 0.45, 1.4, z - d - 0.05, x + s * w * 0.45 + 0.45, 2.5, z + d + 0.05, hex(0xffb860).map((v) => v * 0.7), { seg: 9 }); });
    ring(110, 10, 70, (x, z) => { const h = 6 + r() * 7; m.lathe('wood', x, 0, z, [[0.24, 0], [0.18, 1.2]], hex(0x4a3a35), { sides: 5 }); for (let k = 0; k < 3; k++) { m.lathe('leaf', x, 0.9 + k * h * 0.25, z, [[h * 0.28 * (1 - k * 0.25), 0], [0, h * 0.42]], col(0x35604e), { sides: 6 }); m.lathe('snow', x, 1.1 + k * h * 0.25, z, [[h * 0.2 * (1 - k * 0.25), 0.1], [0, h * 0.38]], hex(0xf0f5fb), { sides: 6 }); } });
    ring(30, 90, 210, (x, z) => { const h = 44 + r() * 84, w = 28 + r() * 36; m.lathe('paint', x, -1, z, [[w, 0], [w * 0.66, h * 0.34], [w * 0.4, h * 0.6]], col(0x6f7fa0, 0.14), { sides: 8, jitter: 0.2 }); m.lathe('snow', x, -1, z, [[w * 0.41, h * 0.59], [w * 0.2, h * 0.84], [0, h]], col(0xf6f9ff, 0.04), { sides: 8, jitter: 0.2 }); });
  }
  if (kind === 'city') { // towers with lit windows
    const tower = (x, z, w, d, h, c, big) => { m.box('concrete', x - w, 0, z - d, x + w, h, z + d, c, { seg: 20 }); const st = big ? 7 : 3.4; for (let y = 3; y + 2 < h; y += st) for (let k = 0; k < 4; k++) { const s = k < 2 ? 1 : -1, u = k % 2 ? 0.48 : -0.48, on = r() < 0.4, g = hex(on ? [0xffc070, 0xffe0b0, 0x9fd4ff][(r() * 3) | 0] : 0x26364c).map((v) => v * (on ? 0.7 : 1)), q = big ? 3.4 : 1.6; m.quad(on ? 'glow' : 'glass', s > 0 ? [x + u * w - w * 0.36, y, z + d + 0.06] : [x + u * w + w * 0.36, y, z - d - 0.06], [s * w * 0.72, 0, 0], [0, q, 0], g, { seg: 20 }); m.quad(on ? 'glow' : 'glass', s > 0 ? [x + w + 0.06, y, z + u * d + d * 0.36] : [x - w - 0.06, y, z + u * d - d * 0.36], [0, 0, -s * d * 0.72], [0, q, 0], g, { seg: 20 }); } };
    ring(34, 9, 24, (x, z, a, i) => tower(x, z, 5 + r() * 3, 5 + r() * 3, 14 + r() * 26, col([0x9a94a8, 0xb8a090, 0x7f8aa0, 0xa8a4a0][i % 4], 0.1))); ring(30, 45, 95, (x, z, a, i) => tower(x, z, 8 + r() * 6, 8 + r() * 6, 40 + r() * 60, col([0x7a7c9c, 0x9a88a0, 0x6f86a8][i % 3], 0.1), true)); ring(34, 120, 200, (x, z) => { const h = 40 + r() * 90, w = 9 + r() * 10; m.box('paint', x - w, 0, z - w, x + w, h, z + w, col(0x7a7aa8, 0.1), { seg: 40 }); });
  }
  const [g] = flatten(m.groups, null), b = g.getAttribute('aBake').array, c = hex(map.ambient.sky).map((v) => Math.sqrt(v * map.ambient.power * 0.85 / 2) * 255); for (let i = 0; i < b.length; i++) b[i] = c[i % 3]; return g;
}

export async function buildWorld(map) {
  const group = new THREE.Group(); let bake = null;
  try { const q = await fetch(`${import.meta.env.BASE_URL}bake/${map.id}.bin`); if (q.ok) bake = new Uint8Array(await q.arrayBuffer()); } catch { /* flat light is still playable */ }
  let total = 0; for (const g of Object.values(map.mesh.groups)) total += g.p.length; if (bake && bake.length !== total) { console.warn('bake size mismatch'); bake = null; }
  const blocks = []; for (const g of flatten(map.mesh.groups, bake, 24)) { const mesh = new THREE.Mesh(g, material()); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh); blocks.push(mesh); }
  const back = new THREE.Mesh(backdrop(map.backdrop, map), material()); back.matrixAutoUpdate = false; group.add(back);
  // Lamp bodies and halos
  const lm = new Mesher(); for (const g of map.glows) lm.box('paint', g.x - g.w / 2, g.y - g.h / 2, g.z - g.d / 2, g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2, hex(g.color).map((v) => Math.min(1, v * 0.7 + 0.3)), { seg: 9 });
  let body = null, glow = null; if (map.glows.length) { const [g] = flatten(lm.groups, null); body = g; const mt = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); group.add(new THREE.Mesh(g, mt)); }
  if (map.glows.length) group.add(glow = halos(map.glows));
  const signs = map.signs.map(signMesh); for (const s of signs) group.add(s);
  const w = weather(map); if (w) group.add(w);
  // For whatever breaks (ruinview.js): the map's meshes, and how to put a lamp out.
  const from = [0]; for (const g of map.glows) from.push(from.at(-1) + (g.y - g.h / 2 > 0.02 ? 36 : 30));
  Object.assign(group.userData, { blocks, signs, lamps: map.glows.map((g) => ({ x: g.x, y: g.y, z: g.z })), sky: w?.userData.sky, dark(n) { const a = glow.geometry.attributes.aAt, p = body.attributes.position; a.setW(n, 0); a.needsUpdate = true; p.array.fill(0, from[n] * 3, from[n + 1] * 3); p.needsUpdate = true; } });
  group.userData.dispose = () => { group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== worldMat) { if (o.material.map !== halo) o.material.map?.dispose(); o.material.dispose(); } }); };
  return group;
}

// Rain, snow and dust live in a box that follows the camera, entirely on the GPU. Drops die under roofs.
function weather(map) {
  const n = { rain: 1500, snow: 1300, dust: 260 }[map.weather]; if (!n) return null;
  const S = map.size === 's' ? 64 : 128, data = new Uint8Array(S * S * 4), { hw, hd } = map.world; // height map of roofs
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + 0.5) / S * hw * 2 - hw, z = (j + 0.5) / S * hd * 2 - hd, h = map.world.ray(x, 13.9, z, 0, -1, 0, 14, 2); data[(j * S + i) * 4] = h ? Math.max(0, (13.9 - h.t) / 14 * 255) : 0; data[(j * S + i) * 4 + 3] = 255; }
  const sky = (cells) => { let any = false; for (const c of cells) if (c.y1 > 2) for (let j = Math.floor((c.z0 + hd) / hd / 2 * S); j <= (c.z1 + hd) / hd / 2 * S; j++) for (let i = Math.floor((c.x0 + hw) / hw / 2 * S); i <= (c.x1 + hw) / hw / 2 * S; i++) { if (i < 0 || j < 0 || i >= S || j >= S) continue; const x = (i + 0.5) / S * hw * 2 - hw, z = (j + 0.5) / S * hd * 2 - hd, h = map.world.ray(x, 13.9, z, 0, -1, 0, 14, 2); data[(j * S + i) * 4] = h ? Math.max(0, (13.9 - h.t) / 14 * 255) : 0; any = true; } if (any) tex.needsUpdate = true; };
  const tex = new THREE.DataTexture(data, S, S); tex.needsUpdate = true;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const cfg = { rain: [15, 0.007, 0.55, '1.0', 'vec3(0.75,0.8,1.0)', 0.34], snow: [1.3, 0.022, 0.044, '0.0', 'vec3(1.0)', 0.9], dust: [-0.12, 0.018, 0.036, '0.0', 'vec3(1.0,0.86,0.6)', 0.5] }[map.weather];
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uRoof: { value: tex }, uHalf: { value: new THREE.Vector2(hw, hd) } },
    vertexShader: `attribute vec4 aS; uniform float uTime; uniform sampler2D uRoof; uniform vec2 uHalf; varying float vA; varying vec2 vQ;
      void main(){ vec3 B = vec3(26.0, 13.0, 26.0); vec3 p = aS.xyz * B; float sp = ${cfg[0].toFixed(2)} * (0.8 + aS.w * 0.4); p.y -= uTime * sp; p.x += uTime * ${map.weather === 'snow' ? '1.1' : '0.5'} + ${map.weather === 'rain' ? '0.0' : 'sin(uTime * 0.7 + aS.w * 30.0) * 0.6'};
        vec3 c = cameraPosition - B * 0.5; p = mod(p - c, B) + c; p.y = max(p.y, -1.0); float roof = texture2D(uRoof, (p.xz / uHalf + 1.0) * 0.5).r * 14.0; float inside = step(max(abs(p.x) / uHalf.x, abs(p.z) / uHalf.y), 1.0);
        vec3 d = p - cameraPosition; float l = length(d); vA = ${cfg[5].toFixed(2)} * smoothstep(13.0, 7.0, l) * smoothstep(0.5, 1.6, l) * (1.0 - inside * step(p.y, roof - 0.1)); vQ = position.xy;
        ${cfg[3] === '1.0' ? `vec3 side = normalize(cross(d, vec3(0.0, 1.0, 0.0))); p += side * position.x * ${cfg[1]} + vec3(0.02, 1.0, 0.0) * position.y * ${cfg[2]}; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);` : `vec4 q = viewMatrix * vec4(p, 1.0); q.xy += (position.xy - vec2(0.0, 0.5)) * vec2(1.0, 2.0) * ${cfg[1]} * (0.6 + aS.w); gl_Position = projectionMatrix * q;`} }`,
    fragmentShader: `varying float vA; varying vec2 vQ; void main(){ ${cfg[3] === '1.0' ? 'float k = 1.0;' : 'float k = 1.0 - smoothstep(0.5, 1.0, length(vec2(vQ.x, vQ.y * 2.0 - 1.0)));'} if (vA * k < 0.01) discard; gl_FragColor = vec4(${cfg[4]}, vA * k); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.userData.sky = sky; return mesh;
}

// Plan view for the minimap: 8 pixels per metre.
export function minimapImage(map) {
  const { hw, hd } = map.world, k = 8, c = document.createElement('canvas'); c.width = hw * 2 * k; c.height = hd * 2 * k; const x = c.getContext('2d'); x.fillStyle = 'rgba(233,226,208,.17)'; x.fillRect(0, 0, c.width, c.height);
  for (const b of [...map.world.boxes].sort((p, q) => p.y1 - q.y1)) { if (b.mat === 'ground' || b.mat === 'none' || b.y0 > 2 || b.y1 < 0.6) continue; x.fillStyle = b.y1 > 1.5 ? 'rgba(242,236,220,.9)' : 'rgba(242,236,220,.42)'; x.fillRect((b.x0 + hw) * k, (b.z0 + hd) * k, Math.max(2, (b.x1 - b.x0) * k), Math.max(2, (b.z1 - b.z0) * k)); } return c;
}
// Paints the parts of that picture again where something broke.
export function minimapPatch(map, c, cells) {
  const { hw, hd } = map.world, k = 8, x = c.getContext('2d'), seen = new Set(); for (const q of cells) {
    if (q.y0 > 2) continue; const i0 = Math.floor((q.x0 + hw) * k) - 1, j0 = Math.floor((q.z0 + hd) * k) - 1, w = Math.ceil((q.x1 - q.x0) * k) + 2, h = Math.ceil((q.z1 - q.z0) * k) + 2, id = i0 * 9999 + j0; if (seen.has(id)) continue; seen.add(id);
    x.save(); x.beginPath(); x.rect(i0, j0, w, h); x.clip(); x.clearRect(i0, j0, w, h); x.fillStyle = 'rgba(233,226,208,.17)'; x.fillRect(i0, j0, w, h);
    for (const b of [...map.world.query(q.x0 - 0.2, 0, q.z0 - 0.2, q.x1 + 0.2, 4, q.z1 + 0.2)].sort((a, b) => a.y1 - b.y1)) { if (b.mat === 'ground' || b.mat === 'none' || b.y0 > 2 || b.y1 < 0.6) continue; x.fillStyle = b.y1 > 1.5 ? 'rgba(242,236,220,.9)' : 'rgba(242,236,220,.42)'; x.fillRect((b.x0 + hw) * k, (b.z0 + hd) * k, Math.max(2, (b.x1 - b.x0) * k), Math.max(2, (b.z1 - b.z0) * k)); } x.restore();
  }
}

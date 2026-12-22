// Turns a map into one draw call of faceted, light-baked geometry plus lamps, signs, a backdrop and weather.
import * as THREE from 'three';
import { patch, U } from './env.js';
import { Mesher } from '../sim/mesh.js';
import { hex } from '../sim/maps.js';
const MATS = ['asphalt', 'concrete', 'brick', 'plaster', 'wood', 'corrugated', 'metal', 'panel', 'tile', 'snow', 'sand', 'fabric', 'paint', 'carpaint', 'glass', 'rubber', 'leaf', 'water'];
const VARY = { snow: 0.06, sand: 0.07, asphalt: 0.06, leaf: 0.12, plaster: 0.025, concrete: 0.05, brick: 0.03, carpaint: 0.05, metal: 0.05, fabric: 0.05 };
const BUMP = { snow: 0.09, sand: 0.07 };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function flatten(groups, bake) {
  let tris = 0; for (const g of Object.values(groups)) tris += g.i.length / 3;
  const P = new Float32Array(tris * 9), N = new Int8Array(tris * 9), C = new Uint8Array(tris * 9), B = new Uint8Array(tris * 9), T = new Float32Array(tris * 6), M = new Uint8Array(tris * 3); let o = 0, base = 0, k = 0;
  for (const [mat, g] of Object.entries(groups)) {
    const id = MATS.indexOf(mat), vary = VARY[mat] ?? 0.03, bump = BUMP[mat] || 0;
    for (let i = 0; i < g.i.length; i += 3, k++) {
      const a = g.i[i], b = g.i[i + 1], c = g.i[i + 2], p = g.p;
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * g.n[a * 3] + ny * g.n[a * 3 + 1] + nz * g.n[a * 3 + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (bump && ny > 0.7) { nx += (hash(k) - 0.5) * bump * 2; nz += (hash(k + 0.5) - 0.5) * bump * 2; const q = Math.hypot(nx, ny, nz); nx /= q; ny /= q; nz /= q; }
      const tone = 1 + (hash(k * 1.7) - 0.5) * 2 * vary;
      for (const v of [a, b, c]) {
        for (let q = 0; q < 3; q++) { P[o * 3 + q] = p[v * 3 + q]; C[o * 3 + q] = Math.min(255, Math.sqrt(Math.max(0, g.c[v * 3 + q] * tone)) * 255); B[o * 3 + q] = bake ? bake[(base + v) * 3 + q] : 150; }
        N[o * 3] = nx * 127; N[o * 3 + 1] = ny * 127; N[o * 3 + 2] = nz * 127; T[o * 2] = g.u[v * 2]; T[o * 2 + 1] = g.u[v * 2 + 1]; M[o] = id; o++;
      }
    }
    base += g.p.length / 3;
  }
  const geo = new THREE.BufferGeometry(); const at = (n, a, s, z) => geo.setAttribute(n, new THREE.BufferAttribute(a, s, z));
  at('position', P, 3); at('normal', N, 3, true); at('color', C, 3, true); at('aBake', B, 3, true); at('aUv', T, 2); at('aMat', M, 1); geo.computeBoundingSphere(); return geo;
}

let worldMat;
function material() {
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
  const ring = (n, a, b, f) => { for (let i = 0; i < n; i++) { const an = (i + r() * 0.7) / n * 6.283, d = a + r() * (b - a); f(Math.cos(an) * (d + hw), Math.sin(an) * (d + hd), an, i); } };
  const gm = { port: ['asphalt', 0x6a6690], town: ['sand', 0xd0a06c], ice: ['snow', 0xdfe4fa] }[kind]; m.quad(gm[0], [-260, -0.06, 260], [520, 0, 0], [0, 0, -520], hex(gm[1]), { seg: 14, uv: 0.1 });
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
  const g = flatten(m.groups, null), b = g.getAttribute('aBake').array, c = hex(map.ambient.sky).map((v) => Math.sqrt(v * map.ambient.power * 0.85 / 2) * 255); for (let i = 0; i < b.length; i++) b[i] = c[i % 3]; return g;
}

export async function buildWorld(map) {
  const group = new THREE.Group(); let bake = null;
  try { const q = await fetch(`${import.meta.env.BASE_URL}bake/${map.id}.bin`); if (q.ok) bake = new Uint8Array(await q.arrayBuffer()); } catch { /* flat light is still playable */ }
  let total = 0; for (const g of Object.values(map.mesh.groups)) total += g.p.length; if (bake && bake.length !== total) { console.warn('bake size mismatch'); bake = null; }
  const mesh = new THREE.Mesh(flatten(map.mesh.groups, bake), material()); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh);
  const back = new THREE.Mesh(backdrop(map.backdrop, map), material()); back.matrixAutoUpdate = false; group.add(back);
  // Lamp bodies and halos
  const lm = new Mesher(); for (const g of map.glows) lm.box('paint', g.x - g.w / 2, g.y - g.h / 2, g.z - g.d / 2, g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2, hex(g.color).map((v) => Math.min(1, v * 0.7 + 0.3)), { seg: 9 });
  if (map.glows.length) { const g = flatten(lm.groups, null); const mt = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); group.add(new THREE.Mesh(g, mt)); }
  for (const g of map.glows) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: g.color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 })); s.scale.setScalar(Math.max(g.w, g.d) * 1.6 + 0.9); s.position.set(g.x, g.y, g.z); group.add(s); }
  for (const s of map.signs) group.add(signMesh(s));
  const w = weather(map); if (w) group.add(w);
  group.userData.dispose = () => { group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== worldMat) { o.material.map !== halo && o.material.map?.dispose(); o.material.dispose(); } }); };
  return group;
}

// Rain, snow and dust live in a box that follows the camera, entirely on the GPU. Drops die under roofs.
function weather(map) {
  const n = { rain: 1500, snow: 1300, dust: 260 }[map.weather]; if (!n) return null;
  const S = 64, data = new Uint8Array(S * S * 4), { hw, hd } = map.world; // height map of roofs
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + 0.5) / S * hw * 2 - hw, z = (j + 0.5) / S * hd * 2 - hd, h = map.world.ray(x, 13.9, z, 0, -1, 0, 14, 2); data[(j * S + i) * 4] = h ? Math.max(0, (13.9 - h.t) / 14 * 255) : 0; data[(j * S + i) * 4 + 3] = 255; }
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
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; return mesh;
}

// Plan view for the minimap: 8 pixels per metre.
export function minimapImage(map) {
  const { hw, hd } = map.world, k = 8, c = document.createElement('canvas'); c.width = hw * 2 * k; c.height = hd * 2 * k; const x = c.getContext('2d'); x.fillStyle = 'rgba(233,226,208,.17)'; x.fillRect(0, 0, c.width, c.height);
  for (const b of [...map.world.boxes].sort((p, q) => p.y1 - q.y1)) { if (b.mat === 'ground' || b.mat === 'none' || b.y0 > 2 || b.y1 < 0.6) continue; x.fillStyle = b.y1 > 1.5 ? 'rgba(242,236,220,.9)' : 'rgba(242,236,220,.42)'; x.fillRect((b.x0 + hw) * k, (b.z0 + hd) * k, Math.max(2, (b.x1 - b.x0) * k), Math.max(2, (b.z1 - b.z0) * k)); } return c;
}

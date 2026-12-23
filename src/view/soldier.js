// Players as single skinned meshes: seven bones, posed in code from the match state.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from './env.js';
import { paint, gunWorld, gunParts } from './guns.js';
const PEL = 0, CH = 1, HD = 2, TL = 3, SL = 4, TR = 5, SR = 6;
const PIV = [[0, 0.95, 0], [0, 1.04, 0], [0, 1.5, 0], [0.1, 0.92, 0], [0.105, 0.5, 0], [-0.1, 0.92, 0], [-0.105, 0.5, 0]];
const PAR = [-1, 0, 1, 0, 3, 0, 5];
export const F = { x: 0, y: 1, z: 2, yaw: 3, pitch: 4, crouch: 5, alive: 6, dist: 7, ads: 8, reload: 9, sprint: 10, vf: 11, vs: 12, cur: 13, shot: 14, dead: 15, air: 16, melee: 17, hp: 18, slide: 19, eye: 20, veh: 21, seat: 22, N: 23 };
export function snap(e, m, a = new Float32Array(F.N)) {
  const s = Math.sin(e.yaw), k = Math.cos(e.yaw), w = e.w[e.cur];
  a[0] = e.x; a[1] = e.y; a[2] = e.z; a[3] = e.yaw; a[4] = e.pitch + e.rp; a[5] = e.crouch; a[6] = e.alive ? 1 : 0; a[7] = e.dist; a[8] = e.ads; a[9] = e.reloadT > 0 ? 1 - e.reloadT / w.reload : 0; a[10] = e.sprinting ? 1 : 0;
  a[11] = -(e.vx * s + e.vz * k); a[12] = e.vx * k - e.vz * s; a[13] = e.cur; a[14] = Math.min(9, m.time - (e.shotAt ?? -9)); a[15] = e.alive ? 0 : m.time - (e.deadAt ?? m.time); a[16] = e.grounded ? 0 : 1; a[17] = Math.max(0, e.meleeT); a[18] = e.hp; a[19] = Math.max(0, e.slide); a[20] = e.eye; a[21] = e.veh ? e.veh.id + 1 : 0; a[22] = e.seat; return a;
}

const tag = (g, b) => { const n = g.attributes.position.count, i = new Uint8Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = b; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g; };
export const limb = (a, b, r0, r1, s = 6) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, s).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); };
const taper = (w, h, d, x, y, z, top = 0.85, td = top) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * top); p.setZ(i, p.getZ(i) * td); } return g.translate(x, y, z); };

export const KITS = {
  kestrel: { cloth: 0x5d7892, cloth2: 0x4a6078, vest: 0x33425c, gear: 0x2a3348, accent: 0x62c4f5, skin: 0xd9a07c, helm: 0x4c6680, boot: 0x1d2230 },
  jackal: { cloth: 0x7a5445, cloth2: 0x5c3d38, vest: 0x3a2b33, gear: 0x261e28, accent: 0xff6a3d, skin: 0xc68b66, helm: 0x5a3a35, boot: 0x201a20 },
};
// No two people look alike: what someone wears follows from their class, the rest from a number of their own. The side always shows in the cloth and the accent colour.
const SKIN = [0xe8b896, 0xd9a07c, 0xc68b66, 0xa06a48, 0x7a4e34, 0x5a3826], HAIR = [0x2a1f1c, 0x4a3020, 0x8a6238, 0x1c1a20, 0x6a6460];
const HEADS = { assault: ['helmet', 'ops', 'visor', 'cap'], engineer: ['beanie', 'helmet', 'cap', 'welder'], support: ['helmet', 'boonie', 'cap', 'ops'], recon: ['hood', 'boonie', 'hood', 'shemagh'] };
const PACKS = { assault: ['none', 'slim', 'roll'], engineer: ['tools', 'rocket', 'tools'], support: ['medic'], recon: ['cloak', 'radio', 'cloak'] };
const mix = (a, b, t) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return o; };
export const LOOKS = 12; // per class
export const lookOf = (cls, n) => ({ cls: HEADS[cls] ? cls : 'assault', n: Math.abs(n | 0) % LOOKS });
// Cuts every triangle in four, so a camouflage pattern has something to sit on.
function quarter(g) { const p = (g.index ? g.toNonIndexed() : g).attributes.position, o = [], v = (i) => [p.getX(i), p.getY(i), p.getZ(i)], m = (a, b) => a.map((q, i) => (q + b[i]) / 2); for (let i = 0; i < p.count; i += 3) { const a = v(i), b = v(i + 1), c = v(i + 2), d = m(a, b), e = m(b, c), f = m(c, a); for (const t of [a, d, f, d, b, e, f, e, c, d, e, f]) o.push(...t); } return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); }
const geos = {};
function bodyGeo(kit, look) {
  const { cls, n } = look, key = kit + cls + n; if (geos[key]) return geos[key]; const K = KITS[kit], o = []; let q = (n * 7919 + cls.length * 104729 + cls.charCodeAt(0) * 31 + (kit === 'jackal' ? 577 : 0)) >>> 0; const rnd = () => { q = (Math.imul(q ^ (q >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return (q >>> 8) / 16777216; }, of = (l) => l[(rnd() * l.length) | 0];
  const head = HEADS[cls][n % 4], pack = of(PACKS[cls]), shade = (rnd() - 0.45) * 0.5, tone = (c) => (shade > 0 ? mix(c, 0xd8cdb4, shade * 0.55) : mix(c, 0x14161c, -shade)), skin = of(SKIN), hair = of(HAIR), mask = head === 'shemagh' ? 1 : rnd() < 0.3 ? 2 : 0, bare = rnd() < 0.38, gloves = rnd() < 0.7, big = 0.92 + rnd() * 0.2, pads = rnd() < 0.65, trousers = rnd() < 0.4 ? mix(K.cloth2, kit === 'jackal' ? 0x8a7a5c : 0x8a8f94, 0.5) : tone(K.cloth2), vestC = rnd() < 0.35 ? mix(K.vest, 0x7a6e54, 0.45) : K.vest;
  const c = { ...K, cloth: tone(K.cloth), cloth2: tone(K.cloth2), vest: vestC, skin, helm: tone(K.helm) }, camo = [c.cloth, mix(c.cloth, 0x15161a, 0.36), mix(c.cloth, 0xd8cdb4, 0.3)], camoL = [trousers, mix(trousers, 0x15161a, 0.3), mix(trousers, 0xd8cdb4, 0.2)], plain = rnd() < 0.35;
  const add = (b, g, col) => { const cam = Array.isArray(col); if (cam && !plain) g = quarter(g); g = paint(g, cam ? col[0] : col); if (cam && !plain) { const p = g.attributes.position, a = g.attributes.color, C = col.map((h) => new THREE.Color(h)); for (let i = 0; i < p.count; i += 3) { const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2), y = p.getY(i) + p.getY(i + 1) + p.getY(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), v = Math.sin(x * 9 + n * 2.1 + Math.sin(y * 7 + z * 5) * 2) + Math.sin(y * 6 - z * 8 + n), t = C[v > 0.75 ? 1 : v < -0.85 ? 2 : 0]; for (let k = i; k < i + 3; k++) a.setXYZ(k, t.r, t.g, t.b); } } o.push(tag(g, b)); };
  const box = (b, w, h, d, x, y, z, col, r = 0) => add(b, (r ? new THREE.BoxGeometry(w, h, d).rotateX(r) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z), col), W = big;
  add(PEL, taper(0.33 * W, 0.2, 0.22 * W, 0, 0.96, 0, 1.02), camoL); box(PEL, 0.35 * W, 0.05, 0.24 * W, 0, 1.04, 0, c.gear); box(PEL, 0.09, 0.15, 0.08, 0.2 * W, 0.93, 0, c.gear); box(PEL, 0.08, 0.12, 0.07, -0.19 * W, 0.97, 0.05, c.gear);
  add(CH, taper(0.34 * W, 0.24, 0.22 * W, 0, 1.16, 0, 1.14, 1.05), camo); add(CH, taper(0.42 * W, 0.24, 0.24 * W, 0, 1.38, 0, 0.8, 0.8), camo);
  // Vest: a full plate carrier, a light chest rig, or for a medic one with a white cross.
  const rig = cls === 'recon' || (cls !== 'support' && rnd() < 0.3), fz = -0.115 * W - 0.02; if (rig) { box(CH, 0.36 * W, 0.12, 0.05, 0, 1.2, fz, c.vest); for (const x of [-0.12, 0.12]) { box(CH, 0.045, 0.3, 0.03, x, 1.36, fz + 0.015, c.vest); box(CH, 0.045, 0.34, 0.03, x, 1.33, 0.12 * W, c.vest); } box(CH, 0.37 * W, 0.06, 0.21 * W + 0.04, 0, 1.17, 0, c.vest); }
  else { add(CH, taper(0.33 * W, 0.36, 0.07, 0, 1.29, fz, 0.86, 0.8), c.vest); add(CH, taper(0.33 * W, 0.38, 0.07, 0, 1.29, -fz, 0.86, 0.8), c.vest); box(CH, 0.39 * W, 0.16, 0.2, 0, 1.19, 0, c.vest); }
  const pz = fz - 0.05, pn = 2 + ((rnd() * 3) | 0); for (let i = 0; i < pn; i++) box(CH, 0.24 / pn + 0.01, 0.13, 0.055, (i - (pn - 1) / 2) * (0.3 / pn), 1.17, pz, c.gear);
  if (cls === 'support') { box(CH, 0.1, 0.1, 0.016, 0.075, 1.36, fz - 0.036, 0x2f7d5c); box(CH, 0.07, 0.022, 0.01, 0.075, 1.36, fz - 0.047, 0xf4f1ea); box(CH, 0.022, 0.07, 0.01, 0.075, 1.36, fz - 0.047, 0xf4f1ea); } else { box(CH, 0.12, 0.045, 0.02, -0.05, 1.37, fz - 0.04, c.accent); box(CH, 0.05, 0.11, 0.045, 0.11, 1.36, fz - 0.035, c.gear); }
  if (cls === 'engineer') { for (const x of [-0.13, -0.07]) add(PEL, limb([x, 0.86, -0.13 * W], [x, 1.02, -0.13 * W], 0.012, 0.014, 5), x < -0.1 ? 0xc9a13b : 0x9aa0a6); box(PEL, 0.16, 0.1, 0.05, -0.1, 0.92, -0.115 * W, 0x6b4a2c); }
  if (cls === 'assault' && rnd() < 0.6) for (let i = 0; i < 4; i++) add(CH, new THREE.SphereGeometry(0.03, 6, 4).translate(-0.13 + i * 0.085, 1.27, pz + 0.005), i % 2 ? 0x5a6a3c : 0x8a8f94); // grenades across the chest
  // Back
  const bz = 0.12 * W + 0.045; if (pack === 'slim' || pack === 'roll') { add(CH, taper(0.28, 0.32, 0.12, 0, 1.31, bz + 0.05, 0.85, 0.8), c.cloth2); box(CH, 0.2, 0.12, 0.06, 0, 1.23, bz + 0.13, c.gear); if (pack === 'roll') add(CH, limb([-0.16, 1.49, bz + 0.04], [0.16, 1.49, bz + 0.04], 0.045, 0.045), c.accent); }
  else if (pack === 'medic') { add(CH, taper(0.34, 0.4, 0.17, 0, 1.3, bz + 0.07, 0.9, 0.85), 0x2f7d5c); box(CH, 0.2, 0.055, 0.012, 0, 1.32, bz + 0.155, 0xf4f1ea); box(CH, 0.055, 0.2, 0.012, 0, 1.32, bz + 0.155, 0xf4f1ea); add(CH, limb([-0.17, 1.52, bz + 0.05], [0.17, 1.52, bz + 0.05], 0.05, 0.05), 0xd9d2c0); }
  else if (pack === 'tools' || pack === 'rocket') { box(CH, 0.3, 0.3, 0.14, 0, 1.28, bz + 0.05, 0x5c5138); box(CH, 0.32, 0.04, 0.15, 0, 1.34, bz + 0.05, c.accent); if (pack === 'rocket') for (const x of [-0.08, 0.07]) { add(CH, limb([x, 1.2, bz + 0.15], [x, 1.62, bz + 0.13], 0.035, 0.035), 0x55603c); add(CH, limb([x, 1.62, bz + 0.13], [x, 1.76, bz + 0.12], 0.045, 0.008), 0x6d7a48); } else { add(CH, limb([-0.12, 1.18, bz + 0.14], [-0.1, 1.62, bz + 0.12], 0.014, 0.014, 5), 0x9aa0a6); box(CH, 0.12, 0.05, 0.05, -0.1, 1.63, bz + 0.12, 0xb5442c); } }
  else if (pack === 'radio') { box(CH, 0.26, 0.32, 0.12, 0, 1.3, bz + 0.05, 0x46503a); box(CH, 0.2, 0.05, 0.13, 0, 1.42, bz + 0.05, 0x22262a); add(CH, limb([0.1, 1.45, bz + 0.05], [0.16, 2.05, bz + 0.12], 0.007, 0.003, 4), 0x15171a); }
  else if (pack === 'cloak') for (let i = 0; i < 16; i++) { const a = -1.5 + (i % 8) / 7 * 3, y = i < 8 ? 1.44 : 1.24, l = 0.2 + rnd() * 0.14, x = Math.sin(a) * 0.23 * W, z = Math.cos(a) * 0.17 * W; box(CH, 0.1, l, 0.02, x, y - l / 2 + 0.06, z + 0.02, i % 3 ? camo[i % 3] : mix(c.cloth, 0x5c6a3a, 0.5), -0.12 + rnd() * 0.2); }
  // Arms hold a rifle: right hand on the grip, left hand on the handguard.
  const fore = bare ? c.skin : camo, hand = gloves ? c.boot : c.skin, A = 0.9 + (W - 0.92) * 1.1; for (const x of [0.23, -0.23]) add(CH, new THREE.IcosahedronGeometry(0.095 * A, 0).translate(x, 1.43, 0), camo);
  add(CH, limb([0.24, 1.42, 0], [0.31, 1.18, -0.04], 0.068 * A, 0.054 * A), camo); add(CH, limb([0.31, 1.19, -0.03], [0.13, 1.26, -0.24], 0.053 * A, 0.04), fore); add(CH, limb([-0.24, 1.42, 0], [-0.24, 1.2, -0.2], 0.068 * A, 0.054 * A), camo); add(CH, limb([-0.24, 1.21, -0.19], [0.06, 1.31, -0.49], 0.053 * A, 0.04), fore);
  box(CH, 0.03, 0.09, 0.1, -0.31, 1.38, 0, c.accent); box(CH, 0.03, 0.09, 0.1, 0.315, 1.36, 0, c.accent); box(CH, 0.07, 0.09, 0.09, 0.115, 1.27, -0.27, hand); box(CH, 0.08, 0.07, 0.1, 0.09, 1.31, -0.52, hand); if (rnd() < 0.4) add(CH, limb([-0.05, 1.267, -0.34], [-0.03, 1.274, -0.36], 0.05, 0.05), 0x15171a); // a watch
  // Head
  const dome = (r, col, y = 1.695, cut = 1.75) => add(HD, new THREE.SphereGeometry(r, 10, 6, 0, 6.283, 0, cut).scale(1, 1, 1.12).translate(0, y, 0.012), col), brim = (r0, r1, h, y, col, z = 0.012) => add(HD, new THREE.CylinderGeometry(r0, r1, h, 10).scale(1, 1, 1.12).translate(0, y, z), col), shades = (col, y = 1.665) => { box(HD, 0.15, 0.036, 0.03, 0, y, -0.105, c.gear); box(HD, 0.13, 0.026, 0.01, 0, y, -0.122, col); }, ears = () => { for (const x of [-0.105, 0.105]) box(HD, 0.045, 0.09, 0.07, x, 1.64, 0.01, c.gear); };
  add(HD, new THREE.CylinderGeometry(0.06, 0.075, 0.12, 6).translate(0, 1.53, 0), mask ? (mask === 1 ? 0xb8a888 : c.gear) : c.skin); add(HD, taper(0.165, 0.19, 0.2, 0, 1.64, -0.005, 1.0), mask === 2 ? c.gear : c.skin); if (mask === 2) box(HD, 0.15, 0.035, 0.01, 0, 1.668, -0.104, c.skin); else if (!mask) { box(HD, 0.03, 0.045, 0.03, 0, 1.635, -0.112, c.skin); if (rnd() < 0.42) { box(HD, 0.17, 0.05, 0.19, 0, 1.575, -0.012, hair); box(HD, 0.09, 0.016, 0.012, 0, 1.612, -0.108, hair); } }
  for (const x of [-0.04, 0.04]) box(HD, 0.026, 0.014, 0.006, x, 1.668, -0.108, 0x17181c);
  if (head === 'helmet' || head === 'visor' || head === 'welder') { dome(0.145, head === 'welder' ? 0xd9a62e : c.helm); brim(0.15, 0.157, 0.03, 1.69, c.cloth2); box(HD, 0.05, 0.04, 0.05, 0, 1.76, -0.15, c.gear); if (head === 'visor') { box(HD, 0.17, 0.085, 0.03, 0, 1.655, -0.118, mix(c.accent, 0x101318, 0.45)); box(HD, 0.15, 0.015, 0.01, 0, 1.68, -0.136, c.accent); } else if (head === 'welder') { box(HD, 0.15, 0.06, 0.05, 0, 1.75, -0.14, 0x22262a, -0.3); box(HD, 0.12, 0.034, 0.01, 0, 1.752, -0.17, 0x3f8f7a, -0.3); } else if (rnd() < 0.6) { box(HD, 0.16, 0.052, 0.05, 0, 1.742, -0.135, c.gear, -0.25); box(HD, 0.14, 0.034, 0.01, 0, 1.746, -0.163, c.accent, -0.25); } else shades(c.accent); if (cls === 'support') { brim(0.151, 0.154, 0.035, 1.735, 0xf4f1ea); box(HD, 0.05, 0.05, 0.012, 0.0, 1.8, 0.14, 0x2f7d5c); } box(HD, 0.02, 0.1, 0.02, 0.09, 1.6, -0.04, c.gear); box(HD, 0.02, 0.1, 0.02, -0.09, 1.6, -0.04, c.gear); }
  else if (head === 'ops') { dome(0.14, c.helm, 1.705, 1.5); box(HD, 0.02, 0.04, 0.2, 0.135, 1.72, 0.01, c.gear); box(HD, 0.02, 0.04, 0.2, -0.135, 1.72, 0.01, c.gear); ears(); box(HD, 0.045, 0.05, 0.03, 0, 1.77, -0.15, c.gear); for (const x of [-0.035, 0.035]) add(HD, limb([x, 1.81, -0.13], [x, 1.83, -0.23], 0.024, 0.028), 0x22262a); box(HD, 0.09, 0.05, 0.05, 0, 1.75, 0.165, c.gear); shades(0x2a3038); add(HD, limb([-0.1, 1.62, -0.02], [-0.03, 1.59, -0.13], 0.007, 0.006, 4), 0x15171a); }
  else if (head === 'cap') { const col = rnd() < 0.5 ? c.accent : c.helm, back = rnd() < 0.3 ? -1 : 1; dome(0.122, mix(col, 0x20242c, 0.35), 1.7, 1.6); box(HD, 0.15, 0.015, 0.12, 0, 1.712, -0.17 * back + 0.01, mix(col, 0x20242c, 0.55), -0.12 * back); box(HD, 0.17, 0.08, 0.06, 0, 1.655, 0.085, hair); if (rnd() < 0.7) { ears(); add(HD, new THREE.TorusGeometry(0.125, 0.012, 5, 10, Math.PI).translate(0, 1.7, 0.01), c.gear); } if (rnd() < 0.6) shades(0x22262a); }
  else if (head === 'beanie') { const col = rnd() < 0.5 ? c.gear : mix(c.accent, 0x20242c, 0.5); dome(0.122, col, 1.7, 1.6); brim(0.121, 0.123, 0.045, 1.71, mix(col, 0xffffff, 0.12)); box(HD, 0.17, 0.05, 0.05, 0, 1.65, 0.085, hair); if (rnd() < 0.6) { box(HD, 0.15, 0.045, 0.04, 0, 1.735, -0.125, c.gear, -0.2); box(HD, 0.13, 0.03, 0.01, 0, 1.738, -0.147, 0xd9a62e, -0.2); } }
  else if (head === 'boonie') { dome(0.118, c.cloth, 1.72, 1.57); brim(0.122, 0.125, 0.05, 1.725, camo); brim(0.2, 0.215, 0.014, 1.705, camo); brim(0.124, 0.126, 0.02, 1.73, c.accent); box(HD, 0.17, 0.06, 0.05, 0, 1.655, 0.085, hair); if (rnd() < 0.4) shades(0x22262a); }
  else if (head === 'hood') { add(HD, new THREE.SphereGeometry(0.142, 9, 7).scale(1, 1.1, 1).translate(0, 1.675, 0.055), mix(c.cloth, 0x15161a, 0.7)); add(HD, new THREE.SphereGeometry(0.158, 9, 7, Math.PI / 2 + 0.75, 4.78).rotateY(Math.PI).scale(1, 1.12, 1.1).translate(0, 1.67, 0.02), camo); for (let i = 0; i < 12; i++) { const a = 1.1 + rnd() * 4.1, y = 1.62 + rnd() * 0.18, r = 0.17; box(HD, 0.035 + rnd() * 0.03, 0.06 + rnd() * 0.05, 0.03, Math.sin(a) * r, y, -Math.cos(a) * r * 1.05 + 0.02, i % 2 ? mix(c.cloth, 0x5c6a3a, 0.5) : camo[i % 3], rnd() * 0.5); } shades(c.accent); }
  else { const col = 0xb8a888; dome(0.128, col, 1.695, 1.75); add(HD, new THREE.CylinderGeometry(0.115, 0.14, 0.1, 9).translate(0, 1.565, -0.005), col); box(HD, 0.17, 0.06, 0.04, 0, 1.6, -0.1, mix(col, c.accent, 0.35)); brim(0.13, 0.131, 0.022, 1.72, c.accent); shades(0x22262a); }
  for (const [T, S, s] of [[TL, SL, 1], [TR, SR, -1]]) {
    const x = s * 0.1; add(T, limb([x, 0.97, 0], [x + s * 0.005, 0.5, 0], 0.098 * W, 0.068 * W), camoL); if (s > 0 || rnd() < 0.4) box(T, 0.07, 0.12, 0.13, x + s * 0.085 * W, 0.75, 0, c.gear); if (s > 0 && cls === 'support') box(T, 0.016, 0.05, 0.05, x + s * (0.085 * W + 0.036), 0.76, 0, 0xf4f1ea); add(S, limb([x + s * 0.005, 0.53, 0], [x + s * 0.005, 0.14, 0.02], 0.068 * W, 0.05), camoL); if (pads) add(S, taper(0.11, 0.13, 0.05, x + s * 0.005, 0.5, -0.06, 0.8), c.gear);
    add(S, taper(0.1, 0.16, 0.13, x + s * 0.005, 0.14, 0.015, 0.95), c.boot); box(S, 0.1, 0.08, 0.25, x + s * 0.005, 0.04, -0.04, n % 3 ? c.boot : 0x5a4432);
  }
  const g = mergeGeometries(o); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); return (geos[key] = g);
}
const gunMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'plain'); gunMat.emissive.set(0x0b0c12);
const wrapA = (a) => { a = (a + Math.PI) % 6.283185; return a < 0 ? a + Math.PI : a - Math.PI; }, lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);

export class Soldier {
  constructor(scene, kit, look, rim) {
    const mat = patch(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { u: { uRim: { value: new THREE.Color(rim) }, uShade: { value: 1 }, uFlash: { value: 0 } } } }), 'body');
    this.u = mat.userData.u; this.bones = PIV.map((p, i) => { const b = new THREE.Bone(), q = PAR[i] < 0 ? [0, 0, 0] : PIV[PAR[i]]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); this['r' + i] = b.position.clone(); return b; }); PAR.forEach((q, i) => q >= 0 && this.bones[q].add(this.bones[i]));
    this.mesh = new THREE.SkinnedMesh(bodyGeo(kit, look), mat); this.root = new THREE.Group(); this.root.add(this.mesh); this.mesh.add(this.bones[0]); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.gun = new THREE.Mesh(gunWorld('carbine'), gunMat); this.gun.castShadow = true; this.bones[CH].add(this.gun); this.gid = ''; this.fall = Math.random() * 6.283; this.kit = kit; this.look = look; this.lean = 0; scene.add(this.root); this.muzzle = new THREE.Vector3(); this.off = 0;
  }
  dress(cls) { if (!cls || cls === this.look.cls) return; this.look = lookOf(cls, this.look.n); this.mesh.geometry = bodyGeo(this.kit, this.look); } // someone may pick another class when they come back
  setGun(id, att) { const k = id + att.join(); if (k === this.gid) return; this.gid = k; this.gun.geometry = gunWorld(id, att); this.len = gunParts(id, att).len; }
  // seat: how someone sits in a vehicle, { yaw, own, stand }, or nothing when on foot.
  pose(a, t, seat = null) {
    this.gun.visible = !seat || !!seat.own; if (seat && a[F.alive]) { this.sit(a, t, seat); return; }
    const B = this.bones, dead = !a[F.alive], cr = a[F.crouch]; this.root.visible = !(dead && a[F.dead] > 6); if (!this.root.visible) return;
    this.root.position.set(a[0], a[1], a[2]); this.root.rotation.set(0, a[3], 0, 'YXZ');
    const sp = Math.hypot(a[F.vf], a[F.vs]), run = Math.min(1, sp / 6.4), ph = a[F.dist] * (a[F.sprint] ? 2.75 : 3.5), fw = sp > 0.3 ? a[F.vf] / sp : 0, sd = sp > 0.3 ? a[F.vs] / sp : 0, amp = dead ? 0 : Math.min(1, sp / 3) * (a[F.sprint] ? 0.95 : 0.55 + run * 0.15);
    B[PEL].position.y = 0.95 - cr * 0.4 + (dead ? 0 : Math.abs(Math.cos(ph)) * 0.05 * Math.min(1, sp / 3) + Math.sin(t * 1.7 + this.fall) * 0.004); B[PEL].rotation.set(0, sd * 0.35 * Math.min(1, sp / 3) * (fw < -0.2 ? -1 : 1) * -1, 0); B[PEL].position.z = cr * 0.06;
    for (const [T, S, o] of [[TL, SL, 0], [TR, SR, Math.PI]]) {
      const s = Math.sin(ph + o), c = Math.cos(ph + o), front = T === TL ? 1 : 0;
      let th = s * amp * fw + cr * (front ? 1.35 : 0.35), kn = Math.max(0, c * fw + 0.25) * amp * 1.25 + cr * (front ? 1.45 : 1.55), si = s * amp * sd * 0.6;
      if (a[F.air] && !dead) { th = front ? 0.75 : 0.1; kn = front ? 1.1 : 0.7; si = 0; } if (a[F.slide] > 0) { th = front ? 1.5 : 0.9; kn = front ? 0.1 : 1.5; }
      B[T].rotation.set(th, 0, si); B[S].rotation.x = -kn;
    }
    const kick = Math.max(0, 1 - a[F.shot] / 0.09), rl = a[F.reload], rw = rl > 0 ? Math.sin(Math.min(1, rl * 1.15) * Math.PI) : 0, sq = a[F.sprint] * (rl > 0 ? 0 : 1); this.off = lerp(this.off, sq, 0.2);
    const pit = dead ? 0 : a[F.pitch]; B[CH].rotation.set(pit * 0.75 - (a[F.sprint] ? 0.28 : 0.06 + cr * 0.1) + kick * 0.03, -B[PEL].rotation.y + Math.sin(ph) * 0.09 * run, 0, 'YXZ'); B[HD].rotation.set(pit * 0.25 + (a[F.sprint] ? 0.2 : 0.05), 0, a[F.ads] * 0.14 * (1 - this.off), 'YXZ');
    const g = this.gun, m = a[F.melee] > 0.3 ? 1 : 0; g.position.set(0.115 - this.off * 0.03, 0.3 + a[F.ads] * 0.035 - this.off * 0.06, -0.27 + kick * 0.045 - m * 0.18); g.rotation.set(0.04 - this.off * 0.55 + rw * 0.45, this.off * 0.75 + m * 0.8, rw * 0.5); g.scale.setScalar(1.08);
    if (dead) {
      const d = a[F.dead], k = smooth(Math.min(1, d / 0.55)), b = d > 0.55 ? Math.sin(Math.min(1, (d - 0.55) / 0.22) * Math.PI) * 0.06 : 0, back = Math.cos(this.fall) >= -0.2 ? 1 : -1;
      this.root.rotation.set(back * (1.5 * k - b), a[3] + Math.sin(this.fall) * 0.8 * k, Math.sin(this.fall * 3) * 0.2 * k, 'YXZ'); this.root.position.y = a[1] + Math.sin(k * Math.PI) * 0.06 + 0.13 * k - Math.max(0, d - 4.6) * 0.5;
      B[TL].rotation.x = -back * 0.35 * k; B[SL].rotation.x = -0.75 * k; B[TR].rotation.x = -back * 0.1 * k; B[SR].rotation.x = -0.3 * k; B[HD].rotation.x = back * 0.35 * k; B[HD].rotation.y = 0.5 * k; g.position.set(0.3 * k + 0.115, 0.3 - 0.1 * k, -0.27 - 0.15 * k); g.rotation.set(0.2, 0.9 * k, 1.2 * k);
    }
  }
  sit(a, t, q) {
    const B = this.bones, st = q.stand, bob = Math.sin(t * 9 + this.fall) * 0.006; this.root.visible = true; this.root.position.set(a[0], a[1], a[2]); this.root.rotation.set(0, q.yaw, 0, 'YXZ'); B[PEL].position.y = (st ? 0.8 : 0.42) + bob; B[PEL].position.z = st ? 0.05 : 0.02; B[PEL].rotation.set(0, 0, 0);
    for (const [T, S, s] of [[TL, SL, 1], [TR, SR, -1]]) { B[T].rotation.set(st ? 0.45 : 1.42, 0, s * 0.12); B[S].rotation.x = st ? -0.8 : -1.15; } const tw = q.own ? wrapA(a[F.yaw] - q.yaw) : 0, pit = q.own ? a[F.pitch] : st ? (q.pitch || 0) * 0.6 : 0; B[CH].rotation.set(pit * 0.7 - (st ? 0.05 : 0.02), Math.max(-1.9, Math.min(1.9, tw)), 0, 'YXZ'); B[HD].rotation.set(pit * 0.3, q.own ? 0 : Math.sin(t * 0.7 + this.fall) * 0.25, 0, 'YXZ');
    const kick = Math.max(0, 1 - a[F.shot] / 0.09); this.gun.position.set(0.115, 0.3 + a[F.ads] * 0.035, -0.27 + kick * 0.045); this.gun.rotation.set(0.04, 0, 0); this.gun.scale.setScalar(1.08);
  }
  muzzlePos(out) { this.gun.updateWorldMatrix(true, false); return out.set(0, 0.005, -(this.len || 0.6) - 0.02).applyMatrix4(this.gun.matrixWorld); }
  dispose() { this.root.removeFromParent(); this.mesh.material.dispose(); this.mesh.skeleton.dispose(); }
}

// Vehicles, supply crates, sensors and shells: low-poly models built in code, and what moves on them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from './env.js';
import { paint } from './guns.js';
import { limb } from './soldier.js';
import { VEHICLES } from '../sim/vehicles.js';
const PI = Math.PI, R = Math.random, r2 = (a) => (R() - 0.5) * 2 * a, lerp = (a, b, t) => a + (b - a) * t;
// Side view (points are [back, up]) pulled across the width, with a small bevel that catches light.
function side(pts, w, x, c, b = 0.035) { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); return paint(new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 }).rotateY(-PI / 2).translate(x + w / 2 - b, 0, 0), c); }
// Top view (points are [right, back]) pulled upwards; the top is `t` times as big as the bottom.
function top(pts, y0, y1, c, t = 0.86, cz = 0) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > (y1 - y0) / 2) { p.setX(i, p.getX(i) * t); p.setZ(i, (p.getZ(i) - cz) * t + cz); } return paint(g.translate(0, y0, 0), c); }
const B = (w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c);
const L = (a, b, r, c, s = 6, r1 = r) => paint(limb(a, b, r, r1, s), c);
const disc = (r, h, x, y, z, c, s = 14, r1 = r) => paint(new THREE.CylinderGeometry(r1, r, h, s).translate(x, y, z), c);
const wheel = (r, w, hub) => { const o = [paint(new THREE.CylinderGeometry(r, r, w * 0.72, 14).rotateZ(PI / 2), 0x22222c)]; for (const s of [-1, 1]) o.push(paint(new THREE.CylinderGeometry(s > 0 ? r * 0.84 : r, s > 0 ? r : r * 0.84, w * 0.14, 14).rotateZ(PI / 2).translate(-s * w * 0.43, 0, 0), 0x2c2c38), paint(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w * 0.06, 8).rotateZ(PI / 2).translate(s * w * 0.51, 0, 0), hub), paint(new THREE.CylinderGeometry(r * 0.2, r * 0.24, w * 0.12, 6).rotateZ(PI / 2).translate(s * w * 0.55, 0, 0), 0x2a2a36)); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; o.push(paint(new THREE.BoxGeometry(w * 0.9, 0.045, 0.07).translate(0, r, 0).rotateX(a), 0x1b1b24)); } return mergeGeometries(o); };
const mgGeo = (shield, c) => mergeGeometries([B(0.09, 0.13, 0.52, 0, 0, 0.05, 0x343848), L([0, 0.01, -0.2], [0, 0.01, -1.05], 0.022, 0x23252f), L([0, 0.01, -0.25], [0, 0.01, -0.75], 0.038, 0x3c4152, 8), L([0, 0.01, -1.02], [0, 0.01, -1.14], 0.034, 0x23252f), B(0.22, 0.2, 0.3, -0.18, -0.03, 0.05, 0x59624a), B(0.03, 0.12, 0.03, 0.06, -0.02, 0.36, 0x23252f), B(0.03, 0.12, 0.03, -0.06, -0.02, 0.36, 0x23252f), L([0, -0.06, 0], [0, -0.26, 0], 0.035, 0x23252f), ...(shield ? [B(0.3, 0.42, 0.035, 0.24, 0.06, -0.28, c.body, 0.12, -0.24), B(0.3, 0.42, 0.035, -0.24, 0.06, -0.28, c.body, 0.12, 0.24)] : [])]);

// Paint for each side, so nobody has to read a label to know whose it is.
export const LIVERY = {
  kestrel: { body: 0x5c7690, dark: 0x40566f, trim: 0x2c3a50, accent: 0x62c4f5, hub: 0x7f97ae, bag: 0x8a8468 },
  jackal: { body: 0x8d5a40, dark: 0x6a4030, trim: 0x3b2a2c, accent: 0xff6a3d, hub: 0xa98468, bag: 0x7d6a50 },
};
const lampF = 0xfff0c8, lampB = 0xff4a35, GUNM = 0x343848, DARK = 0x23252f;
const MODEL = {
  jeep(c) {
    const o = [B(1.42, 0.13, 3.3, 0, 0.5, 0, c.trim), side([[-1.74, 0.55], [-1.74, 0.86], [-1.6, 0.95], [-0.72, 1.04], [-0.66, 0.55]], 1.14, 0, c.body), side([[-1.8, 0.42], [-1.84, 0.62], [-1.74, 0.62], [-1.7, 0.42]], 1.7, 0, c.trim), B(0.86, 0.2, 0.05, 0, 0.76, -1.765, DARK), side([[-1.2, 0.99], [-1.15, 1.05], [-0.82, 1.08], [-0.8, 1.03]], 0.5, 0, c.dark, 0.02)];
    for (const s of [-1, 1]) {
      o.push(side([[-1.72, 0.76], [-1.6, 0.93], [-0.72, 0.97], [-0.56, 0.7], [-0.68, 0.7], [-0.8, 0.86], [-1.48, 0.84], [-1.6, 0.72]], 0.36, s * 0.72, c.body, 0.02), side([[-0.6, 0.45], [-0.6, 1.0], [-0.34, 0.8], [0.42, 0.8], [0.62, 1.03], [1.74, 1.03], [1.74, 0.72], [1.62, 0.72], [1.5, 0.88], [0.86, 0.88], [0.7, 0.66], [0.66, 0.45]], 0.13, s * 0.72, c.body, 0.02), side([[0.62, 0.84], [0.62, 1.05], [1.76, 1.05], [1.76, 0.84]], 0.3, s * 0.72, c.dark, 0.02));
      o.push(disc(0.1, 0.05, 0, 0, 0, lampF, 10).rotateX(PI / 2).translate(s * 0.5, 0.79, -1.79), B(0.14, 0.09, 0.03, s * 0.66, 0.8, 1.76, lampB), L([s * 0.6, 1.02, -0.68], [s * 0.54, 1.52, -0.5], 0.028, c.trim), L([s * 0.68, 1.0, 0.62], [s * 0.58, 1.66, 0.5], 0.036, c.trim), L([s * 0.58, 1.66, 0.5], [s * 0.6, 1.62, 1.28], 0.036, c.trim), L([s * 0.6, 1.62, 1.28], [s * 0.7, 1.0, 1.58], 0.036, c.trim), L([s * 0.62, 0.55, -0.2], [s * 0.78, 0.48, 0.25], 0.03, c.trim));
      o.push(B(0.46, 0.13, 0.48, s * 0.38, 0.72, 0.12, c.trim), B(0.46, 0.5, 0.12, s * 0.38, 0.98, 0.42, c.trim, 0.16), B(0.4, 0.05, 0.1, s * 0.38, 1.24, 0.45, c.accent, 0.16), B(0.014, 0.12, 0.9, s * 0.795, 0.93, 1.1, c.accent), B(0.06, 0.16, 0.12, s * 0.86, 1.12, -0.62, c.trim));
    }
    o.push(L([-0.54, 1.52, -0.5], [0.54, 1.52, -0.5], 0.03, c.trim), L([-0.58, 1.66, 0.5], [0.58, 1.66, 0.5], 0.036, c.trim), L([-0.6, 1.62, 1.28], [0.6, 1.62, 1.28], 0.036, c.trim), B(1.18, 0.16, 0.22, 0, 0.98, -0.6, DARK), paint(new THREE.TorusGeometry(0.15, 0.018, 5, 14).rotateX(-0.5).translate(-0.4, 1.08, -0.4), DARK), L([-0.4, 1.06, -0.42], [-0.4, 0.96, -0.6], 0.02, DARK), B(1.2, 0.1, 1.1, 0, 0.6, 1.12, c.dark), L([0, 0.65, 0.75], [0, 1.72, 0.75], 0.055, GUNM, 8), paint(new THREE.TorusGeometry(0.3, 0.03, 5, 16).rotateX(PI / 2).translate(0, 1.68, 0.75), GUNM), B(0.34, 0.3, 0.2, -0.45, 0.82, 1.5, c.bag), B(0.2, 0.32, 0.12, 0.44, 0.84, 1.52, 0x5d6b4a), L([0.62, 1.0, 1.6], [0.7, 2.5, 1.72], 0.008, DARK, 4), paint(new THREE.CylinderGeometry(0.34, 0.34, 0.18, 14).rotateX(PI / 2).translate(0, 0.86, 1.86), 0x22222c), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 8).rotateX(PI / 2).translate(0, 0.86, 1.87), c.hub));
    return { hull: o, wheel: wheel(0.39, 0.27, c.hub), wheels: [[-0.76, 0.39, -1.14, 1], [0.76, 0.39, -1.14, 1], [-0.76, 0.39, 1.17, 0], [0.76, 0.39, 1.17, 0]], r: 0.39, mg: mgGeo(true, c), glass: [[1.06, 0.44, 0, 1.28, -0.59, 0.34]] };
  },
  apc(c) {
    const o = [side([[-2.42, 0.62], [-2.5, 0.86], [-1.5, 1.42], [2.3, 1.42], [2.46, 1.1], [2.36, 0.56], [2.0, 0.42], [-1.95, 0.42]], 1.56, 0, c.body), side([[-1.62, 1.36], [-1.05, 1.78], [2.05, 1.78], [2.34, 1.36]], 1.9, 0, c.body, 0.07), side([[-2.44, 0.86], [-1.46, 1.42], [-1.44, 1.32], [-2.36, 0.78]], 2.1, 0, c.dark, 0.02), B(1.3, 0.08, 0.3, 0, 0.62, -2.42, c.trim), top([[-0.62, -0.95], [0.62, -0.95], [0.78, -0.4], [0.78, 0.3], [0.5, 0.52], [-0.5, 0.52], [-0.78, 0.3], [-0.78, -0.4]].map(([x, z]) => [x, z - 0.1]), 1.76, 1.86, c.dark, 0.95)];
    for (const s of [-1, 1]) {
      o.push(side([[-2.3, 0.98], [-1.6, 1.36], [2.3, 1.36], [2.36, 1.0], [2.24, 0.9], [-2.2, 0.9]], 0.3, s * 0.96, c.body, 0.03), B(0.02, 0.13, 2.6, s * 1.12, 1.2, 0.5, c.accent), disc(0.085, 0.06, 0, 0, 0, lampF, 10).rotateX(1.05).translate(s * 0.72, 1.1, -2.16), B(0.2, 0.09, 0.03, s * 0.78, 1.22, 2.44, lampB), B(0.17, 0.07, 0.05, s * 0.36, 1.62, -1.32, 0x86c8e8, -0.5), B(0.3, 0.1, 0.9, s * 0.78, 1.82, 1.2, c.bag), B(0.05, 0.22, 0.05, s * 0.98, 1.6, -1.05, c.trim), B(0.14, 0.18, 0.05, s * 1.0, 1.74, -1.06, c.trim));
      for (let i = 0; i < 4; i++) o.push(L([s * 0.4, 0.62, -1.72 + i * 1.12], [s * 0.95, 0.5, -1.72 + i * 1.12], 0.07, DARK)); for (let i = 0; i < 3; i++) o.push(B(0.05, 0.3, 0.5, s * 0.97, 1.58, -0.4 + i * 0.75, c.dark, 0, 0, s * 0.18));
    }
    o.push(B(1.3, 0.75, 0.06, 0, 1.02, 2.46, c.dark, -0.05), B(0.05, 0.62, 0.05, 0, 1.02, 2.5, c.trim), disc(0.3, 0.07, -0.45, 1.8, -0.95, c.trim, 10), disc(0.26, 0.08, 0.45, 1.82, 1.2, GUNM, 12), L([0.45, 1.8, 1.2], [0.45, 2.15, 1.2], 0.05, GUNM), L([-0.8, 1.78, 2.0], [-0.86, 3.5, 2.2], 0.01, DARK, 4), B(0.5, 0.2, 0.34, -0.4, 1.88, 1.9, 0x5d6b4a), L([0.95, 1.36, -1.2], [0.95, 1.5, -1.9], 0.05, DARK));
    const t = [top([[-0.42, -0.78], [0.42, -0.78], [0.62, -0.2], [0.56, 0.6], [-0.56, 0.6], [-0.62, -0.2]], -0.3, 0.18, c.body, 0.8), top([[-0.3, -0.3], [0.05, -0.3], [0.05, 0.2], [-0.3, 0.2]], 0.16, 0.3, c.dark, 0.85), B(0.16, 0.14, 0.12, 0.26, 0.24, -0.32, c.trim), B(0.13, 0.08, 0.02, 0.26, 0.25, -0.39, 0x86c8e8), B(0.9, 0.16, 0.3, 0, -0.08, 0.72, c.bag), B(0.02, 0.1, 0.5, 0.6, -0.04, 0.1, c.accent, 0, 0, 0.2), B(0.02, 0.1, 0.5, -0.6, -0.04, 0.1, c.accent, 0, 0, -0.2)]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) t.push(L([s * 0.5, -0.02, -0.42 + i * 0.12], [s * 0.66, 0.1, -0.5 + i * 0.12], 0.035, DARK));
    const g = [B(0.26, 0.24, 0.3, 0, 0, -0.72, c.dark), L([0, 0, -0.8], [0, 0, -1.4], 0.06, GUNM, 8), L([0, 0, -1.35], [0, 0, -2.05], 0.036, GUNM, 8), L([0, 0, -1.98], [0, 0, -2.18], 0.058, DARK, 8)];
    return { hull: o, wheel: wheel(0.46, 0.32, c.hub), wheels: [0, 1, 2, 3].flatMap((i) => [[-1.0, 0.46, -1.72 + i * 1.12, i < 2 ? 1 - i * 0.5 : 0], [1.0, 0.46, -1.72 + i * 1.12, i < 2 ? 1 - i * 0.5 : 0]]), r: 0.46, turret: t, barrel: g, mg: mgGeo(true, c) };
  },
  tank(c) {
    const o = [side([[-2.42, 0.72], [-2.5, 0.9], [-1.55, 1.24], [2.1, 1.28], [2.5, 1.14], [2.42, 0.62], [2.1, 0.42], [-2.05, 0.42]], 1.46, 0, c.body), side([[-2.5, 0.92], [-1.52, 1.28], [2.12, 1.32], [2.5, 1.18], [2.48, 1.06], [-2.5, 0.84]], 2.38, 0, c.body, 0.03), B(1.3, 0.16, 0.5, 0, 1.3, 1.85, c.dark), disc(0.84, 0.08, 0, 1.33, 0.15, c.trim, 20)];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) o.push(side([[-0.4, 0.58], [-0.4, 1.02], [0.42, 1.02], [0.42, 0.62], [0.32, 0.54]].map(([z, y]) => [z - 1.62 + i * 0.86, y]), 0.06, s * 1.2, i % 2 ? c.dark : c.body, 0.015)); o.push(B(0.018, 0.1, 2.5, s * 1.236, 0.9, 0.2, c.accent), disc(0.085, 0.07, 0, 0, 0, lampF, 10).rotateX(1.3).translate(s * 0.78, 1.14, -2.1), B(0.2, 0.09, 0.03, s * 0.85, 1.12, 2.5, lampB), B(0.4, 0.14, 0.9, s * 0.92, 1.4, 1.5, c.bag));
      for (let i = 0; i < 6; i++) o.push(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.34, 12).rotateZ(PI / 2).translate(s * 0.97, 0.36, -1.7 + i * 0.68), 0x2a2a36), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.37, 8).rotateZ(PI / 2).translate(s * 0.97, 0.36, -1.7 + i * 0.68), c.hub)); for (const z of [-2.2, 2.22]) o.push(paint(new THREE.CylinderGeometry(0.27, 0.27, 0.3, 10).rotateZ(PI / 2).translate(s * 0.97, 0.66, z), 0x33333f));
    }
    o.push(disc(0.26, 0.07, -0.42, 1.28, -1.25, c.trim, 10), B(0.3, 0.05, 0.1, -0.42, 1.32, -1.5, 0x86c8e8)); for (let i = 0; i < 5; i++) o.push(B(1.1, 0.03, 0.05, 0, 1.4, 1.65 + i * 0.1, DARK));
    const T = [[-0.34, -1.12], [0.34, -1.12], [0.96, -0.42], [1.0, 0.75], [0.66, 1.25], [-0.66, 1.25], [-1.0, 0.75], [-0.96, -0.42]], t = [top(T, -0.5, -0.2, c.dark, 1.06), top(T.map(([x, z]) => [x * 1.06, z * 1.06]), -0.2, 0.22, c.body, 0.78, 0.1), disc(0.3, 0.12, 0.55, 0.28, 0.35, c.dark, 12), disc(0.26, 0.08, -0.4, 0.25, 0.4, c.trim, 10), B(0.24, 0.22, 0.24, -0.44, 0.33, -0.2, c.trim), B(0.17, 0.11, 0.02, -0.44, 0.34, -0.33, 0x86c8e8), L([0.55, 0.3, 0.35], [0.55, 0.52, 0.35], 0.05, GUNM), B(1.5, 0.05, 0.05, 0, 0.1, 1.72, c.trim), B(1.3, 0.24, 0.36, 0, -0.02, 1.46, c.bag), B(0.5, 0.28, 0.34, 0.34, 0.06, 1.48, 0x5d6b4a), L([-0.75, 0.15, 1.05], [-0.9, 2.1, 1.35], 0.01, DARK, 4)];
    for (const s of [-1, 1]) { t.push(B(0.02, 0.12, 0.6, s * 0.95, 0.02, 0.25, c.accent, 0, 0, s * 0.42), L([s * 0.7, -0.05, 1.1], [s * 0.72, 0.1, 1.74], 0.02, c.trim)); for (let i = 0; i < 3; i++) t.push(L([s * 0.84, 0.0, -0.3 + i * 0.13], [s * 1.02, 0.12, -0.42 + i * 0.13], 0.045, DARK)); }
    const g = [B(0.5, 0.34, 0.34, 0, 0, -1.0, c.dark), L([0, 0, -1.1], [0, 0, -2.2], 0.095, c.body, 10, 0.08), L([0, 0, -2.0], [0, 0, -2.35], 0.115, c.dark, 10), L([0, 0, -2.3], [0, 0, -3.1], 0.07, c.body, 10), B(0.24, 0.17, 0.28, 0, 0, -3.1, GUNM)];
    return { hull: o, wheel: null, wheels: [], r: 0.36, turret: t, barrel: g, mg: mgGeo(false, c), tracks: true };
  },
};
const cache = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function model(type, kit) { const k = type + kit; if (cache[k]) return cache[k]; const m = MODEL[type](LIVERY[kit]), one = (a) => (a ? (Array.isArray(a) ? mergeGeometries(a) : a) : null); return (cache[k] = { ...m, hull: one(m.hull), turret: one(m.turret), barrel: one(m.barrel) }); }
const pad = paint(new THREE.BoxGeometry(0.44, 0.05, 0.17), 0x24242e);
// The belt of a tank track as a closed line, [back, up].
const BELT = [[-2.48, 0.7], [-2.36, 0.93], [-2.1, 0.96], [2.12, 0.96], [2.4, 0.92], [2.52, 0.68], [2.4, 0.42], [1.98, 0.05], [-1.94, 0.05], [-2.36, 0.42]], SEG = BELT.map((a, i) => { const b = BELT[(i + 1) % BELT.length]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; }), LOOP = SEG.reduce((s, q) => s + q[2], 0), PADS = 46;
const glassMat = new THREE.MeshBasicMaterial({ color: 0xa8dcf5, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

export class Rig {
  constructor(scene, v, kit, rim) {
    this.v = v; this.kit = kit; const D = v.D, m = this.m = model(v.type, kit), mat = this.mat = patch(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { u: { uRim: { value: new THREE.Color(rim) }, uShade: { value: 1 }, uFlash: { value: 0 } } } }), 'body'); this.u = mat.userData.u;
    const mesh = (g, p) => { const q = new THREE.Mesh(g, mat); q.castShadow = q.receiveShadow = true; p.add(q); return q; }; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.root.add(this.body); mesh(m.hull, this.body); for (const g of m.glass || []) { const q = new THREE.Mesh(new THREE.PlaneGeometry(g[0], g[1]), glassMat); q.position.set(g[2], g[3], g[4]); q.rotation.x = g[5] * -1; this.body.add(q); }
    this.arms = {}; for (const [k, a] of Object.entries(D.mounts)) { const y = new THREE.Group(), p = new THREE.Group(); y.position.set(...a.at); y.add(p); this.body.add(y); if (k === 'mg') mesh(m.mg, p); else { mesh(m.turret, y); mesh(m.barrel, p); } this.arms[k] = { y, p }; }
    // On a tank the machine gun sits on the turret and turns around with it.
    if (v.type === 'tank') { const a = this.arms.mg, c = D.mounts.cannon.at, q = D.mounts.mg.at; a.off = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; }
    if (m.wheel) { this.wh = new THREE.InstancedMesh(m.wheel, mat, m.wheels.length); this.wh.castShadow = true; this.wh.frustumCulled = false; this.body.add(this.wh); } if (m.tracks) { this.tr = new THREE.InstancedMesh(pad, mat, PADS * 2); this.tr.castShadow = true; this.tr.frustumCulled = false; this.body.add(this.tr); }
    this.lean = this.dip = this.vs = 0; this.spin = 0; this.sp0 = 0; this.kick = 0; this.last = 0; scene.add(this.root);
  }
  // a: this vehicle's row of numbers (see snapVehicle).
  pose(a, t, dt, fx, cam) {
    const v = this.v, dead = !a[V.alive], D = v.D; this.root.visible = !(dead && a[V.dead] > 14); if (!this.root.visible) return; const sp = a[V.speed]; this.root.position.set(a[0], a[1], a[2]);
    // Weight: nose dips under braking, body leans out of turns.
    const acc = dt > 0 ? (sp - this.sp0) / dt : 0; this.sp0 = sp; const soft = v.type === 'jeep' ? 1 : v.type === 'apc' ? 0.6 : 0.4; this.dip = lerp(this.dip, Math.max(-0.07, Math.min(0.07, acc * 0.0045 * soft)), Math.min(1, dt * 6)); this.lean = lerp(this.lean, Math.max(-0.08, Math.min(0.08, a[V.steer] * sp * 0.008 * soft)), Math.min(1, dt * 5)); this.kick = Math.max(0, this.kick - dt * 3.2);
    this.root.rotation.set(a[V.pitch], a[V.yaw], a[V.roll]); this.body.rotation.set(this.dip + (dead ? 0 : Math.sin(t * 31 + v.id) * 0.0016), 0, this.lean + (dead ? 0.05 : 0)); this.body.position.y = dead ? -0.12 : Math.sin(t * 27 + v.id * 2) * 0.004;
    for (const [k, i] of [[D.mounts.auto ? 'auto' : 'cannon', V.ty], ['mg', V.gy]]) { const A = this.arms[k]; if (!A) continue; A.y.rotation.y = a[i] - a[V.yaw]; A.p.rotation.x = a[i + 1] - a[V.pitch] * Math.cos(A.y.rotation.y); if (k !== 'mg') { A.p.position.z = this.kick * (k === 'cannon' ? 0.42 : 0.12); A.y.rotation.z = dead ? 0.12 : 0; if (dead) A.p.rotation.x = -0.16; } if (A.off) { const c = D.mounts.cannon.at, y = this.arms.cannon.y.rotation.y, s = Math.sin(y), q = Math.cos(y); A.y.position.set(c[0] + A.off[0] * q + A.off[2] * s, c[1] + A.off[1], c[2] - A.off[0] * s + A.off[2] * q); } }
    this.u.uShade.value = lerp(this.u.uShade.value, dead ? 0.2 : 1, dead ? 1 : 0.2); this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 5);
    if (this.wh) { this.m.wheels.forEach(([x, y, z, st], i) => { E.set(-a[V.dist] / this.m.r, st ? -a[V.steer] * 0.5 * st : 0, 0, 'YXZ'); this.wh.setMatrixAt(i, M4.compose(P3.set(x, y - (dead ? 0.1 : 0), z), Q.setFromEuler(E), ONE)); }); this.wh.instanceMatrix.needsUpdate = true; }
    if (this.tr) { this.spin += a[V.steer] * dt * 0.9; for (const s of [0, 1]) { const run = a[V.dist] + (s ? -this.spin : this.spin); for (let i = 0; i < PADS; i++) { let d = (((i / PADS * LOOP + run) % LOOP) + LOOP) % LOOP, j = 0; while (d > SEG[j][2] && j < SEG.length - 1) d -= SEG[j++][2]; const [p, q, l] = SEG[j], u = d / l; E.set(-Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 0); this.tr.setMatrixAt(s * PADS + i, M4.compose(P3.set(s ? 0.97 : -0.97, lerp(p[1], q[1], u), lerp(p[0], q[0], u)), Q.setFromEuler(E), ONE)); } } this.tr.instanceMatrix.needsUpdate = true; }
    // Dust, exhaust, damage smoke, fire
    const far = Math.hypot(a[0] - cam.position.x, a[2] - cam.position.z); if (far > 70 || dt <= 0) return; const s = Math.sin(a[V.yaw]), c = Math.cos(a[V.yaw]), at = (x, z) => [a[0] + x * c + z * s, a[2] - x * s + z * c], f = Math.abs(sp);
    if (!dead && f > 2.5 && R() < dt * f * (far < 35 ? 2.2 : 1)) { const [x, z] = at((R() < 0.5 ? -1 : 1) * D.hw * 0.8, D.hl * 0.8 * Math.sign(sp)); fx.p(x, a[1] + 0.15, z, r2(0.5), 0.5 + R() * 0.4, r2(0.5), 0.5, 1.7, this.dust || 0xb0a6a0, 0.22 + Math.min(0.16, f * 0.015), 1.1); }
    const h = a[V.hp]; if (dead ? R() < dt * 16 : h < 0.5 && R() < dt * (h < 0.25 ? 14 : 6)) { const [x, z] = at(r2(D.hw * 0.4), D.hl * (dead ? r2(0.5) : v.type === 'tank' ? 0.7 : -0.6)); fx.p(x, a[1] + D.h * 0.9, z, 0.4 + r2(0.3), 1.6 + R(), r2(0.3), dead ? 0.8 : 0.45, 1.9, h < 0.25 || dead ? 0x37303a : 0x8a8288, 0.45, 1.6, 0, 0.3, 0.6); if (dead || h < 0.25) fx.p(x, a[1] + D.h * (dead ? 0.7 : 0.9), z, r2(0.3), 1.5 + R(), r2(0.3), dead ? 0.65 : 0.36, 0.5, R() < 0.5 ? 0xff9a3a : 0xffc45a, 0.8, 0.3 + R() * 0.2, 1, 1); }
  }
  muzzle(key, out) { const A = this.arms[key]; A.p.updateWorldMatrix(true, false); return out.set(0, 0, -this.v.D.mounts[key].len).applyMatrix4(A.p.matrixWorld); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.wh?.dispose(); this.tr?.dispose(); }
}

// One vehicle as a row of numbers beside the players' rows, so replays and slow frames show it smoothly.
export const V = { yaw: 3, pitch: 4, roll: 5, alive: 6, dist: 7, steer: 8, dead: 15, speed: 17, hp: 18, ty: 19, tp: 20, gy: 21, gp: 22 };
export function snapVehicle(v, m, a) { const g = v.gun.auto || v.gun.cannon || v.gun.mg, k = v.gun.mg; a[0] = v.x; a[1] = v.y; a[2] = v.z; a[3] = v.yaw; a[4] = v.pitch; a[5] = v.roll; a[6] = v.alive ? 1 : 0; a[7] = v.dist; a[8] = v.steer; a[15] = v.alive ? 0 : m.time - v.deadAt; a[17] = v.speed; a[18] = v.hp / v.D.hp; a[19] = g.yaw; a[20] = g.pitch; a[21] = k.yaw; a[22] = k.pitch; return a; }

// Crates, sensors, and things in flight
const crateGeo = () => mergeGeometries([B(0.62, 0.36, 0.44, 0, 0.2, 0, 0x5f6d4c), B(0.66, 0.07, 0.48, 0, 0.38, 0, 0x4a563c), B(0.1, 0.4, 0.47, -0.2, 0.2, 0, 0x3c4632), B(0.1, 0.4, 0.47, 0.2, 0.2, 0, 0x3c4632), B(0.22, 0.06, 0.02, 0, 0.24, -0.225, 0xf4f0e4), B(0.06, 0.22, 0.02, 0, 0.24, -0.226, 0xf4f0e4), B(0.06, 0.03, 0.3, 0, 0.43, 0, 0x2a2e3d), B(0.22, 0.02, 0.06, 0, 0.42, 0, 0xf4f0e4)]);
const sensorGeo = () => mergeGeometries([disc(0.13, 0.06, 0, 0.04, 0, 0x39405a, 8, 0.1), disc(0.05, 0.12, 0, 0.11, 0, 0x555f7c, 8), L([0.05, 0.06, 0.03], [0.1, 0.34, 0.06], 0.006, 0x23252f, 4), ...[0, 1, 2].map((i) => { const a = i * 2.094; return L([Math.cos(a) * 0.08, 0.05, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.014, 0x2a2e3d, 4); })]);
const rocketGeo = () => mergeGeometries([L([0, 0, 0.35], [0, 0, -0.2], 0.05, 0x5d6b4a, 8), L([0, 0, -0.2], [0, 0, -0.42], 0.07, 0xc9a24a, 8, 0.012), B(0.24, 0.01, 0.12, 0, 0, 0.32, 0x343848), B(0.01, 0.24, 0.12, 0, 0, 0.32, 0x343848)]);
const shellGeo = () => mergeGeometries([L([0, 0, 0.12], [0, 0, -0.06], 0.04, 0xd9a53a, 7), L([0, 0, -0.06], [0, 0, -0.14], 0.04, 0x8a8f9e, 7, 0.01)]);
export class Loose {
  constructor(scene) {
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x17151e })), many = (g, n, sh = true) => Array.from({ length: n }, () => { const m = new THREE.Mesh(g, mat); m.visible = false; m.castShadow = sh; scene.add(m); return m; }); this.crates = many(crateGeo(), 8); this.sensors = many(sensorGeo(), 8); this.rockets = many(rocketGeo(), 6); this.rounds = many(shellGeo(), 10);
    this.lamps = this.sensors.map((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x62c4f5, toneMapped: false })); l.position.set(0, 0.19, 0); s.add(l); return l; }); this.trail = new Map(); this.d = new THREE.Vector3();
  }
  hide() { for (const l of [this.crates, this.sensors, this.rockets, this.rounds]) for (const m of l) m.visible = false; }
  update(m, t, dt, fx, me) {
    let c = 0, s = 0; for (const d of m.devices) { const q = d.kind === 'crate' ? this.crates[c++] : this.sensors[s++]; if (!q) continue; q.visible = true; q.position.set(d.x, d.y, d.z); if (d.kind === 'crate') { q.rotation.y = d.by.id * 1.7; q.scale.setScalar(Math.min(1, d.t * 2)); } else { const l = this.lamps[s - 1], us = m.friends(d.by, me); l.material.color.set(us ? 0x62c4f5 : 0xff6a3d); l.scale.setScalar(0.7 + Math.max(0, Math.sin(t * 6)) * 0.8); } }
    for (let i = c; i < 8; i++) this.crates[i].visible = false; for (let i = s; i < 8; i++) this.sensors[i].visible = false; let r = 0, n = 0;
    for (const g of m.shells) { const big = g.kind === 'rocket' || g.kind === 'cannon', q = big ? this.rockets[r++] : this.rounds[n++]; if (!q) continue; q.visible = g.kind !== 'auto'; q.position.set(g.x, g.y, g.z); q.lookAt(this.d.set(g.x - g.vx, g.y - g.vy, g.z - g.vz)); const sp = Math.hypot(g.vx, g.vy, g.vz), was = this.trail.get(g.id) || 0, step = g.kind === 'rocket' ? 0.8 : g.kind === 'cannon' ? 2.4 : 1.6, go = was + sp * dt; for (let u = Math.ceil(was / step) * step; u < go && u < was + 12; u += step) { const b = (go - u) / sp, x = g.x - g.vx * b, y = g.y - g.vy * b, z = g.z - g.vz * b; if (g.kind === 'rocket') { fx.p(x, y, z, r2(0.3), 0.2 + R() * 0.3, r2(0.3), 0.2, 2.2, 0xd8d2d2, 0.42, 0.9); fx.p(x, y, z, 0, 0, 0, 0.24, 0.2, 0xffb050, 0.9, 0.09, 1); } else if (g.kind === 'thumper') fx.p(x, y, z, 0, 0.1, 0, 0.07, 1.6, 0xd8d2d2, 0.28, 0.45); else fx.p(x, y, z, 0, 0, 0, g.kind === 'cannon' ? 0.34 : 0.16, 0.1, 0xffd080, 0.9, 0.07, 1); } this.trail.set(g.id, go); }
    for (let i = r; i < 6; i++) this.rockets[i].visible = false; for (let i = n; i < 10; i++) this.rounds[i].visible = false; if (this.trail.size > 60) { const live = new Set(m.shells.map((g) => g.id)); for (const k of this.trail.keys()) if (!live.has(k)) this.trail.delete(k); }
  }
}
export const vehicleList = Object.keys(VEHICLES);

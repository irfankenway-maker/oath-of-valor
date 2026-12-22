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
const geos = {};
function bodyGeo(kit, v) {
  const key = kit + v; if (geos[key]) return geos[key]; const c = KITS[kit], o = [], add = (b, g, col) => o.push(tag(paint(g, col), b));
  add(PEL, taper(0.33, 0.2, 0.22, 0, 0.96, 0, 1.02), c.cloth2); add(PEL, new THREE.BoxGeometry(0.35, 0.05, 0.24).translate(0, 1.04, 0), c.gear); add(PEL, new THREE.BoxGeometry(0.09, 0.15, 0.08).translate(0.2, 0.93, 0), c.gear); add(PEL, new THREE.BoxGeometry(0.08, 0.12, 0.07).translate(-0.19, 0.97, 0.05), c.gear);
  add(CH, taper(0.34, 0.24, 0.22, 0, 1.16, 0, 1.14, 1.05), c.cloth); add(CH, taper(0.42, 0.24, 0.24, 0, 1.38, 0, 0.8, 0.8), c.cloth);
  add(CH, taper(0.33, 0.36, 0.07, 0, 1.29, -0.135, 0.86, 0.8), c.vest); add(CH, taper(0.33, 0.38, 0.07, 0, 1.29, 0.135, 0.86, 0.8), c.vest); add(CH, new THREE.BoxGeometry(0.39, 0.16, 0.2).translate(0, 1.19, 0), c.vest);
  for (const x of [-0.1, 0, 0.1]) add(CH, new THREE.BoxGeometry(0.08, 0.13, 0.055).translate(x, 1.17, -0.185), c.gear); add(CH, new THREE.BoxGeometry(0.12, 0.045, 0.02).translate(-0.05, 1.37, -0.175), c.accent); add(CH, new THREE.BoxGeometry(0.05, 0.11, 0.045).translate(0.11, 1.36, -0.17), c.gear); add(CH, limb([0.125, 1.41, -0.17], [0.14, 1.6, -0.12], 0.006, 0.004, 4), c.gear);
  if (v !== 1) { add(CH, taper(0.28, 0.32, 0.14, 0, 1.31, 0.23, 0.85, 0.8), c.cloth2); add(CH, new THREE.BoxGeometry(0.2, 0.12, 0.06).translate(0, 1.23, 0.31), c.gear); add(CH, limb([-0.16, 1.49, 0.22], [0.16, 1.49, 0.22], 0.045, 0.045), c.accent); }
  // arms hold a rifle: right hand on the grip, left hand on the handguard
  add(CH, new THREE.IcosahedronGeometry(0.095, 0).translate(0.23, 1.43, 0), c.cloth); add(CH, new THREE.IcosahedronGeometry(0.095, 0).translate(-0.23, 1.43, 0), c.cloth);
  add(CH, limb([0.24, 1.42, 0], [0.31, 1.18, -0.04], 0.068, 0.054), c.cloth); add(CH, limb([0.31, 1.19, -0.03], [0.13, 1.26, -0.24], 0.053, 0.04), c.cloth2); add(CH, limb([-0.24, 1.42, 0], [-0.24, 1.2, -0.2], 0.068, 0.054), c.cloth); add(CH, limb([-0.24, 1.21, -0.19], [0.06, 1.31, -0.49], 0.053, 0.04), c.cloth2);
  add(CH, new THREE.BoxGeometry(0.03, 0.09, 0.1).translate(-0.31, 1.38, 0), c.accent); add(CH, new THREE.BoxGeometry(0.03, 0.09, 0.1).translate(0.315, 1.36, 0), c.accent); add(CH, new THREE.BoxGeometry(0.07, 0.09, 0.09).translate(0.115, 1.27, -0.27), c.boot); add(CH, new THREE.BoxGeometry(0.08, 0.07, 0.1).translate(0.09, 1.31, -0.52), c.boot);
  // head
  add(HD, new THREE.CylinderGeometry(0.06, 0.075, 0.12, 6).translate(0, 1.53, 0), v === 2 ? c.accent : c.skin); add(HD, taper(0.17, 0.15, 0.2, 0, 1.625, -0.005, 1.0), v === 1 ? c.gear : c.skin); add(HD, new THREE.SphereGeometry(0.142, 8, 5, 0, 6.283, 0, 1.75).scale(1, 1, 1.12).translate(0, 1.695, 0.012), c.helm); add(HD, new THREE.CylinderGeometry(0.15, 0.156, 0.03, 8).scale(1, 1, 1.12).translate(0, 1.69, 0.012), c.cloth2);
  add(HD, new THREE.BoxGeometry(0.16, 0.052, 0.05).translate(0, 1.665, -0.1), c.gear); add(HD, new THREE.BoxGeometry(0.14, 0.036, 0.01).translate(0, 1.665, -0.128), c.accent); add(HD, new THREE.BoxGeometry(0.045, 0.09, 0.07).translate(0.105, 1.63, 0.01), c.gear); add(HD, new THREE.BoxGeometry(0.045, 0.09, 0.07).translate(-0.105, 1.63, 0.01), c.gear); if (v === 2) add(HD, new THREE.BoxGeometry(0.05, 0.04, 0.09).translate(0, 1.82, -0.07), c.gear);
  for (const [T, S, s] of [[TL, SL, 1], [TR, SR, -1]]) {
    const x = s * 0.1; add(T, limb([x, 0.97, 0], [x + s * 0.005, 0.5, 0], 0.098, 0.068), c.cloth2); add(T, new THREE.BoxGeometry(0.07, 0.12, 0.13).translate(x + s * 0.085, 0.75, 0), c.gear); add(S, limb([x + s * 0.005, 0.53, 0], [x + s * 0.005, 0.14, 0.02], 0.068, 0.05), c.cloth2); add(S, taper(0.11, 0.13, 0.05, x + s * 0.005, 0.5, -0.06, 0.8), c.gear);
    add(S, taper(0.1, 0.16, 0.13, x + s * 0.005, 0.14, 0.015, 0.95), c.boot); add(S, new THREE.BoxGeometry(0.1, 0.08, 0.25).translate(x + s * 0.005, 0.04, -0.04), c.boot);
  }
  const g = mergeGeometries(o); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); return (geos[key] = g);
}
const gunMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'plain'); gunMat.emissive.set(0x0b0c12);
const wrapA = (a) => { a = (a + Math.PI) % 6.283185; return a < 0 ? a + Math.PI : a - Math.PI; }, lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);

export class Soldier {
  constructor(scene, kit, variant, rim) {
    const mat = patch(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { u: { uRim: { value: new THREE.Color(rim) }, uShade: { value: 1 }, uFlash: { value: 0 } } } }), 'body');
    this.u = mat.userData.u; this.bones = PIV.map((p, i) => { const b = new THREE.Bone(), q = PAR[i] < 0 ? [0, 0, 0] : PIV[PAR[i]]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); this['r' + i] = b.position.clone(); return b; }); PAR.forEach((q, i) => q >= 0 && this.bones[q].add(this.bones[i]));
    this.mesh = new THREE.SkinnedMesh(bodyGeo(kit, variant), mat); this.root = new THREE.Group(); this.root.add(this.mesh); this.mesh.add(this.bones[0]); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.gun = new THREE.Mesh(gunWorld('carbine'), gunMat); this.gun.castShadow = true; this.bones[CH].add(this.gun); this.gid = ''; this.fall = Math.random() * 6.283; this.lean = 0; scene.add(this.root); this.muzzle = new THREE.Vector3(); this.off = 0;
  }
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

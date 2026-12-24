// First-person gun and hands, drawn in their own pass so they never poke through walls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gunParts, paint } from './guns.js';
import { limb, KITS, F } from './soldier.js';
import { U } from './env.js';
import { skins } from './camo.js';
import { haloTexture } from './worldview.js';
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));

function hand(kit, left) { // glove, cuff and sleeve; the palm is at the origin
  const c = KITS[kit], s = left ? -1 : 1, b = (w, h, d, x, y, z, col, rx = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), col), el = left ? [-0.17, -0.2, 0.26] : [0.12, -0.2, 0.3];
  const o = [b(0.055, 0.075, 0.085, s * 0.022, -0.01, 0.012, c.gear), b(0.02, 0.022, 0.06, -s * 0.03, 0.022, -0.012, c.gear)]; for (let i = 0; i < 4; i++) o.push(b(0.05, 0.02, 0.024, -s * 0.012, 0.024 - i * 0.021, -0.036, i % 2 ? c.gear : c.boot, 0.1)); o.push(b(0.06, 0.03, 0.05, s * 0.026, 0.02, 0.012, c.accent));
  o.push(paint(limb([s * 0.02, -0.02, 0.045], [el[0] * 0.35, el[1] * 0.35, el[2] * 0.4], 0.032, 0.041, 7), c.gear), paint(limb([el[0] * 0.3, el[1] * 0.3, el[2] * 0.34], el, 0.043, 0.062, 7), c.cloth)); return mergeGeometries(o);
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 1, 0.01, 10); this.scene.add(this.cam);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.hemi = new THREE.HemisphereLight(0xffffff, 0x555555, 2); this.scene.add(this.sun, this.sun.target, this.hemi); this.flash = new THREE.PointLight(0xffb060, 0, 2.4, 1.6); this.scene.add(this.flash);
    this.mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: 0x8a84a8, flatShading: true }); this.arm = new THREE.MeshLambertMaterial({ vertexColors: true }); this.skin = skins(this.mat);
    this.g = new THREE.Group(); this.cam.add(this.g); this.body = new THREE.Mesh(undefined, this.mat); this.mag = new THREE.Mesh(undefined, this.mat); this.bolt = new THREE.Mesh(undefined, this.mat); this.L = new THREE.Mesh(undefined, this.arm); this.R = new THREE.Mesh(undefined, this.arm); this.g.add(this.body, this.mag, this.bolt, this.L, this.R); for (const m of [this.body, this.mag, this.bolt, this.L, this.R]) m.frustumCulled = false;
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.0008, 16), new THREE.MeshBasicMaterial({ color: 0xffb0a8, toneMapped: false, depthTest: false })); { const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.0078, 0.0078), new THREE.MeshBasicMaterial({ map: haloTexture(), color: 0xff1414, transparent: true, toneMapped: false, depthTest: false, depthWrite: false })); glow.position.z = -0.0002; this.dot.add(glow); } this.glass = new THREE.Mesh(new THREE.CircleGeometry(0.0152, 20).scale(1.36, 0.98, 1), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.045, depthWrite: false })); this.g.add(this.dot, this.glass);
    const star = new THREE.Shape(); for (let i = 0; i < 14; i++) { const r = i % 2 ? 0.028 : 0.08 + (i % 4) * 0.018, a = i / 14 * 6.283; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } this.mz = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.mz2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: 0xff9440, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.mz2.scale.setScalar(0.42); this.g.add(this.mz, this.mz2);
    this.sx = this.sy = this.bob = this.kz = this.kr = this.kv = this.spr = this.sw = 0; this.pull = 0; this.sh = 1; this.id = ''; this.nade = 0; this.land = 0;
  }
  setKit(k) { if (k === this.kit) return; this.kit = k; this.L.geometry = hand(k, true); this.R.geometry = hand(k, false); }
  setGun(id, att, camo = '') { const k = id + att.join() + camo; if (k === this.id) return false; this.id = k; this.body.material = this.mag.material = this.bolt.material = this.skin(camo); const p = this.p = gunParts(id, att); this.body.geometry = p.body; for (const n of ['mag', 'bolt']) { this[n].visible = !!p[n]; if (p[n]) this[n].geometry = p[n]; } this.dot.visible = this.glass.visible = p.optic === 'dot'; this.dot.position.set(0, p.sight, p.oz); this.glass.position.set(0, p.sight, p.oz); this.mz.position.set(0, 0.006, -p.len - 0.03); this.mz2.position.copy(this.mz.position); return true; }
  light(map) { this.sunDir = U.uSun.value; this.sun.color.set(map.sun.color); this.base = map.sun.power; this.hemi.color.set(map.ambient.sky); this.hemi.groundColor.set(map.ambient.ground); this.hb = Math.max(0.55, map.ambient.power) * 5.2; }
  shot(w) { this.kv += w.proj ? 2.8 : w.scope ? 2.6 : w.pellets ? 2.4 : w.auto ? 0.85 : 1.4; this.kr = (Math.random() - 0.5) * 0.05; this.fT = 0.045; this.mz.rotation.z = Math.random() * 6; this.mz.scale.setScalar(w.quiet ? 0.25 : 0.8 + Math.random() * 0.6 + (w.pellets || w.scope ? 0.6 : 0)); this.quiet = w.quiet; this.pull = 1; }

  // a: state array, look: yaw/pitch speed, lit: 0..1 sunlight at the eye
  update(dt, a, w, look, lit, camQ, t) {
    const p = this.p, ads = sm(a[F.ads]), g = this.g, sp = Math.hypot(a[F.vf], a[F.vs]), still = 1 - ads * 0.86;
    this.cam.quaternion.copy(camQ); this.sun.position.copy(this.sunDir).multiplyScalar(5); this.sh = damp(this.sh, lit, 7, dt); this.sun.intensity = Math.PI * this.base * this.sh * 0.9; this.hemi.intensity = this.hb * (0.62 + 0.38 * this.sh);
    this.sx = damp(this.sx, cl(look[0] * 0.012, -0.05, 0.05), 9, dt); this.sy = damp(this.sy, cl(look[1] * 0.012, -0.04, 0.04), 9, dt); this.spr = damp(this.spr, a[F.sprint], 9, dt); this.bob = damp(this.bob, a[F.air] ? 0 : Math.min(1, sp / 4.5), 8, dt); this.land = damp(this.land, 0, 7, dt);
    this.kz += this.kv * dt; this.kv += (-this.kz * 420 - this.kv * 27) * dt; const ph = a[F.dist] * (a[F.sprint] ? 2.75 : 3.5), bx = Math.sin(ph) * 0.011 * this.bob, by = -Math.abs(Math.cos(ph)) * 0.013 * this.bob, br = Math.sin(t * 1.4) * 0.0022;
    const small = p.small, hx = small ? 0.11 : 0.128, hy = small ? -0.135 : -0.15, hz = small ? -0.42 : -0.34, S = this.spr * (1 - ads);
    let x = lerp(hx, 0, ads) + (bx * (1 + S * 2.4) + this.sx) * still, y = lerp(hy, -p.sight, ads) + (by * (1 + S * 1.6) + br - this.sy) * still - this.land * 0.05, z = lerp(hz, small ? -0.36 : -0.25, ads) + this.kz * lerp(1, 0.62, ads);
    let rx = this.kz * lerp(1.3, 0.22, ads) + this.sy * still * 1.2, ry = this.sx * still * 1.5 + lerp(0.035, 0, ads), rz = -this.sx * still * 1.8 + this.kr * cl(this.kz * 18) + a[F.vs] * -0.006 * still;
    x -= S * 0.03; y -= S * 0.035; ry += S * 0.62; rx -= S * 0.3; rz += S * 0.18; if (a[F.slide] > 0) { rz += 0.35; x -= 0.03; }
    // Reload: tip the gun, drop the magazine, bring a new one, slap it home
    const r = a[F.reload]; let mx = 0, my = 0, mv = true, lx = 0, ly = 0, lz = 0;
    if (r > 0) {
      const tilt = sm(r / 0.16) * (1 - sm((r - 0.82) / 0.18)); rz += tilt * (small ? 0.3 : 0.5); rx += tilt * 0.24; x -= tilt * 0.035; y += tilt * 0.03;
      const out = sm((r - 0.14) / 0.16), inn = sm((r - 0.42) / 0.2); my = -(out - inn) * 0.34; mv = !(r > 0.31 && r < 0.42); const h = p.hold, to = p.magAt, k = sm(r / 0.13) * (1 - sm((r - 0.7) / 0.16)); lx = (to[0] - h[0]) * k; ly = (to[1] - 0.09 - h[1]) * k + my * k; lz = (to[2] - h[2]) * k; if (r > 0.6 && r < 0.68) y += 0.012; if (r > 0.74 && r < 0.84 && !p.pump) this.pull = 0.8;
    }
    // Swap, melee, throw
    this.sw = damp(this.sw, 0, 9, dt); y -= this.sw * 0.3; rx -= this.sw * 0.9; const me = a[F.melee]; if (me > 0) { const k = Math.sin(cl((0.65 - me) / 0.36) * Math.PI); x -= k * 0.2; z -= k * 0.2; ry += k * 1.05; rz -= k * 0.5; }
    if (this.nade > 0) { this.nade -= dt; const k = Math.sin(cl(1 - this.nade / 0.5) * Math.PI); lx -= k * 0.2; ly += k * 0.24; lz -= k * 0.2; rz += k * 0.16; }
    g.position.set(x, y, z); g.rotation.set(rx, ry, rz, 'YXZ'); this.mag.position.set(p.magAt[0] + mx, p.magAt[1] + my, p.magAt[2]); this.mag.visible = !!p.mag && mv; if (p.wheel) this.mag.rotation.z = a[F.shot] * -7 * (a[F.shot] < 0.15 ? 1 : 0);
    // Slide, pump or bolt
    this.pull = Math.max(0, this.pull - dt * (p.pump || p.lever ? 2.2 : p.bolted ? 1.15 : 14)); const q = p.pump || p.bolted || p.lever ? Math.sin(cl((1 - this.pull) * 1.5 - 0.5) * Math.PI) * (this.pull > 0 ? 1 : 0) : this.pull; if (p.bolt) this.bolt.position.set(p.boltAt[0], p.boltAt[1], p.boltAt[2] + q * (p.pump ? 0.1 : p.lever ? 0 : p.bolted ? 0.09 : 0.032)); this.bolt.rotation.x = p.lever ? q * 0.95 : 0; if (p.pump) lz += q * 0.1; if ((p.bolted || p.lever) && q > 0) { g.rotation.z += q * 0.14; }
    this.L.position.set(p.hold[0] + lx, p.hold[1] - 0.012 + ly, p.hold[2] + lz); this.R.position.set(p.bolted && q > 0.05 ? 0.045 : 0, (p.pistol ? -0.066 : -0.082) + (p.bolted ? q * 0.1 : 0), 0.022); this.L.rotation.set(0, 0, p.pistol ? 0.2 : 0.5);
    this.fT = (this.fT || 0) - dt; const f = this.fT > 0; this.mz.visible = f; this.mz2.visible = f && !this.quiet; this.flash.intensity = f && !this.quiet ? 2.6 : 0; if (f) this.flash.position.copy(this.mz.position).applyMatrix4(g.matrixWorld);
    g.visible = !(p.optic === 'scope' || p.optic === 'tube') || ads < 0.86;
  }
  muzzle(out, cam) { this.g.updateWorldMatrix(true, false); out.copy(this.mz.position).applyMatrix4(this.g.matrixWorld); return out.add(cam.position); }
}

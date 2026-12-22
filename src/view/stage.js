// The 3D side of the game: renderer, light, soldiers, flags, streak vehicles, and the menu showroom.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, applyEnv, makeSky, patch } from './env.js';
import { buildWorld } from './worldview.js';
import { FX } from './fx.js';
import { F, Soldier, limb } from './soldier.js';
import { ViewModel } from './viewmodel.js';
import { gunParts, gunWorld, paint } from './guns.js';
import { SHOT } from '../sim/world.js';
import { loadMap } from '../sim/maps.js';
const US = 0x62c4f5, THEM = 0xff6a3d, box = (w, h, d, x, y, z, c, rx = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c);
const lerp = (a, b, t) => a + (b - a) * t, V = () => new THREE.Vector3();
const metal = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x14121c }));

function heliGeo() {
  const d = 0x39455a, l = 0x55657c, o = [paint(new THREE.CylinderGeometry(0.95, 0.75, 4.6, 7).rotateX(Math.PI / 2).translate(0, 0, 0), d), paint(new THREE.ConeGeometry(0.95, 1.7, 7).rotateX(-Math.PI / 2).translate(0, -0.05, -3.1), l), box(1.1, 0.7, 1.3, 0, 0.55, -2.4, 0x9fd8ff, 0.5), paint(limb([0, 0.25, 2.1], [0, 0.55, 7.2], 0.42, 0.14, 6), d), box(0.12, 1.7, 0.9, 0, 1.1, 7.2, l, -0.35), box(1.9, 0.1, 0.6, 0, 0.6, 6.7, l), box(0.5, 0.6, 1.2, 0, 1.1, 0, l), box(4.4, 0.12, 0.8, 0, -0.25, 0.2, l)];
  for (const s of [-1, 1]) o.push(box(0.4, 0.4, 1.5, s * 1.8, -0.5, 0.1, 0x22283a), box(0.09, 0.09, 3.2, s * 0.9, -1.35, -0.2, 0x22283a), box(0.07, 0.6, 0.07, s * 0.8, -1.05, -1, 0x22283a), box(0.07, 0.6, 0.07, s * 0.8, -1.05, 0.8, 0x22283a)); return mergeGeometries(o);
}
function jetGeo() { const c = 0x5b687e, t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1.5, -5, 0, 2.6, 0, 0, 2.2, 0, 0, -1.5, 0, 0, 2.2, 5, 0, 2.6, 0, 0.1, 3, -2.3, 0.1, 5.3, 0, 0.1, 4.8, 0, 0.1, 3, 0, 0.1, 4.8, 2.3, 0.1, 5.3], 3)); return mergeGeometries([paint(new THREE.ConeGeometry(0.75, 9, 6).rotateX(-Math.PI / 2), c), paint(t, 0x75849c), box(0.1, 1.8, 1.4, 0.7, 0.9, 4, c, -0.4), box(0.1, 1.8, 1.4, -0.7, 0.9, 4, c, -0.4)]); }

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false; r.info.autoReset = false;
    const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, 0.06, 420); this.cam.rotation.order = 'YXZ'; s.add(this.cam); this.sky = makeSky(); s.add(this.sky);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.07; s.add(sun, sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 2); s.add(this.hemi);
    this.fx = new FX(s); this.vm = new ViewModel(); this.men = []; this.flags = []; this.scale = 1; this.frame = 0; this.showVm = false; this.tmp = V(); this.tmp2 = V();
    this.heli = new THREE.Group(); this.heli.add(new THREE.Mesh(heliGeo(), metal())); this.rotor = new THREE.Mesh(mergeGeometries([box(11, 0.05, 0.34, 0, 1.55, 0, 0x22283a), box(0.34, 0.05, 11, 0, 1.55, 0, 0x22283a)]), metal()); this.heli.add(this.rotor); this.heli.children[0].castShadow = true; this.heli.visible = false; s.add(this.heli); this.heli.traverse((o) => { o.frustumCulled = false; });
    this.jet = new THREE.Mesh(jetGeo(), metal()); this.jet.material.side = THREE.DoubleSide; this.jet.visible = false; s.add(this.jet);
    const ng = mergeGeometries([paint(new THREE.IcosahedronGeometry(0.055, 0), 0x4d6044), box(0.03, 0.05, 0.03, 0, 0.065, 0, 0xffb547)]), nm = metal(); this.nades = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(ng, nm); m.visible = false; m.castShadow = true; s.add(m); return m; });
    // Showroom for the armoury: a gun in its own light, drawn over the map.
    this.show = new THREE.Scene(); this.showCam = new THREE.PerspectiveCamera(30, 1, 0.01, 20); this.showGun = new THREE.Mesh(undefined, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 40, specular: 0x5a5470 })); this.showSpin = new THREE.Group(); this.showSpin.add(this.showGun); this.show.add(this.showSpin); const k1 = new THREE.DirectionalLight(0xffd9a0, 8); k1.position.set(-2, 3, 3); const k2 = new THREE.DirectionalLight(0x7aa8ff, 6); k2.position.set(3, 0.5, -3); this.show.add(k1, k2, new THREE.HemisphereLight(0xb9b0ff, 0x5a4048, 4)); this.showing = ''; this.showT = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight, cap = this.capPx || 1.9e6, d = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(cap / (w * h))); this.r.setPixelRatio(d * this.scale); this.r.setSize(w, h, false); for (const c of [this.cam, this.vm.cam, this.showCam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  quality(q) { this.q = q; this.fixed = false; this.tries = this.was = 0; this.capPx = q === 'low' ? 0.75e6 : q === 'high' ? 3.4e6 : 1.9e6; this.scale = 1; this.resize(); }
  // Drops resolution when frames run long, and raises it again only with plenty of room.
  // If a drop doesn't help, the limit is elsewhere (a 40 Hz screen, a frame cap), so it goes back and stops trying.
  adapt(ms) { if (this.q !== 'auto' || this.fixed) return; this.avg = lerp(this.avg || 14, Math.min(60, ms), 0.04); if (++this.held < 90) return; if (this.was && this.held < 200) { if (this.avg > this.was * 0.95) { this.tries = (this.tries || 0) + 1; if (this.tries > 1) { this.scale = 1; this.fixed = true; this.resize(); return; } } else this.tries = 0; this.was = 0; } if (this.avg > 19 && this.scale > 0.55) { this.was = this.avg; this.scale = Math.max(0.55, this.scale * 0.87); this.held = 0; this.lows = (this.lows || 0) + 1; this.resize(); } else if (this.avg < 10.5 && this.scale < 1 && this.held > 600 && (this.lows || 0) < 4) { this.scale = Math.min(1, this.scale * 1.1); this.held = 0; this.resize(); } }

  async setMap(id) {
    if (this.map?.id === id) return this.map; const map = loadMap(id), g = await buildWorld(map); if (this.world) { this.world.removeFromParent(); this.world.userData.dispose(); } this.world = g; this.scene.add(g); this.map = map; applyEnv(map); this.vm.light(map); this.r.toneMappingExposure = map.exposure || 1;
    const S = this.sun, { hw, hd } = map.world, d = U.uSun.value; S.color.set(map.sun.color); S.intensity = map.sun.power * Math.PI; S.position.copy(d).multiplyScalar(140); S.target.position.set(0, 0, 0);
    // Fit the shadow map to this map as the sun sees it, so bigger maps lose as little sharpness as possible.
    const look = new THREE.Matrix4().lookAt(d, S.target.position, new THREE.Vector3(0, 1, 0)).invert(), bb = new THREE.Box3(); for (const x of [-hw - 1, hw + 1]) for (const y of [0, map.size === 's' ? 9 : 14]) for (const z of [-hd - 1, hd + 1]) bb.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(look));
    Object.assign(S.shadow.camera, { left: bb.min.x, right: bb.max.x, top: bb.max.y, bottom: bb.min.y, near: 140 - bb.max.z - 6, far: 140 - bb.min.z + 2 }); S.shadow.camera.updateProjectionMatrix();
    this.hemi.color.set(map.ambient.sky); this.hemi.groundColor.set(map.ambient.ground); this.hemi.intensity = map.ambient.power * Math.PI * 1.15; this.fx.clear(); this.scene.updateMatrixWorld(true); this.r.shadowMap.needsUpdate = true; return map;
  }
  clearMen() { for (const m of this.men) m.dispose(); this.men = []; for (const f of this.flags) { f.g.removeFromParent(); f.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } this.flags = []; this.heli.visible = this.jet.visible = false; for (const n of this.nades) n.visible = false; }
  setMatch(m) {
    this.clearMen(); const p = m.player;
    this.men = m.ents.map((e) => { const us = p && m.friends(p, e); return new Soldier(this.scene, us ? 'kestrel' : 'jackal', e.id % 3, us ? 0x1c4058 : 0xb03a18); });
    if (m.mode === 'dom') this.flags = m.flags.map((f) => { const g = new THREE.Group(); g.position.set(f.x, f.y, f.z); const pole = new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(0.035, 0.045, 3.7, 6).translate(0, 1.85, 0), 0xe8dcc8), paint(new THREE.CylinderGeometry(0.42, 0.55, 0.14, 8).translate(0, 0.07, 0), 0x3a3850)]), metal()); pole.castShadow = true; const cg = new THREE.PlaneGeometry(1.5, 0.95, 9, 3).translate(0.78, 3.1, 0), cloth = new THREE.Mesh(cg, patch(new THREE.MeshLambertMaterial({ color: 0xfff1dc, side: THREE.DoubleSide, flatShading: true, emissive: 0x222026 }))); cloth.castShadow = true; const ring = new THREE.Mesh(new THREE.RingGeometry(3.05, 3.2, 40).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshBasicMaterial({ color: 0xfff1dc, transparent: true, opacity: 0.8, depthWrite: false })); g.add(pole, cloth, ring); this.scene.add(g); return { g, cloth, ring, base: cg.attributes.position.array.slice(), y: 1 }; });
    this.vm.setKit('kestrel');
  }
  sunAt(x, y, z) { const d = U.uSun.value; return this.map.world.clear(x, y, z, x + d.x * 40, y + d.y * 40, z + d.z * 40, SHOT) ? 1 : 0; }
  // Poses everyone from interpolated state. skip: the soldier whose eyes we look through.
  poseMen(m, state, t, dt, skip = -1) {
    const n = F.N; for (let i = 0; i < this.men.length; i++) {
      const M = this.men[i], a = state.subarray(i * n, i * n + n); if (i === skip) { M.root.visible = false; continue; } const w = m.ents[i].w[a[F.cur]]; M.setGun(w.id, w.att); M.pose(a, t); if (!M.root.visible) continue;
      if ((this.frame + i) % 9 === 0) M.sky = this.map.world.ray(a[0], a[1] + 1.9, a[2], 0, 1, 0, 12, SHOT) ? 0.62 : 1; M.u.uShade.value = lerp(M.u.uShade.value, M.sky ?? 1, Math.min(1, dt * 6)); M.u.uFlash.value = Math.max(0, M.u.uFlash.value - dt * 6);
    }
  }
  props(m, t, dt, my) {
    for (let i = 0; i < this.flags.length; i++) { const f = this.flags[i], s = m.flags[i], c = s.owner < 0 ? 0xfff1dc : s.owner === my ? US : THEM; f.cloth.material.color.set(c); f.ring.material.color.set(s.fight ? (Math.sin(t * 14) > 0 ? US : THEM) : c); f.ring.material.opacity = 0.65 + Math.sin(t * 3) * 0.2; const down = s.cap > 0 ? 1 - Math.sin(s.cap * Math.PI) : 1; f.y = lerp(f.y, down, Math.min(1, dt * 5)); f.cloth.position.y = (f.y - 1) * 1.9; const p = f.cloth.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const x = f.base[k * 3]; p.setZ(k, Math.sin(x * 3.4 - t * 6) * 0.14 * x); p.setY(k, f.base[k * 3 + 1] + Math.sin(x * 2 - t * 4) * 0.04 * x); } p.needsUpdate = true; }
    this.nades.forEach((n, i) => { const g = m.nades[i]; n.visible = !!g; if (g) { n.position.set(g.x, g.y, g.z); n.rotation.x += dt * 9; n.rotation.z += dt * 5; if (g.t < 1.2 && Math.sin(t * 30) > 0.6) this.fx.p(g.x, g.y, g.z, 0, 0.3, 0, 0.07, 0.4, 0xffb547, 0.8, 0.12, 1); } });
    const h = m.gunships[0]; this.heli.visible = !!h; if (h) { this.heli.position.set(h.x, h.y, h.z); this.heli.rotation.set(0.1, Math.atan2(h.x, h.z) + Math.PI + (h.t < 3 || h.t > 24 ? 0 : 1.0), Math.sin(t) * 0.05, 'YXZ'); this.rotor.rotation.y = t * 31; }
    if (this.jet.visible) { this.jetT += dt; const u = this.jetT * 95 - 170; this.jet.position.set(this.jetD.x * u + this.jetD.ox, 30, this.jetD.z * u + this.jetD.oz); if (u > 210) this.jet.visible = false; }
  }
  flyJet(x, z, a) { this.jetT = 0; this.jetD = { x: Math.cos(a), z: Math.sin(a), ox: x, oz: z }; this.jet.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0); this.jet.visible = true; }

  // Menu: an operator in the sun with a long view behind.
  findView(map) {
    if (map.view) return map.view; let best = null, bs = -1e9; const w = map.world, d = map.sun.dir, L = Math.hypot(d[0], d[2]);
    for (let i = 0; i < 260; i++) { const n = map.nav.nodes[(i * 7919) % map.nav.nodes.length]; if (n.y > 0.1 || !w.clear(n.x, 1.6, n.z, n.x + d[0] * 40, 1.6 + d[1] * 40, n.z + d[2] * 40, SHOT)) continue;
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, dx = Math.sin(a), dz = Math.cos(a), f = w.ray(n.x, 1.4, n.z, dx, 0, dz, 6, SHOT); if (f) continue; let s = 0; for (const o of [-0.5, -0.25, 0, 0.2]) { const h = w.ray(n.x, 1.6, n.z, -Math.sin(a + o), 0.02, -Math.cos(a + o), 40, SHOT), t = h ? h.t : 40; s += t < 4 ? -20 : Math.min(t, 24); } s += ((dx * d[0] + dz * d[2]) / L > -0.2 ? 8 : 0) + ((dx * d[0] + dz * d[2]) / L > 0.85 ? -8 : 0); if (s > bs) { bs = s; best = { x: n.x, z: n.z, a }; } } }
    return (map.view = best || { x: 0, z: 0, a: 0 });
  }
  setMenu(kit = 'kestrel') { this.clearMen(); this.men = [new Soldier(this.scene, kit, 0, 0x4a4038)]; this.pose = new Float32Array(F.N); this.pose[F.alive] = 1; this.pose[F.shot] = 9; this.menuK = 0; }
  menuGun(id, att) { if (!this.men[0]) return; this.men[0].setGun(id, att); const k = id + att.join(); if (k !== this.showing) { this.showing = k; this.showGun.geometry = gunWorld(id, att); this.showGun.position.set(0, 0, gunParts(id, att).len * 0.33); this.showT = 0; } }
  menuFrame(t, dt, arm) {
    const v = this.findView(this.map), p = this.pose; if (!this.men[0]) return; this.menuK = lerp(this.menuK, arm ? 1 : 0, 1 - Math.exp(-dt * 4)); const wide = innerWidth / innerHeight, k = this.menuK, a = v.a + Math.sin(t * 0.17) * 0.13 + k * 0.1, D = 2.75 - k * 0.15; p[0] = v.x; p[2] = v.z; p[F.yaw] = v.a + Math.PI + 0.42 + Math.sin(t * 0.5) * 0.04; p[F.pitch] = -0.06; this.men[0].pose(p, t); this.men[0].u.uShade.value = 1;
    const c = this.cam; c.fov = 40; c.position.set(v.x + Math.sin(a) * D, 1.36 + Math.sin(t * 0.4) * 0.02, v.z + Math.cos(a) * D); c.rotation.set(-0.01, a + 0.24 * Math.min(1, wide / 2), 0); c.updateProjectionMatrix(); this.showVm = false; this.arm = arm;
    if (arm) { this.showT += dt; const q = 1 - Math.pow(1 - Math.min(1, this.showT / 0.5), 3); this.showSpin.rotation.set(0.16, Math.PI / 2 + Math.sin(t * 0.55) * 0.6 - (1 - q) * 2.4, 0); this.showSpin.position.set(0.27 * Math.min(1, wide / 2), 0.045 + (1 - q) * -0.1, 0); this.showSpin.scale.setScalar(0.6 + 0.4 * q); this.showCam.position.set(0, 0, 1.75); }
  }
  render(t) {
    const r = this.r; U.uTime.value = t; this.frame++; if (this.frame % 2 === 0 || this.q === 'high') r.shadowMap.needsUpdate = true; r.info.reset(); r.clear(); r.render(this.scene, this.cam);
    if (this.showVm) { r.clearDepth(); r.shadowMap.needsUpdate = false; r.render(this.vm.scene, this.vm.cam); } else if (this.arm) { r.clearDepth(); r.render(this.show, this.showCam); }
  }
}

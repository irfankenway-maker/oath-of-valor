// Particles, tracers, shards, shell casings, bullet holes and shock rings. Everything is pooled and instanced.
import * as THREE from 'three';
import { patch } from './env.js';
import { haloTexture } from './worldview.js';
const MAXP = 900, TR = 90, SH = 150, DC = 150, R = Math.random, r2 = (a) => (R() - 0.5) * 2 * a;
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export const DUST = { brick: 0xb8745c, plaster: 0xe2c6a0, wood: 0xa67b4c, metal: 0xffc070, corrugated: 0xffc070, carpaint: 0xffc070, snow: 0xf2f6ff, sand: 0xd8b27c, ground: 0xb0a6a0, concrete: 0xbab4b4, panel: 0xd0d8e4, fabric: 0xb09a7a, glass: 0xcfe8ff };
export class FX {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); this.aP = new Float32Array(MAXP * 4); this.aC = new Float32Array(MAXP * 4); this.aM = new Float32Array(MAXP * 2);
    const at = (k, a, z) => { const b = new THREE.InstancedBufferAttribute(a, z).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }; this.bP = at('iP', this.aP, 4); this.bC = at('iC', this.aC, 4); this.bM = at('iM', this.aM, 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iP, iC; attribute vec2 iM; varying vec2 vU; varying vec4 vC; varying float vA, vS; void main(){ float c = cos(iM.x), s = sin(iM.x); vU = position.xy * 2.0; vC = iC; vA = iM.y; vS = iM.x; vec4 p = viewMatrix * vec4(iP.xyz, 1.0); p.xy += mat2(c, s, -s, c) * position.xy * iP.w; vC.a *= smoothstep(0.15, 0.9, -p.z); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vU; varying vec4 vC; varying float vA, vS; void main(){ float a = atan(vU.y, vU.x), r = length(vU) * (1.0 + 0.12 * sin(a * 3.0 + vS * 9.0) + 0.08 * sin(a * 5.0 - vS * 5.0)); float k = (1.0 - smoothstep(mix(0.5, 0.0, vA), 0.9, r)) * vC.a; if (k < 0.004) discard; vec3 c = vC.rgb * (vA > 0.5 ? 1.0 : 0.84 + 0.22 * vU.y); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n gl_FragColor = vec4(gl_FragColor.rgb * k, k * (1.0 - vA)); }' });
    const pm = new THREE.Mesh(g, m); pm.frustumCulled = false; pm.renderOrder = 5; scene.add(pm); this.ps = [];
    const inst = (ge, ma, k, sh) => { const i = new THREE.InstancedMesh(ge, ma, k); i.frustumCulled = false; for (let j = 0; j < k; j++) { i.setMatrixAt(j, ZERO); i.setColorAt(j, c.set(0xffffff)); } i.castShadow = !!sh; scene.add(i); return i; };
    this.tr = inst(new THREE.CylinderGeometry(0.5, 0.16, 1, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), TR); this.tl = [];
    this.sh = inst(new THREE.TetrahedronGeometry(1), patch(new THREE.MeshLambertMaterial({ emissive: 0x161018 })), SH); this.sl = Array.from({ length: SH }, () => null); this.si = 0;
    this.dc = inst(new THREE.CircleGeometry(0.026, 6), patch(new THREE.MeshLambertMaterial({ color: 0x3a3034, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), DC); this.di = 0;
    this.rings = Array.from({ length: 5 }, () => { const k = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); k.visible = false; scene.add(k); return k; }); this.ri = 0;
    this.light = new THREE.PointLight(0xffa050, 0, 13, 1.5); scene.add(this.light); this.li = 0; this.shake = 0;
  }
  p(x, y, z, vx, vy, vz, size, grow, col, a, life, add = 0, grav = 0, drag = 1.5) { if (this.ps.length >= MAXP) this.ps.shift(); c.set(col); this.ps.push({ x, y, z, vx, vy, vz, size, grow, r: c.r, g: c.g, b: c.b, a, life, t: 0, add, grav, drag, rot: R() * 6 }); }
  shard(x, y, z, vx, vy, vz, size, col, life = 1.4, floor = 0) { c.set(col); const i = this.si = (this.si + 1) % SH; this.sl[i] = { x, y, z, vx, vy, vz, size, life, rx: R() * 6, ry: R() * 6, w: r2(14), floor }; this.sh.setColorAt(i, c); this.sh.instanceColor.needsUpdate = true; }
  flashAt(x, y, z, power, col = 0xffa050) { if (power < this.li) return; this.light.position.set(x, y, z); this.light.color.set(col); this.li = power; }
  tracer(a, b, col = 0xffd890, w = 0.022, speed = 190) { const d = v.subVectors(b, a), l = d.length(); if (l < 2.5) return; if (this.tl.length >= TR) this.tl.shift(); this.tl.push({ a: a.clone(), d: d.clone().divideScalar(l), l, t: R() * 2, w, col, speed }); }
  impact(h, big = 1) { // bullet strikes the world
    const col = DUST[h.mat] || 0xb8b0b0, metal = col === 0xffc070; n.set(h.nx, h.ny, h.nz); this.dc.setMatrixAt(this.di, M.compose(v.set(h.x + h.nx * 0.006, h.y + h.ny * 0.006, h.z + h.nz * 0.006), q.setFromUnitVectors(Z, n), s.setScalar(0.8 + R() * 0.6))); this.di = (this.di + 1) % DC; this.dc.instanceMatrix.needsUpdate = true;
    this.p(h.x + h.nx * 0.08, h.y + h.ny * 0.08, h.z + h.nz * 0.08, h.nx * 0.9, 0.25 + h.ny * 0.6, h.nz * 0.9, 0.16 * big, 0.95, metal ? 0x9a9aa8 : col, 0.55, 0.55);
    for (let i = 0; i < 3 * big; i++) metal ? this.p(h.x, h.y, h.z, h.nx * 3 + r2(2.4), h.ny * 3 + R() * 3, h.nz * 3 + r2(2.4), 0.05, 0, 0xffd27a, 1, 0.16 + R() * 0.24, 1, -9) : this.shard(h.x + h.nx * 0.04, h.y + h.ny * 0.04, h.z + h.nz * 0.04, h.nx * 2 + r2(1.3), 1 + R() * 2.2 + h.ny, h.nz * 2 + r2(1.3), 0.012 + R() * 0.02, col, 0.7);
  }
  // Bullet holes go with the wall they were in.
  unmark(cells) { let any = false; for (let i = 0; i < DC; i++) { this.dc.getMatrixAt(i, M); const x = M.elements[12], y = M.elements[13], z = M.elements[14]; if ((x || z) && cells.some((b) => x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1)) { this.dc.setMatrixAt(i, ZERO); any = true; } } if (any) this.dc.instanceMatrix.needsUpdate = true; }
  blood(x, y, z, dx, dz, head) { const k = head ? 1.5 : 1; this.p(x, y, z, dx * 0.6, 0.3, dz * 0.6, 0.2 * k, 0.9, 0xc22a30, 0.6, 0.35); for (let i = 0; i < 5 * k; i++) this.shard(x, y, z, dx * 2.4 + r2(1.6), 0.6 + R() * 2.2, dz * 2.4 + r2(1.6), 0.014 + R() * 0.018, i % 2 ? 0xd8343a : 0x9e1c2a, 0.6); }
  casing(x, y, z, rx, rz, big) { this.shard(x, y, z, rx * (1.6 + R()) + r2(0.3), 1.6 + R(), rz * (1.6 + R()) + r2(0.3), big ? 0.014 : 0.0075, big ? 0xc23b2a : 0xe8b04a, 1.1, y - 1.5); }
  boom(x, y, z, r, floor = 0) {
    const k = r / 5.4; this.flashAt(x, y + 0.8, z, 34 * k); this.p(x, y + 0.6, z, 0, 0, 0, 3.6 * k, 9, 0xffe6b0, 1, 0.13, 1);
    for (let i = 0; i < 12; i++) this.p(x + r2(0.5), y + 0.4 + R() * 0.6, z + r2(0.5), r2(5), R() * 4.6, r2(5), 1.1 * k, 2.6, [0xffb347, 0xff7a2a, 0xffdf90][i % 3], 0.95, 0.24 + R() * 0.26, 1, 0, 4);
    for (let i = 0; i < 13; i++) this.p(x + r2(0.7), y + 0.4 + R(), z + r2(0.7), r2(3.4), 0.8 + R() * 2.4, r2(3.4), 1.0 * k, 1.5, [0x4a4250, 0x6a5f6a, 0x8a7f86][i % 3], 0.62, 1.1 + R() * 1.3, 0, 0.35, 2.4); for (let i = 0; i < 16; i++) this.shard(x, y + 0.2, z, r2(7), 3 + R() * 6, r2(7), 0.03 + R() * 0.05, i % 3 ? 0x5a5058 : 0xffa04a, 1.5, floor);
    const g = this.rings[this.ri = (this.ri + 1) % 5]; g.position.set(x, y + 0.12, z); g.visible = true; g.material.color.set(0xffe0b0); g.userData.t = 0; g.userData.r = r; g.userData.slow = 1;
  }
  ping(x, y, z, r, col) { const g = this.rings[this.ri = (this.ri + 1) % 5]; g.position.set(x, y + 0.12, z); g.material.color.set(col); g.visible = true; g.userData.t = 0; g.userData.r = r / 1.45; g.userData.slow = 0.45; }
  sparks(x, y, z, k = 5) { for (let i = 0; i < k; i++) this.p(x, y, z, r2(2.2), 1 + R() * 2.4, r2(2.2), 0.045, 0, i % 2 ? 0xffe9b0 : 0xffb050, 1, 0.2 + R() * 0.25, 1, -9); }
  update(dt, cam) {
    let k = 0; for (let i = 0; i < this.ps.length; i++) { const p = this.ps[i]; p.t += dt; if (p.t >= p.life) continue; this.ps[k++] = p; } this.ps.length = k;
    for (let i = 0; i < k; i++) { const p = this.ps[i], f = Math.exp(-p.drag * dt), l = p.t / p.life; p.vx *= f; p.vz *= f; p.vy = p.vy * f + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const z = p.size + p.grow * p.size * Math.sqrt(l) * 1.4; this.aP.set([p.x, p.y, p.z, z], i * 4); this.aC.set([p.r, p.g, p.b, p.a * (1 - l * l)], i * 4); this.aM[i * 2] = p.rot + p.t * 0.4; this.aM[i * 2 + 1] = p.add; }
    this.geo.instanceCount = k; for (const b of [this.bP, this.bC, this.bM]) { b.clearUpdateRanges(); b.addUpdateRange(0, k * b.itemSize); b.needsUpdate = k > 0; }
    this.tl = this.tl.filter((t) => t.t < t.l); for (let i = 0; i < TR; i++) { const t = this.tl[i]; if (!t) { this.tr.setMatrixAt(i, ZERO); continue; } t.t += dt * t.speed; const a = Math.max(0, t.t - 7), b = Math.min(t.l, t.t), len = Math.max(0.01, b - a), mid = (a + b) / 2; v.copy(t.a).addScaledVector(t.d, mid); const w = t.w * (1 + v.distanceTo(cam.position) * 0.045); this.tr.setMatrixAt(i, M.compose(v, q.setFromUnitVectors(Z, t.d), s.set(w, w, len))); this.tr.setColorAt(i, c.set(t.col)); } this.tr.instanceMatrix.needsUpdate = true; if (this.tl.length) this.tr.instanceColor.needsUpdate = true;
    for (let i = 0; i < SH; i++) { const p = this.sl[i]; if (!p) continue; p.life -= dt; if (p.life <= 0) { this.sl[i] = null; this.sh.setMatrixAt(i, ZERO); continue; } p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor + 0.02) { p.y = p.floor + 0.02; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.5; p.vz *= 0.5; p.w *= 0.4; } p.rx += p.w * dt; p.ry += p.w * 0.7 * dt; q.setFromEuler(E.set(p.rx, p.ry, 0)); this.sh.setMatrixAt(i, M.compose(v.set(p.x, p.y, p.z), q, s.setScalar(p.size * Math.min(1, p.life * 4)))); } this.sh.instanceMatrix.needsUpdate = true;
    for (const g of this.rings) if (g.visible) { const t = g.userData.t += dt * 2.6 * g.userData.slow; g.scale.setScalar(0.4 + g.userData.r * 1.3 * Math.sqrt(t)); g.material.opacity = Math.max(0, 0.75 * (1 - t)); if (t >= 1) g.visible = false; }
    this.li *= Math.exp(-dt * 17); this.light.intensity = this.li > 0.05 ? this.li * 3 : 0; this.shake = Math.max(0, this.shake - dt * 2.4);
  }
  clear() { this.ps.length = 0; this.tl.length = 0; this.sl.fill(null); for (let i = 0; i < SH; i++) this.sh.setMatrixAt(i, ZERO); for (let i = 0; i < DC; i++) this.dc.setMatrixAt(i, ZERO); this.dc.instanceMatrix.needsUpdate = true; this.shake = 0; this.li = 0; }
}
const E = new THREE.Euler();

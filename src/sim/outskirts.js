// The open ground around every map: long straight views on all four sides, low cover that never blocks a standing view, houses with
// a roof to shoot from, and watchtowers. The middle of each map stays as it was drawn; its old outer wall now has gaps wherever nothing leans on it.
import { SHOT, SOLID } from './world.js';
import { ALL, LOW, hex } from './kit.js';

const TAU = Math.PI * 2, STONE = 0xa39d92;
const pick = (k, a) => a[(k.rnd() * a.length) | 0], turn = (k) => (k.rnd() < 0.5 ? 'x' : 'z');
// Low cover people can crouch behind and shoot over.
const bags = (t = 0xa08a62) => (k, x, z, d) => { // cheaper to draw than Kit.sandbags, for places seen from far away
  const n = 5, L = n * 0.6, X = d === 'x'; k.solid(x, 0, z, X ? L : 0.6, 0.95, X ? 0.6 : L, 'sand', LOW);
  for (let r = 0; r < 4; r++) for (let i = 0; i < n - (r % 2); i++) { const o = -L / 2 + 0.3 + i * 0.6 + (r % 2) * 0.3; k.mesh.lathe('fabric', X ? x + o : x, r * 0.23 + 0.13, X ? z : z + o, [[0.05, -0.3], [0.17, -0.12], [0.17, 0.12], [0.05, 0.3]], k.tone(t, 0.14), { sides: 6, axis: d }); }
};
const block = (t = 0xb4b2aa) => (k, x, z, d) => k.barrier(x, z, d, t, 3);
const crates = (t = 0x9a7446) => (k, x, z, d) => { k.crate(x, z, 1.15, 0, t); if (d === 'x') { k.crate(x + 1.25, z + 0.1, 0.95, 0, t); } else k.crate(x + 0.1, z + 1.25, 0.95, 0, t); };
const wreck = (k, x, z, d) => k.car(x, z, d, 0x3a3632, k.rnd() < 0.25), car = (...c) => (k, x, z, d) => k.car(x, z, d, pick(k, c));
const stones = (t, mat) => (k, x, z) => { k.rock(x, z, 1.25, 1.1, t, mat); k.rock(x + 1.5, z + 0.5, 0.8, 0.8, t, mat); };
const drums = (t) => (k, x, z) => { for (const [a, b] of [[0, 0], [0.65, 0.1], [0.3, 0.6], [-0.55, 0.45]]) k.barrel(x + a, z + b, pick(k, t)); };
const wallet = (mat, t) => (k, x, z, d) => { const X = d === 'x'; k.cbox(mat, x, 0, z, X ? 3.4 : 0.45, 1, X ? 0.45 : 3.4, t, { flags: LOW }); k.cbox(mat, x + (X ? 1.4 : 0), 1, z + (X ? 0 : 1.4), X ? 0.6 : 0.45, 0.45, X ? 0.45 : 0.6, t, { flags: LOW }); };
const bales = (k, x, z) => { for (const [a, b] of [[0, 0], [1.5, 0.2]]) { k.solid(x + a, 0, z + b, 1.3, 1.2, 1.2, 'wood', LOW); k.mesh.lathe('fabric', x + a, 0.62, z + b, [[0, -0.6], [0.6, -0.6], [0.62, 0], [0.6, 0.6], [0, 0.6]], k.tone(0xd0ab5c, 0.1), { sides: 10, axis: 'z' }); } };
const drift = (k, x, z) => { k.solid(x, 0, z, 3.6, 0.85, 1.9, 'snow', LOW); k.mesh.lathe('snow', x, -0.1, z, [[2.5, 0], [2, 0.5], [1.3, 0.85], [0, 1]], hex(0xeaf1f7), { sides: 10, squash: 0.6, jitter: 0.06 }); };
const boxes = (...c) => (k, x, z, d) => k.container(x, z, d, pick(k, c), 0, k.rnd() < 0.3);
// Bigger things that break up a view here and there.
const THEME = {
  drydock: { road: ['asphalt', 0x5c6166], line: 0xd8b04a, low: [block(), bags(), crates(), drums([0x2f6f8f, 0xb0532f]), block(0xd8a83a)], tall: [boxes(0xa8402c, 0x2c5f86, 0x3f7a5c, 0xc99a35), boxes(0xa8402c, 0x8b9196, 0x2c5f86)], hut: { mat: 'corrugated', tint: 0x7f8f98, trim: 0x33464f, rt: 0x7a8288, ft: 0x8a8d8c }, wood: 0x4a5a64, big: (k, x, z) => stacks(k, x, z, [0xa8402c, 0x2c5f86, 0xc99a35, 0x3f7a5c]) },
  market: { road: ['sand', 0xb6976c], low: [wallet('plaster', 0xd0ac7e), bags(0xb79a6a), crates(), wallet('plaster', 0xc99f74), car(0xd8d0c0, 0x7a8f94, 0xb08040)], tall: [(k, x, z) => k.palm(x, z, 5 + k.rnd() * 1.6), (k, x, z) => k.palm(x, z, 5 + k.rnd() * 1.6), (k, x, z) => k.stall(x, z, 2.8, 1.2, pick(k, [0xb8452f, 0x2f7f8a, 0xd09a30]))], hut: { mat: 'plaster', tint: 0xdab488, trim: 0x2f7f86, rt: 0xc9a478, ft: 0xb89468 }, wood: 0x7a5c3c, big: (k, x, z) => ruin(k, x, z, 'plaster', 0xd4ae80) },
  station: { road: ['snow', 0xc9d6e4], low: [drift, bags(0xaab4bb), crates(0x5d7280), drift, stones(0xdfe8f2), drums([0xc4562b, 0x2f6f8f])], tall: [(k, x, z) => k.rock(x, z, 1.9, 2.5, 0xd6e4ee), boxes(0xc4562b, 0xd6dcdc)], hut: { mat: 'panel', tint: 0xc4562b, trim: 0x38444c, rt: 0xe4ecf2, ft: 0x7f898e }, wood: 0x8a4a34, big: (k, x, z) => { k.tank(x - 2.6, z, 2.1, 4.4, 0xd6dcdc); k.tank(x + 2.6, z, 2.1, 4.4, 0xc4562b); k.rock(x + 6, z + 1.4, 1.8, 1.9, 0xe0e8f0); } },
  railyard: { road: ['asphalt', 0x837f7a], low: [bags(), crates(), block(), (k, x, z, d) => k.logs(x, z, d, 3, 4.2), stones(0x9c948a, 'concrete'), drums([0xb98238, 0x35607f])], tall: [boxes(0x9c3f2c, 0x46694f, 0x35607f), (k, x, z) => k.pile(x, z, 2.4, 2.6, 0x8c8478)], hut: { mat: 'brick', tint: 0x9a6450, trim: 0xd8ccb4, rt: 0x6a6460, ft: 0x9a7a55 }, wood: 0x5a4636, big: (k, x, z, i) => { k.boxcar(x, z, [0x9c3f2c, 0x46694f, 0x35607f, 0xb98238][i], i % 2 === 1); k.flatcar(x + (i % 2 ? 4.4 : -4.4), z + 1); } },
  villa: { road: ['sand', 0xcbb488], low: [bales, wallet('concrete', 0xc9b592), stones(0xc4b698, 'concrete'), bales, (k, x, z, d) => (d === 'x' ? k.hedge(x - 1.8, z - 0.4, x + 1.8, z + 0.4, 1.1) : k.hedge(x - 0.4, z - 1.8, x + 0.4, z + 1.8, 1.1))], tall: [(k, x, z) => k.cypress(x, z, 6 + k.rnd() * 1.5), (k, x, z) => k.tree(x, z, 5 + k.rnd()), (k, x, z) => k.tree(x, z, 4.6 + k.rnd(), 0x7a9a4a)], hut: { mat: 'plaster', tint: 0xe9cfa2, trim: 0x7a4a34, rt: 0xc4663f, ft: 0x9a7a55 }, wood: 0x7a5c3c, big: vines },
  foundry: { road: ['asphalt', 0x55585e], line: 0xd09a30, low: [block(), (k, x, z, d) => k.coil(x, z, d), bags(), crates(0x6a5a4a), block(0xd09a30), drums([0x7a4a3a, 0xd09a30])], tall: [boxes(0x59636c, 0x7a4a3a, 0xd09a30), (k, x, z) => k.pile(x, z, 2.4, 2.6, 0x3a3a40)], hut: { mat: 'brick', tint: 0x8a5442, trim: 0xd8ccb4, rt: 0x55595e, ft: 0x8a8d8c }, wood: 0x4a4e54, big: (k, x, z) => { k.tank(x, z, 2.9, 6.5, 0x59636c); k.pipe(x + 2.6, z, x + 7, z, 2.6, 0.3, 0xd09a30); k.tank(x + 7.4, z, 1.5, 4, 0x7a4a3a); } },
  airfield: { road: ['asphalt', 0x77777c], line: 0xe4e0d4, low: [bags(0xb89a68), block(), crates(0x7a8060), wreck, bags(0xb89a68), drums([0x7a8060, 0x9c3f2c])], tall: [boxes(0x7a8060, 0xc2a57a), (k, x, z) => k.rock(x, z, 1.9, 2.2, 0xc0986a, 'sand')], hut: { mat: 'concrete', tint: 0xc2a57a, trim: 0x54483a, rt: 0xa8946c, ft: 0x8a8d8c }, wood: 0x6a6448, big: (k, x, z, i) => { if (i % 2) k.fighter(x, z, i === 1 ? 1 : -1); else { k.arch(x - 6, z - 5.5, x + 6, z + 5.5, 0.2, 5.6, 'x', 0x8f9a86, {}); k.patch('concrete', x - 6, z - 5.5, x + 6, z + 5.5, 0x9a948a, 0.03); k.crate(x, z + 3.6, 1.4, 0, 0x7a8060); k.crate(x - 2, z - 3.8, 1.2, 0, 0x7a8060); } } },
  frostholm: { road: ['snow', 0xcdd8e4], low: [drift, (k, x, z, d) => k.logs(x, z, d, 3, 4.2, true), stones(0xdfe8f2), bags(0xaab4bb), drift, crates()], tall: [(k, x, z) => k.pine(x, z, 6 + k.rnd() * 2), (k, x, z) => k.pine(x, z, 5 + k.rnd() * 2), (k, x, z) => k.pine(x, z, 7)], hut: { mat: 'wood', tint: 0x9a6238, trim: 0xf0e6d0, rt: 0xe4ecf4, ft: 0x8a6442 }, wood: 0x6b4a32, big: (k, x, z) => { for (const [a, b, h] of [[0, 0, 8], [3.4, 1.6, 6.4], [-3, 1.8, 7], [1.2, -3, 6], [-3.6, -2.6, 7.4], [4.6, -2.4, 6.6]]) k.pine(x + a, z + b, h); } },
  city: { road: ['asphalt', 0x5e6168], line: 0xd8d4c8, low: [block(), car(0xb8322a, 0x2f5f86, 0xd8d8d4, 0x35383e), bags(), (k, x, z, d) => k.planter(x, z, d === 'x' ? 3 : 1.2, d === 'x' ? 1.2 : 3), car(0xd8a83a, 0x35383e, 0xc8ccd0), block(0xd8743a)], tall: [(k, x, z) => k.tree(x, z, 5 + k.rnd()), boxes(0x35607f, 0x8b9196), (k, x, z, d) => k.truck(x, z, d, 0xd8d8d4)], hut: { mat: 'concrete', tint: 0xb0aaa8, trim: 0x30363e, rt: 0x8a8d90, ft: 0x8a8d8c, glass: true }, wood: 0x4a4e54, big: (k, x, z, i) => { k.bus(x, z, i % 2 ? 'x' : 'z', [0xb8322a, 0x3f8f98, 0xd8a83a, 0x35607f][i]); k.tree(x + 5.6, z + 5.2, 5.4); k.tree(x - 5.6, z - 5.2, 5); } },
};
function stacks(k, x, z, c) { k.container(x, z - 1.4, 'x', c[0]); k.container(x + 0.6, z + 1.4, 'x', c[1]); k.container(x + 0.3, z - 0.1, 'x', c[2], 2.62); k.container(x - 6.6, z + 0.4, 'z', c[3], 0, true); }
function ruin(k, x, z, mat, t) {
  k.wall(mat, 'x', z - 3, x - 4.5, x + 4.5, 0, 2.6, t, [{ at: 2.4, w: 1.8 }, { at: 6.6, w: 1.6, sill: 1 }], 0.4); k.wall(mat, 'z', x - 4.5, z - 3, z + 3, 0, 2.2, t, [{ at: 3, w: 1.6, sill: 1.05, top: 2.2 }], 0.4); k.wall(mat, 'z', x + 4.5, z - 3, z + 0.4, 0, 1.3, t, [], 0.4); k.crate(x + 2, z - 1.4, 1.1); k.crate(x - 3.2, z + 1.2, 1.1);
}
function vines(k, x, z) { for (let r = 0; r < 4; r++) { const a = z - 4.5 + r * 3; k.solid(x, 0, a, 9, 1.3, 0.4, 'wood', LOW); for (let i = 0; i < 9; i++) k.mesh.lathe('leaf', x - 4 + i, 0.9, a, [[0.1, -0.6], [0.42, -0.1], [0.36, 0.3], [0, 0.55]], k.tone(0x5f7f3a, 0.16), { sides: 6, jitter: 0.1 }); for (const s of [-4.5, 0, 4.5]) k.mesh.box('wood', x + s - 0.05, 0, a - 0.05, x + s + 0.05, 1.5, a + 0.05, hex(0x6b5236), { seg: 3 }); } }

// A platform on four legs with stairs up the side that faces away from the middle.
function watchtower(k, x, z, T) {
  const s = z > 0 ? 1 : -1, H = 4.05, w = 2.1, t = T.wood, lo = { flags: LOW, vary: 0 }; k.slab('wood', x - w, z - w, x + w, z + w, H, 0.2, t);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.cbox('wood', x + a * (w - 0.15), 0, z + b * (w - 0.15), 0.28, H - 0.2, 0.28, t, { flags: LOW }); k.mesh.box('wood', x + a * (w - 0.12) - 0.08, H, z + b * (w - 0.12) - 0.08, x + a * (w - 0.12) + 0.08, H + 2.5, z + b * (w - 0.12) + 0.08, hex(t), { seg: 4 }); }
  k.box('wood', x - w, H, z - s * w - 0.08, x + w, H + 0.95, z - s * w + 0.08, t, lo); for (const a of [-1, 1]) k.box('wood', x + a * w - 0.08, H, z - w, x + a * w + 0.08, H + 0.95, z + w, t, lo);
  const g = s * w, near = [x - w, x - 0.75], far = [x + 0.75, x + w]; for (const [a, b] of [near, far]) k.box('wood', a, H, z + g - 0.08, b, H + 0.95, z + g + 0.08, t, lo);
  const run = Math.round(H / 0.27) * 0.32; k.stairs('wood', x, z + g + s * run, s > 0 ? 'n' : 's', 0, H, 1.3, t); k.slab('corrugated', x - w - 0.35, z - w - 0.35, x + w + 0.35, z + w + 0.35, H + 2.62, 0.1, T.hut.rt); k.lamp(x, H + 2.45, z, 0xffd2a0, 0.8, 7, [0.4, 0.06, 0.4]);
}

// Which parts of the old outer wall nothing leans on. Those become ways out.
function gates(k, mat, tint, h, th) {
  const { hw, hd } = k.core, w = k.world, S = 3; const free = (a, b, c, d) => !w.query(a, 0.35, b, c, 7, d, SOLID | SHOT).some((q) => q.mat !== 'ground');
  for (const X of [true, false]) for (const s of [-1, 1]) {
    const L = X ? hw : hd, D = X ? hd : hw, n = Math.round(L * 2 / S), step = L * 2 / n, open = []; for (let i = 0; i < n; i++) { const a = -L + i * step, b = a + step, p = s * (D - 2.3), q = s * (D + 0.5), u = Math.min(p, q), v = Math.max(p, q); open.push(X ? free(a, u, b, v) : free(u, a, v, b)); }
    let run = 0; for (let i = 0; i < n; i++) { run = open[i] ? run + 1 : 0; if (run === 4) { open[i] = false; run = 0; } } // leave a stump now and then, so it still reads as a wall
    for (let i = 0; i < n; i++) { if (open[i]) continue; let j = i; while (j + 1 < n && !open[j + 1]) j++; const a = -L + i * step - (i ? 0 : th), b = -L + (j + 1) * step + (j === n - 1 ? th : 0), p = s > 0 ? D : -D - th, lone = i === j && i && j < n - 1, top = lone ? h * (0.45 + k.rnd() * 0.3) : h; if (X) k.box(mat, a, 0, p, b, top, p + th, tint); else k.box(mat, p, 0, a, p + th, top, b, tint); i = j; }
  }
}

export function outskirts(k, m) {
  const { hw: cw, hd: cd } = k.core, { hw, hd } = k.world, gx = hw - cw, gz = hd - cd, T = THEME[m.id], [mat, tint, h, th = 0.6] = k.edge, small = cw < 30, rx = cw + gx * 0.3, rz = cd + gz * 0.3;
  gates(k, mat, tint, h, th);
  // A road all the way round, long and straight on each side.
  const [rm, rt] = T.road, r = 3.1; for (const s of [-1, 1]) { k.patch(rm, s * rx - r, -rz - r, s * rx + r, rz + r, rt, 0.018); k.patch(rm, -rx + r, s * rz - r, rx - r, s * rz + r, rt, 0.018); if (T.line) for (let a = -rz + 4; a < rz - 4; a += 6.4) k.patch('paint', s * rx - 0.09, a, s * rx + 0.09, a + 2.6, T.line, 0.03); }
  if (m.id === 'frostholm') for (const s of [-1, 1]) k.patch('glass', s > 0 ? cw : -hw, -4.4, s > 0 ? hw : -cw, 4.4, 0x6f9fb8, 0.022); // the river goes on
  if (m.id === 'railyard') for (const s of [-1, 1]) for (const x of [-27, -21, -15, 0]) k.track(x, s > 0 ? cd : -hd, s > 0 ? hd : -cd);
  // Flags west and east stand out in the open; the others stay where the map had them.
  const fx = cw + gx * 0.66, f = m.flags, flags = f.length === 5 ? [f[0], [-fx, 0], f[2], [fx, 0], f[4]] : [f[0], [-fx, 0], f[1], [fx, 0], f[2]], spawns = { a: [m.spawns.a[0], hd - 6], b: [m.spawns.b[0], -hd + 6] };
  // Maps with tight centres get their north and south flags on the outer road too, so three or four of the five are fought over from a distance.
  const outer = ['drydock', 'station', 'railyard', 'foundry', 'villa'].includes(m.id), ax = cw * 0.72; if (outer) { flags[0] = [ax, rz]; flags[4] = [-ax, -rz]; }
  const keep = [...flags.map(([x, z]) => [x, z, 7]), [...spawns.a, small ? 9 : 15], [...spawns.b, small ? 9 : 15]];
  const inRing = (x, z, q) => Math.abs(x) < hw - q && Math.abs(z) < hd - q && (Math.abs(x) > cw + q + 1 || Math.abs(z) > cd + q + 1);
  const road = (x, z, q) => (Math.abs(Math.abs(x) - rx) < r + q && Math.abs(z) < rz + r + q) || (Math.abs(Math.abs(z) - rz) < r + q && Math.abs(x) < rx + r + q);
  const fits = (x, z, q, gap = 1.5) => inRing(x, z, q) && !road(x, z, q + 0.3) && keep.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + q) && !k.world.query(x - q - gap, 0.1, z - q - gap, x + q + gap, 6, z + q + gap, SOLID | SHOT).length;
  // Cover around the new flags: chest high, open on every side.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.6; T.low[i % 2](k, s * fx + Math.cos(a) * 5.6, Math.sin(a) * 6, Math.abs(Math.cos(a)) > 0.7 ? 'z' : 'x'); if (outer && i % 2) T.low[i % 2](k, s * ax + Math.cos(a) * 5.8, s * rz + Math.sin(a) * 5, 'x'); }
  // Watchtowers in the corners, houses half way along the sides, larger things in the fields north and south.
  const tx = hw - 5.2, tz = cd + gz * 0.42, hx = cw + gx * 0.72, hz = cd * 0.56; for (const [x, z] of small ? [[tx, tz], [-tx, -tz]] : [[tx, tz], [-tx, -tz], [-tx, tz], [tx, -tz]]) watchtower(k, x, z, T);
  for (const [x, z] of small ? [[-hx, hz], [hx, -hz]] : [[-hx, hz], [hx, -hz], [hx, hz], [-hx, -hz]]) { const e = x < 0 ? 'e' : 'w'; k.house(x - 3.7, z - 4.4, x + 3.7, z + 4.4, { ...T.hut, floor: 'concrete', roof: 'deck', H: 3.24, doors: { [e]: [2], n: [x < 0 ? 5 : 2.4] }, stairs: [{ x: x + (x < 0 ? -2.7 : 2.7), z: z + 3.6, dir: 'n' }] }); k.crate(x + (x < 0 ? 2.4 : -2.4), z + 3.2, 1); }
  const bx = Math.max(cw * 0.62, small ? 15 : 21), bz = cd + gz * 0.72; [[-bx, bz], [bx, bz], [bx, -bz], [-bx, -bz]].forEach(([x, z], i) => T.big(k, x, z, i));
  // Everything else on a loose grid.
  const G = 8.4; for (let x = -hw + 5; x < hw - 3; x += G) for (let z = -hd + 5; z < hd - 3; z += G) {
    const px = x + k.rnd() * 4.4 - 1, pz = z + k.rnd() * 4.4 - 1, q = k.rnd(); if (q < 0.13) { if (fits(px, pz, 2.6)) pick(k, T.tall)(k, px, pz, turn(k)); } else if (q < 0.86 && fits(px, pz, 1.7)) pick(k, T.low)(k, px, pz, turn(k));
  }
  return { ...m, flags, spawns, fog: { density: m.fog.density * 0.55 } };
}

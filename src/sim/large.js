// The three larger maps: about twice the ground of the first three, eight against eight.
import { SHOT, SIGHT, SOLID } from './world.js';
import { ALL, LOW, finish, hex } from './kit.js';
import { BigKit } from './bigkit.js';
import { roads } from './roads.js';

// ---------------------------------------------------------------- Iron Junction
export function railyard() {
  const k = roads(new BigKit(32, 38, 83), 'railyard'), RED = 0x9c3f2c, GRN = 0x46694f, BLU = 0x35607f, OCH = 0xb98238, GRY = 0x8b8f8c;
  k.ground('sand', 0xa89678); k.bounds('concrete', 0x9a968c, 4);
  k.patch('asphalt', 11, -38, 32, 38, 0x837f7a, 0.012); k.patch('concrete', -10, -14, 10, 14, 0xa39d92, 0.02);
  for (const x of [-27, -21, -15, 0]) k.track(x, -38, 38);
  // Sidings in the west, with gaps to cross through and two wagons open from side to side
  k.boxcar(-27, -29, RED); k.boxcar(-27, -14.5, GRN, true); k.boxcar(-27, 9.4, OCH); k.tanker(-27, 21.4, 0xd8d2c4); k.flatcar(-27, 33);
  k.tanker(-21, -22, 0x2f3a44); k.boxcar(-21, -8.4, BLU); k.boxcar(-21, 13, RED, true); k.boxcar(-21, 29.6, GRN);
  k.flatcar(-15, -31); k.boxcar(-15, -17, OCH); k.boxcar(-15, 16, GRY); k.boxcar(-15, 28.4, RED, true);
  k.crate(-15, -33, 1.2, 1.05); k.crate(-14.8, -29.6, 1.4, 1.05); k.crate(-27, 31, 1.4, 1.05); k.crate(-26.8, 34.6, 1.1, 1.05);
  // Footbridge over the sidings
  k.slab('metal', -30.4, -0.95, -11.8, 0.95, 4.3, 0.16, 0x5d676c); k.stairs('metal', -12.5, 6.7, 'n', 0, 4.3, 1.4, 0x5d676c, 0.36); k.stairs('metal', -29.7, -6.7, 's', 0, 4.3, 1.4, 0x5d676c, 0.36);
  k.rail('x', 0.92, -30.4, -13.25, 4.3, OCH); k.rail('x', -0.92, -28.95, -11.8, 4.3, OCH); k.rail('z', -11.83, -0.95, 0.95, 4.3, OCH); k.rail('z', -30.37, -0.95, 0.95, 4.3, OCH);
  for (const x of [-24, -18]) for (const z of [-0.8, 0.8]) k.cbox('metal', x, 0, z, 0.22, 4.15, 0.22, 0x49545a);
  // Transit shed: a track runs through it between a platform and a gantry
  const W = 0xa0644a, T = 0x3e4a50, sk = (l) => [{ at: l / 6, w: 3, sill: 4, top: 5.2 }, { at: l / 2, w: 3, sill: 4, top: 5.2 }, { at: l * 5 / 6, w: 3, sill: 4, top: 5.2 }];
  for (const z of [-14, 14]) k.wall('brick', 'x', z, -10, 10, 0, 6, W, [{ at: 10, w: 5, top: 4.5 }, { at: 3, w: 1.7, top: 2.5 }, { at: 17, w: 1.7, top: 2.5 }], 0.35, T);
  for (const x of [-10, 10]) k.wall('brick', 'z', x, -14, 14, 0, 6, W, [{ at: 6.4, w: 2.4, top: 2.7 }, { at: 21.6, w: 2.4, top: 2.7 }, sk(28)[1]], 0.35, T);
  k.slab('corrugated', -10.6, -14.6, 10.6, 14.6, 6.25, 0.25, 0x6a6f70, [[-7, -10, 7, -5], [-7, 5, 7, 10]]);
  for (const z of [-11.5, -2.5, 2.5, 11.5]) { k.mesh.box('metal', -10, 5.5, z - 0.12, 10, 6, z + 0.12, hex(0x49545a), { seg: 5 }); for (const x of [-7.4, 4.9]) k.cbox('metal', x, 0, z, 0.28, 5.6, 0.28, 0x49545a); }
  k.box('concrete', -6.4, 0, -10, -1.7, 1.05, 10, 0xb0aa9c); k.patch('paint', -2.05, -10, -1.85, 10, 0xe0b23a, 1.06); k.stairs('concrete', -4, -11.44, 's', 0, 1.05, 3, 0xa39d92, 0.36); k.stairs('concrete', -4, 11.44, 'n', 0, 1.05, 3, 0xa39d92, 0.36); k.stairs('concrete', -7.84, 0, 'e', 0, 1.05, 2.6, 0xa39d92, 0.36);
  k.crate(-5.6, -6.4, 1.2, 1.05); k.crate(-5.6, 6, 1.3, 1.05); k.crate(-4.5, 6.2, 0.9, 1.05); k.crate(-3, -3.6, 1, 1.05); k.barrel(-5.9, 2.8, 0x2f6f8f, 1.05); k.barrel(-5.9, -2.8, RED, 1.05);
  k.boxcar(0, 4, BLU, true); k.flatcar(0, -8.6, 8); k.crate(0, -10.6, 1.4, 1.05); k.crate(0.2, -7, 1.1, 1.05);
  k.slab('metal', 5.2, -13.7, 9.8, 13.7, 3, 0.14, 0x5d676c, [[8.2, 4.9, 9.75, 9.1]]); k.stairs('metal', 8.97, 9, 'n', 0, 3, 1.4, 0x5d676c, 0.36); k.rail('z', 5.25, -13.7, 13.7, 3, OCH); k.rail('z', 8.15, 5, 9.1, 3, OCH); k.rail('x', 9.15, 8.2, 9.75, 3, OCH);
  k.crate(8.8, -8.6, 1.1, 3); k.crate(6.4, 1.2, 1, 3); k.crate(7, -4, 1.4); k.crate(8.4, -3.8, 1); k.barrel(9.2, 1.4, OCH); k.barrel(9.2, 2.1, BLU); k.crate(3.2, -12, 1.2);
  for (const z of [-9, 0, 9]) for (const x of [-4.5, 3.4]) k.lamp(x, 5.3, z, 0xffd2a0, 2.2, 12, [1.5, 0.08, 0.3]); k.lamp(7.4, 2.8, -7, 0xffd2a0, 0.8, 7, [1, 0.06, 0.25]);
  // Freight office in the east
  k.house(16, -9, 28, 9, { mat: 'brick', tint: 0xb98a6a, trim: 0xe6dcc4, floors: 2, doors: { w: [5, 13], e: [9], n: [6], s: [6] }, up: {}, stairs: [{ x: 27, z: 4.6, dir: 'n' }], roof: 'flat', rt: 0x77787a, inner: 0xd8ccb4, rooms: [[0, 'x', 0, 16.2, 25.6, 3.4], [1, 'x', -1, 16.2, 25.6, 5]] });
  k.cbox('wood', 19, 0, 4.6, 2.6, 1, 0.9, 0x7c5a3a, { flags: LOW }); k.cbox('wood', 20, 0, -5, 0.9, 1, 2.6, 0x7c5a3a, { flags: LOW }); k.cbox('wood', 18.4, 3.2, -6, 0.9, 1, 2.4, 0x7c5a3a, { flags: LOW }); k.cbox('wood', 20.4, 3.2, 4, 2.6, 1, 0.9, 0x7c5a3a, { flags: LOW }); k.cbox('metal', 24.6, 3.2, 8.4, 2, 2, 0.6, 0x5a6a6a);
  // North-east container stacks, south-east loading yard
  k.container(14.6, -17, 'z', RED); k.container(20, -14.4, 'x', BLU, 0, true); k.container(27.4, -15, 'x', GRY); k.container(27.4, -15, 'x', OCH, 2.6); k.container(20.4, -21.6, 'z', GRN); k.container(20.4, -21.6, 'z', RED, 2.6); k.container(27.8, -23.4, 'z', BLU, 0, true); k.container(14, -28.6, 'x', OCH); k.container(24, -31.6, 'x', RED, 0, true); k.crate(16.8, -24, 1.3); k.crate(17.6, -33.6, 1.4); k.crate(30.6, -29, 1.2); k.barrel(23.6, -26.4, BLU); k.barrel(24.2, -26.9, OCH);
  k.truck(15, 17.6, 'z', 0x9a3a2a, 0xb8a888); k.truck(23, 16, 'x', 0x35607f); k.container(28.6, 24, 'z', GRN); k.container(20.6, 26, 'x', GRY, 0, true); k.car(14.4, 29.6, 'z', 0xc9bfa8); k.car(24.6, 32.4, 'x', 0x7d2f2a, true); k.barrier(19, 20.8, 'x'); k.barrier(26, 28.4, 'x'); k.crate(18, 31.8, 1.4); k.crate(30.4, 14, 1.3); k.sandbags(12.6, 23.6, 'x', 5);
  k.car(13, -3, 'z', 0x54788a); k.sandbags(13, 5, 'x', 5); k.sandbags(30, 0, 'x', 4);
  // The line north and south of the shed
  k.loco(0, -26.4, 0xa83a28, 0xe8d6b0); k.boxcar(0, 28.6, GRN, true); k.flatcar(0, 18.6, 7); k.crate(0, 18, 1.4, 1.05);
  k.house(-10, -26, -5, -20.6, { mat: 'brick', tint: 0xb98a6a, trim: 0xe6dcc4, doors: { e: [2.7], s: [2.5] }, roof: 'gable', rt: 0x6a5a58, rise: 1.4, gap: 2.4 });
  k.house(5, 21, 10, 26.6, { mat: 'brick', tint: 0xb98a6a, trim: 0xe6dcc4, doors: { w: [2.8], n: [2.5] }, roof: 'gable', rt: 0x6a5a58, rise: 1.4, gap: 2.4 });
  k.sandbags(-6, -31.6, 'x', 5); k.sandbags(6, 32.6, 'x', 5); k.crate(-9.6, -16.6, 1.3); k.crate(9.4, 17.4, 1.3); k.crate(7, -18, 1.4); k.crate(8.2, -17.6, 1); k.crate(-8, 18.6, 1.4); k.barrier(6, -23.6, 'z'); k.barrier(-7, 24, 'z'); k.logs(7.4, -30, 'z', 4, 4.4); k.logs(-8.6, 30.6, 'z', 4, 4.4); k.barrel(4.6, -16.6, OCH);
  // Water tower
  for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) k.cbox('metal', -9 + a, 0, 36 + b - 0.4, 0.24, 6, 0.24, 0x6a4a3a); k.mesh.lathe('wood', -9, 6, 35.6, [[0, 0], [2, 0.02], [2, 3], [2.2, 3.05], [0, 4.4]], hex(0x7a5a42), { sides: 12 });
  k.pole(-12.4, -26, 6.5, 0xffc27a, 2.2, 1); k.pole(12.2, 13, 6.5, 0xffc27a, 2.2, 1); k.pole(12, -12, 6.5, 0xffc27a, 2.2, 1); k.pole(-12.4, 22, 6.5, 0xffc27a, 2.2, -1); k.pole(-24, -36, 6.5, 0xffc27a, 1.8, 1); k.pole(-24, 26, 6.5, 0xffc27a, 1.8, -1);
  k.sign(0, 5.3, 14.24, 9, 0.9, 's', 'IRON JUNCTION', { bg: '#2a2f33', fg: '#f0dcae' }); k.sign(0, 5.3, -14.24, 9, 0.9, 'n', 'IRON JUNCTION', { bg: '#2a2f33', fg: '#f0dcae' }); k.sign(15.8, 3.1, 0, 4.4, 0.6, 'w', 'FREIGHT OFFICE', { bg: '#7a2c20', fg: '#f6e6c3' }); k.sign(31.97, 2.4, -20, 8, 1.6, 'w', 'YARD 3', { fg: '#e9e5d6' }); k.sign(-9.75, 3.7, 0, 5, 0.7, 'e', 'PLATFORM 1', { bg: '#2d5a6b', fg: '#f6e6c3' });
  return finish(k, {
    id: 'railyard', name: 'Iron Junction', blurb: 'Rows of freight wagons, a shed with a line running through it, and a footbridge above.',
    sun: { dir: [0.74, 0.44, 0.22], color: 0xffb26a, power: 2.7 }, sky: { sunny: 0xffc27a, away: 0xc0a4b0, mid: 0x7fa0b8, top: 0x2f5f92, cloud: 0.62, tint: 0xffe0b8 }, ambient: { sky: 0xa09cdc, power: 0.9, ground: 0xb08a6a },
    fog: { density: 0.0068 }, weather: 'dust', backdrop: 'works', exposure: 0.95,
    spawns: { a: [4, 35.4], b: [-4, -35.4] }, flags: [[3.6, 23.6], [3.4, 0.4], [-3.6, -23.4]], outline: 0x4a3c34,
  });
}

// ---------------------------------------------------------------- Villa Serena
export function villa() {
  const k = roads(new BigKit(33, 36, 29), 'villa'), P = 0xf0d9b0, TR = 0x5d7f78, RT = 0xc4663f, ST = 0xc9b592, HG = 0x4c7236;
  const k0 = 0x7f9a4a; k.ground('sand', k0); k.bounds('plaster', 0xe0c79c, 3.6);
  for (const s of [-1, 1]) { k.mesh.box('tile', -33.7, 3.6, s * 36.3 - 0.45, 33.7, 3.75, s * 36.3 + 0.45, hex(RT), { seg: 3 }); k.mesh.box('tile', s * 33.3 - 0.45, 3.6, -36, s * 33.3 + 0.45, 3.75, 36, hex(RT), { seg: 3 }); }
  k.patch('sand', -4, -36, 4, -8, 0xd8c8a4); k.patch('sand', -13, -28, 14, -12, 0xd8c8a4, 0.02); k.patch('sand', 14, -10, 18.6, 30, 0xd8c8a4); k.patch('tile', -13, 8, 13, 14, 0xd9c6a2, 0.02, 0.4); k.patch('tile', -10, 14, 10, 24, 0xcdbb98, 0.015, 0.4); k.patch('sand', -15.6, -10, -12.4, 28, 0xd8c8a4);
  // The house: lobby in the middle, rooms on both sides, balcony over the terrace
  k.house(-11, -8, 11, 8, { mat: 'plaster', tint: P, trim: TR, floors: 2, H: 3.4, roof: 'gable', rt: RT, rise: 2.4, inner: 0xf3e6cc, gt: 0xd6c2a0, doors: { s: [4, { at: 11, w: 3, top: 2.7 }, 18], n: [{ at: 11, w: 2.8, top: 2.7 }, 4], e: [5], w: [11] }, up: { s: [{ at: 11, w: 2.4, top: 2.5 }] }, stairs: [{ x: -2.7, z: 4.4, dir: 'n' }],
    rooms: [[0, 'z', -3.7, -8, 8, 3.4, 12.8], [0, 'z', 3.7, -8, 8, 3.4, 12.8], [0, 'x', 0.6, 3.7, 11, 5], [1, 'z', -3.7, -8, 8, 3, 13], [1, 'z', 3.7, -8, 8, 3, 13], [1, 'x', -0.6, -11, -3.7, 3]] });
  for (const y of [3.05, 6.45]) for (const z of [-4.6, 4.8]) k.lamp(0.4, y, z, 0xffd2a0, 1.5, 9, [0.5, 0.12, 0.5]);
  k.slab('concrete', -5, 8.15, 5, 10.6, 3.4, 0.22, ST); k.rail('x', 10.55, -5, 5, 3.4, 0x3a3f3c); k.rail('z', -4.95, 8.2, 10.55, 3.4, 0x3a3f3c); k.rail('z', 4.95, 8.2, 10.55, 3.4, 0x3a3f3c); for (const x of [-4.6, 4.6]) k.cbox('plaster', x, 0, 10.2, 0.42, 3.2, 0.42, P);
  k.stairs('concrete', 12.2, 7.8, 'n', 0, 3.4, 1.5, ST, 0.36); k.slab('concrete', 11.2, 1.1, 13, 3.4, 3.4, 0.22, ST); k.rail('x', 1.12, 11.2, 13, 3.4, 0x3a3f3c); k.rail('z', 12.97, 1.1, 7.6, 3.4, 0x3a3f3c);
  k.cbox('fabric', 7.4, 0, 5.6, 3, 0.75, 1.1, 0x9c4a3c, { flags: LOW }); k.cbox('wood', 7.4, 0, -4.4, 3.2, 0.85, 1.3, 0x6f4e31, { flags: LOW }); k.cbox('wood', -7.4, 0, 0.6, 1.2, 0.95, 4.4, 0x6f4e31, { flags: LOW }); k.cbox('wood', -10.4, 0, -4, 0.6, 2.1, 3, 0x5c4228); k.cbox('fabric', -7.4, 3.4, 5.2, 2.2, 0.6, 2.6, 0x5a7f9a, { flags: LOW }); k.cbox('fabric', 7.6, 3.4, -5, 2.6, 0.6, 2.2, 0x9a5a6a, { flags: LOW }); k.cbox('wood', 9.9, 3.4, 4.6, 0.7, 2, 2.4, 0x5c4228); k.cbox('wood', 2.6, 0, -3, 0.8, 1, 2.2, 0x6f4e31, { flags: LOW });
  // Terrace and pool
  for (const [a, b, c, d] of [[-7.5, 15, 7.5, 15.5], [-7.5, 21.5, 7.5, 22], [-7.5, 15.5, -7, 21.5], [7, 15.5, 7.5, 21.5]]) k.box('concrete', a, 0, b, c, 0.34, d, 0xe6dcc4, { flags: SOLID }); k.patch('water', -7, 15.5, 7, 21.5, 0x2f9fb0, 0.2);
  for (const [x, z] of [[-10, 17], [10.4, 20]]) { k.parasol(x, z, 0xe0a03a); k.cbox('fabric', x + 1.3, 0, z - 0.2, 0.7, 0.42, 1.9, 0xf0ead8, { flags: LOW }); k.cbox('fabric', x - 1.3, 0, z - 0.2, 0.7, 0.42, 1.9, 0xf0ead8, { flags: LOW }); }
  for (const [x, z] of [[-6.5, 12.6], [6.8, 12.4]]) { k.table(x, z); k.parasol(x + 0.9, z + 0.9, 0xb8452f); }
  k.planter(-9, 14.6, 3, 0.9); k.planter(9, 14.6, 3, 0.9); k.planter(-4, 24.6, 3.4, 0.9); k.planter(5, 26.6, 3.4, 0.9); k.planter(0, 12, 2.4, 0.8);
  k.wall('plaster', 'x', 29.6, -14, 14, 0, 1.3, ST, [{ at: 5, w: 3, top: 1.3 }, { at: 14, w: 3.4, top: 1.3 }, { at: 23, w: 3, top: 1.3 }], 0.4);
  // Vineyard: chest-high rows you can see over standing up, and hide behind crouched
  for (let i = 0; i < 6; i++) { const x = -31 + i * 2.75; for (const [a, b] of [[-10, -1.6], [1, 11], [13.6, 24]]) { k.hedge(x - 0.32, a, x + 0.32, b, 1.4, i % 2 ? 0x5c7f34 : 0x6b8a38); for (let z = a; z <= b; z += (b - a) / 3) k.post(x, z, 1.75); for (let z = a + 0.6; z < b; z += 1.5) k.mesh.lathe('paint', x + (i % 2 ? 0.34 : -0.34), 0.75, z, [[0, -0.18], [0.12, 0], [0.13, 0.12], [0, 0.2]], k.tone(0x5a2f6a, 0.2), { sides: 6 }); } }
  k.crate(-24, 12.4, 1.1); k.barrel(-18.6, 0, 0x8a5a34); k.barrel(-18, -0.4, 0x8a5a34);
  // Winery in the north-west
  k.house(-30, -31, -17, -17, { mat: 'concrete', tint: 0xc0ab8a, trim: 0x5c4228, H: 4, roof: 'gable', rt: RT, rise: 2.6, inner: 0xcbb894, doors: { e: [{ at: 7, w: 3, top: 3 }], s: [{ at: 6.5, w: 2.4, top: 2.8 }], n: [3], w: [4] }, gt: 0xa8987c, rooms: [[0, 'x', -24.5, -30, -17, { at: 3, w: 2.2, top: 2.6 }, { at: 9.4, w: 2.2, top: 2.6 }]] });
  for (const z of [-29.4, -19]) for (let i = 0; i < 3; i++) { const x = -25.4 + i * 1.3 - (z > -20 ? 3.4 : 0); k.solid(x, 0, z, 1.1, 1.2, 1.5, 'wood', LOW); k.mesh.lathe('wood', x, 0.62, z, [[0, -0.75], [0.42, -0.74], [0.58, -0.3], [0.6, 0], [0.58, 0.3], [0.42, 0.74], [0, 0.75]], k.tone(0x8a5a34, 0.12), { sides: 12, axis: 'z' }); } k.crate(-28.8, -26, 1.2); k.crate(-18.4, -26.2, 1.1); k.truck(-14, -26, 'z', 0x7a8a5a, 0xc8b488);
  // Front drive, fountain and gates
  k.fountain(0, -19, 0xe6d6b4); k.car(8.4, -16, 'x', 0xb8322a); k.car(-9.4, -14, 'z', 0x2c3f55); k.car(9.6, -24.6, 'z', 0xe6e0d0);
  for (const s of [-1, 1]) { k.cbox('plaster', s * 3.2, 0, -30, 1, 3.4, 1, P); k.wall('plaster', 'x', -30, s > 0 ? 3.7 : -12, s > 0 ? 12 : -3.7, 0, 1.5, P, [{ at: 4.4, w: 2.4, top: 1.5 }], 0.35); } k.box('plaster', -3.7, 3.4, -30.3, 3.7, 3.9, -29.7, P); k.planter(-4.6, -23.8, 3, 0.9); k.planter(4.6, -14, 3, 0.9);
  // Guest house with a roof terrace
  k.house(20, -8, 31, 5, { mat: 'plaster', tint: 0xe3b98a, trim: TR, roof: 'deck', rt: 0xc9b592, inner: 0xf3e6cc, doors: { w: [4, 10.5], n: [5.5], s: [5.5] }, stairs: [{ x: 30, z: 1.6, dir: 'n' }], rooms: [[0, 'x', -1, 20, 29, 5]] });
  k.cbox('wood', 24, 0, 2.2, 3, 0.95, 0.9, 0x6f4e31, { flags: LOW }); k.cbox('fabric', 23.4, 0, -5, 2.2, 0.75, 1, 0x5a7f9a, { flags: LOW }); k.cbox('plaster', 23, 3.2, -2, 2.6, 1.2, 0.6, 0xe3b98a, { flags: LOW }); k.crate(27, 1, 1.1, 3.2); k.parasol(24.4, 2, 0xe0a03a);
  // Hedge garden in the north-east
  for (const [a, b, c, d] of [[18, -30, 24, -29.2], [26.4, -30, 31, -29.2], [18, -29.2, 18.8, -23.4], [18, -20.8, 18.8, -13], [18.8, -13.8, 23.4, -13], [26, -13.8, 31, -13], [21.4, -26.6, 28.4, -25.8], [21.4, -25.8, 22.2, -21], [27.6, -23.4, 28.4, -17], [21.4, -17.2, 25.2, -16.4]]) k.hedge(a, b, c, d, 2.1, HG); k.solid(24.8, 0, -21.4, 1, 1, 1, 'concrete', LOW); k.mesh.lathe('concrete', 24.8, 0, -21.4, [[0.6, 0], [0.6, 0.2], [0.42, 0.3], [0.42, 0.9], [0.6, 1], [0.6, 1.1], [0.2, 1.12], [0.3, 1.6], [0.34, 2.2], [0.14, 2.5], [0.2, 2.75], [0, 2.95]], hex(0xe8e0d0), { sides: 9 });
  // Garage and lemon trees in the south-east
  k.house(19, 14, 31, 25, { mat: 'plaster', tint: 0xe9cfa2, trim: 0x7a4a34, H: 3.4, roof: 'gable', rt: RT, rise: 2, doors: { w: [{ at: 5.5, w: 4, top: 2.9 }], n: [4, 9.4], s: [6], e: [] }, inner: 0xe9dcc4, gt: 0x9a948a }); k.car(27, 20.6, 'x', 0x3f6a5a); k.crate(20.4, 24, 1.2); k.barrel(30, 15, 0x2f6f8f); k.cbox('wood', 24, 0, 24.4, 3, 0.95, 0.7, 0x6f4e31, { flags: LOW });
  for (const [x, z] of [[17.4, 8.6], [22, 10.4], [28, 9], [21, 30], [27, 29.4], [17, -10.6]]) k.tree(x, z, 4.4, 0x5f8a3c); for (const [x, z] of [[-10, 26], [12.6, 26], [-31, 29], [-20, 28], [-12, -33], [13, -33], [-14.8, -8], [15.6, -31]]) k.cypress(x, z, 6.4); for (let i = 0; i < 6; i++) { k.cypress(-31.6 + i * 3.4, 34.6, 6 + (i % 3)); k.cypress(14 + i * 3.4, 34.6, 6 + ((i + 1) % 3)); }
  k.sandbags(-6, 27, 'x', 5); k.sandbags(6, -27.4, 'x', 5); k.crate(-16.6, 30.6, 1.3); k.crate(15.6, 10.4, 1.2); k.crate(-15.6, -12, 1.2); k.barrier(16.4, 0, 'x', 0xd0c0a0); k.sandbags(16.2, 20, 'x', 4); k.sandbags(-14, 16, 'x', 4); k.car(-24.4, 27.6, 'x', 0xc8b060);
  k.sign(0, 3.65, -30.32, 5.4, 0.45, 'n', 'VILLA SERENA', { fg: '#5a3a24' }); k.sign(0, 3.65, -29.68, 5.4, 0.45, 's', 'VILLA SERENA', { fg: '#5a3a24' }); k.sign(-16.82, 3.55, -24, 4, 0.5, 'e', 'CANTINA', { bg: '#5a2f3a', fg: '#f6e6c3' });
  return finish(k, {
    id: 'villa', name: 'Villa Serena', blurb: 'A hillside estate with a grand house, a pool, vines and a hedge garden.',
    sun: { dir: [0.3, 0.66, 0.62], color: 0xffe2b0, power: 2.7 }, sky: { sunny: 0xffe9bc, away: 0xbfd8e4, mid: 0x6fb8dc, top: 0x2472b8, cloud: 0.5, tint: 0xfff6ea }, ambient: { sky: 0xa0b4e8, power: 0.74, ground: 0x9aa06a },
    fog: { density: 0.0052 }, weather: 'dust', backdrop: 'hills', exposure: 0.9,
    spawns: { a: [0, 33], b: [0, -33] }, flags: [[0, 25.6], [0.6, -0.6], [4.2, -20.4]], outline: 0x4a5a34,
  });
}

// ---------------------------------------------------------------- Blackfire Foundry
export function foundry() {
  const k = roads(new BigKit(35, 35, 61), 'foundry'), BR = 0x7a4a3a, ME = 0x59636c, HOT = 0xff7a22, YEL = 0xd09a30;
  k.ground('asphalt', 0x6c7078); k.bounds('concrete', 0x6f7276, 4.4);
  k.patch('concrete', -14, -15, 14, 15, 0x807c78, 0.02, 0.3);
  // Main hall
  const hi = [4, 11, 17, 24].map((at) => ({ at, w: 3.2, sill: 4.8, top: 6.4 }));
  for (const z of [-15, 15]) k.wall('brick', 'x', z, -14, 14, 0, 7.6, BR, [{ at: 14, w: 4.4, top: 3.6 }, { at: 4.4, w: 1.8, top: 2.5 }, { at: 23.6, w: 1.8, top: 2.5 }, ...[9, 19].map((at) => ({ at, w: 2.4, sill: 4.8, top: 6.4 }))], 0.4, 0x2f353a);
  for (const x of [-14, 14]) k.wall('brick', 'z', x, -15, 15, 0, 7.6, BR, [{ at: 15, w: 3.4, top: 3 }, { at: 6, w: 1.8, top: 2.5 }, ...[4, 10.5, 19.5, 26].filter((a) => a !== 4).map((at) => ({ at, w: 3, sill: 4.8, top: 6.4 }))], 0.4, 0x2f353a);
  k.slab('corrugated', -14.6, -15.6, 14.6, 15.6, 7.9, 0.28, 0x4a4f54, [[-5, -11, 5, -5], [-5, 5, 5, 11]]); for (const z of [-12, -4, 4, 12]) k.mesh.box('metal', -14, 7, z - 0.16, 14, 7.5, z + 0.16, hex(0x3d454b), { seg: 5 });
  for (const x of [-9, 9]) for (const z of [-9.6, 9.6]) k.cbox('metal', x, 0, z, 0.5, 7.6, 0.5, 0x4a5258);
  // The furnace and its two runs of molten steel
  k.solid(0, 0, 0, 4, 5.6, 4, 'metal'); k.mesh.lathe('metal', 0, 0, 0, [[2.5, 0], [2.5, 0.5], [2.2, 0.7], [2.2, 3.4], [1.5, 4.6], [1.5, 7.9]], hex(0x4a4442), { sides: 14 }); for (const y of [0.9, 2, 3.1]) k.mesh.lathe('metal', 0, y, 0, [[2.2, 0], [2.32, 0.03], [2.32, 0.17], [2.2, 0.2]], hex(0x6a5a4c), { sides: 14 });
  for (const s of [-1, 1]) {
    k.mesh.box('glow', -0.55, 0.8, s * 2.05 - 0.15, 0.55, 1.7, s * 2.05 + 0.2 * s + 0.15, hex(0xffb050), { seg: 4 }); k.box('concrete', -0.95, 0, s > 0 ? 2.5 : -7, -0.5, 0.75, s > 0 ? 7 : -2.5, 0x5a5450, { flags: LOW }); k.box('concrete', 0.5, 0, s > 0 ? 2.5 : -7, 0.95, 0.75, s > 0 ? 7 : -2.5, 0x5a5450, { flags: LOW }); k.solid(0, 0, s * 4.75, 0.9, 0.6, 4.5, 'metal', LOW); k.mesh.box('glow', -0.5, 0.3, s > 0 ? 2.3 : -7, 0.5, 0.56, s > 0 ? 7 : -2.3, hex(HOT), { seg: 2 }); k.cbox('concrete', 0, 0, s * 7.4, 1.9, 0.75, 0.8, 0x5a5450, { flags: LOW });
    k.lamps.push({ x: 0, y: 1.5, z: s * 4.6, c: hex(HOT).map((v) => v * 4), r: 13 }, { x: 0, y: 1.4, z: s * 2.8, c: hex(0xffa040).map((v) => v * 2.4), r: 9 });
  }
  for (const [x, z] of [[-6, 6], [6, -6]]) { k.solid(x, 0, z, 2.2, 1.9, 2.2, 'metal'); k.mesh.lathe('metal', x, 0, z, [[0.9, 0], [1.25, 0.3], [1.35, 1.8], [1.45, 1.9], [1.2, 1.9], [1.15, 1.5], [0, 1.5]], hex(0x5a5048), { sides: 12 }); k.mesh.lathe('glow', x, 1.52, z, [[1.15, 0], [0, 0.01]], hex(HOT), { sides: 12 }); k.lamps.push({ x, y: 2.6, z, c: hex(HOT).map((v) => v * 2.4), r: 10 }); }
  // Catwalk: a ring along the walls with two crossings
  for (const s of [-1, 1]) { k.slab('metal', s > 0 ? 11 : -13.75, -14.7, s > 0 ? 13.75 : -11, 14.7, 3.4, 0.14, ME); k.slab('metal', -11, s * 8.4 - 0.9, 11, s * 8.4 + 0.9, 3.4, 0.14, ME); const e = s * 11.04; k.stairs('metal', s * 10.2, s * -4.2, s > 0 ? 's' : 'n', 0, 3.4, 1.4, ME, 0.36); const top = s * (-4.2 + 13 * 0.36); k.slab('metal', Math.min(s * 9.5, s * 11), Math.min(top, top + s * 1.6), Math.max(s * 9.5, s * 11), Math.max(top, top + s * 1.6), 3.4, 0.14, ME);
    const segs = [[-14.7, -9.3], [-7.5, 7.5], [9.3, 14.7]]; for (const [a, b] of segs) { if (a === -7.5) { const p = Math.min(top, top + s * 1.6), q = Math.max(top, top + s * 1.6); k.rail('z', e, a, p, 3.4, YEL); k.rail('z', e, q, b, 3.4, YEL); } else k.rail('z', e, a, b, 3.4, YEL); } k.rail('x', s * 7.5, -11, 11, 3.4, YEL); k.rail('x', s * 9.3, -11, 11, 3.4, YEL); }
  k.crate(-12.6, -12.4, 1.1, 3.4); k.crate(12.6, 12.4, 1.1, 3.4); k.crate(-12.8, 4.6, 0.9, 3.4); k.crate(12.8, -5, 0.9, 3.4);
  k.crate(-11.8, 12.6, 1.4); k.crate(-10.4, 12.8, 1); k.crate(11.8, -12.6, 1.4); k.coil(-6.4, -10.8); k.coil(-4.4, -10.8); k.coil(6.4, 10.8); k.coil(4.4, 10.8); k.barrel(12.8, 5, 0xa8402c); k.barrel(-12.8, -5, 0x2f6f8f); k.cbox('metal', -7.6, 0, -2, 1, 1.3, 2.6, 0x4f6a62, { flags: LOW }); k.cbox('metal', 7.6, 0, 2, 1, 1.3, 2.6, 0x4f6a62, { flags: LOW });
  for (const [x, z] of [[-6, -12], [6, 12], [-12.4, 0], [12.4, 0], [8, -12], [-8, 12]]) k.lamp(x, x === -12.4 || x === 12.4 ? 3.2 : 6.6, z, 0xffcf96, 1.3, 11, [1.4, 0.08, 0.3]);
  // Rolling mill in the east, with a walkable roof
  k.house(20.5, -12, 33, 12, { mat: 'corrugated', tint: 0x4e6672, trim: 0xd09a30, H: 4, floor: 'concrete', roof: 'deck', top: 'metal', rt: 0x5d676c, ft: 0x5d676c, doors: { w: [{ at: 5, w: 3, top: 3 }, { at: 19, w: 3, top: 3 }], n: [6], s: [6] }, stairs: [{ x: 32, z: 7, dir: 'n' }], inner: 0x6a7f88, gt: 0x77756f, power: 1.3 });
  k.solid(26, 0, 0, 1.8, 1, 16, 'metal', LOW); k.mesh.box('metal', 25, 0.2, -8, 25.2, 1, 8, hex(0x3a4248)); k.mesh.box('metal', 26.8, 0.2, -8, 27, 1, 8, hex(0x3a4248)); for (let z = -7.6; z <= 7.7; z += 0.8) k.mesh.lathe('metal', 26, 0.8, z, [[0.17, -0.85], [0.17, 0.85]], hex(0x8f9aa4), { sides: 7, axis: 'x' }); k.mesh.box('glow', 25.35, 0.98, -5, 26.65, 1.12, 3, hex(HOT), { seg: 2 }); k.lamps.push({ x: 26, y: 1.8, z: -1, c: hex(HOT).map((v) => v * 2.6), r: 9 }); for (const z of [-3, 3.6]) { k.cbox('metal', 26, 0, z, 3, 2.6, 1, 0x5a6a4a); }
  k.coil(22.4, -10, 'x'); k.coil(22.4, 10, 'x'); k.coil(30.6, -10.4, 'x'); k.crate(23, 1, 1.2); k.crate(24, 5, 1.1, 4); k.cbox('metal', 27, 4, -5, 2.4, 1.3, 1.8, 0x7e8a90, { flags: LOW });
  // Coke yard in the west
  k.pile(-27.6, -7, 4.2, 3.4, 0x34343a); k.pile(-21.6, -1, 3, 2.4, 0x3c3a3e); k.pile(-28.6, 5.6, 3.4, 2.8, 0x34343a); k.pile(-20.4, 8.4, 2.2, 1.3, 0x3c3a3e); for (const z of [-15.4, 13]) k.wall('concrete', 'x', z, -35, -19, 0, 1.4, 0x7d7a74, [{ at: 9, w: 3, top: 1.4 }], 0.5);
  k.mesh.rbox('metal', -24, 7.4, 1.6, 16, 0.5, 1.4, 0.06, hex(0x6a5238), { roll: 0.42 }); k.cbox('metal', -30.4, 0, 1.6, 0.4, 4, 0.4, 0x49545a); k.cbox('metal', -23, 0, 1.6, 0.4, 7, 0.4, 0x49545a); k.sandbags(-17, -4.4, 'z', 5, 3, 0x7d7462); k.crate(-17.4, 4, 1.3); k.car(-31, -12.6, 'x', 0x8a6a30);
  // Stoves and chimneys in the north-west
  for (const [x, z] of [[-29.4, -21], [-23.6, -21], [-26.4, -27]]) { k.tank(x, z, 1.9, 5.6, 0x7a5a4a); k.mesh.lathe('metal', x, 5.6, z, [[1.75, 0], [1.4, 0.9], [0.4, 1.6], [0.4, 3]], hex(0x6a4a3e), { sides: 14 }); } for (const [x, z] of [[-31, 27], [-24.6, 31]]) { k.solid(x, 0, z, 2.8, 14, 2.8, 'brick'); k.mesh.lathe('brick', x, 0, z, [[1.9, 0], [1.9, 1], [1.5, 1.2], [1.1, 19], [1.3, 19.2], [1.3, 20], [0.9, 20]], hex(0x8a5442), { sides: 12, uv: 0.5 }); k.emitters.push({ kind: 'smoke', x, y: 20, z }); k.glows.push({ x, y: 20.6, z, w: 0.3, h: 0.3, d: 0.3, color: 0xff3020 }); }
  k.pipe(-32, -24, -14, -24, 4.4, 0.35, 0x8a5a3c); k.pipe(-20, -34, -20, -16, 3.8, 0.28, 0x5a7a72); for (const x of [-19, -14.2]) k.cbox('metal', x, 0, -24, 0.24, 4.1, 0.24, 0x49545a); k.barrier(-19, -29.4, 'x'); k.crate(-16.4, -20, 1.4); k.crate(-15.2, -19.6, 1); k.container(-31, -31, 'x', 0x9c3f2c, 0, true);
  // North yard: cooling tanks and containers. South yard: gate, trucks, offices
  k.tank(-7, -22.4, 2.2, 4.6, 0x5f7480); k.tank(-1.6, -21, 2.2, 4.6, 0x6f8490); k.container(6.4, -20.4, 'x', 0x2c5f86, 0, true); k.container(13, -23.4, 'z', 0xa8402c); k.container(13, -23.4, 'z', 0x8b9196, 2.6); k.container(21, -18, 'x', 0x3f7a5c); k.container(28.8, -19.4, 'z', 0xc99a35, 0, true); k.truck(20.4, -27, 'x', 0x7a4a2c); k.coil(28, -28.6, 'x'); k.coil(29.6, -28.6, 'x'); k.coil(28.8, -28.6, 'x', 0.8, 1.65); k.sandbags(1, -28.6, 'x', 5, 3, 0x7d7462); k.crate(8.6, -28.6, 1.4); k.barrier(-7.4, -29, 'x'); k.barrel(4, -24.6, YEL); k.crate(32, -24, 1.3);
  k.house(-21, 17.6, -9, 26.4, { mat: 'brick', tint: 0x94604c, trim: 0xd8ccb4, floors: 2, stairs: [{ x: -20, z: 23.6, dir: 'n' }], doors: { e: [4.4], n: [8], s: [5] }, inner: 0xb8ac98, rt: 0x55595e, rooms: [[0, 'z', -15, 17.6, 26.4, 5.6], [1, 'z', -14, 17.6, 26.4, 3]] }); k.cbox('wood', -11.6, 0, 20.4, 0.9, 0.95, 2.4, 0x6f4e31, { flags: LOW }); k.cbox('wood', -11.6, 3.2, 23.6, 2.4, 0.95, 0.9, 0x6f4e31, { flags: LOW }); k.glows.push({ x: -11.6, y: 1.2, z: 20.4, w: 0.06, h: 0.42, d: 0.7, color: 0x54c7e0 });
  k.truck(-1, 20.6, 'x', 0x355c7d, 0x8a8478); k.container(9, 19.4, 'x', 0xc99a35); k.container(15.6, 23, 'z', 0x2c5f86, 0, true); k.container(23.4, 18, 'x', 0xa8402c); k.container(29.6, 21, 'z', 0x8b9196); k.car(22, 26.6, 'x', 0x9a9488); k.car(28.4, 29, 'z', 0x33302c, true); k.sandbags(2.6, 27.8, 'x', 5, 3, 0x7d7462); k.crate(-5.4, 28.4, 1.4); k.barrier(9, 28, 'x'); k.crate(18.6, 29.6, 1.3); k.barrel(11.6, 23.6, 0xa8402c); k.crate(-15, 30, 1.3); k.barrier(17, -6.4, 'x'); k.barrier(17.2, 6.4, 'x'); k.crate(17.6, 0, 1.3);
  k.pole(-4, -31.6, 6.5, 0xffb562, 2.8, 1); k.pole(4, 31.6, 6.5, 0xffb562, 2.8, -1); k.pole(17, -14.6, 6.5, 0xffb562, 2.6, 1); k.pole(17.6, 14.6, 6.5, 0xffb562, 2.6, 1); k.pole(-17, -13, 6.5, 0xffb562, 2.6, -1); k.pole(-17.6, 10.6, 6.5, 0xffb562, 2.6, -1); k.pole(-33, -9, 6, 0xffb562, 2.2, 1); k.pole(32.4, -14, 6, 0xffb562, 2.2, -1); k.pole(32.4, 26, 6, 0xffb562, 2.2, -1); k.pole(-22, 33, 6, 0xffb562, 2.2, 1); k.pole(-12, -31, 6, 0x9fd0ff, 2, -1); k.pole(-33, 17, 6, 0xffb562, 2.2, 1); k.pole(16.6, 30, 6, 0xffb562, 2.2, -1);
  k.sign(0, 4.3, 15.24, 8.4, 0.95, 's', 'BLACKFIRE STEEL', { bg: '#1d1a1a', fg: '#ff9a3c' }); k.sign(0, 4.3, -15.24, 8.4, 0.95, 'n', 'BLACKFIRE STEEL', { bg: '#1d1a1a', fg: '#ff9a3c' }); k.sign(20.3, 3.4, 0, 5, 0.7, 'w', 'ROLLING MILL', { bg: '#2a3a42', fg: '#f3c33c' }); k.sign(-13.76, 2.4, 6, 3, 1, 'e', 'NO ENTRY', { fg: '#e4b23a' }); k.sign(8, 2.5, 34.97, 8, 1.6, 'n', 'GATE 2', { fg: '#e9e5d6' });
  return finish(k, {
    id: 'foundry', name: 'Blackfire Foundry', blurb: 'A steelworks at night. Molten metal lights the hall, catwalks run overhead.', wet: true,
    sun: { dir: [-0.7, 0.56, 0.24], color: 0x8fa8ff, power: 0.85 }, sky: { sunny: 0x7a5a78, away: 0x3a3558, mid: 0x262a58, top: 0x0a0f2c, cloud: 0.7, tint: 0xc0684a }, ambient: { sky: 0x6a74b8, power: 0.72, ground: 0x6a4a3a },
    fog: { density: 0.0085 }, backdrop: 'works', exposure: 1.3,
    spawns: { a: [0, 32.4], b: [0, -32.4] }, flags: [[2.4, 24.4], [4.8, 0.2], [2, -25]], outline: 0x2c2a30,
  });
}

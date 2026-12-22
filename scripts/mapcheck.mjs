// Prints size, detail and walkability of each map. node scripts/mapcheck.mjs [map id]: with an id, also draws its floor plan.
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
const only = process.argv[2];
for (const { id } of MAP_LIST) {
  if (only && only !== id) continue;
  let t = performance.now(); const m = loadMap(id); t = performance.now() - t;
  let v = 0, tri = 0; for (const g of Object.values(m.mesh.groups)) { v += g.p.length / 3; tri += g.i.length / 3; }
  const n = m.nav, up = n.nodes.filter((q) => q.y > 2.5).length, flat = n.nodes.filter((q) => q.y < 0.1).length;
  const p = n.path(n.near(m.spawns.a[0], 0, m.spawns.a[1]), n.near(m.spawns.b[0], 0, m.spawns.b[1]));
  const t1 = performance.now(); for (let i = 0; i < 100; i++) n.path(n.random(), n.random(), i); const t2 = (performance.now() - t1) / 100;
  // How far people can see from random standing places: shares over 25 m and 45 m.
  let far = 0, vfar = 0, k = 0; for (let i = 0; i < 400; i++) { const q = n.random(); for (let a = 0; a < 6.28; a += 0.4) { const h = m.world.ray(q.x, q.y + 1.6, q.z, Math.sin(a), 0, Math.cos(a), 100, 4), d = h ? h.t : 100; k++; if (d > 25) far++; if (d > 45) vfar++; } }
  console.log(id, 'ms', t | 0, 'boxes', m.world.boxes.length, 'verts', v, 'tris', tri, 'nodes', n.nodes.length, 'ground', (flat * 0.36 / (4 * m.world.hw * m.world.hd)).toFixed(2), 'upstairs', up, 'path', p?.length, 'pathms', t2.toFixed(2), 'see25', (far / k).toFixed(2), 'see45', (vfar / k).toFixed(2), 'flags', m.flags.map((f) => [f.x, f.y, f.z].map((q) => q.toFixed(1)).join('/')).join(' '));
  if (only) for (let j = 0; j < n.nz; j += 1) console.log(Array.from({ length: n.nx }, (_, i) => { const c = n.cells[j * n.nx + i]; return !c.length ? '#' : c.some((q) => q.y > 2) ? (c.length > 1 ? '2' : '^') : c[0].y > 0.1 ? '+' : '.'; }).join(''));
}

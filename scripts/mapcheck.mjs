import { loadMap, MAP_LIST } from '../src/sim/maps.js';
for (const { id } of MAP_LIST) {
  let t = performance.now(); const m = loadMap(id); t = performance.now() - t;
  let v = 0, tri = 0; for (const g of Object.values(m.mesh.groups)) { v += g.p.length / 3; tri += g.i.length / 3; }
  const n = m.nav, up = n.nodes.filter((q) => q.y > 2.5).length;
  const p = n.path(n.near(m.spawns.a[0], 0, m.spawns.a[1]), n.near(m.spawns.b[0], 0, m.spawns.b[1]));
  const t1 = performance.now(); for (let i = 0; i < 100; i++) n.path(n.random(), n.random(), i); const t2 = (performance.now() - t1) / 100;
  console.log(id, 'ms', t | 0, 'boxes', m.world.boxes.length, 'verts', v, 'tris', tri, 'mats', Object.keys(m.mesh.groups).join(), 'nodes', n.nodes.length, 'upstairs', up, 'path', p?.length, 'pathms', t2.toFixed(2), m.flags.map((f) => [f.x, f.y, f.z].map((q) => q.toFixed(1)).join('/')).join(' '));
  if (process.argv[2]) for (let j = 0; j < n.nz; j += 1) console.log(Array.from({ length: n.nx }, (_, i) => { const c = n.cells[j * n.nx + i]; return !c.length ? '#' : c.some((q) => q.y > 2) ? (c.length > 1 ? '2' : '^') : c[0].y > 0.1 ? '+' : '.'; }).join(''));
}

// Layered walk graph generated from the collision world, plus A*.
import { SOLID, STEP } from './world.js';
const C = 0.6, R = 0.34, DROP = 3.6;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export class Nav {
  constructor(world, seed) {
    this.w = world;
    this.nx = Math.floor(world.hw * 2 / C); this.nz = Math.floor(world.hd * 2 / C);
    const cells = Array.from({ length: this.nx * this.nz }, () => []);
    let nodes = [];
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.cx(i), z = this.cz(j);
      const plain = !world.query(x - 1, 0.05, z - 1, x + 1, 8, z + 1, SOLID).length; // open ground all round: most of a big map, and nothing to test
      if (plain) { const n = { x, y: 0, z, i, j, links: [], id: nodes.length, plain }; nodes.push(n); cells[j * this.nx + i].push(n); continue; }
      const tops = new Set([0]);
      for (const b of world.query(x - 0.12, 0.05, z - 0.12, x + 0.12, 30, z + 0.12, SOLID)) if (b.y1 < 8) tops.add(b.y1);
      for (const y of [...tops].sort((a, b) => a - b)) {
        if (!world.free(x, y + STEP, z, R, 1.8 - STEP) || !world.free(x, y + 0.03, z, 0.1, 1.7)) continue;
        const n = { x, y, z, i, j, links: [], id: nodes.length };
        nodes.push(n); cells[j * this.nx + i].push(n);
      }
    }
    for (const n of nodes) {
      const ok = [];
      for (let k = 0; k < 8; k++) {
        const [di, dj] = DIRS[k];
        const i = n.i + di, j = n.j + dj;
        if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
        if (k > 3 && !(ok[k - 4] && ok[(k - 3) % 4])) continue;
        let best = null;
        for (const m of cells[j * this.nx + i]) {
          const d = m.y - n.y;
          if (d > STEP || d < -DROP) continue;
          const y = Math.max(n.y, m.y);
          if (!n.plain && !world.free((n.x + m.x) / 2, y + STEP, (n.z + m.z) / 2, R, 1.8 - STEP)) continue;
          if (!best || m.y > best.y) best = m;
        }
        if (best && (k < 4 || Math.abs(best.y - n.y) <= STEP)) {
          ok[k] = best;
          const drop = n.y - best.y > STEP;
          n.links.push({ n: best, c: (k > 3 ? 1.414 : 1) * C + (drop ? 2 : Math.abs(best.y - n.y) * 1.2), drop });
        }
      }
    }
    // Keep only what can be walked to from the seed point.
    const start = this.pick(cells, seed.x, 0, seed.z);
    const seen = new Set([start]), q = [start];
    while (q.length) for (const l of q.pop().links) if (!seen.has(l.n)) { seen.add(l.n); q.push(l.n); }
    this.nodes = nodes.filter((n) => seen.has(n));
    this.nodes.forEach((n, id) => { n.id = id; });
    this.cells = cells.map((c) => c.filter((n) => seen.has(n)));
    // Wall proximity makes paths keep off corners.
    for (const n of this.nodes) n.edge = n.links.length < 8 ? 0.35 : 0;
    const N = this.nodes.length;
    this.g = new Float32Array(N); this.f = new Float32Array(N);
    this.from = new Int32Array(N); this.mark = new Int32Array(N); this.run = 0;
  }

  cx(i) { return -this.w.hw + (i + 0.5) * C; }
  cz(j) { return -this.w.hd + (j + 0.5) * C; }

  pick(cells, x, y, z) {
    const ci = Math.floor((x + this.w.hw) / C), cj = Math.floor((z + this.w.hd) / C);
    for (let r = 0; r < 8; r++) {
      let best = null, bd = Infinity;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        for (const n of cells[j * this.nx + i]) {
          const d = Math.abs(n.y - y) * 3 + Math.hypot(n.x - x, n.z - z);
          if (d < bd) { bd = d; best = n; }
        }
      }
      if (best && bd < 3 + r) return best;
    }
    return null;
  }
  near(x, y, z) { return this.pick(this.cells, x, y, z); }
  random(rng = Math.random) { return this.nodes[(rng() * this.nodes.length) | 0]; }

  // Each bot passes its own seed so squads spread over different lanes.
  path(a, b, seed = 0, danger = null, max = 14000) { // max: give up on a search this long and let the caller choose somewhere else
    if (!a || !b) return null;
    const { g, f, from, mark } = this;
    const run = ++this.run * 2;
    const heap = [a.id], N = this.nodes;
    g[a.id] = 0; f[a.id] = 0; mark[a.id] = run; from[a.id] = -1;
    // Costs average above 1, so this stays close to the best route and searches far fewer cells; long routes on big maps lean on it more.
    const gw = 1.4 + Math.min(0.9, Math.max(0, Math.hypot(a.x - b.x, a.z - b.z) - 18) / 34), h = (n) => (Math.hypot(n.x - b.x, n.z - b.z) + Math.abs(n.y - b.y)) * gw;
    while (heap.length) {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0; heap[0] = last;
        for (;;) {
          let l = i * 2 + 1; if (l >= heap.length) break;
          if (l + 1 < heap.length && f[heap[l + 1]] < f[heap[l]]) l++;
          if (f[heap[l]] >= f[last]) break;
          heap[i] = heap[l]; heap[l] = last; i = l;
        }
      }
      if (mark[top] === run + 1) continue; if (--max < 0) return null;
      mark[top] = run + 1;
      if (top === b.id) {
        const out = [];
        for (let i = top; i !== -1; i = from[i]) out.push(N[i]);
        return out.reverse();
      }
      const n = N[top];
      for (let k = 0; k < n.links.length; k++) {
        const l = n.links[k], m = l.n;
        if (mark[m.id] === run + 1) continue;
        const lane = Math.sin((m.i >> 3) * 12.9898 + (m.j >> 3) * 78.233 + seed) * 0.5 + 0.5;
        let c = l.c * (1 + m.edge + lane * 0.9);
        if (danger) c *= 1 + danger(m);
        const ng = g[top] + c;
        if (mark[m.id] !== run || ng < g[m.id]) {
          mark[m.id] = run; g[m.id] = ng; from[m.id] = top; f[m.id] = ng + h(m);
          let i = heap.push(m.id) - 1;
          while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[m.id]) break; heap[i] = heap[p]; heap[p] = m.id; i = p; }
        }
      }
    }
    return null;
  }

  // Straight walk test used to smooth paths.
  walk(a, b) {
    let n = a;
    const d = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.ceil(d / (C * 0.5));
    for (let s = 1; s <= steps; s++) {
      const x = a.x + (b.x - a.x) * s / steps, z = a.z + (b.z - a.z) * s / steps;
      const i = Math.floor((x + this.w.hw) / C), j = Math.floor((z + this.w.hd) / C);
      if (i === n.i && j === n.j) continue;
      let next = null;
      for (const l of n.links) if (l.n.i === i && l.n.j === j && !l.drop) { next = l.n; break; }
      if (!next) return false;
      n = next;
    }
    return n === b;
  }
}

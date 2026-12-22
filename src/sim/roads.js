// Roads for vehicles. These things stood in the way of a tank (or made a corner too tight), so the bigger maps leave them out.
// One entry per map: the kind of prop, then where it would have stood. Checked by `node scripts/drivecheck.mjs`.
const OUT = {
  railyard: 'boxcar 0 28.6, pole 12 -12, sandbags 30 0, logs -8.6 30.6, container 14.6 -17, crate 9.4 17.4, barrier 6 -23.6, car 13 -3, sandbags 13 5, crate 30.4 14',
  villa: 'barrier 16.4 0, tree 17 -10.6, sandbags -14 16, crate -15.6 -12, crate 15.6 10.4, planter 0 12, table -6.5 12.6, crate -16.6 30.6, cypress -14.8 -8',
  foundry: 'container 15.6 23, crate 17.6 0, pole 17 -14.6, barrier 17 -6.4, crate -17.4 4, barrier 17.2 6.4, pole 17.6 14.6, crate -15.2 -19.6, pole -17.6 10.6, pole -17 -13, barrel 4 -24.6',
  airfield: 'crate 12.6 1, crate 13.4 27.6',
  frostholm: 'car -3.4 10.4, crate -6 -8.4, pole -5.4 -9, bench -4.4 -12, truck -23.6 14, crate -22.4 -7.6, pine -23.4 -44.4, pine 23 -43, crate 6.4 8.8, stall 3.4 -9.6, stall -3.2 32.4, sandbags -2 28, logs -26 -34, sandbags -22 2, crate 21 39.6, car 23 15.6, crate 20.6 -26, pole 5.4 9.6',
  city: 'container -1.6 10.4, planter 5.6 5.6, container 1.6 -10.4, truck 40.8 42, container 43 -22.6, bus -43.6 6, bench 0 6.8, car 11.4 3.6, crate 14.6 9.6, car 42.6 6, bus 43.6 -10, tree 8.4 -8.2, barrier -40.6 12, container -43 30, car -42.4 36, car -44.6 -27, sandbags -38 -9.4, sandbags 38 9.4, tree -8.4 8.2, crate -14.6 -9.6',
};
// Makes a building kit skip the props on this map's list.
export function roads(k, id) {
  const by = {}; for (const s of OUT[id].split(', ')) { const [kind, x, z] = s.split(' '); (by[kind] ||= []).push([+x, +z]); }
  for (const [kind, at] of Object.entries(by)) { const make = k[kind].bind(k); k[kind] = (x, z, ...a) => { const i = at.findIndex((q) => Math.abs(q[0] - x) < 0.05 && Math.abs(q[1] - z) < 0.05); if (i >= 0) { at.splice(i, 1); return undefined; } return make(x, z, ...a); }; }
  k.unused = () => Object.entries(by).flatMap(([kind, at]) => at.map((q) => `${kind} ${q}`)); return k;
}

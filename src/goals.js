// Three challenges a day, and the camos a gun can earn. No DOM in here, so the tests can use it.
import { WEAPONS } from './sim/weapons.js';
const FAMILY = { rifle: ['assault rifles', ['Assault rifle', 'Burst rifle', 'Compact rifle', 'Bullpup rifle', 'Battle rifle']], smg: ['submachine guns', ['Submachine gun', 'Bullpup SMG', 'Silenced SMG']], lmg: ['machine guns', ['Light machine gun', 'Light support gun', 'Heavy machine gun']], shotgun: ['shotguns', ['Shotgun', 'Double barrel', 'Automatic shotgun', 'Sawn-off']], far: ['marksman and sniper rifles', ['Marksman rifle', 'Sniper rifle', 'Scout rifle', 'Lever rifle', 'Semi-auto sniper', 'Heavy sniper']] };
const kind = (w) => WEAPONS[w]?.cls, VEHICLE = ['mg', 'auto', 'cannon', 'coax', 'ram'];
// id: [group, level it needs, how many, experience, text, what counts: event name and test]
export const POOL = {
  ...Object.fromEntries(Object.entries(FAMILY).map(([k, [n, l]]) => [k, ['gun', k === 'shotgun' ? 3 : 1, k === 'shotgun' ? 8 : 12, 500, `Get # kills with ${n}`, 'kill', (e) => l.includes(kind(e.w))]])),
  sidearm: ['gun', 1, 4, 500, 'Get # kills with a sidearm', 'kill', (e) => WEAPONS[e.w]?.slot === 1],
  head: ['skill', 1, 5, 500, 'Get # headshots', 'kill', (e) => e.head],
  long: ['skill', 1, 4, 600, 'Get # kills from over 45 metres', 'kill', (e) => e.medals.some((q) => q[0] === 'Longshot')],
  close: ['skill', 1, 2, 500, 'Get # kills with the knife', 'kill', (e) => e.w === 'knife'],
  frag: ['skill', 1, 3, 500, 'Get # kills with grenades', 'kill', (e) => e.w === 'frag'],
  multi: ['skill', 1, 3, 500, 'Get # double kills or better', 'kill', (e) => e.n && e.medals.some((q) => / kill$/.test(q[0]) && /^(Double|Triple|Fury|Frenzy)/.test(q[0]))],
  walls: ['world', 1, 60, 500, 'Break # pieces off walls and buildings', 'wall', () => true],
  flags: ['world', 1, 4, 600, 'Capture # flags in Conquest', 'flag', () => true],
  revive: ['world', 1, 3, 500, 'Revive # teammates', 'revive', () => true],
  armour: ['world', 1, 2, 700, 'Destroy # enemy vehicles', 'wreck', () => true],
  drive: ['world', 1, 5, 500, 'Get # kills from a vehicle', 'kill', (e) => VEHICLE.includes(e.w)],
  win: ['world', 1, 2, 600, 'Win # matches', 'win', () => true],
};
export const say = (id) => POOL[id][4].replace('#', POOL[id][2]);
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
// One of each group. The same day always gives the same three.
export const pick = (day, level = 40) => ['gun', 'skill', 'world'].map((g) => { const l = Object.keys(POOL).filter((k) => POOL[k][0] === g && POOL[k][1] <= level); return l[hash(day + g) % l.length]; });
export const BONUS = 500;
// Today's list out of the save, made new when the day has changed.
export function daily(P, day = today()) { const d = P.daily ||= { day: '', ids: [], got: {}, days: 0, owed: 0 }; if (d.day !== day || d.ids.some((k) => !POOL[k])) { d.day = day; d.ids = pick(day, P.level); d.got = {}; } return d; }
export const isDone = (d, id) => (d.got[id] || 0) >= POOL[id][2];
// Counts something that happened. Returns the challenges it finished; their experience waits in `owed` for the end of a match.
export function count(P, what, ev = {}, n = 1, day) {
  const d = daily(P, day), out = []; for (const id of d.ids) { const q = POOL[id]; if (q[5] !== what || isDone(d, id) || !q[6](ev)) continue; d.got[id] = Math.min(q[2], (d.got[id] || 0) + n); if (isDone(d, id)) { d.owed += q[3]; out.push({ id, xp: q[3], text: say(id) }); } }
  if (out.length && d.ids.every((id) => isDone(d, id))) { d.owed += BONUS; d.days++; out.push({ all: true, xp: BONUS, text: 'All three challenges done', days: d.days }); } return out;
}

// Camos. `kills` is with that gun; `days` is days with all three challenges done, and opens it for every gun.
export const CAMO = {
  wood: { name: 'Woodland', kills: 10, n: 1, css: 'radial-gradient(circle at 30% 30%, #2f3a24 0 22%, transparent 23%), radial-gradient(circle at 75% 60%, #6d5434 0 26%, transparent 27%), radial-gradient(circle at 45% 85%, #1f2418 0 20%, transparent 21%), #56683a' },
  dune: { name: 'Dune', kills: 25, n: 2, css: 'repeating-linear-gradient(165deg, #d9b67c 0 18%, #b98a52 18% 30%, #e8cf9f 30% 40%)' },
  frost: { name: 'Frost', kills: 50, n: 3, css: 'linear-gradient(125deg, #eef4fa 0 30%, #9db3c8 30% 46%, #dfe9f2 46% 70%, #6f869e 70%)' },
  city: { name: 'City block', kills: 90, n: 4, css: 'conic-gradient(#2d3444 25%, #8b98ae 0 50%, #4e5a72 0 75%, #c2ccdb 0) 0 0 / 1em 1em' },
  tiger: { name: 'Tiger', kills: 150, n: 5, css: 'repeating-linear-gradient(105deg, #f08a24 0 16%, #17120f 16% 25%, #ffab3d 25% 36%)' },
  gold: { name: 'Gold', kills: 250, n: 6, css: 'linear-gradient(135deg, #8a5a12, #ffe08a 35%, #d79a26 55%, #fff2bd 70%, #a56f17)' },
  dawn: { name: 'First light', days: 1, n: 7, css: 'linear-gradient(90deg, #ffb547, #ff5f57 45%, #7a3fa8)' },
  reef: { name: 'Reef', days: 4, n: 8, css: 'radial-gradient(circle at 50% 50%, transparent 40%, #bff6ea 41% 50%, transparent 51%) 0 0 / 1.2em 1.2em, #0f7f86' },
  aurora: { name: 'Aurora', days: 10, n: 9, css: 'linear-gradient(120deg, #10204a, #2fe0a0 40%, #4a7dff 60%, #b04dff)' },
};
export const camoOpen = (P, gun, k, all = false) => all || (CAMO[k].days ? (P.daily?.days || 0) >= CAMO[k].days : (P.guns[gun] || 0) >= CAMO[k].kills);
// What the other players have on their guns: more of them, and better ones, the higher their level.
export const botCamo = (name, level, gun) => { const h = hash(name + gun); if (h % 100 > 12 + level * 1.5) return ''; const l = Object.keys(CAMO), top = Math.min(l.length, 2 + Math.floor(level / 5)); return l[(h >>> 8) % top]; };

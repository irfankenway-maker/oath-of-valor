// The controller layout. Two sets, on foot and in vehicles; within a set every action has one input and no input has two actions.
// Inputs 0 to 15 are the buttons in pad.js, 16 to 19 the left stick pushed up, down, left, right, 20 to 23 the right stick. Actions in STICK take a whole stick (or the d-pad).
export const SETS = {
  foot: { move: ['Move', 'LS'], look: ['Look', 'RS'], fire: ['Fire', 7], aim: ['Aim', 6], jump: ['Jump', 0], crouch: ['Crouch or slide', 1], sprint: ['Sprint', 10], reload: ['Reload', 2], swap: ['Swap weapon', 3], nade: ['Grenade', 5], melee: ['Knife', 11], gad: ['Class gadget', 15], use: ['Use, get in, revive', 4], order: ['Squad order', 13], chat: ['Quick chat, nice', 12], chat2: ['Quick chat, cheeky', 14], score: ['Scores', 8], pause: ['Pause', 9] },
  car: { move: ['Drive', 'LS'], look: ['Look and aim gun', 'RS'], fire: ['Fire', 7], aim: ['Zoom', 6], jump: ['Brake', 0], swap: ['Change seat', 3], use: ['Get out', 4], order: ['Squad order', 13], chat: ['Quick chat, nice', 12], chat2: ['Quick chat, cheeky', 14], score: ['Scores', 8], pause: ['Pause', 9] },
};
export const STICK = { LS: [16, 17, 18, 19], RS: [20, 21, 22, 23], DP: [12, 13, 14, 15] };
const KEYS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '▴', '▾', '◂', '▸', 'LS ▴', 'LS ▾', 'LS ◂', 'LS ▸', 'RS ▴', 'RS ▾', 'RS ◂', 'RS ▸'];
const LONG = { LS: 'Left stick', RS: 'Right stick', DP: 'D-pad' };
export const stickName = (s) => LONG[s];
export const label = (i) => (i === 'DP' ? 'D-pad' : KEYS[i] || i), isStick = (a) => a === 'move' || a === 'look';
export const fresh = () => Object.fromEntries(Object.entries(SETS).map(([s, acts]) => [s, Object.fromEntries(Object.entries(acts).map(([a, [, i]]) => [a, i]))]));
// Which stick action has this button or push, if any.
export const owner = (set, i) => ['move', 'look'].find((a) => STICK[set[a]].includes(i));
const valid = (set, acts) => { const taken = new Set(); for (const a of Object.keys(acts)) { const i = set?.[a], use = isStick(a) ? STICK[i] : KEYS[i] ? [i] : null; if (!use || use.some((k) => taken.has(k))) return false; for (const k of use) taken.add(k); } return true; };
// A saved layout that no longer fits goes back to the usual one instead of leaving an action without a button.
export function repair(saved) {
  // An action added since the layout was saved takes its usual button, or the first one nobody has.
  const out = fresh(); for (const s in SETS) { const q = saved?.[s] && { ...saved[s] }; if (q && q.order === undefined && q.move) { const used = new Set(Object.values(q).flatMap((i) => STICK[i] || [i])); q.order = [13, ...KEYS.keys()].find((i) => !used.has(i)); } if (valid(q, SETS[s])) for (const a in SETS[s]) out[s][a] = q[a]; }
  return out;
}
// Puts an action on an input. Whatever was there takes the action's old place. Returns the actions that moved, or null if a stick is in the way.
export function assign(set, act, to) {
  const from = set[act]; if (from === to) return []; const moved = [], put = (a, i) => { if (a !== act) moved.push(a); set[a] = i; };
  if (isStick(act)) { const A = STICK[from], Z = STICK[to]; if (!Z) return null; const other = act === 'move' ? 'look' : 'move', swap = set[other] === to; for (const a in set) if (!isStick(a)) { const z = Z.indexOf(set[a]); if (z >= 0) put(a, A[z]); } put(act, to); if (swap) put(other, from); return moved; }
  if (!KEYS[to] || owner(set, to)) return null; const b = Object.keys(set).find((a) => set[a] === to); if (b) put(b, from); put(act, to); return moved;
}

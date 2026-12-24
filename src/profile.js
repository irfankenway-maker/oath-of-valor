// What the player keeps between matches. Stored on this device only.
import { repair } from './binds.js';
import { CAMO, camoOpen, daily } from './goals.js';
import { ATTACH, CLASSES, CLS, MAX_LEVEL, PERKS, WEAPONS, canAttach, xpFor } from './sim/weapons.js';
// Free Play has a save of its own, so switching it on and off never touches the usual rank and progress.
const MAIN = 'oath-of-valor-1', SIDE = 'oath-of-valor-free', WHICH = 'oath-of-valor-mode'; const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const freePlay = !!globalThis.window && read(WHICH) === 'free', KEY = freePlay ? SIDE : MAIN;
export const switchFree = () => { save(); try { localStorage.setItem(WHICH, JSON.stringify(freePlay ? '' : 'free')); } catch { return; } location.reload(); };
const fresh = () => CLS.map((k) => ({ cls: k, name: CLASSES[k].name, primary: CLASSES[k].gun, pAtt: [], secondary: 'p9', sAtt: [], perk: 'runner' }));
const base = () => ({
  name: '', xp: 0, level: 1, guns: {}, camo: {}, daily: null, mode: 'dom', cls: 0, tune: 0, map: 'market', seen: {},
  classes: fresh(),
  stats: { matches: 0, wins: 0, kills: 0, deaths: 0, best: 0, heads: 0 }, set: { sens: 1, adsSens: 0.75, assist: true, auto: false, invert: false, sfx: true, music: true, voice: true, buzz: true, quality: 'auto', fps: 0, clean: false, fov: 62, hud: 1, btn: 1, see: 0.85, level: 'normal', tags: true, pick: '', lay: {} },
});
let P = base(); { const s = read(KEY); if (s) P = { ...P, ...s, stats: { ...P.stats, ...s.stats }, set: { ...P.set, ...s.set } }; else if (freePlay) Object.assign(P.set, read(MAIN)?.set, { assist: true, pull: 1, auto: true, pick: '' }); }
if (freePlay) { P.level = MAX_LEVEL; P.xp = 0; P.set.clean = true; P.guns = Object.fromEntries(Object.keys(WEAPONS).map((w) => [w, Math.max(P.guns[w] || 0, 9999)])); }
// Version 1.3.0 started everybody on Hard, which was too hard. This moves them to Normal once.
if (!P.fair) { if (P.set.level === 'hard') { P.set.level = 'normal'; P.tune = 0; } P.fair = 1; }
// Saved before there were classes: every gun goes to the class that carries it now, with its attachments and perk.
if (!P.classes[0].cls) { const old = P.classes, now = fresh(), i = P.cls; for (const o of [...old.filter((_, j) => j !== i), old[i]]) { const c = o && now.find((q) => WEAPONS[o.primary]?.by.includes(q.cls)); if (c) { Object.assign(c, { primary: o.primary, pAtt: o.pAtt, secondary: o.secondary, sAtt: o.sAtt, perk: o.perk }); P.cls = now.indexOf(c); } } P.classes = now; P.mode = 'dom'; P.set.lay = Object.fromEntries(Object.entries(P.set.lay || {}).filter(([k]) => k !== 'streaks')); }
P.set.pad = repair(P.set.pad);
export const profile = P;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* private mode */ } };
// Back to level 1. The name, the settings and the button layout stay, and so does the other save.
export const resetProgress = () => { const { name, set, mode, map, fair } = P; Object.assign(P, base(), { name, set, mode, map, fair }); save(); };
export const gunCamo = (w) => (P.camo[w] && CAMO[P.camo[w]] && camoOpen(P, w, P.camo[w], freePlay) ? P.camo[w] : '');
export const hasCamo = (w, k) => camoOpen(P, w, k, freePlay);
export const goals = () => daily(P);
export const gunKills = (w) => P.guns[w] || 0;
export const unlocked = (w) => P.level >= WEAPONS[w].lvl;
export const attOpen = (w, a) => canAttach(w, a) && gunKills(w) >= ATTACH[a].kills;
export const perkOpen = (k) => P.level >= PERKS[k].lvl;
export const loadout = () => P.classes[P.cls];
// Adds match results and says what opened up.
export function award(xp, killsBy) {
  const from = { level: P.level, xp: P.xp }, news = []; if (P.daily?.owed) { xp += P.daily.owed; P.daily.owed = 0; } P.xp += xp;
  while (P.level < MAX_LEVEL && P.xp >= xpFor(P.level)) { P.xp -= xpFor(P.level); P.level++; for (const [k, w] of Object.entries(WEAPONS)) if (w.lvl === P.level) news.push({ kind: 'gun', id: k, text: w.name }); for (const [k, w] of Object.entries(PERKS)) if (w.lvl === P.level) news.push({ kind: 'perk', id: k, text: w.name }); }
  for (const [w, n] of Object.entries(killsBy)) { if (!WEAPONS[w]) continue; const a = gunKills(w), b = a + n; P.guns[w] = b; for (const [k, t] of Object.entries(ATTACH)) if (canAttach(w, k) && a < t.kills && b >= t.kills) news.push({ kind: 'att', id: k, gun: w, text: `${t.name} for ${WEAPONS[w].name}` }); for (const [k, c] of Object.entries(CAMO)) if (c.kills && a < c.kills && b >= c.kills) news.push({ kind: 'camo', id: k, gun: w, text: `${c.name} camo for ${WEAPONS[w].name}` }); }
  save(); return { xp, from, to: { level: P.level, xp: P.xp }, news };
}

// How tough the computer players are. skill: their average; edge: what the other side gets on top; ease and soft: above 1 they react slower to, and aim worse at, the player.
export const LEVELS = {
  easy: { name: 'Easy', skill: 0.28, edge: 0, ease: 1.5, soft: 1.55 },
  normal: { name: 'Normal', skill: 0.44, edge: 0, ease: 1.25, soft: 1.3 },
  hard: { name: 'Hard', skill: 0.7, edge: 0.1, ease: 0.88, soft: 0.85 },
  extreme: { name: 'Extreme', skill: 0.92, edge: 0.06, ease: 0.65, soft: 0.6 },
};
// Free Play. Not in the list of difficulties, and learn() is not used with it. boost: see Match.
export const FREE = { skill: 0.05, mates: 0.35, ease: 2.6, soft: 3, boost: { armour: 0.25, dmg: 1.8 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function setFree(players, team) { for (const { p, team: t } of players) if (p.talent !== undefined) p.skill = t === team ? FREE.mates : FREE.skill; return FREE; }
// tune: a small shift that follows how the player's matches go, see learn().
export function setLevel(level, tune, players, team) {
  const L = LEVELS[level] || LEVELS.normal; for (const { p, team: t } of players) if (p.talent !== undefined) p.skill = clamp(L.skill + tune + p.talent * (level === 'extreme' ? 0.4 : 0.7) + (t === team && team !== undefined ? 0 : L.edge), 0.05, 0.98);
  return { ease: L.ease * (1 - tune), soft: L.soft * (1 - tune) };
}
export const learn = (tune, kills, deaths) => clamp(tune + clamp((kills + 2) / (deaths + 2) - 1.2, -0.9, 1.2) * 0.12, -0.2, 0.22);

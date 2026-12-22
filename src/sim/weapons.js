// Weapon balance. dmg = [close, far]; range = [falloff start, falloff end] in metres; rpm; ads in seconds; spreads in degrees.
export const WEAPONS = {
  carbine: { name: 'MK4 Carbine', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 1, dmg: [29, 21], range: [20, 40], rpm: 760, mag: 30, reserve: 120, reload: 1.9, ads: 0.24, hip: 3.2, aim: 0.12, kick: [0.42, 0.18], move: 0.95, zoom: 1.35, head: 1.4, auto: true, snd: 'rifle', blurb: 'Steady and quick. Good at everything.' },
  bastion: { name: 'Bastion 5', by: ['support'], cls: 'Light machine gun', slot: 0, lvl: 1, dmg: [28, 23], range: [26, 52], rpm: 680, mag: 60, reserve: 180, reload: 3.2, ads: 0.32, hip: 3.8, aim: 0.17, kick: [0.42, 0.26], move: 0.9, zoom: 1.35, head: 1.3, auto: true, snd: 'lmg', blurb: 'Sixty rounds and a steady hand. Keeps heads down.' },
  lancer: { name: 'Lancer 7', by: ['recon'], cls: 'Marksman rifle', slot: 0, lvl: 1, dmg: [46, 40], range: [36, 66], rpm: 360, mag: 20, reserve: 80, reload: 1.9, ads: 0.24, hip: 4, aim: 0.05, kick: [0.95, 0.35], move: 0.96, zoom: 2, head: 1.9, auto: false, snd: 'dmr', blurb: 'Light and quick. Three shots, or two with one to the head.' },
  wasp: { name: 'Wasp 9', by: ['engineer'], cls: 'Submachine gun', slot: 0, lvl: 1, dmg: [25, 15], range: [9, 22], rpm: 920, mag: 32, reserve: 128, reload: 1.6, ads: 0.17, hip: 2.1, aim: 0.3, kick: [0.34, 0.24], move: 1.04, zoom: 1.2, head: 1.3, auto: true, snd: 'smg', blurb: 'Fast hands and fast feet for close lanes.' },
  breacher: { name: 'Breacher 12', by: ['engineer', 'support'], cls: 'Shotgun', slot: 0, lvl: 3, dmg: [21, 5], range: [5, 15], pellets: 8, rpm: 78, mag: 7, reserve: 35, reload: 2.6, ads: 0.2, hip: 3.6, aim: 2.5, kick: [2.6, 0.7], move: 1, zoom: 1.15, head: 1.1, auto: false, snd: 'shotgun', blurb: 'One pump ends most arguments indoors.' },
  kestrel: { name: 'Kestrel 74', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 5, dmg: [36, 27], range: [24, 48], rpm: 600, mag: 30, reserve: 120, reload: 2.3, ads: 0.27, hip: 3.6, aim: 0.14, kick: [0.68, 0.3], move: 0.93, zoom: 1.35, head: 1.4, auto: true, snd: 'heavy', blurb: 'Hits hard, kicks hard. Three shots up close.' },
  longbow: { name: 'Longbow .338', by: ['recon'], cls: 'Sniper rifle', slot: 0, lvl: 7, dmg: [105, 98], range: [60, 100], rpm: 48, mag: 5, reserve: 25, reload: 2.8, ads: 0.36, hip: 7, aim: 0, kick: [3.4, 0.6], move: 0.88, zoom: 4.2, scope: true, head: 2, auto: false, snd: 'sniper', blurb: 'One shot to the chest. Make it count.' },
  ridge: { name: 'Ridge 14', by: ['recon'], cls: 'Marksman rifle', slot: 0, lvl: 10, dmg: [54, 48], range: [40, 70], rpm: 320, mag: 15, reserve: 60, reload: 2.1, ads: 0.27, hip: 4.4, aim: 0.03, kick: [1.15, 0.35], move: 0.93, zoom: 2.3, head: 2, auto: false, snd: 'dmr', blurb: 'Two taps, or one to the head.' },
  viper: { name: 'Viper 45', by: ['engineer'], cls: 'Submachine gun', slot: 0, lvl: 13, dmg: [34, 20], range: [10, 24], rpm: 660, mag: 25, reserve: 125, reload: 1.8, ads: 0.19, hip: 2.3, aim: 0.24, kick: [0.5, 0.28], move: 1.02, zoom: 1.2, head: 1.35, auto: true, snd: 'smg45', blurb: 'Slower than the Wasp, but every round counts.' },
  trident: { name: 'Trident B3', by: ['assault'], cls: 'Burst rifle', slot: 0, lvl: 16, dmg: [35, 28], range: [28, 52], rpm: 950, burst: 3, burstGap: 0.2, mag: 30, reserve: 120, reload: 2, ads: 0.25, hip: 3.5, aim: 0.07, kick: [0.5, 0.15], move: 0.95, zoom: 1.45, head: 1.35, auto: false, snd: 'rifle', blurb: 'Three rounds a trigger pull. Land all three.' },
  hammer: { name: 'Hammer 60', by: ['support'], cls: 'Light machine gun', slot: 0, lvl: 20, dmg: [33, 28], range: [30, 60], rpm: 700, mag: 100, reserve: 200, reload: 4.6, ads: 0.4, hip: 4.2, aim: 0.18, kick: [0.44, 0.3], move: 0.85, zoom: 1.35, head: 1.3, auto: true, snd: 'lmg', blurb: 'A hundred rounds of holding this doorway.' },
  vector: { name: 'Orion CQ', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 25, dmg: [27, 20], range: [18, 36], rpm: 880, mag: 36, reserve: 144, reload: 1.75, ads: 0.2, hip: 2.8, aim: 0.16, kick: [0.4, 0.26], move: 0.98, zoom: 1.3, head: 1.4, auto: true, snd: 'rifle', blurb: 'The last unlock, and it feels like it.' },
  p9: { name: 'P9 Sidearm', cls: 'Pistol', slot: 1, lvl: 1, dmg: [32, 19], range: [10, 24], rpm: 420, mag: 15, reserve: 60, reload: 1.3, ads: 0.14, hip: 2, aim: 0.3, kick: [0.75, 0.25], move: 1.06, zoom: 1.15, head: 1.5, auto: false, snd: 'pistol', blurb: 'Quicker than reloading.' },
  magnum: { name: 'Judge .44', cls: 'Pistol', slot: 1, lvl: 9, dmg: [58, 38], range: [14, 32], rpm: 170, mag: 6, reserve: 30, reload: 2.2, ads: 0.18, hip: 2.6, aim: 0.15, kick: [2.4, 0.5], move: 1.04, zoom: 1.2, head: 1.8, auto: false, snd: 'magnum', blurb: 'Two to the chest. Six chances.' },
};
export const PRIMARIES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 0);
export const SECONDARIES = ['p9', 'magnum'];

// Attachments unlock from kills with that weapon.
export const ATTACH = {
  reddot: { name: 'Red dot sight', type: 'optic', kills: 5, blurb: 'Clean sight picture' },
  acog: { name: '3x scope', type: 'optic', kills: 20, blurb: 'More zoom, slower to aim' },
  suppressor: { name: 'Suppressor', type: 'muzzle', kills: 12, blurb: 'Stay off the minimap, less range' },
  brake: { name: 'Muzzle brake', type: 'muzzle', kills: 35, blurb: 'Less recoil' },
  grip: { name: 'Foregrip', type: 'under', kills: 28, blurb: 'Steadier hip fire and recoil' },
  extmag: { name: 'Extended mag', type: 'mag', kills: 45, blurb: 'Half again as many rounds' },
};
export const canAttach = (w, a) => !(WEAPONS[w].scope && ATTACH[a].type === 'optic') && !(WEAPONS[w].slot === 1 && ['optic', 'under'].includes(ATTACH[a].type)) && !(w === 'breacher' && a === 'acog');

export const PERKS = {
  runner: { name: 'Light Boots', lvl: 1, blurb: 'Move 6% faster and slide further' },
  hands: { name: 'Quick Hands', lvl: 4, blurb: 'Reload and swap 35% faster' },
  ghost: { name: 'Low Profile', lvl: 8, blurb: 'Sensors and Recon cannot mark you' },
  tough: { name: 'Second Wind', lvl: 12, blurb: 'Health comes back much sooner' },
  scav: { name: 'Scavenger', lvl: 18, blurb: 'Kills refill ammo and grenades' },
};
// Launchers a class pulls out with the gadget button. They hold few rounds; a supply crate gives them back.
export const TOOLS = {
  rocket: { name: 'Hornet AT', cls: 'Rocket launcher', slot: 2, proj: 'rocket', dmg: [120, 120], range: [60, 100], rpm: 60, mag: 1, reserve: 2, reload: 2.7, ads: 0.3, hip: 2.6, aim: 0.12, kick: [2.2, 0.5], move: 0.88, zoom: 1.4, head: 1, auto: false, snd: 'launch' },
  thumper: { name: 'Thumper 40', cls: 'Grenade launcher', slot: 2, proj: 'thumper', dmg: [115, 115], range: [60, 100], rpm: 60, mag: 1, reserve: 2, reload: 1.8, ads: 0.22, hip: 2.4, aim: 0.3, kick: [1.8, 0.4], move: 0.95, zoom: 1.2, head: 1, auto: false, snd: 'thump' },
};
export const CLASSES = {
  assault: { name: 'Assault', gadget: 'thumper', gname: 'Grenade launcher', trait: 'Carries two grenades. A kill starts your health coming back at once.', blurb: 'First through the door.', gun: 'carbine' },
  engineer: { name: 'Engineer', gadget: 'rocket', gname: 'Rocket launcher', trait: 'Repairs vehicles: stand next to one and hold Use.', blurb: 'Breaks their vehicles, mends yours.', gun: 'wasp' },
  support: { name: 'Support', gadget: 'crate', gname: 'Supply crate', trait: 'Revives in one second, with full health.', blurb: 'Keeps everyone alive and loaded.', gun: 'bastion' },
  recon: { name: 'Recon', gadget: 'sensor', gname: 'Motion sensor', trait: 'Aim at an enemy to mark them for the whole team.', blurb: 'Sees them first.', gun: 'lancer' },
};
export const CLS = Object.keys(CLASSES);
// Gadgets that are put down instead of fired: seconds until the next one is ready.
export const DROP = { crate: { name: 'Supply crate', wait: 24, life: 26, r: 4 }, sensor: { name: 'Motion sensor', wait: 22, life: 16, r: 18 } };
export const gunsFor = (cls) => PRIMARIES.filter((k) => WEAPONS[k].by.includes(cls)).sort((a, b) => WEAPONS[a].lvl - WEAPONS[b].lvl);
export const classOf = (gun) => WEAPONS[gun]?.by?.[0] || 'assault';

export function buildWeapon(id, att = []) {
  const b = WEAPONS[id] || TOOLS[id], w = { ...b, id, att, dmg: [...b.dmg], range: [...b.range], kick: [...b.kick] };
  for (const a of att) {
    if (a === 'reddot') w.zoom = Math.max(w.zoom, 1.4);
    if (a === 'acog') { w.zoom = 2.4; w.ads *= 1.2; }
    if (a === 'suppressor') { w.quiet = true; w.range[0] *= 0.82; w.range[1] *= 0.85; }
    if (a === 'brake') { w.kick[0] *= 0.7; w.kick[1] *= 0.75; }
    if (a === 'grip') { w.kick[0] *= 0.85; w.hip *= 0.8; }
    if (a === 'extmag') { w.mag = Math.round(w.mag * 1.5); w.reload *= 1.1; }
  }
  w.ammo = w.mag; w.left = w.reserve;
  return w;
}

// XP and ranks
export const MAX_LEVEL = 40;
export const xpFor = (lvl) => 700 + (lvl - 1) * 190;
export const RANKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Master Sergeant', 'Warrant Officer', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'Brigadier', 'General', 'Commander'];
export const rankName = (lvl) => RANKS[Math.min(RANKS.length - 1, Math.floor((lvl - 1) / 3))];
// What a kill was made with, for the kill list.
const OTHER = { frag: 'Grenade', knife: 'Knife', fall: 'Fall', cannon: 'Tank gun', auto: 'Autocannon', mg: 'Machine gun', ram: 'Run over', wreck: 'Wreck' };
export const killName = (w) => (WEAPONS[w] || TOOLS[w])?.name || OTHER[w] || w;

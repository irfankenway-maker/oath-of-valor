// act: worked by hand after each shot. load: how it reloads, when not with a magazine. quiet: silencer built in. pierce: damage to a vehicle per hit.
// Weapon balance. dmg = [close, far]; range = [falloff start, falloff end] in metres; rpm; ads in seconds; spreads in degrees.
export const WEAPONS = {
  carbine: { name: 'MK4 Carbine', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 1, dmg: [29, 21], range: [28, 62], rpm: 760, mag: 30, reload: 1.9, ads: 0.24, hip: 3.2, aim: 0.12, kick: [0.42, 0.18], move: 0.95, zoom: 1.35, head: 1.4, auto: true, snd: 'rifle', blurb: 'Steady and quick. Good at everything.' },
  bastion: { name: 'Bastion 5', by: ['support'], cls: 'Light machine gun', slot: 0, lvl: 1, dmg: [28, 23], range: [34, 74], rpm: 680, mag: 60, reload: 3.2, ads: 0.32, hip: 3.8, aim: 0.17, kick: [0.42, 0.26], move: 0.9, zoom: 1.35, head: 1.3, auto: true, snd: 'lmg', blurb: 'Sixty rounds and a steady hand. Keeps heads down.' },
  lancer: { name: 'Lancer 7', by: ['recon'], cls: 'Marksman rifle', slot: 0, lvl: 1, dmg: [46, 40], range: [50, 95], rpm: 360, mag: 20, reload: 1.9, ads: 0.24, hip: 4, aim: 0.05, kick: [0.95, 0.35], move: 0.96, zoom: 2, head: 1.9, auto: false, snd: 'dmr', blurb: 'Light and quick. Three shots, or two with one to the head.' },
  wasp: { name: 'Wasp 9', by: ['engineer'], cls: 'Submachine gun', slot: 0, lvl: 1, dmg: [25, 15], range: [12, 30], rpm: 920, mag: 32, reload: 1.6, ads: 0.17, hip: 2.1, aim: 0.3, kick: [0.34, 0.24], move: 1.04, zoom: 1.2, head: 1.3, auto: true, snd: 'smg', blurb: 'Fast hands and fast feet for close lanes.' },
  breacher: { name: 'Breacher 12', by: ['engineer', 'support'], cls: 'Shotgun', slot: 0, lvl: 3, dmg: [21, 5], range: [6, 18], pellets: 8, rpm: 78, mag: 7, reload: 2.6, ads: 0.2, hip: 3.6, aim: 2.5, kick: [2.6, 0.7], move: 1, zoom: 1.15, head: 1.1, auto: false, snd: 'shotgun', act: 'pump', load: 'shell', blurb: 'One pump ends most arguments indoors.' },
  kestrel: { name: 'Kestrel 74', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 5, dmg: [36, 27], range: [34, 70], rpm: 600, mag: 30, reload: 2.3, ads: 0.27, hip: 3.6, aim: 0.14, kick: [0.68, 0.3], move: 0.93, zoom: 1.35, head: 1.4, auto: true, snd: 'heavy', blurb: 'Hits hard, kicks hard. Three shots up close.' },
  longbow: { name: 'Longbow .338', by: ['recon'], cls: 'Sniper rifle', slot: 0, lvl: 7, dmg: [105, 98], range: [90, 150], rpm: 48, mag: 5, reload: 2.8, ads: 0.36, hip: 7, aim: 0, kick: [3.4, 0.6], move: 0.88, zoom: 4.2, scope: true, head: 2, auto: false, snd: 'sniper', act: 'bolt', blurb: 'One shot to the chest. Make it count.' },
  ridge: { name: 'Ridge 14', by: ['recon'], cls: 'Marksman rifle', slot: 0, lvl: 10, dmg: [54, 48], range: [55, 100], rpm: 320, mag: 15, reload: 2.1, ads: 0.27, hip: 4.4, aim: 0.03, kick: [1.15, 0.35], move: 0.93, zoom: 2.3, head: 2, auto: false, snd: 'dmr', blurb: 'Two taps, or one to the head.' },
  viper: { name: 'Viper 45', by: ['engineer'], cls: 'Submachine gun', slot: 0, lvl: 13, dmg: [34, 20], range: [13, 32], rpm: 660, mag: 25, reload: 1.8, ads: 0.19, hip: 2.3, aim: 0.24, kick: [0.5, 0.28], move: 1.02, zoom: 1.2, head: 1.35, auto: true, snd: 'smg45', blurb: 'Slower than the Wasp, but every round counts.' },
  trident: { name: 'Trident B3', by: ['assault'], cls: 'Burst rifle', slot: 0, lvl: 16, dmg: [35, 28], range: [38, 76], rpm: 950, burst: 3, burstGap: 0.2, mag: 30, reload: 2, ads: 0.25, hip: 3.5, aim: 0.07, kick: [0.5, 0.15], move: 0.95, zoom: 1.45, head: 1.35, auto: false, snd: 'rifle', blurb: 'Three rounds a trigger pull. Land all three.' },
  hammer: { name: 'Hammer 60', by: ['support'], cls: 'Light machine gun', slot: 0, lvl: 20, dmg: [33, 28], range: [38, 80], rpm: 700, mag: 100, reload: 4.6, ads: 0.4, hip: 4.2, aim: 0.18, kick: [0.44, 0.3], move: 0.85, zoom: 1.35, head: 1.3, auto: true, snd: 'lmg', load: 'belt', blurb: 'A hundred rounds of holding this doorway.' },
  vector: { name: 'Orion CQ', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 25, dmg: [27, 20], range: [26, 56], rpm: 880, mag: 36, reload: 1.75, ads: 0.2, hip: 2.8, aim: 0.16, kick: [0.4, 0.26], move: 0.98, zoom: 1.3, head: 1.4, auto: true, snd: 'rifle', blurb: 'Quick, light and easy to hold. Worth the wait.' },
  drover: { name: 'Drover K', by: ['assault'], cls: 'Compact rifle', slot: 0, lvl: 3, dmg: [31, 18], range: [16, 40], rpm: 800, mag: 28, reload: 1.7, ads: 0.19, hip: 2.6, aim: 0.2, kick: [0.52, 0.32], move: 1, zoom: 1.25, head: 1.35, auto: true, snd: 'rifle', blurb: 'A rifle cut short for doorways. Fades fast at range.' },
  sabre: { name: 'Sabre G3', by: ['assault'], cls: 'Bullpup rifle', slot: 0, lvl: 8, dmg: [30, 25], range: [38, 80], rpm: 700, mag: 30, reload: 2.4, ads: 0.26, hip: 3.4, aim: 0.08, kick: [0.44, 0.16], move: 0.94, zoom: 1.5, head: 1.4, auto: true, snd: 'rifle', blurb: 'Long barrel, short body. Slow to load, steady far away.' },
  nomad: { name: 'Nomad 47', by: ['assault'], cls: 'Assault rifle', slot: 0, lvl: 12, dmg: [38, 29], range: [30, 64], rpm: 540, mag: 40, reload: 2.6, ads: 0.29, hip: 3.9, aim: 0.18, kick: [0.76, 0.36], move: 0.92, zoom: 1.35, head: 1.4, auto: true, snd: 'nomad', blurb: 'Old, loud and never empty. Slow, heavy hits.' },
  warden: { name: 'Warden 17', by: ['assault'], cls: 'Battle rifle', slot: 0, lvl: 21, dmg: [44, 38], range: [46, 92], rpm: 420, mag: 20, reload: 2.4, ads: 0.31, hip: 4.4, aim: 0.06, kick: [1.02, 0.36], move: 0.9, zoom: 1.6, head: 1.6, auto: true, snd: 'battle', blurb: 'Full-size rounds. Three hits at almost any range.' },
  marten: { name: 'Marten 40', by: ['engineer', 'support'], cls: 'Submachine gun', slot: 0, lvl: 4, dmg: [27, 17], range: [15, 36], rpm: 750, mag: 40, reload: 2, ads: 0.2, hip: 2.4, aim: 0.2, kick: [0.32, 0.16], move: 1, zoom: 1.25, head: 1.3, auto: true, snd: 'smg', blurb: 'The easy one to hold on target. Forty rounds.' },
  twin: { name: 'Old Faithful', by: ['engineer', 'support'], cls: 'Double barrel', slot: 0, lvl: 6, dmg: [17, 3], range: [6, 15], pellets: 10, rpm: 260, mag: 2, reload: 1.9, ads: 0.18, hip: 4, aim: 3, kick: [3, 0.9], move: 1.03, zoom: 1.1, head: 1.1, auto: false, snd: 'shotgun', load: 'twin', blurb: 'Two barrels, two shells, no patience.' },
  pike: { name: 'Pike 90', by: ['engineer'], cls: 'Bullpup SMG', slot: 0, lvl: 9, dmg: [21, 14], range: [16, 38], rpm: 950, mag: 50, reload: 2.4, ads: 0.21, hip: 2, aim: 0.24, kick: [0.26, 0.2], move: 1, zoom: 1.25, head: 1.4, auto: true, snd: 'pdw', blurb: 'Fifty small, fast rounds lying along the top.' },
  stiletto: { name: 'Stiletto SD', by: ['engineer', 'recon'], cls: 'Silenced SMG', slot: 0, lvl: 17, dmg: [30, 17], range: [13, 30], rpm: 780, mag: 28, reload: 1.8, ads: 0.19, hip: 2.4, aim: 0.18, kick: [0.32, 0.18], move: 1.02, zoom: 1.25, head: 1.4, auto: true, snd: 'smg', quiet: true, blurb: 'Silencer built in. You never show on their map.' },
  tusk: { name: 'Tusk 8', by: ['engineer', 'support'], cls: 'Automatic shotgun', slot: 0, lvl: 24, dmg: [13, 3], range: [6, 17], pellets: 8, rpm: 240, mag: 8, reload: 2.7, ads: 0.25, hip: 4.4, aim: 3, kick: [1.7, 0.7], move: 0.94, zoom: 1.15, head: 1.1, auto: true, snd: 'twelve', blurb: 'Hold the trigger, clear the room. Empty in two seconds.' },
  sparrow: { name: 'Sparrow 45', by: ['support'], cls: 'Light support gun', slot: 0, lvl: 5, dmg: [29, 23], range: [32, 70], rpm: 640, mag: 45, reload: 2.4, ads: 0.26, hip: 3.4, aim: 0.13, kick: [0.4, 0.2], move: 0.95, zoom: 1.4, head: 1.35, auto: true, snd: 'rifle', blurb: 'Light enough to run with your patients.' },
  anvil: { name: 'Anvil 249', by: ['support'], cls: 'Light machine gun', slot: 0, lvl: 11, dmg: [25, 20], range: [32, 68], rpm: 850, mag: 80, reload: 4, ads: 0.36, hip: 4, aim: 0.22, kick: [0.4, 0.34], move: 0.88, zoom: 1.3, head: 1.3, auto: true, snd: 'lmg', load: 'belt', blurb: 'A wall of bullets. Aim is optional.' },
  ox: { name: 'Ox 50', by: ['support'], cls: 'Heavy machine gun', slot: 0, lvl: 27, dmg: [41, 36], range: [44, 88], rpm: 470, mag: 50, reload: 4.4, ads: 0.43, hip: 4.8, aim: 0.12, kick: [0.82, 0.36], move: 0.83, zoom: 1.45, head: 1.35, auto: true, snd: 'battle', load: 'belt', blurb: 'Slow, heavy and very hard to argue with.' },
  talon: { name: 'Talon .300', by: ['recon'], cls: 'Scout rifle', slot: 0, lvl: 4, dmg: [84, 76], range: [70, 130], rpm: 64, mag: 7, reload: 2.3, ads: 0.26, hip: 5.4, aim: 0, kick: [2.4, 0.5], move: 0.97, zoom: 3.2, scope: true, head: 2, auto: false, snd: 'dmr', act: 'bolt', blurb: 'Quick bolt, quick feet. Aim for the head.' },
  hark: { name: 'Harker 45', by: ['recon'], cls: 'Lever rifle', slot: 0, lvl: 14, dmg: [80, 55], range: [30, 70], rpm: 98, mag: 8, reload: 2.9, ads: 0.21, hip: 3.4, aim: 0.05, kick: [1.9, 0.5], move: 1, zoom: 1.6, head: 1.9, auto: false, snd: 'lever', act: 'lever', load: 'shell', blurb: 'No scope, no batteries. Two hits, or one to the head.' },
  quill: { name: 'Quill DMR', by: ['recon'], cls: 'Semi-auto sniper', slot: 0, lvl: 18, dmg: [62, 56], range: [70, 125], rpm: 170, mag: 10, reload: 2.6, ads: 0.32, hip: 6, aim: 0, kick: [1.9, 0.5], move: 0.91, zoom: 3.4, scope: true, head: 1.9, auto: false, snd: 'battle', blurb: 'Miss once, and the next round is already there.' },
  goliath: { name: 'Goliath .50', by: ['recon'], cls: 'Heavy sniper', slot: 0, lvl: 30, dmg: [160, 150], range: [120, 200], rpm: 32, mag: 4, reload: 3.6, ads: 0.48, hip: 9, aim: 0, kick: [4.6, 0.9], move: 0.79, zoom: 5, scope: true, head: 2, auto: false, snd: 'fifty', act: 'bolt', pierce: 60, blurb: 'Stops people anywhere, and dents a tank.' },
  p9: { name: 'P9 Sidearm', cls: 'Pistol', slot: 1, lvl: 1, dmg: [32, 19], range: [12, 30], rpm: 420, mag: 15, reload: 1.3, ads: 0.14, hip: 2, aim: 0.3, kick: [0.75, 0.25], move: 1.06, zoom: 1.15, head: 1.5, auto: false, snd: 'pistol', blurb: 'Quicker than reloading.' },
  magnum: { name: 'Judge .44', cls: 'Pistol', slot: 1, lvl: 9, dmg: [58, 38], range: [18, 42], rpm: 170, mag: 6, reload: 2.2, ads: 0.18, hip: 2.6, aim: 0.15, kick: [2.4, 0.5], move: 1.04, zoom: 1.2, head: 1.8, auto: false, snd: 'magnum', load: 'wheel', blurb: 'Two to the chest. Six chances.' },
  duke: { name: 'Duke 1911', cls: 'Pistol', slot: 1, lvl: 5, dmg: [42, 25], range: [14, 32], rpm: 330, mag: 8, reload: 1.4, ads: 0.15, hip: 2.1, aim: 0.22, kick: [1.15, 0.3], move: 1.06, zoom: 1.15, head: 1.6, auto: false, snd: 'smg45', blurb: 'Eight big slow rounds. A classic for a reason.' },
  volt: { name: 'Volt 18', cls: 'Machine pistol', slot: 1, lvl: 7, dmg: [22, 12], range: [9, 22], rpm: 980, mag: 20, reload: 1.5, ads: 0.15, hip: 3, aim: 0.6, kick: [0.62, 0.5], move: 1.05, zoom: 1.1, head: 1.3, auto: true, snd: 'auto9', blurb: 'Holds the trigger down for you. Climbs like mad.' },
  whisper: { name: 'Whisper 22', cls: 'Silenced pistol', slot: 1, lvl: 13, dmg: [35, 22], range: [14, 30], rpm: 440, mag: 12, reload: 1.3, ads: 0.14, hip: 1.9, aim: 0.18, kick: [0.5, 0.18], move: 1.06, zoom: 1.2, head: 1.9, auto: false, snd: 'pistol', quiet: true, blurb: 'Nobody hears it, nobody sees you on the map.' },
  stub: { name: 'Stub 12', cls: 'Sawn-off', slot: 1, lvl: 16, dmg: [13, 2], range: [4, 11], pellets: 9, rpm: 220, mag: 2, reload: 1.8, ads: 0.17, hip: 5, aim: 4.4, kick: [3, 0.9], move: 1.04, zoom: 1.05, head: 1.1, auto: false, snd: 'twelve', load: 'twin', blurb: 'For when they are close enough to smell.' },
  slab: { name: 'Slab .50', cls: 'Heavy pistol', slot: 1, lvl: 22, dmg: [54, 36], range: [18, 40], rpm: 230, mag: 7, reload: 1.7, ads: 0.19, hip: 2.8, aim: 0.18, kick: [2, 0.5], move: 1.02, zoom: 1.2, head: 1.8, auto: false, snd: 'heavyp', blurb: 'A pistol in name only. Two to the chest.' },
};
export const PRIMARIES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 0);
export const SECONDARIES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 1).sort((a, b) => WEAPONS[a].lvl - WEAPONS[b].lvl);

// Attachments unlock from kills with that weapon.
export const ATTACH = {
  reddot: { name: 'Red dot sight', type: 'optic', kills: 5, blurb: 'Clean sight picture' },
  acog: { name: '3x scope', type: 'optic', kills: 20, blurb: 'More zoom, slower to aim' },
  suppressor: { name: 'Suppressor', type: 'muzzle', kills: 12, blurb: 'Stay off the minimap, less range' },
  brake: { name: 'Muzzle brake', type: 'muzzle', kills: 35, blurb: 'Less recoil' },
  grip: { name: 'Foregrip', type: 'under', kills: 28, blurb: 'Steadier hip fire and recoil' },
  extmag: { name: 'Extended mag', type: 'mag', kills: 45, blurb: 'Half again as many rounds' },
};
export const canAttach = (w, a) => !(WEAPONS[w].scope && ATTACH[a].type === 'optic') && !(WEAPONS[w].slot === 1 && ['optic', 'under'].includes(ATTACH[a].type)) && !(WEAPONS[w].pellets && a === 'acog') && !(WEAPONS[w].quiet && ATTACH[a].type === 'muzzle') && !(WEAPONS[w].load === 'twin' && a === 'extmag');

export const PERKS = {
  runner: { name: 'Light Boots', lvl: 1, blurb: 'Move 6% faster and slide further' },
  hands: { name: 'Quick Hands', lvl: 4, blurb: 'Reload and swap 35% faster' },
  ghost: { name: 'Low Profile', lvl: 8, blurb: 'Sensors and Recon cannot mark you' },
  tough: { name: 'Second Wind', lvl: 12, blurb: 'Health comes back much sooner' },
  scav: { name: 'Scavenger', lvl: 18, blurb: 'Kills give back a grenade and a launcher round' },
};
// Launchers a class pulls out with the gadget button. They hold few rounds; a medic station gives them back.
export const TOOLS = {
  rocket: { name: 'Hornet AT', cls: 'Rocket launcher', slot: 2, proj: 'rocket', dmg: [120, 120], range: [60, 100], rpm: 60, mag: 1, reserve: 2, reload: 2.7, ads: 0.3, hip: 2.6, aim: 0.12, kick: [2.2, 0.5], move: 0.88, zoom: 1.4, head: 1, auto: false, snd: 'launch' },
  thumper: { name: 'Thumper 40', cls: 'Grenade launcher', slot: 2, proj: 'thumper', dmg: [115, 115], range: [60, 100], rpm: 60, mag: 1, reserve: 2, reload: 1.8, ads: 0.22, hip: 2.4, aim: 0.3, kick: [1.8, 0.4], move: 0.95, zoom: 1.2, head: 1, auto: false, snd: 'thump' },
};
export const CLASSES = {
  assault: { name: 'Assault', gadget: 'thumper', gname: 'Grenade launcher', trait: 'Carries two grenades. A kill starts your health coming back at once.', blurb: 'First through the door.', gun: 'carbine' },
  engineer: { name: 'Engineer', gadget: 'rocket', gname: 'Rocket launcher', trait: 'Repairs vehicles: stand next to one and hold Use.', blurb: 'Breaks their vehicles, mends yours.', gun: 'wasp' },
  support: { name: 'Medic', gadget: 'crate', gname: 'Medic station', trait: 'Revives in half a second, with full health.', blurb: 'Nobody near you stays down.', gun: 'bastion' },
  recon: { name: 'Recon', gadget: 'sensor', gname: 'Motion sensor', trait: 'Aim at an enemy to mark them for the whole team.', blurb: 'Sees them first.', gun: 'lancer' },
};
export const CLS = Object.keys(CLASSES);
// Gadgets that are put down instead of fired: seconds until the next one is ready.
export const DROP = { crate: { name: 'Medic station', wait: 26, life: 24, r: 5.5 }, sensor: { name: 'Motion sensor', wait: 22, life: 16, r: 18 } };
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
  w.ammo = w.mag; w.left = w.slot === 2 ? w.reserve : Infinity; // only launchers ever run dry
  return w;
}

// XP and ranks
export const MAX_LEVEL = 40;
export const xpFor = (lvl) => 700 + (lvl - 1) * 190;
export const RANKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Master Sergeant', 'Warrant Officer', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'Brigadier', 'General', 'Commander'];
export const rankName = (lvl) => RANKS[Math.min(RANKS.length - 1, Math.floor((lvl - 1) / 3))];
// What a kill was made with, for the kill list.
const OTHER = { frag: 'Grenade', knife: 'Knife', fall: 'Fall', cannon: 'Tank gun', auto: 'Autocannon', mg: 'Machine gun', ram: 'Run over', wreck: 'Wreck', rubble: 'Falling rubble' };
export const killName = (w) => (WEAPONS[w] || TOOLS[w])?.name || OTHER[w] || w;

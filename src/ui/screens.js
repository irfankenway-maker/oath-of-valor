// Menus: home, armoury, lobby, settings, pause, results.
import { I, badge } from './icons.js';
import { ATTACH, CLASSES, DROP, PERKS, SECONDARIES, WEAPONS, buildWeapon, canAttach, gunsFor, rankName, xpFor } from '../sim/weapons.js';
import { LEVELS } from '../sim/levels.js';
import { MODES, playersOn } from '../sim/match.js';
import { MAP_LIST } from '../sim/maps.js';
import { attOpen, gunKills, loadout, perkOpen, profile as P, save, unlocked, freePlay, resetProgress } from '../profile.js';
import { esc, line, table } from './hud.js';
import { isTouch } from '../input.js';
import { play, ui } from '../audio.js';
import * as lay from './layout.js';
import { VERSION, news, onNews } from '../update.js';
import { LIMITS } from '../pace.js';
import { SETS, STICK, assign, fresh, isStick, label, owner, stickName } from '../binds.js';
import { mute, pad } from '../pad.js';
const root = document.getElementById('screens'); let cur = null;
export const current = () => cur?.id || '';
export function close() { if (!cur) return; const c = cur; cur = null; c.classList.add('off'); setTimeout(() => c.remove(), 230); }
function open(id, html, cls = '') { close(); const s = document.createElement('section'); s.id = id; s.className = `screen ${cls}`; s.innerHTML = html; [...s.children].forEach((c, i) => { c.style.animationDelay = `${i * 60}ms`; }); root.append(s); cur = s; return s; }
root.addEventListener('click', (e) => { if (e.target.closest('button')) ui('tap'); });
const pct = () => P.xp / xpFor(P.level);

const mapName = (id) => MAP_LIST.find((q) => q.id === id)?.name, SIZES = { s: ['Standard', 'Six against six'], m: ['Large', 'Eight against eight'], l: ['Huge', 'Ten against ten'] };
// Choose one map to always play, or let the lobby vote between three.
export function maps(cb) {
  const s = open('maps', `<div class="acts"><button class="txt" data-a="back">${I.back}Back</button><h2>Choose a map</h2></div><div class="grid"><button class="vote any" data-p="" aria-pressed="${!P.set.pick}">${[...MAP_LIST].filter((_, i) => i % 3 === 1).map((m) => `<i style="background-image:url(/maps/${m.id}.jpg)"></i>`).join('')}<span><b>Vote</b>The lobby picks from three random maps</span></button>${Object.entries(SIZES).map(([k, [n, t]]) => `<div class="size"><h3>${n}<small>${t}</small></h3>${MAP_LIST.filter((m) => m.size === k).map((m) => `<button class="vote" data-p="${m.id}" aria-pressed="${P.set.pick === m.id}" style="background-image:url(/maps/${m.id}.jpg)"><b>${m.name}</b></button>`).join('')}</div>`).join('')}</div>`, 'dim');
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return cb.back(); P.set.pick = b.dataset.p; save(); s.querySelectorAll('.vote').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
}

const lvl = () => `<b>${LEVELS[P.set.level].name} difficulty</b><span>${{ easy: 'Slow to shoot, poor aim', normal: 'A fair fight', hard: 'Quick and accurate', extreme: 'They rarely miss' }[P.set.level]}. Change difficulty</span>`;
export function home(cb) {
  const l = loadout(), s = open('home', `<div class="col"><h1><span>Oath of</span><span>Valor</span></h1><div class="modes" role="group" aria-label="Game mode">${Object.entries(MODES).map(([k, m]) => `<button class="mode" data-m="${k}" aria-pressed="${P.mode === k}"><b>${m.name}</b><small>${m.blurb}</small></button>`).join('')}</div><div class="acts"><button class="go shine" data-a="play">Find match</button><button class="txt" data-a="settings">${I.gear}Settings</button>${window.deck ? '<button class="txt" data-a="quit">Quit</button>' : ''}</div></div>
  <div class="side"><div class="card">${badge(P.level)}<input maxlength="14" value="${esc(P.name)}" placeholder="Enter your name" aria-label="Your name" spellcheck="false" autocomplete="off"><span>Level ${P.level}, ${rankName(P.level)}${P.stats.matches ? `. ${P.stats.wins} wins from ${P.stats.matches}` : ''}</span><div class="xp"><i style="transform:scaleX(${pct()})"></i></div></div><div class="kits">${freePlay ? '' : `<button class="kitbtn" data-a="level">${lvl()}</button>`}<button class="kitbtn" data-a="maps"><b>${mapName(P.set.pick) || 'Map vote'}</b><span>${P.set.pick ? 'Chosen map' : 'Three random maps'}. Change map</span></button><button class="kitbtn" data-a="armory"><b>${l.name}</b><span>${WEAPONS[l.primary].name}, ${CLASSES[l.cls].gname.toLowerCase()}. Change class</span></button><button class="kitbtn" data-a="free" ${freePlay ? 'aria-pressed="true"' : ''}><b>${freePlay ? 'Free Play is on' : 'Free Play'}</b><span>${freePlay ? 'Turn it off to go back to your own game' : 'Very easy, everything unlocked'}</span></button></div></div>`);
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { P.mode = b.dataset.m; save(); s.querySelectorAll('.mode').forEach((x) => x.setAttribute('aria-pressed', x === b)); } else if (b.dataset.a === 'level') { const l = Object.keys(LEVELS); P.set.level = l[(l.indexOf(P.set.level) + 1) % l.length]; P.tune = 0; save(); b.innerHTML = lvl(); } else cb[b.dataset.a]?.(); };
  const u = document.createElement('div'); u.id = 'upd'; s.querySelector('.kits').before(u); const off = onNews((v) => { if (!s.isConnected) return off?.(); u.innerHTML = v?.ready ? `<button data-a="update"><b>Update to version ${esc(v.version)}</b><span>${window.deck ? 'It is downloaded. Press to restart' : 'It is ready. Press to load it'}</span></button>` : `<span>${v ? `Version ${esc(v.version)} is available. Downloading, ${v.percent}%` : `Version ${esc(VERSION)}`}</span>`; });
  const i = s.querySelector('input'); i.onchange = i.onblur = () => { P.name = i.value.trim().slice(0, 14); save(); }; i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
}

let tab = 'primary';
const ABOUT = { rocket: 'Three rockets. Two or three stop a tank. A medic station gives them back.', thumper: 'Three grenades that burst where they land. A medic station gives them back.', crate: 'Heals everyone near it, and teammates who go down beside it get back up. Also gives back grenades and rockets.', sensor: 'Throw it. It shows enemies around it on the map and over their heads.' };
const gear = (c) => { const k = CLASSES[c], d = DROP[k.gadget]; return `<div class="item info"><b>${I[k.gadget]}${k.gname}</b><small>${ABOUT[k.gadget]}${d ? ` Ready again after ${d.wait} seconds.` : ''}</small></div><div class="item info"><b>${I[c]}${k.name}</b><small>${k.trait}</small></div>`; };
export function armory(cb) {
  const s = open('armory', `<div class="left"><div class="acts"><button class="txt" data-a="back">${I.back}Back</button></div><div class="tabs cls" role="tablist">${P.classes.map((c, i) => `<button role="tab" data-c="${i}">${I[c.cls]}${c.name}</button>`).join('')}</div><div class="tabs what" role="tablist">${[['primary', 'Primary'], ['att', 'Attachments'], ['secondary', 'Sidearm'], ['perk', 'Perk'], ['gear', 'Gear']].map(([k, n]) => `<button role="tab" data-t="${k}">${n}</button>`).join('')}</div><div class="list"></div></div><div class="right"><div class="about"></div><div class="statz"></div></div>`);
  const draw = () => {
    const l = loadout(), g = tab === 'secondary' ? l.secondary : l.primary, att = tab === 'secondary' ? l.sAtt : l.pAtt, w = buildWeapon(g, att), b = WEAPONS[g];
    s.querySelectorAll('.cls button').forEach((x) => x.setAttribute('aria-selected', +x.dataset.c === P.cls)); s.querySelectorAll('.what button').forEach((x) => x.setAttribute('aria-selected', x.dataset.t === tab));
    const it = (k, name, sub, on, open, why) => `<button class="item ${open ? '' : 'no'}" data-i="${k}" aria-pressed="${on}"><b>${name}</b><small>${sub}</small>${open ? '' : `<em>${I.lock}${why}</em>`}</button>`;
    s.querySelector('.list').innerHTML = tab === 'primary' ? gunsFor(l.cls).map((k) => it(k, WEAPONS[k].name, WEAPONS[k].cls + (gunKills(k) && !freePlay ? `, ${gunKills(k)} kills` : ''), l.primary === k, unlocked(k), `Level ${WEAPONS[k].lvl}`)).join('')
      : tab === 'secondary' ? SECONDARIES.map((k) => it(k, WEAPONS[k].name, WEAPONS[k].blurb, l.secondary === k, unlocked(k), `Level ${WEAPONS[k].lvl}`)).join('')
        : tab === 'gear' ? gear(l.cls) : tab === 'perk' ? Object.entries(PERKS).map(([k, p]) => it(k, p.name, p.blurb, l.perk === k, perkOpen(k), `Level ${p.lvl}`)).join('')
          : Object.entries(ATTACH).filter(([k]) => canAttach(l.primary, k)).map(([k, a]) => it(k, a.name, a.blurb, l.pAtt.includes(k), attOpen(l.primary, k), `${gunKills(l.primary)}/${a.kills} kills`)).join('');
    s.querySelector('.about').innerHTML = `<h2>${w.name}</h2><p>${b.blurb}</p>`; const cl = (v) => Math.max(0.06, Math.min(1, v)).toFixed(2), dps = w.dmg[0] * (w.pellets || 1);
    const rows = [['Damage', cl(dps / 110)], ['Fire rate', cl(w.rpm / 950)], ['Range', cl(w.range[1] / 80)], ['Control', cl(1 - (w.kick[0] + w.kick[1]) / 2.4)], ['Mobility', cl((w.move - 0.75) / 0.32)], ['Magazine', cl(w.mag / 60)]], z = s.querySelector('.statz'); if (!z.children.length) z.innerHTML = rows.map(([n, v]) => `<span>${n}</span><i style="--v:${v}"></i>`).join(''); else rows.forEach(([, v], i) => z.children[i * 2 + 1].style.setProperty('--v', v)); cb.gun(g, att);
  };
  s.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const l = loadout(), d = b.dataset; if (d.a) return cb.back(); if (d.c) P.cls = +d.c; if (d.t) tab = d.t;
    if (d.i) { const k = d.i; if (b.classList.contains('no')) { ui('back'); b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 160); return; } if (tab === 'primary') { l.primary = k; l.pAtt = l.pAtt.filter((a) => attOpen(k, a)); } else if (tab === 'secondary') { l.secondary = k; l.sAtt = []; } else if (tab === 'perk') l.perk = k; else if (l.pAtt.includes(k)) l.pAtt = l.pAtt.filter((a) => a !== k); else l.pAtt = [...l.pAtt.filter((a) => ATTACH[a].type !== ATTACH[k].type), k]; play(tab === 'att' ? 'magIn' : 'bolt', { gain: 0.5 }); } save(); draw();
  };
  draw();
}

export function lobby(cb, mode, list, count) {
  const one = list.length === 1, s = open('lobby', `<header><h2></h2><div class="acts"><button class="txt" data-a="maps">Map</button><button class="txt" data-a="kit">Loadout</button><button class="txt" data-a="leave">Leave</button></div></header><div class="cols"><div class="who"></div><div class="votes">${list.map((m) => `<button class="vote ${one ? 'win' : ''}" ${one ? 'data-a="maps"' : `data-v="${m.id}"`} aria-pressed="false" style="background-image:url(/maps/${m.id}.jpg)"><span><b>${m.name}</b>${SIZES[m.size][0]}, ${playersOn(mode, m.size)} players</span>${one ? '' : '<strong>0</strong>'}</button>`).join('')}</div></div><div class="log" style="height:4.4em"></div>`);
  const who = s.querySelector('.who'), grow = (n) => { const c = n > 12 ? 3 : 2; who.classList.toggle('many', n > 12); who.style.gridTemplateRows = `repeat(${Math.ceil(n / c)}, 1fr)`; who.style.gridTemplateColumns = `repeat(${c}, 1fr)`; while (who.children.length < n) who.insertAdjacentHTML('beforeend', '<div class="pl"></div>'); }; grow(count);
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) cb[b.dataset.a](); if (b.dataset.v) { s.querySelectorAll('.vote').forEach((x) => x.setAttribute('aria-pressed', x === b)); cb.vote(b.dataset.v); } };
  return {
    grow,
    head: (t) => { const h = s.querySelector('h2'); if (h.textContent !== t) h.textContent = t; },
    slot: (i, p, me) => { const d = who.children[i]; if (!p) { d.className = 'pl'; d.innerHTML = ''; return; } d.className = `pl in ${me ? 'me' : ''}`; d.innerHTML = `${badge(p.level)}<span>${p.clan && !me ? `[${p.clan}] ` : ''}${esc(p.name)}</span><small>${p.ping} ms</small>`; },
    votes: (v) => { s.querySelectorAll('.vote').forEach((b) => { const t = b.querySelector('strong'), q = String(v[b.dataset.v] || 0); if (t.textContent !== q) { t.textContent = q; t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); } }); },
    win: (id) => s.querySelectorAll('.vote').forEach((b) => b.classList.toggle('win', b.dataset.v === id)),
    say: (name, text) => { const l = s.querySelector('.log'), p = document.createElement('p'); p.innerHTML = name ? `<b class="them">${esc(name)}:</b> ${esc(text)}` : `<span class="sys">${esc(text)}</span>`; l.append(p); while (l.children.length > 3) l.firstChild.remove(); },
  };
}

const OPT = [['sens', 'Look speed', 0.3, 2.5], ['adsSens', 'Look speed while aiming', 0.3, 1.5], ['fov', 'Field of view', 50, 80], ['assist', 'Aim assist'], ['pull', 'Aim assist strength', 0.1, 1], ['raise', 'Fire button aims first'], ['auto', 'Fire by itself when on target'], ['invert', 'Invert up and down'], ['sfx', 'Sound effects'], ['music', 'Music'], ['voice', 'Radio and announcer voices'], ['clean', 'Hide swearing in chat'], ['tags', 'Names above teammates'], ['buzz', 'Vibration']];
export function settings(cb) {
  const s = open('settings', `<h2>Settings</h2><div class="opts">${freePlay ? '<label>Difficulty<span>Free Play, very easy</span></label>' : `<label>Difficulty, from the next match<span class="tabs" style="margin:0">${Object.entries(LEVELS).map(([k, l]) => `<button data-l="${k}" aria-selected="${P.set.level === k}">${l.name}</button>`).join('')}</span></label>`}${OPT.filter(([k]) => !(freePlay && k === 'clean')).map(([k, n, a, b]) => `<label>${n}${a !== undefined ? `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${b > 10 ? 1 : 0.05}" value="${P.set[k]}">` : `<input type="checkbox" data-k="${k}" ${P.set[k] ? 'checked' : ''}>`}</label>`).join('')}<label>Frame limit<span class="tabs" style="margin:0">${LIMITS.map((f) => `<button data-f="${f}" aria-selected="${P.set.fps === f}">${f || 'Off'}</button>`).join('')}</span></label><label>Graphics<span class="tabs" style="margin:0">${['auto', 'high', 'low'].map((q) => `<button data-q="${q}" aria-selected="${P.set.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</span></label></div><div class="acts"><button class="go" data-a="back">Done</button><button class="txt pk" data-a="controls">Controller buttons</button><button class="txt" data-a="layout">Arrange the screen</button>${cb.maps ? `<button class="txt" data-a="maps">Map: ${mapName(P.set.pick) || 'vote between three'}</button>${freePlay ? '' : '<button class="txt" data-a="wipe">Reset progress</button>'}` : ''}</div>`, 'dim');
  s.oninput = (e) => { const k = e.target.dataset.k; if (!k) return; P.set[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; save(); cb.changed(k); };
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) { P.set.level = b.dataset.l; P.tune = 0; save(); s.querySelectorAll('[data-l]').forEach((x) => x.setAttribute('aria-selected', x === b)); ui('tap'); } else if (b.dataset.f) { P.set.fps = +b.dataset.f; save(); s.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-selected', x === b)); cb.changed('fps'); } else if (b.dataset.q) { P.set.quality = b.dataset.q; save(); s.querySelectorAll('[data-q]').forEach((x) => x.setAttribute('aria-selected', x === b)); cb.changed('quality'); } else if (b.dataset.a === 'maps') maps({ back: () => settings(cb) }); else if (b.dataset.a === 'wipe') wipe({ back: () => settings(cb), done: () => { cb.changed('reset'); cb.back(); } }); else if (b.dataset.a === 'controls') controls({ back: () => settings(cb) }); else if (b.dataset.a === 'layout') { cb.hud(true); arrange(() => { cb.hud(false); settings(cb); }); } else cb.back(); };
}
// Asked for in Settings. Nothing is deleted until the second button is pressed.
function wipe(cb) {
  const n = Object.values(P.guns).filter(Boolean).length, s = open('wipe', `<h2>Reset your progress?</h2><p>You are level ${P.level}, ${rankName(P.level)}, with ${P.stats.wins} ${P.stats.wins === 1 ? 'win' : 'wins'} from ${P.stats.matches} ${P.stats.matches === 1 ? 'match' : 'matches'}${n ? ` and kills with ${n} ${n === 1 ? 'weapon' : 'weapons'}` : ''}. You go back to level 1. Unlocked weapons, attachments, perks, classes and results are deleted, and this can't be undone.</p><p>Your name, settings and button layout stay.</p><div class="acts"><button class="go" data-a="back">Keep my progress</button><button class="txt" data-a="yes">Delete and start again</button></div>`, 'dim');
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'yes') { resetProgress(); cb.done(); } else cb.back(); };
}
// The controller layout. Pick an action, then press the button, or push the stick, it should have.
let bind = null; export const binding = () => !!bind;
export function controls(cb) {
  let set = cb.car ? 'car' : 'foot'; const s = open('controls', `<div class="top2"><h2>Controls</h2><div class="tabs">${[['foot', 'On foot'], ['car', 'In vehicles']].map(([k, n]) => `<button data-s="${k}">${n}</button>`).join('')}</div><button class="txt" data-a="reset">Reset to default</button><button class="txt" data-a="back">Done</button></div><p class="say" aria-live="polite"></p><div class="binds"></div>`, 'dim');
  const L = () => P.set.pad[set], line = (t) => { s.querySelector('.say').textContent = t; }, idle = 'Choose an action, then press the button you want for it.', list = (a) => a.map((k) => `${SETS[set][k][0]} moved to ${label(L()[k])}`).join('. ');
  const draw = (hot) => { s.querySelectorAll('[data-s]').forEach((b) => b.setAttribute('aria-selected', b.dataset.s === set)); s.querySelector('.binds').innerHTML = Object.entries(SETS[set]).map(([a, [t]]) => `<button data-b="${a}" class="${hot?.includes(a) ? 'new' : ''}"><span>${t}</span><kbd>${label(L()[a])}</kbd></button>`).join(''); };
  const stop = (t) => { bind = null; mute(); draw(); line(t); };
  const put = (a, to) => { const moved = assign(L(), a, to), n = SETS[set][a][0]; if (!moved) return; save(); draw([a, ...moved]); bind = null; mute(); ui('tap'); line(`${n} is now ${stickName(to) || label(to)}. ${moved.length ? `${list(moved)}.` : ''}`); };
  s.onclick = (e) => { const b = e.target.closest('button'); if (!b || bind) return; const a = b.dataset.b; if (a) { bind = { b, a, t: 6, step: (dt) => {
    if (!s.isConnected || s !== cur) { bind = null; return; } if (!bind.ready) { bind.ready = !pad.down.some((v) => v); return; } bind.t -= dt; if (bind.t <= 0) return stop('Nothing pressed, so nothing changed.');
    if (isStick(a)) { const to = ['LS', 'RS', 'DP'].find((k) => STICK[k].some((i) => pad.hit[i])); if (to) return to === L()[a] ? stop(`${SETS[set][a][0]} stays on ${stickName(to).toLowerCase()}.`) : put(a, to); if (pad.hit.some((v) => v)) line('This one needs a stick or the d-pad.'); return; }
    const i = pad.hit.findIndex((v) => v); if (i < 0) return; const o = owner(L(), i); if (o) line(`${stickName(L()[o])} is taken by ${SETS[set][o][0].toLowerCase()}. Press something else.`); else if (i === L()[a]) stop(`${SETS[set][a][0]} stays on ${label(i)}.`); else put(a, i);
  } }; b.classList.add('wait'); b.querySelector('kbd').textContent = '?'; line(isStick(a) ? `${SETS[set][a][0]}: push a stick, or press the d-pad.` : `${SETS[set][a][0]}: press the new button. Wait to leave it as it is.`); return; }
  if (b.dataset.s) { set = b.dataset.s; draw(); line(idle); } else if (b.dataset.a === 'reset') { P.set.pad = fresh(); save(); draw(); line('Everything is back to the default, on foot and in vehicles.'); } else cb.back(); };
  draw(); line(idle);
}
export const bindStep = (dt) => bind?.step(dt);
export function paused(cb) {
  const s = open('paused', `<h2>Paused</h2><button class="go" data-a="resume">Resume</button><button class="txt" data-a="settings">${I.gear}Settings</button><button class="txt pk" data-a="controls">Change the controls</button><button class="txt" data-a="layout">Arrange the screen</button><button class="txt" data-a="leave">${I.back}Leave match</button>${news?.ready ? `<button class="txt upnow" data-a="update">Leave match and update to ${esc(news.version)}</button>` : ''}<div class="pk pads">${Object.entries(SETS[cb.car ? 'car' : 'foot']).filter(([a]) => a !== 'chat2').map(([a, [t]]) => `<span><kbd>${label(P.set.pad[cb.car ? 'car' : 'foot'][a])}</kbd>${a === 'chat' ? 'Quick chat' : t}</span>`).join('')}</div>${isTouch ? '' : '<p class="kk">WASD move, mouse aim, right mouse sights, Shift sprint, C crouch or slide, Space jump, R reload, Q swap, G grenade, V knife, E use (vehicles, revive, repair), X gadget, T chat, Tab scores</p>'}`, 'dim'); s.onclick = (e) => { const b = e.target.closest('button'); if (b) cb[b.dataset.a](); };
}

export function results(cb, m, res) {
  const { from, to, news } = res.award, s = open('end', `<header><h2 class="${res.win ? 'me' : res.draw ? '' : 'them'}">${res.title}</h2><div class="pts">${res.line}</div></header><div class="cols"><div class="tb">${table(m)}</div><div class="rightc"><div class="prog"><div class="row">${badge(from.level)}<div class="xp"><i style="transform:scaleX(${from.xp / xpFor(from.level)})"></i></div><b class="big">+0</b></div><span class="lv">Level ${from.level}, ${rankName(from.level)}</span></div><div class="news"></div><div class="log"></div></div></div><div class="acts"><button class="go shine" data-a="next">Next match</button><button class="txt" data-a="armory">Loadout</button><button class="txt" data-a="leave">Leave lobby</button></div>`);
  s.onclick = (e) => { const b = e.target.closest('button'); if (b) cb[b.dataset.a]?.(); };
  const bar = s.querySelector('.prog .xp i'), big = s.querySelector('.big'), lv = s.querySelector('.lv'), prog = s.querySelector('.prog'), total = res.xp; let lvl = from.level, xp = from.xp, given = 0, t0 = performance.now() + 700, lastT = 0;
  const tick = (now) => { if (!s.isConnected) return; const u = Math.min(1, Math.max(0, (now - t0) / 1900)), e = 1 - (1 - u) ** 2, want = Math.round(total * e), d = want - given; given = want; xp += d; if (d > 0 && now - lastT > 70) { lastT = now; ui('xp'); } while (xp >= xpFor(lvl) && lvl < to.level) { xp -= xpFor(lvl); lvl++; ui('level'); prog.classList.remove('up'); void prog.offsetWidth; prog.classList.add('up'); prog.querySelector('.badge').outerHTML = badge(lvl); lv.textContent = `Level ${lvl}, ${rankName(lvl)}`; } bar.style.transform = `scaleX(${Math.min(1, xp / xpFor(lvl))})`; big.textContent = `+${given}`; if (u < 1) requestAnimationFrame(tick); else news.slice(0, 3).forEach((n, i) => { const p = document.createElement('p'); p.textContent = `Unlocked: ${n.text}`; p.style.animationDelay = `${i * 0.25}s`; s.querySelector('.news').append(p); setTimeout(() => ui('medal'), i * 250); }); }; requestAnimationFrame(tick);
  return { say: (e, text, team) => { const l = s.querySelector('.log'), p = document.createElement('p'); p.innerHTML = line(e, text, team); l.append(p); while (l.children.length > 7) l.firstChild.remove(); }, sys: (t) => { const l = s.querySelector('.log'), p = document.createElement('p'); p.className = 'sys'; p.textContent = t; l.append(p); } };
}

export const arrange = (done) => lay.edit(open('layout', ''), done);

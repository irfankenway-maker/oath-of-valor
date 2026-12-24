// The layout editor: move, resize and hide anything on screen during a match. Offsets are kept in vmin from the default place.
import { B, isDown, stickOf } from '../pad.js';
import { profile as P, save } from '../profile.js';
import { isTouch } from '../input.js';
import { I } from './icons.js';
const NAME = { fire: 'Fire', ads: 'Aim', jump: 'Jump', crouch: 'Crouch', nade: 'Grenade', reload: 'Reload', swap: 'Swap weapon', melee: 'Knife', map: 'Map', top: 'Score and clock', feed: 'Kill list', log: 'Chat', radio: 'Radio', ammo: 'Ammo', gad: 'Gadget', gadget: 'Gadget', use: 'Use', veh: 'Vehicle', hp: 'Health', order: 'Squad order', bPause: 'Pause', bChat: 'Chat button', bBoard: 'Scoreboard button', net: 'Ping' };
const KEEP = ['fire', 'bPause'], OFF = ['net', 'bBoard'], $ = (id) => document.getElementById(id), node = (k) => (isTouch && $('touch').querySelector(`[data-act="${k}"]`)) || $(k);
const of = (k) => P.set.lay[k] || {}, off = (k) => of(k).off ?? OFF.includes(k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const list = () => Object.keys(NAME).filter((k) => { const e = node(k); return e && e.getClientRects().length; });

export function apply() {
  const r = document.documentElement.style; r.setProperty('--hs', P.set.hud); r.setProperty('--bs', P.set.btn); r.setProperty('--bo', P.set.see);
  for (const k of Object.keys(NAME)) { const e = node(k), o = of(k); if (!e) continue; e.dataset.lay = k; e.classList.toggle('gone', off(k)); for (const q of k === 'top' ? [e, $('flags')] : [e]) { q.style.translate = o.x || o.y ? `${o.x || 0}vmin ${o.y || 0}vmin` : ''; q.style.scale = o.s && o.s !== 1 ? o.s : ''; } }
  $('tags').classList.toggle('gone', !P.set.tags);
}
let api = null; export const editing = () => !!api;
export const pad = (H, dt) => api?.pad(H, dt);

// `s` is the open screen that holds the panel. Calls done() when finished.
export function edit(s, done) {
  document.body.classList.add('editing'); const fake = [], put = (id, html) => { const e = $(id); if (e.childElementCount && id !== 'ammo') return; if (id === 'ammo' && e.firstElementChild.textContent) return; const was = e.innerHTML; e.innerHTML = html; fake.push(() => { e.innerHTML = was; }); };
  put('feed', '<p>Rook<i>MK4 Carbine</i>Viper</p><p class="mine">You<i>P9 Sidearm</i>Mantis</p>'); put('log', '<p><b class="us">Rook:</b> push the left side</p><p><b class="them">Viper:</b> lucky shot</p>'); put('radio', `<p>${I.voice}<span><b class="us">Rook</b> Enemy spotted</span></p>`); put('ammo', '<b>30</b> <span>120</span><p></p>'); for (const e of [$('veh'), $('use'), $('touch').querySelector('.use')]) if (e?.hidden) { const was = e.innerHTML, id = e.id; e.hidden = false; if (id === 'veh') e.innerHTML = `<div class="vt"><i class="vi">${I.jeep}</i><b>Coyote</b><small>Driver</small></div><div class="vh"><i></i></div>`; else if (isTouch === (id === 'use')) e.hidden = true; else e.innerHTML = `<i>${I.jeep}</i><span>Get in</span>`; fake.push(() => { e.innerHTML = was; e.hidden = true; }); } if (!$('net').textContent) { $('net').textContent = '24 ms'; }
  let sel = '', drag = null;
  s.innerHTML = `<div class="pan"><h3></h3><div class="one"><button data-l="less" aria-label="Smaller">−</button><button data-l="more" aria-label="Bigger">+</button><button data-l="hide"></button><button data-l="reset">Put back</button></div><div class="all">${[['hud', 'Map and text', 0.7, 1.4], ...(isTouch ? [['btn', 'Buttons', 0.7, 1.5], ['see', 'Button strength', 0.25, 1]] : [])].map(([k, n, a, b]) => `<label>${n}<input type="range" data-k="${k}" min="${a}" max="${b}" step=".05" value="${P.set[k]}"></label>`).join('')}</div><p><button data-l="clear">Reset all</button><button class="go" data-l="done">Done</button></p><div class="pk"><kbd>LB</kbd><kbd>RB</kbd> Pick <kbd>LS</kbd> Move <kbd>LT</kbd><kbd>RT</kbd> Size <kbd>X</kbd> Hide <kbd>Y</kbd> Put back <kbd>B</kbd> Done</div></div>`;
  const q = (x) => s.querySelector(x);
  const pick = (k) => { sel = k; document.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel')); if (k) node(k).classList.add('sel'); q('h3').textContent = k ? NAME[k] : 'Drag anything to move it'; q('.one').classList.toggle('no', !k); q('[data-l=hide]').textContent = k && off(k) ? 'Show' : 'Hide'; q('[data-l=hide]').disabled = !k || KEEP.includes(k); };
  const put2 = (k, o) => { P.set.lay[k] = { ...of(k), ...o }; apply(); };
  // Keeps at least the middle of an item on the screen.
  const shift = (k, dx, dy) => { const u = Math.min(innerWidth, innerHeight) / 100, o = of(k), r = node(k).getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; put2(k, { x: +((o.x || 0) + (clamp(cx + dx, Math.min(r.width / 2, 24), innerWidth - Math.min(r.width / 2, 24)) - cx) / u).toFixed(2), y: +((o.y || 0) + (clamp(cy + dy, Math.min(r.height / 2, 16), innerHeight - Math.min(r.height / 2, 16)) - cy) / u).toFixed(2) }); };
  const size = (k, d) => put2(k, { s: +clamp((of(k).s || 1) + d, 0.5, 2).toFixed(2) }), hide = (k) => { if (KEEP.includes(k)) return; put2(k, { off: !off(k) }); pick(k); }, back = (k) => { delete P.set.lay[k]; apply(); pick(k); };
  const mine = (e) => !s.contains(e.target) && (e.target.closest('#hud, #touch') || e.target.id === 'gl' || e.target === s);
  const downAt = (e) => { if (!mine(e)) return; e.stopPropagation(); e.preventDefault(); const k = e.target.closest('[data-lay]')?.dataset.lay || ''; pick(k); drag = k ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; };
  const moveAt = (e) => { if (!drag || e.pointerId !== drag.id) return; e.stopPropagation(); shift(sel, e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; }, upAt = (e) => { if (drag?.id === e.pointerId) { drag = null; save(); } }, noClick = (e) => { if (mine(e)) { e.stopPropagation(); e.preventDefault(); } };
  const on = [['pointerdown', downAt], ['pointermove', moveAt], ['pointerup', upAt], ['pointercancel', upAt], ['click', noClick]]; for (const [n, f] of on) document.addEventListener(n, f, true);
  const finish = () => { if (!api) return; api = null; save(); pick(''); for (const [n, f] of on) document.removeEventListener(n, f, true); fake.forEach((f) => f()); document.body.classList.remove('editing'); done(); };
  s.oninput = (e) => { const k = e.target.dataset.k; if (k) { P.set[k] = +e.target.value; apply(); save(); } };
  s.onclick = (e) => { const b = e.target.closest('button')?.dataset.l; if (!b) return; if (b === 'done') return finish(); if (b === 'clear') { P.set.lay = {}; P.set.hud = P.set.btn = 1; P.set.see = 0.85; s.querySelectorAll('input').forEach((i) => { i.value = P.set[i.dataset.k]; }); apply(); pick(''); } else if (sel) { if (b === 'less') size(sel, -0.1); if (b === 'more') size(sel, 0.1); if (b === 'hide') hide(sel); if (b === 'reset') back(sel); } save(); };
  api = { pad(H, dt) { const L = list(); if (H[B.B] || H[B.A]) return finish(); if (H[B.RB] || H[B.LB] || !sel) pick(L[(L.indexOf(sel) + (H[B.LB] ? -1 : 1) + L.length) % L.length]); const [x, y] = stickOf(0), v = innerHeight * 0.7 * dt; if (x || y) shift(sel, x * v, y * v); const z = (isDown(B.RT) ? 1 : 0) - (isDown(B.LT) ? 1 : 0); if (z) size(sel, z * dt); if (H[B.X]) hide(sel); if (H[B.Y]) back(sel); } };
  apply(); pick('');
}

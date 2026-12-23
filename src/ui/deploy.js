// Coming back into the match: pick a class and a place. It goes by itself after a moment if nobody touches it.
import { I } from './icons.js';
import { CLASSES, CLS, WEAPONS } from '../sim/weapons.js';
import { loadout, profile as P, save } from '../profile.js';
import { B, pad } from '../pad.js';
import { ui } from '../audio.js';
import { isTouch } from '../input.js';
const el = document.createElement('div'); el.id = 'deploy'; el.hidden = true; document.body.append(el);
let m = null, small = false, t = 0, key = '', want = null, go = null; const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const deploy = { on: false };
const id = (o) => `${o.k}:${o.id ?? ''}`, cls = () => CLS.map((k, i) => `<button data-c="${i}" aria-pressed="${P.cls === i}">${I[k]}<b>${CLASSES[k].name}</b>${isTouch ? '' : `<kbd class="kk">${i + 1}</kbd>`}</button>`).join('');
// small: only the class row, during the countdown.
export function open(match, onlyClass, done) { m = match; small = onlyClass; go = done; t = 0; key = ''; want = null; deploy.on = true; el.hidden = false; el.className = small ? 'small' : ''; el.innerHTML = `<div class="cl" role="group" aria-label="Class"></div><p class="kitline"></p>${small ? '' : '<div class="pl8" role="group" aria-label="Where to come back in"></div><button class="go" data-go="1"></button>'}`; kit(); if (!small) best(); draw(); }
export function close() { if (!deploy.on) return; deploy.on = false; el.hidden = true; }
function kit() { const l = loadout(), k = CLASSES[l.cls]; el.querySelector('.cl').innerHTML = cls(); el.querySelector('.kitline').innerHTML = `${WEAPONS[l.primary].name}, ${k.gname.toLowerCase()}. ${esc(k.trait)}`; }
// A good first guess: the same kind of place as last time, otherwise the safest flag nearest the fight.
function best() {
  const p = m.player, o = m.spawnsFor(p).filter((q) => !q.no), open = m.flags.filter((f) => f.owner !== p.team), near = (f) => (open.length ? Math.min(...open.map((g) => Math.hypot(g.x - f.x, g.z - f.z))) : 0); const last = p.at && o.find((q) => id(q) === id(p.at) && q.k !== 'base');
  want = last || o.filter((q) => q.k === 'flag').sort((a, b) => near(m.flags.find((f) => f.name === a.id)) - near(m.flags.find((f) => f.name === b.id)))[0] || o[0];
}
const ICON = (o) => (o.k === 'mate' ? I.head : o.k === 'veh' ? I[m.vehicles[o.id].type] : '');
function draw() {
  if (small) return; const o = m.spawnsFor(m.player); if (!o.some((q) => id(q) === id(want) && !q.no)) best(); const k = o.map((q) => id(q) + !!q.no + (q.veh || '')).join() + id(want), b = el.querySelector('.go'), left = Math.ceil(Math.max(m.player.respawn, 0)), auto = Math.ceil(limit() - t), txt = left > 0 ? `Ready in ${left}` : 'Deploy'; if (b.dataset.t !== txt + auto) { b.dataset.t = txt + auto; b.innerHTML = `<span>${txt}</span>${auto < 6 ? `<small>${Math.max(0, auto)}</small>` : ''}${isTouch ? '' : '<kbd class="kk">Space</kbd><kbd class="pk">A</kbd>'}`; }
  if (k === key) return; key = k; el.querySelector('.pl8').innerHTML = o.map((q) => `<button data-p="${id(q)}" ${q.no ? 'disabled' : ''} aria-pressed="${id(q) === id(want)}" class="at-${q.k}">${q.k === 'flag' ? `<span class="flag a"><span>${q.id}</span></span>` : ICON(q)}<b>${esc(q.k === 'flag' ? 'Flag' : q.name)}</b>${q.veh ? `<small>in the ${esc(q.veh)}</small>` : q.no ? '<small>in a fight</small>' : ''}</button>`).join('');
}
let busy = 0, held; const limit = () => (busy ? 14 : 4.5);
function choose(i) { if (i === P.cls || !P.classes[i]) return; P.cls = i; save(); busy = 1; ui('tap'); const p = m.player, l = loadout(), c = { ...l, pAtt: [...l.pAtt], sAtt: [...l.sAtt] }; if (small && m.state === 'count') { p.load = c; m.arm(p); p.nades = p.cls === 'assault' ? 2 : 1; } else p.next = c; kit(); }
function place(k) { const o = m.spawnsFor(m.player).find((q) => id(q) === k && !q.no); if (!o) return; const again = id(o) === id(want); want = o; busy = 1; ui('tap'); draw(); if (again) finish(); }
function finish() { if (m.saving(m.player)) return; m.player.at = { k: want.k, id: want.id }; ui('go'); go(); }
el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.onclick = (e) => { const b = e.target.closest('button'); if (!b || !m) return; if (b.dataset.c) choose(+b.dataset.c); else if (b.dataset.p) place(b.dataset.p); else finish(); };
// keys: which keys went down this frame. Returns nothing; calls done() when it is time.
export function step(dt, keys, hold) {
  if (!deploy.on) return; if (!t) { busy = 0; held = undefined; } t += dt; const H = pad.hit, o = small ? [] : m.spawnsFor(m.player).filter((q) => !q.no), move = (d) => { const i = o.findIndex((q) => id(q) === id(want)); want = o[(i + d + o.length) % o.length]; busy = 1; ui('move'); draw(); };
  for (let i = 0; i < 4; i++) if (keys(`Digit${i + 1}`)) choose(i); if (H[B.LB]) choose((P.cls + 3) % 4); if (H[B.RB]) choose((P.cls + 1) % 4); if (small) return; if (H[B.LEFT] || keys('ArrowLeft') || keys('KeyA')) move(-1); if (H[B.RIGHT] || keys('ArrowRight') || keys('KeyD')) move(1);
  draw(); if (hold) t = Math.min(t, 1); const say = hold && (hold.here ? `${hold.name} is reviving you.` : `${hold.name} is coming to revive you, ${hold.far} m away. Wait, or deploy now.`); if (held !== say) { held = say; if (say) el.querySelector('.kitline').textContent = say; else kit(); } el.querySelector('.go').disabled = !!hold?.here; if (hold?.here) return; if (H[B.A] || keys('Space') || keys('Enter') || t > limit()) finish();
}

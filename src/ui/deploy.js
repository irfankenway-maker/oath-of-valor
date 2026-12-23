// Coming back into the match: pick a class and a place. It goes by itself after a moment if nobody touches it.
import { I } from './icons.js';
import { CLASSES, CLS, WEAPONS } from '../sim/weapons.js';
import { loadout, profile as P, save } from '../profile.js';
import { B, pad } from '../pad.js';
import { ui } from '../audio.js';
import { isTouch } from '../input.js';
const el = document.createElement('div'); el.id = 'deploy'; el.hidden = true; document.body.append(el);
let m = null, small = false, t = 0, want = null, go = null; const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const deploy = { on: false };
const id = (o) => `${o.k}:${o.id ?? ''}`, cls = () => CLS.map((k, i) => `<button data-c="${i}" aria-pressed="${P.cls === i}">${I[k]}<b>${CLASSES[k].name}</b>${isTouch ? '' : `<kbd class="kk">${i + 1}</kbd>`}</button>`).join('');
// small: only the class row, during the countdown.
export function open(match, onlyClass, done) { m = match; small = onlyClass; go = done; t = 0; want = null; deploy.on = true; el.hidden = false; el.className = small ? 'small' : ''; el.innerHTML = `<div class="cl" role="group" aria-label="Class"></div><p class="kitline"></p>${small ? '' : '<div class="pl8" role="group" aria-label="Where to come back in"></div><button class="go" data-go="1"><span></span><small></small><kbd class="kk">Space</kbd><kbd class="pk">A</kbd></button>'}`; kit(); if (!small) { lay(); best(); } draw(); }
export function close() { if (!deploy.on) return; deploy.on = false; el.hidden = true; }
function kit() { const l = loadout(), k = CLASSES[l.cls]; el.querySelector('.cl').innerHTML = cls(); el.querySelector('.kitline').innerHTML = `${WEAPONS[l.primary].name}, ${k.gname.toLowerCase()}. ${esc(k.trait)}`; }
// A good first guess: the same kind of place as last time, otherwise the safest flag nearest the fight.
function best() {
  const p = m.player, o = options(), open = m.flags.filter((f) => f.owner !== p.team), near = (f) => (open.length ? Math.min(...open.map((g) => Math.hypot(g.x - f.x, g.z - f.z))) : 0); const last = p.at && o.find((q) => id(q) === id(p.at) && q.k !== 'base');
  want = last || o.filter((q) => q.k === 'flag').sort((a, b) => near(m.flags.find((f) => f.name === a.id)) - near(m.flags.find((f) => f.name === b.id)))[0] || o[0];
}
// Every place has its own spot for as long as the screen is open. One that can't be used right now goes dim, and nothing else moves.
let slots = [], cells = []; const options = () => { const o = m.spawnsFor(m.player); return slots.map((s) => o.find((q) => id(q) === id(s))).filter((q) => q && !q.no); };
function lay() {
  const o = m.spawnsFor(m.player), dom = m.mode === 'dom', mates = o.filter((q) => q.k === 'mate'), flags = dom ? m.flags.map((f) => ({ k: 'flag', id: f.name })) : [], rides = m.mode !== 'ffa' && m.vehicles.length ? [{ k: 'veh', id: null }] : [];
  slots = [o[0], ...flags, ...mates, ...rides]; const split = 1 + flags.length, cell = (q) => `<button class="at-${q.k}"><i></i><span><b></b><small></small></span></button>`, line = (a) => (a.length ? `<div style="--n: ${a.length}">${a.map(cell).join('')}</div>` : '');
  el.querySelector('.pl8').innerHTML = line(slots.slice(0, split)) + line(slots.slice(split)); cells = [...el.querySelectorAll('.pl8 button')];
}
const put = (b, k, v) => { if (b.dataset[k] !== v) { b.dataset[k] = v; return true; } return false; };
function draw() {
  if (small) return; const o = m.spawnsFor(m.player), rides = o.filter((q) => q.k === 'veh'), key = id(want);
  for (const s of slots) if (s.k === 'veh' && !rides.some((q) => q.id === s.id)) s.id = rides.find((q) => !slots.some((z) => z.k === 'veh' && z.id === q.id))?.id ?? s.id;
  if (!o.some((q) => id(q) === key && !q.no) || !slots.some((q) => id(q) === key)) best();
  slots.forEach((s, i) => {
    const b = cells[i], q = o.find((z) => id(z) === id(s)), mate = s.k === 'mate' && m.ents[s.id], no = !q || !!q.no, bare = s.k === 'veh' && s.id === null;
    const name = s.k === 'flag' ? 'Flag' : s.k === 'veh' ? (bare ? '' : m.vehicles[s.id].D.name) : s.name, say = s.k === 'flag' ? (!q ? 'Not ours' : no ? 'In a fight' : 'Ours') : mate ? (!mate.alive ? 'Down' : no ? (q?.veh ? 'No seat free' : 'In a fight') : q.veh ? `In the ${q.veh}` : 'On foot') : s.k === 'veh' ? (q ? (no ? 'Full' : 'Seat free') : 'Gone') : 'Safe';
    if (put(b, 'x', name + (s.id ?? ''))) { b.dataset.p = id(s); b.firstChild.innerHTML = s.k === 'flag' ? `<span class="flag a"><span>${s.id}</span></span>` : mate ? I.head : s.k === 'veh' && !bare ? I[m.vehicles[s.id].type] : ''; b.querySelector('b').textContent = name; }
    if (put(b, 'y', say)) b.querySelector('small').textContent = say; if (b.disabled !== no) b.disabled = no; b.classList.toggle('bare', bare); const on = String(id(s) === id(want)); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
  });
  const b = el.querySelector('.go'), left = Math.ceil(Math.max(m.player.respawn, 0)), auto = Math.ceil(limit() - t), txt = left > 0 ? `Ready in ${left}` : 'Deploy'; if (put(b, 't', txt + auto)) { b.children[0].textContent = txt; b.children[1].textContent = auto < 6 ? Math.max(0, auto) : ''; }
}
let busy = 0, held; const limit = () => (busy ? 14 : 4.5);
function choose(i) { if (i === P.cls || !P.classes[i]) return; P.cls = i; save(); busy = 1; ui('tap'); const p = m.player, l = loadout(), c = { ...l, pAtt: [...l.pAtt], sAtt: [...l.sAtt] }; if (small && m.state === 'count') { p.load = c; m.arm(p); p.nades = p.cls === 'assault' ? 2 : 1; } else p.next = c; kit(); }
function place(k) { const o = m.spawnsFor(m.player).find((q) => id(q) === k && !q.no); if (!o) return; const again = id(o) === id(want); want = o; busy = 1; ui('tap'); draw(); if (again) finish(); }
function finish() { if (m.saving(m.player)) return; m.player.at = { k: want.k, id: want.id }; ui('go'); go(); }
el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.onclick = (e) => { const b = e.target.closest('button'); if (!b || !m) return; if (b.dataset.c) choose(+b.dataset.c); else if (b.dataset.p) place(b.dataset.p); else finish(); };
// keys: which keys went down this frame. Returns nothing; calls done() when it is time.
export function step(dt, keys, hold) {
  if (!deploy.on) return; if (!t) { busy = 0; held = undefined; } t += dt; const H = pad.hit, o = small ? [] : options(), move = (d) => { const i = o.findIndex((q) => id(q) === id(want)); want = o[(i + d + o.length) % o.length]; busy = 1; ui('move'); draw(); };
  // Up and down: the nearest usable place in the other row.
  const other = (d) => { const i = slots.findIndex((q) => id(q) === id(want)), split = slots.findIndex((q) => q.k === 'mate' || q.k === 'veh'); if (split < 0 || (i >= split) === d > 0) return; const c = i >= split ? i - split : i, at = (q) => { const j = slots.findIndex((z) => id(z) === id(q)); return j >= split === d > 0 ? Math.abs((j >= split ? j - split : j) - c) : 99; }, q = [...o].sort((a, b) => at(a) - at(b))[0]; if (q && at(q) < 99) { want = q; busy = 1; ui('move'); draw(); } };
  for (let i = 0; i < 4; i++) if (keys(`Digit${i + 1}`)) choose(i); if (H[B.LB]) choose((P.cls + 3) % 4); if (H[B.RB]) choose((P.cls + 1) % 4); if (small) return; if (H[B.LEFT] || keys('ArrowLeft') || keys('KeyA')) move(-1); if (H[B.RIGHT] || keys('ArrowRight') || keys('KeyD')) move(1); if (H[B.UP] || keys('ArrowUp') || keys('KeyW')) other(-1); if (H[B.DOWN] || keys('ArrowDown') || keys('KeyS')) other(1);
  draw(); if (hold) t = Math.min(t, 1); const say = hold && (hold.here ? `${hold.name} is reviving you.` : `${hold.name} is coming to revive you, ${hold.far} m away. Wait, or deploy now.`); if (held !== say) { held = say; if (say) el.querySelector('.kitline').textContent = say; else kit(); } el.querySelector('.go').disabled = !!hold?.here; if (hold?.here) return; if (H[B.A] || keys('Space') || keys('Enter') || t > limit()) finish();
}

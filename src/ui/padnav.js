// Lets a controller drive every menu: the stick or d-pad moves to the nearest control, A presses it, B goes back.
import { B, mute, pad, stickOf } from '../pad.js';
import { ui } from '../audio.js';
import { bindStep, binding } from './screens.js';
import * as layout from './layout.js';
const root = document.getElementById('screens'), bar = document.createElement('div'); bar.id = 'hints'; document.body.append(bar);
let sec = null, at = null, key = '', dir = '', wait = 0;
const g = (n, t) => `<span><kbd>${n}</kbd>${t}</span>`;
const HINT = { home: [g('A', 'Select')], armory: [g('A', 'Equip'), g('B', 'Back'), g('LB', ''), g('RB', 'Category'), g('LT', ''), g('RT', 'Class')], lobby: [g('A', 'Select'), g('B', 'Leave')], maps: [g('A', 'Choose'), g('B', 'Back')], controls: [g('A', 'Change'), g('LB', ''), g('RB', 'On foot or in vehicles'), g('B', 'Done')], wipe: [g('A', 'Select'), g('B', 'Keep my progress')], settings: [g('A', 'Change'), g('◂ ▸', 'Adjust'), g('B', 'Back')], paused: [g('A', 'Select'), g('B', 'Resume')], end: [g('A', 'Select')] };
const box = () => sec?.querySelector('.keys') || sec, items = () => [...(box()?.querySelectorAll('button, input') || [])].filter((e) => !e.disabled && e.offsetParent !== null);
const name = (e) => { const d = Object.entries(e?.dataset || {})[0]; return d ? `[data-${d[0]}="${CSS.escape(d[1])}"]` : ''; };
function go(e, quiet) { if (!e) return; if (e !== at && !quiet) ui('move'); at = e; key = name(e); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
const first = () => { const b = box(); return b.querySelector('.go, .start, [data-b]') || b.querySelector('.vote[aria-pressed=true]') || b.querySelector('.vote') || b.querySelector('.item[aria-pressed=true]') || items()[0]; };
function move(d) {
  const r = at.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, v = d === 'up' || d === 'down', s = d === 'down' || d === 'right' ? 1 : -1; let best = null, bs = 1e9;
  for (const e of items()) { if (e === at) continue; const q = e.getBoundingClientRect(), gap = v ? (s > 0 ? q.top - r.bottom : r.top - q.bottom) : (s > 0 ? q.left - r.right : r.left - q.right); if (gap < -8) continue; const side = v ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom), off = v ? Math.abs(q.x + q.width / 2 - cx) : Math.abs(q.y + q.height / 2 - cy), sc = Math.max(0, gap) + side * 3 + off * 0.12; if (sc < bs) { bs = sc; best = e; } }
  if (best) go(best);
}
const click = (q) => { const b = sec.querySelector(q); if (b) b.click(); return !!b; };
const cycle = (q, by) => { const l = [...sec.querySelectorAll(q)], i = l.findIndex((x) => x.getAttribute('aria-selected') === 'true'); if (l.length) { l[(i + by + l.length) % l.length].click(); at = null; key = ''; } };

export function step(dt) {
  const s = root.querySelector('.screen:not(.off)'); if (s !== sec) { sec = s; at = null; key = ''; bar.innerHTML = s ? (HINT[s.id] || []).join('') : ''; mute(); } bar.hidden = !(s && pad.on); if (!s || !pad.on) return; if (layout.editing()) { layout.pad(pad.hit, dt); return; } if (binding()) { bindStep(dt); return; }
  if (!at?.isConnected || at.offsetParent === null || !box().contains(at)) { const same = key && box().querySelector(key); go(same || first(), true); if (!at) return; } if (document.activeElement !== at) at.focus({ preventScroll: true });
  const [x, y] = stickOf(0, 0.5), D = pad.down, d = D[B.UP] || y < -0.35 && -y > Math.abs(x) ? 'up' : D[B.DOWN] || y > 0.35 && y > Math.abs(x) ? 'down' : D[B.LEFT] || x < -0.35 ? 'left' : D[B.RIGHT] || x > 0.35 ? 'right' : '';
  wait -= dt; if (d !== dir) { dir = d; wait = 0; if (d) { act(d); wait = 0.36; } } else if (d && wait <= 0) { act(d); wait = at.type === 'range' ? 0.05 : 0.11; }
  const H = pad.hit; if (H[B.A]) press();
  else if (H[B.B]) { const k = sec.querySelector('.keys'); if (k) k.querySelector('[data-k=done]').click(); else if (sec.id === 'lobby') click('[data-a=leave]'); else if (sec.id === 'paused') click('[data-a=resume]'); else if (sec.id !== 'home' && sec.id !== 'end') click('[data-a=back]'); }
  else if (sec.id === 'controls' && (H[B.LB] || H[B.RB])) cycle('.tabs button', 1);
  else if (sec.id === 'armory') { if (H[B.LB]) cycle('.what button', -1); if (H[B.RB]) cycle('.what button', 1); if (H[B.LT]) cycle('.cls button', -1); if (H[B.RT]) cycle('.cls button', 1); }
}
function act(d) { if (at.type === 'range' && (d === 'left' || d === 'right')) { const v = at.value; d === 'left' ? at.stepDown() : at.stepUp(); if (v !== at.value) { at.dispatchEvent(new Event('input', { bubbles: true })); ui('move'); } } else move(d); }
function press() { if (at.type === 'range') return; if (at.type === 'text') return keyboard(at); const e = at; e.click(); if (e.type === 'checkbox') ui('tap'); }

// Typing a name without a keyboard.
function keyboard(input) {
  const k = document.createElement('div'); k.className = 'keys'; k.innerHTML = `<output></output><div>${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._'].map((c) => `<button data-k="${c}">${c}</button>`).join('')}</div><p><button data-k="case">abc</button><button data-k="del">Delete</button><button class="start" data-k="done">Done</button></p>`;
  let low = false; const o = k.querySelector('output'), show = () => { o.textContent = input.value || ' '; }; show();
  k.onclick = (e) => { e.stopPropagation(); const c = e.target.dataset?.k; if (!c) return; ui('tap'); if (c === 'done') { input.dispatchEvent(new Event('change')); k.remove(); go(input, true); return; } if (c === 'del') input.value = input.value.slice(0, -1); else if (c === 'case') { low = !low; k.querySelectorAll('div button').forEach((b) => { b.textContent = low ? b.dataset.k.toLowerCase() : b.dataset.k; }); e.target.textContent = low ? 'ABC' : 'abc'; } else if (input.value.length < input.maxLength) input.value += low ? c.toLowerCase() : c; show(); };
  sec.append(k); at = null; key = ''; go(k.querySelector('[data-k=A]'), true);
}

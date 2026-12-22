// Controllers. Gives every pad the same layout, whichever way the browser reports it, plus rumble.
import { profile } from './profile.js';
export const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
// on: the pad is what the player is using right now. Prompts and aim assist follow it.
export const pad = { on: false, axes: [0, 0, 0, 0], v: new Float32Array(24), down: new Uint8Array(24), hit: new Uint8Array(24), g: null }; // 16 to 23: the sticks pushed up, down, left, right.
const muted = new Uint8Array(24), seen = new Map(), rested = new Set();
// Linux reports some pads raw, Steam's own virtual pad among them: sticks on 0, 1, 3, 4, triggers on 2 and 5 resting at -1, the d-pad on 6 and 7.
const raw = (g) => g.mapping !== 'standard' && g.axes.length >= 8 && g.buttons.length >= 11;
function trigger(g, i) { const v = g.axes[i], k = g.index * 8 + i; if (v !== 0) rested.add(k); return rested.has(k) ? (v + 1) / 2 : 0; }
function fill(g, ax, v) {
  if (raw(g)) {
    ax[0] = g.axes[0]; ax[1] = g.axes[1]; ax[2] = g.axes[3]; ax[3] = g.axes[4]; for (let i = 0; i < 6; i++) v[i] = g.buttons[i].value; v[6] = trigger(g, 2); v[7] = trigger(g, 5);
    v[8] = g.buttons[6].value; v[9] = g.buttons[7].value; v[10] = g.buttons[9].value; v[11] = g.buttons[10].value; v[12] = +(g.axes[7] < -0.5); v[13] = +(g.axes[7] > 0.5); v[14] = +(g.axes[6] < -0.5); v[15] = +(g.axes[6] > 0.5);
  } else { for (let i = 0; i < 4; i++) ax[i] = g.axes[i] || 0; for (let i = 0; i < 16; i++) v[i] = g.buttons[i]?.value || 0; }
}
const setOn = (on) => { if (pad.on === on) return; pad.on = on; document.documentElement.classList.toggle('pad', on); dispatchEvent(new Event('padmode')); };
export function initPad() { for (const k of ['keydown', 'pointerdown']) addEventListener(k, () => setOn(false), true); addEventListener('gamepadconnected', () => { if (window.deck) setOn(true); }); }

const tax = [0, 0, 0, 0], tv = new Float32Array(16);
// Reads once per frame. Of several pads, the one touched last wins.
export function poll() {
  let best = null; for (const g of navigator.getGamepads?.() || []) { if (!g?.connected || (g.mapping !== 'standard' && !raw(g))) continue; fill(g, tax, tv); const busy = tax.some((a) => Math.abs(a) > 0.35) || tv.some((x) => x > 0.4); if (busy) seen.set(g.index, performance.now()); if (!best || (seen.get(g.index) || 0) > (seen.get(best.index) || 0)) best = g; if (busy) setOn(true); }
  pad.g = best; if (best) fill(best, pad.axes, pad.v); else { pad.axes.fill(0); pad.v.fill(0); }
  for (let i = 0; i < 4; i++) { const a = pad.axes[i], k = (i < 2 ? 16 : 20) + (i % 2 ? 0 : 2); pad.v[k] = Math.max(0, -a); pad.v[k + 1] = Math.max(0, a); }
  for (let i = 0; i < 24; i++) { const d = pad.v[i] > (i > 15 ? (pad.down[i] ? 0.4 : 0.6) : pad.down[i] ? 0.25 : 0.4) ? 1 : 0; if (!d) muted[i] = 0; pad.hit[i] = d && !pad.down[i] && !muted[i] ? 1 : 0; pad.down[i] = d; }
}
export const isDown = (i) => !!pad.down[i] && !muted[i];
// Buttons held right now stop counting until they are let go, so closing a menu with A doesn't also jump.
export const mute = () => { muted.set(pad.down); pad.hit.fill(0); };
// Round dead zone, so slow diagonals stay smooth.
export function stickOf(i, dead = 0.14) { const x = pad.axes[i], y = pad.axes[i + 1], l = Math.hypot(x, y); if (l < dead) return [0, 0]; const k = Math.min(1, (l - dead) / (0.96 - dead)) / l; return [x * k, y * k]; }
// The same for whatever the player put the action on: 'LS', 'RS' or 'DP'.
export function stickFor(s, dead) { if (s !== 'DP') return stickOf(s === 'RS' ? 2 : 0, dead); const x = isDown(B.RIGHT) - isDown(B.LEFT), y = isDown(B.DOWN) - isDown(B.UP), k = x && y ? 0.707 : 1; return [x * k, y * k]; }
let quiet = 0;
export function rumble(strong, weak, ms) { if (!pad.on || !profile.set.buzz) return; const a = pad.g?.vibrationActuator, t = performance.now(), p = strong + weak; if (!a?.playEffect || (t < quiet && p < rumble.p)) return; quiet = t + ms; rumble.p = p; a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {}); }

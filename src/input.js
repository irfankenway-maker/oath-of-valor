// Keyboard and mouse, touch, and gamepad, merged into one set of commands.
import { profile } from './profile.js';
export const isTouch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
const down = new Set(), once = new Set(); let lx = 0, ly = 0, mouse = 0, wheel = 0;
export const stick = { x: 0, y: 0, on: false }, touch = { fire: false, ads: false, crouch: false, firing: 0 };
export const state = { active: false, typing: false, locked: false };
export const press = (k) => once.add(k); const SENS = 0.0021;

export function initInput(canvas, handlers) {
  addEventListener('keydown', (e) => { if (state.typing) return; if (!state.active) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; down.add(e.code); once.add(e.code); handlers.key?.(e); });
  addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => { down.clear(); mouse = 0; });
  document.addEventListener('mousemove', (e) => { if (!state.locked) return; lx += clampMove(e.movementX); ly += clampMove(e.movementY); });
  document.addEventListener('mousedown', (e) => { if (state.locked) { mouse |= 1 << e.button; if (e.button === 0) once.add('Mouse0'); } }); document.addEventListener('mouseup', (e) => { mouse &= ~(1 << e.button); }); document.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { if (state.locked) wheel = Math.sign(e.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { state.locked = document.pointerLockElement === canvas; mouse = 0; if (!state.locked) handlers.unlock?.(); });
  if (isTouch) initTouch();
}
const clampMove = (v) => Math.max(-250, Math.min(250, v));
export const lock = (canvas) => { if (!isTouch) { try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => canvas.requestPointerLock()?.catch?.(() => {})); } catch { /* needs a click */ } } };

function initTouch() {
  const pad = document.getElementById('touch'), base = document.getElementById('stick'), knob = base.firstElementChild, T = new Map();
  const start = (e) => {
    const b = e.target.closest('[data-act]'), act = b?.dataset.act; e.preventDefault(); const t = { id: e.pointerId, x: e.clientX, y: e.clientY, act, b }; T.set(e.pointerId, t); try { pad.setPointerCapture(e.pointerId); } catch { /* old browser */ }
    if (act) { b.classList.add('on'); if (navigator.vibrate && profile.set.buzz) navigator.vibrate(8); if (act === 'fire') { touch.firing++; touch.fire = true; once.add('Mouse0'); t.look = true; } else if (act === 'ads') { touch.ads = !touch.ads; b.classList.toggle('held', touch.ads); if (touch.ads) once.add('snap'); t.look = true; } else if (act === 'crouch') { once.add('crouch'); } else once.add(act); if (act === 'jump') t.look = true; return; }
    if (e.clientX < innerWidth * 0.42) { t.stick = true; const r = base.offsetWidth / 2; t.cx = Math.max(r + 8, Math.min(innerWidth * 0.36, e.clientX)); t.cy = Math.min(innerHeight - r - 8, Math.max(r, e.clientY)); base.style.transform = `translate(${t.cx - r}px, ${t.cy - r}px)`; base.classList.add('on'); stick.on = true; } else t.look = true;
  };
  const move = (e) => {
    const t = T.get(e.pointerId); if (!t) return; for (const q of e.getCoalescedEvents?.().length ? [e] : [e]) {
      if (t.stick) { const r = base.offsetWidth / 2 * 0.8; let dx = (q.clientX - t.cx) / r, dy = (q.clientY - t.cy) / r; const l = Math.hypot(dx, dy); stick.push = l; if (l > 1) { dx /= l; dy /= l; } stick.x = Math.abs(dx) < 0.08 ? 0 : dx; stick.y = Math.abs(dy) < 0.08 ? 0 : -dy; knob.style.transform = `translate(${dx * r}px, ${dy * r}px)`; base.classList.toggle('run', l > 1.15 && -dy > 0.7); stick.sprint = l > 1.15 && -dy > 0.7; } else if (t.look) { const dx = q.clientX - t.x, dy = q.clientY - t.y, k = 2.35 * (900 / Math.max(700, innerWidth)); const acc = 1 + Math.min(1.1, Math.hypot(dx, dy) / 26); lx += dx * k * acc; ly += dy * k * acc; } t.x = q.clientX; t.y = q.clientY;
    }
  };
  const end = (e) => { const t = T.get(e.pointerId); if (!t) return; T.delete(e.pointerId); if (t.b) t.b.classList.remove('on'); if (t.act === 'fire') { touch.firing = Math.max(0, touch.firing - 1); touch.fire = touch.firing > 0; } if (t.stick) { stick.x = stick.y = 0; stick.push = 0; stick.sprint = stick.on = false; knob.style.transform = ''; base.classList.remove('on', 'run'); base.style.transform = ''; } };
  pad.addEventListener('pointerdown', start); pad.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, end);
  document.addEventListener('touchmove', (e) => { if (state.active) e.preventDefault(); }, { passive: false }); touch.reset = () => { touch.fire = touch.ads = touch.crouch = false; touch.firing = 0; pad.querySelectorAll('.held').forEach((b) => b.classList.remove('held')); };
}

let padPrev = [];
// Fills the player's command. Returns look movement in radians.
export function read(cmd, ads, dt = 1 / 60) {
  const S = profile.set, k = (c) => down.has(c); let mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + stick.x, mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) + stick.y;
  const hit = (...n) => { let r = false; for (const a of n) if (once.has(a)) r = true; return r; }; let sp = k('ShiftLeft') || !!stick.sprint, fire = !!(mouse & 1) || touch.fire || hit('Mouse0') || !!cmd.tap, aim = !!(mouse & 4) || touch.ads, jump = k('Space') || hit('jump') || !!cmd.hop, rel = hit('KeyR', 'reload'), mel = hit('KeyV', 'KeyF', 'melee'), nade = hit('KeyG', 'nade'), swap = hit('KeyQ', 'swap') || wheel ? 1 : 0, w = hit('Digit1') ? 0 : hit('Digit2') ? 1 : -1, streak = hit('KeyX', 'Digit3', 'streak');
  if (hit('crouch')) touch.crouch = !touch.crouch; if (jump) touch.crouch = false; let cr = k('ControlLeft') || k('KeyC') || touch.crouch; let ax = 0, ay = 0;
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g?.connected && g.mapping === 'standard') : null;
  if (gp) { const d = (v) => (Math.abs(v) < 0.13 ? 0 : (v - Math.sign(v) * 0.13) / 0.87), b = (i) => gp.buttons[i]?.pressed, e = (i) => b(i) && !padPrev[i]; mx += d(gp.axes[0]); mz -= d(gp.axes[1]); ax = d(gp.axes[2]); ay = d(gp.axes[3]); ax *= Math.abs(ax); ay *= Math.abs(ay); aim ||= gp.buttons[6].value > 0.3; fire ||= gp.buttons[7].value > 0.3; jump ||= b(0); if (e(1)) touch.crouch = !touch.crouch; cr ||= touch.crouch; rel ||= e(2); if (e(3)) swap = 1; mel ||= e(11); nade ||= e(5); sp ||= b(10) || state.padRun; if (e(10)) state.padRun = true; if (Math.hypot(gp.axes[0], gp.axes[1]) < 0.5) state.padRun = false; streak ||= e(15); if (e(9)) document.dispatchEvent(new Event('padpause')); padPrev = gp.buttons.map((q) => q.pressed); }
  cmd.hop = hit('jump') || cmd.hop; cmd.tap = hit('Mouse0') || cmd.tap;
  Object.assign(cmd, { mx: Math.max(-1, Math.min(1, mx)), mz: Math.max(-1, Math.min(1, mz)), sprint: sp, fire, ads: aim, jump, crouch: cr, reload: rel || cmd.reload, melee: mel || cmd.melee, nade: nade || cmd.nade, swap: w >= 0 ? w : swap ? 9 : cmd.swap });
  const s = SENS * S.sens * (1 - ads * (1 - S.adsSens)), out = { yaw: -lx * s - ax * 3.4 * dt * S.sens, pitch: (-ly * s - ay * 2.4 * dt * S.sens) * (S.invert ? -1 : 1), streak, chat: hit('KeyT', 'Enter'), snap: hit('snap') || (aim && !read.aim), moving: Math.hypot(mx, mz) > 0.2, looking: Math.abs(lx) + Math.abs(ly) > 0.2 || !!(ax || ay), pad: !!gp || isTouch }; read.aim = aim; lx = ly = wheel = 0; once.clear(); return out;
}
export const held = (c) => down.has(c); export const clearInput = () => { down.clear(); once.clear(); lx = ly = mouse = 0; touch.reset?.(); };

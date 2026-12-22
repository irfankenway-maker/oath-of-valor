// Everything drawn over the match. Values are only written when they change.
import { I, badge } from './icons.js';
import { STREAKS, WEAPONS } from '../sim/weapons.js';
import { QUICK } from '../sim/personas.js';
import { isTouch } from '../input.js';
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id) => document.getElementById(id), last = new Map();
const set = (el, k, v) => { const q = el.id ? el.id + k : el; const m = typeof q === 'string' ? last : null; if (m) { if (m.get(q) === v) return false; m.set(q, v); } if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else if (k === 'show') el.hidden = !v; else if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; return true; };
export const re = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const TCH = [['fire', 'fire', 5, 15], ['ads', 'ads', 28, 11], ['jump', 'jump', 7, 38], ['crouch', 'sm', 24, 29], ['nade', 'sm', 22, 45], ['reload', 'sm', 45, 6], ['swap', 'sm', 59, 6], ['melee', 'sm', 40, 23]];
export const dead = { v: false };
let M, mapImg, K = 1, popN = 0, popT = 0, holdPop, mode;

export function build(cb) {
  $('hud').innerHTML = `<div id="hurt"></div><div id="scope" hidden><i></i></div><div id="marks"></div><div id="tags"></div><canvas id="map" width="220" height="220"></canvas><div id="top"><div class="side"><b id="s0">0</b><div class="meter"><i id="m0"></i></div></div><div id="clock">5:00</div><div class="side foes"><b id="s1">0</b><div class="meter"><i id="m1"></i></div></div><div id="modeName"></div></div><div id="flags"></div><div id="net"></div>
  <div id="feed"></div><div id="log" class="log"></div><div id="radio"></div><div id="cross"><i></i><i></i><i></i><i></i><i></i></div><div id="hitm"><i></i><i></i><i></i><i></i></div><div id="dirs"></div><div id="foe"></div><div id="medal"></div><div id="pop"></div><div id="capbar" hidden><span></span><div class="bar"><i></i></div></div><div id="banner"></div><div id="hp"><i></i></div><div id="ammo"><b></b> <span></span><p></p></div><div id="streaks"></div><div id="kc" hidden></div><div id="help"></div><div id="sb" hidden></div>
  <button class="hbtn" id="bBoard" aria-label="Scoreboard">${I.board}</button><button class="hbtn" id="bChat" aria-label="Chat">${I.chat}</button><button class="hbtn" id="bPause" aria-label="Pause">${I.pause}</button>
  <div id="quick" hidden></div><div id="say" hidden><form><input maxlength="80" placeholder="Say something to the lobby" aria-label="Chat message" autocomplete="off"><button class="txt">Send</button><button type="button" class="txt" id="sayX">Close</button></form><div class="q">${QUICK.map((q) => `<button type="button">${q}</button>`).join('')}</div></div>`;
  document.body.classList.toggle('touchy', isTouch); if (isTouch) $('top').onclick = () => cb.board();
  $('touch').innerHTML = `<div id="stick"><i></i></div>` + TCH.map(([a, c, r, b]) => `<button class="tb2 ${c}" data-act="${a}" aria-label="${{ fire: 'Fire', ads: 'Aim', jump: 'Jump', crouch: 'Crouch or slide', nade: 'Grenade', reload: 'Reload', swap: 'Swap weapon', melee: 'Knife' }[a]}" style="right:calc(var(--r) + ${r}vmin);bottom:calc(var(--b) + ${b}vmin)">${I[{ melee: 'knife' }[a] || a]}</button>`).join('');
  $('bPause').onclick = cb.pause; $('bChat').onclick = () => openSay(true); $('bBoard').onclick = () => cb.board();
  $('say').querySelector('form').onsubmit = (e) => { e.preventDefault(); const i = $('say').querySelector('input'), t = i.value.trim(); i.value = ''; openSay(false); if (t) cb.say(t); }; $('sayX').onclick = () => openSay(false); $('say').querySelector('.q').onclick = (e) => { if (e.target.tagName === 'BUTTON') { openSay(false); cb.say(e.target.textContent); } }; $('say').querySelector('input').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') openSay(false); };
  openSay.cb = cb.typing; quickPad.say = cb.say; $('streaks').onclick = (e) => { const b = e.target.closest('.stk.ok'); if (b) cb.streak(b.dataset.k); }; $('kc').onclick = (e) => { if (e.target.closest('button')) cb.skip(); };
}
export function openSay(on) { if ($('say').hidden === !on) return; $('say').hidden = !on; openSay.cb(on); const i = $('say').querySelector('input'); if (on && !isTouch) setTimeout(() => i.focus(), 20); else if (!on) i.blur(); }
// Quick chat on a controller: up or left opens four phrases, then a direction says one. True while it has the d-pad.
const SAY = { up: ['Nice shot', 'Need backup', 'My bad', 'gg'], left: ['Push B', 'Sit down', 'Who is camping?', 'lol'] }; let quickT = 0, quickS = null;
export function quickPad(H) {
  const i = [12, 15, 13, 14].findIndex((b) => H[b]), q = $('quick'); if (quickS) { if (i < 0 && performance.now() < quickT) return true; const t = i >= 0 && quickS[i]; quickS = null; q.hidden = true; if (t) quickPad.say(t); return true; }
  if (i !== 0 && i !== 3) return false; quickS = i ? SAY.left : SAY.up; quickT = performance.now() + 3500; q.innerHTML = quickS.map((t, j) => `<p><kbd>${'▴▸▾◂'[j]}</kbd>${t}</p>`).join(''); q.hidden = false; return true;
}
export const show = (on) => { $('hud').hidden = !on; $('touch').hidden = !(on && isTouch); };

export function reset(m, img) {
  M = m; mapImg = img; mode = m.mode; last.clear(); for (const k of ['feed', 'log', 'radio', 'medal', 'pop', 'banner', 'dirs', 'help', 'marks', 'tags']) $(k).innerHTML = ''; $('banner').className = ''; for (const c of $('hud').children) c.style.visibility = ''; $('touch').style.visibility = ''; $('kc').hidden = $('sb').hidden = $('scope').hidden = true; dead.v = false; popN = 0;
  $('modeName').textContent = `${m.cfg.name}, ${m.map.name}`; $('streaks').innerHTML = Object.keys(STREAKS).map((k, i) => `<div class="stk" data-k="${k}" style="--v:0">${I[k]}${isTouch ? '' : `<kbd>${i ? '' : 'X'}</kbd>`}${i ? '' : '<kbd class="pk">▸</kbd>'}</div>`).join('');
  $('flags').innerHTML = mode === 'dom' ? m.flags.map((f) => `<div class="flag"><span>${f.name}</span></div>`).join('') : ''; $('marks').innerHTML = mode === 'dom' ? m.flags.map((f) => `<div class="mark"><div class="flag"><span>${f.name}</span></div><small></small></div>`).join('') : ''; $('tags').innerHTML = m.ents.map((e) => (m.player !== e && m.friends(e, m.player) ? `<div class="tagn" hidden>${esc(e.name)}</div>` : '')).join('');
}
const kids = {}; const nm = (e) => `<span class="${e === M.player ? 'me' : M.friends(e, M.player) ? 'us' : 'them'}">${e.p.clan && e !== M.player ? `[${e.p.clan}] ` : ''}${esc(e.name)}</span>`;
const fade = (p, ms) => { setTimeout(() => p.classList.add('out'), ms); setTimeout(() => p.remove(), ms + 420); };
const add = (id, html, ms, max = 6, cls = '') => { const p = document.createElement('p'); p.innerHTML = html; p.className = cls; const el = $(id); el.append(p); while (el.children.length > max) el.firstChild.remove(); if (ms) fade(p, ms); return p; };
export function feed(ev) { const { a, v, w, head } = ev, how = WEAPONS[w]?.name || { frag: I.frag, strike: I.strike, gunship: I.gunship, knife: I.knife, fall: I.skull }[w] || I.skull; add('feed', `${a && a !== v ? nm(a) : ''}<i>${how}</i>${head ? I.head : ''}${nm(v)}`, 5200, 5, a === M.player || v === M.player ? 'mine' : ''); }
export const line = (e, text, team) => `<b class="${e === M?.player ? 'me' : M && M.friends(e, M.player) ? 'us' : 'them'}">${team ? '(Team) ' : ''}${esc(e.name)}:</b> ${esc(text)}`;
export function chat(e, text, team) { const p = add('log', line(e, text, team), 0, isTouch ? 3 : 7); setTimeout(() => p.classList.add('old'), isTouch ? 6000 : 9000); }
export function radio(e, text) { add('radio', `${I.voice}<span><b class="us">${esc(e.name)}</b> ${esc(text)}</span>`, 2400, 2); }
export function medal(text, icon = '') { const d = document.createElement('div'); d.innerHTML = `${icon}${esc(text)}`; const q = $('medal'); q.replaceChildren(d); }
// Digits that roll like a counter. Each one is a strip of 0 to 9 that slides.
const STRIP = `<u>${[...'0123456789'].join('<br>')}</u>`;
function roll(el, n) { const t = String(n); while (el.childElementCount < t.length) el.insertAdjacentHTML('afterbegin', `<i>${STRIP}</i>`); while (el.childElementCount > t.length) el.firstChild.remove(); void el.offsetWidth; [...t].forEach((c, i) => { const u = el.children[i].firstChild; u.style.transitionDelay = `${(t.length - 1 - i) * 45}ms`; u.style.transform = `translateY(${-c * 10}%)`; }); }
// The score slides the old number out as the new one comes in.
function tally(el, n) { const k = el.id + 'n', was = last.get(k); if (was === n) return false; last.set(k, n); if (was === undefined) { el.textContent = n; return false; } el.innerHTML = `<span class="new">${n}</span><span class="was">${was}</span>`; return true; }
export function xp(n, label, kill) {
  const el = $('pop'); if (el.classList.contains('out')) { el.innerHTML = ''; el.classList.remove('out'); } popN += n; popT = 2.2; let b = el.querySelector('.n'); if (!b) { el.innerHTML = '<div class="n"><s></s><b>+</b><span></span></div>'; b = el.firstChild; } roll(b.querySelector('span'), popN); re(b, kill ? 'big' : 'small');
  if (kill) { const f = document.createElement('em'); f.textContent = `+${n}`; b.append(f); f.onanimationend = () => f.remove(); }
  if (label) { const p = document.createElement('p'); p.innerHTML = kill ? `<span>${esc(label)}</span>` : `${esc(label)} <b>+${n}</b>`; p.className = kill ? 'down' : ''; el.append(p); while (el.children.length > 4) el.children[1].remove(); }
}
export function banner(h, p = '', stay = false, cls = '') { const b = $('banner'); b.className = stay ? 'stay' : ''; b.innerHTML = h === null ? '' : `<div class="${cls}"><h2>${h}</h2><p>${p}</p></div>`; }
export function count(n) { $('banner').className = 'stay'; $('banner').innerHTML = `<div class="num">${n}</div>`; }
export function hitmark(kind) { const h = $('hitm'); h.className = kind; re(h, 'go2'); }
export function hurtFrom(a, p) { const i = document.createElement('i'); i.dataset.x = a.x; i.dataset.z = a.z; const d = $('dirs'); if (d.children.length > 3) d.firstChild.remove(); d.append(i); i.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], 1100).onfinish = () => i.remove(); }
export function help(t, ms = 6000) { const h = $('help'); h.textContent = t; clearTimeout(help.t); help.t = setTimeout(() => { h.textContent = ''; }, ms); }
export function killcam(on, title, e, gun) { $('kc').hidden = !on; if (on) $('kc').innerHTML = `<h2>${title}</h2><div class="cardk">${badge(e.p.level)}<div><b class="${e === M.player ? 'me' : M.friends(e, M.player) ? 'us' : 'them'}">${e.p.clan ? `[${e.p.clan}] ` : ''}${esc(e.name)}</b><div>Level ${e.p.level}, ${gun}</div></div></div>${title === 'Final kill' ? '' : `<button class="txt">${isTouch ? 'Skip' : '<span class="kk">Space to skip</span><span class="pk"><kbd>A</kbd> Skip</span>'}</button>`}`; if (on) { $('dirs').innerHTML = ''; $('help').textContent = ''; } for (const k of ['cross', 'ammo', 'hp', 'streaks', 'foe', 'map', 'top', 'flags', 'log', 'feed', 'radio', 'net', 'bBoard', 'bChat', 'bPause', 'marks', 'tags', 'hurt', 'medal', 'capbar']) $(k).style.visibility = on ? 'hidden' : ''; $('touch').style.visibility = on ? 'hidden' : ''; }

export function table(m) {
  const row = (e) => `<tr class="p ${e === m.player ? 'mine' : ''} ${e.alive || m.state === 'over' ? '' : 'dead'}"><td>${badge(e.p.level)}${e.p.clan && e !== m.player ? `<small>[${e.p.clan}]</small> ` : ''}${esc(e.name)}</td><td>${e.score}</td><td>${e.kills}</td><td>${e.deaths}</td>${m.mode === 'dom' ? `<td>${e.caps}</td>` : `<td>${e.assists}</td>`}<td>${e.p.ping}</td></tr>`, h = `<tr><th></th><th>Score</th><th>Kills</th><th>Deaths</th><th>${m.mode === 'dom' ? 'Flags' : 'Assists'}</th><th>Ping</th></tr>`, r = m.ranking();
  if (m.mode !== 'ffa' && r.length > 12) { // twenty players: the teams side by side
    const small = (e) => `<tr class="p ${e === m.player ? 'mine' : ''} ${e.alive || m.state === 'over' ? '' : 'dead'}"><td>${badge(e.p.level)}${esc(e.name)}</td><td>${e.score}</td><td>${e.kills}</td><td>${e.deaths}</td>${m.mode === 'dom' ? `<td>${e.caps}</td>` : ''}</tr>`, us = m.player.team;
    return `<div class="two">${[us, 1 - us].map((t) => `<table><tr class="h"><td class="${t === us ? 'us' : 'them'}">${t === us ? 'Kestrel' : 'Jackal'} ${m.score[t]}</td><th>Score</th><th>Kills</th><th>Deaths</th>${m.mode === 'dom' ? '<th>Flags</th>' : ''}</tr>${r.filter((e) => e.team === t).map(small).join('')}</table>`).join('')}</div>`;
  }
  if (m.mode === 'ffa') return `<table>${h}${r.map(row).join('')}</table>`; const mine = m.player.team; return `<table>${h}${[mine, 1 - mine].map((t) => `<tr class="h"><td class="${t === mine ? 'us' : 'them'}">${t === mine ? 'Kestrel' : 'Jackal'}</td><td colspan="5">${m.score[t]}</td></tr>${r.filter((e) => e.team === t).map(row).join('')}`).join('')}</table>`;
}
export function board(on) { const s = $('sb'); if (on === undefined) on = s.hidden; s.hidden = !on; if (on) s.innerHTML = table(M); }

let boardT = 0; const P = { x: 0, y: 0, z: 0 };
// Called every frame with the camera so markers stick to the world.
export function update(m, dt, cam, S) {
  const p = m.player, W = innerWidth, H = innerHeight, w = p.w[p.cur], live = p.alive && !dead.v; const c = Math.ceil(m.clock); set($('clock'), 'text', `${(c / 60) | 0}:${String(c % 60).padStart(2, '0')}`); $('clock').classList.toggle('low', c <= 30 && m.state === 'live');
  let a, b; if (m.mode === 'ffa') { const r = m.ranking(); a = p.kills; b = (r[0] === p ? r[1] : r[0]).kills; } else { a = m.score[p.team]; b = m.score[1 - p.team]; } if (tally($('s0'), a)) re($('s0'), 'bump'); if (tally($('s1'), b)) re($('s1'), 'bump'); set($('m0'), 'transform', `scaleX(${a / m.cfg.limit})`); set($('m1'), 'transform', `scaleX(${b / m.cfg.limit})`);
  set($('net'), 'text', `${Math.round(p.p.ping + Math.sin(m.time * 0.7) * 3)} ms`);
  const am = $('ammo').children; if (last.get('am') !== w.ammo + '/' + w.left + w.id + p.nades) { last.set('am', w.ammo + '/' + w.left + w.id + p.nades); am[0].textContent = w.ammo; am[0].className = w.ammo <= w.mag * 0.25 ? 'low' : ''; am[1].textContent = w.left; am[2].textContent = `${w.name}${p.nades || isTouch ? '' : ', no grenade'}`; if (isTouch) $('touch').querySelector('[data-act=nade]').classList.toggle('out', !p.nades); } if (last.get('gun') !== w.id) { last.set('gun', w.id); re($('ammo'), 'fresh'); }
  const hp = $('hp'); set(hp, 'opacity', p.hp >= 100 || !live ? 0 : 1); if (last.get('hpv') !== (p.hp | 0)) { last.set('hpv', p.hp | 0); hp.firstChild.style.transform = `scaleX(${Math.max(0, p.hp) / 100})`; } set($('hurt'), 'opacity', live ? Math.max(0, (1 - p.hp / 88)).toFixed(2) : m.state === 'over' ? 0 : 0.6);
  // crosshair
  const opt = p.ads > 0.7, sp = ((w.hip * (1 + p.crouch * -0.25 + Math.min(1, p.speed / 6) * 0.35 + (p.grounded ? 0 : 0.8)) + p.bloom) * (1 - p.ads)) * H / S.fov * 0.62 + 3, X = $('cross'); set(X, 'opacity', opt || !live || p.sprinting ? 0 : 0.95); K += (sp - K) * Math.min(1, dt * 18); const i = X.children; i[0].style.transform = `translateY(${-K - 9}px)`; i[1].style.transform = `translateY(${K}px)`; i[2].style.transform = `translateX(${-K - 9}px)`; i[3].style.transform = `translateX(${K}px)`; X.classList.toggle('foe', !!S.over); set($('foe'), 'text', S.over && live ? S.over.name : '');
  set($('scope'), 'show', live && S.scope && p.ads > 0.86);
  if (popT > 0 && (popT -= dt) <= 0) { $('pop').classList.add('out'); clearTimeout(holdPop); holdPop = setTimeout(() => { if (popT <= 0) $('pop').innerHTML = ''; }, 400); popN = 0; }
  for (const d of $('dirs').children) { const ang = Math.atan2(-(d.dataset.x - p.x), -(d.dataset.z - p.z)) - p.yaw; d.style.transform = `rotate(${-ang}rad)`; }
  // streaks
  const ks = Object.keys(STREAKS), nx = ks.find((k) => !p.streaks.includes(k) && p.earned < STREAKS[k].need); ks.forEach((k, j) => { const el = $('streaks').children[j], ok = p.streaks.includes(k), v = ok ? 1 : Math.min(1, p.earned / STREAKS[k].need), q = `${ok}${v}${k === nx}`; if (last.get('st' + k) !== q) { last.set('st' + k, q); el.hidden = !ok && k !== nx; el.classList.toggle('ok', ok); el.style.setProperty('--v', v); } });
  // world markers
  const proj = (x, y, z) => { P.x = x; P.y = y; P.z = z; S.v.set(x, y, z).project(cam); return S.v; };
  if (m.mode === 'dom') m.flags.forEach((f, j) => { const cl = `flag ${f.owner < 0 ? '' : f.owner === p.team ? 'a' : 'b'} ${f.fight ? 'fight' : ''}`, els = [$('flags').children[j], $('marks').children[j].firstChild]; for (const e of els) { if (e.className !== cl) e.className = cl; e.style.setProperty('--v', f.cap.toFixed(2)); e.style.setProperty('--k', f.capTeam === p.team ? '#62c4f5' : '#ff6a3d'); } const v = proj(f.x, f.y + 4.2, f.z), mk = $('marks').children[j]; let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; } x = Math.max(-0.88, Math.min(0.88, x)); y = Math.max(-0.5, Math.min(0.6, y)); mk.style.transform = `translate(${((x + 1) / 2 * W - 12) | 0}px, ${((1 - y) / 2 * H - 12) | 0}px)`; mk.style.opacity = Math.hypot(x, y) < 0.15 ? 0.35 : 0.9; mk.lastChild.textContent = `${Math.round(Math.hypot(f.x - p.x, f.z - p.z))} m`; });
  let ti = 0; for (const e of m.ents) { if (e === p || !m.friends(e, p)) continue; const el = $('tags').children[ti++]; if (!el) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); let on = e.alive && d < 32 && !dead.v; if (on) { const v = proj(e.x, e.y + e.h + 0.28, e.z); on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !(Math.hypot(v.x, v.y) < 0.12 && p.ads > 0.5); if (on) el.style.transform = `translate(${((v.x + 1) / 2 * W) | 0}px, ${((1 - v.y) / 2 * H) | 0}px) translate(-50%, -100%)`; if (on && ((S.f + e.id) % 8 === 0)) el.dataset.o = m.world.clear(p.x, p.y + p.eye, p.z, e.x, e.y + 1.6, e.z) ? 1 : 0.4; el.style.opacity = el.dataset.o || 1; } if (el.hidden === on) el.hidden = !on; }
  const f = m.mode === 'dom' && live ? m.flags.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.2 && Math.abs(q.y - p.y) < 2) : null, cb = $('capbar'), cap = f && f.owner !== p.team; if (cb.hidden === !!cap) cb.hidden = !cap; if (cap) { cb.firstChild.textContent = f.fight ? 'Contested. Clear them out' : `Capturing ${f.name}`; cb.lastChild.firstChild.style.transform = `scaleX(${f.capTeam === p.team ? f.cap : 0})`; }
  if (!$('sb').hidden && (boardT -= dt) <= 0) { boardT = 0.5; $('sb').innerHTML = table(m); }
  if (S.f % 2 === 0) drawMap(m, p);
}
function drawMap(m, p) {
  const c = $('map'), x = c.getContext('2d'), R = 110, z = 4.3, k = z / 8, uav = m.uavFor(p); if (last.get('uav') !== uav) { last.set('uav', uav); c.classList.toggle('uav', uav); } x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 220, 220); x.save(); x.beginPath(); x.arc(R, R, R - 2, 0, 7); x.clip(); x.translate(R, R); x.rotate(p.yaw); x.scale(k, k); x.drawImage(mapImg, -(p.x + m.world.hw) * 8, -(p.z + m.world.hd) * 8); x.restore();
  const s = Math.sin(p.yaw), q = Math.cos(p.yaw), pt = (wx, wz, edge) => { const dx = (wx - p.x) * z, dz = (wz - p.z) * z; let a = dx * q - dz * s, b = dx * s + dz * q; const l = Math.hypot(a, b); if (l > R - 9) { if (!edge) return null; a *= (R - 9) / l; b *= (R - 9) / l; } return [R + a, R + b]; };
  if (uav) { const t = m.time * 1.6 % 3 / 3; x.strokeStyle = `rgba(255,181,71,${0.6 * (1 - t)})`; x.lineWidth = 4; x.beginPath(); x.arc(R, R, R * t, 0, 7); x.stroke(); }
  if (m.mode === 'dom') for (const f of m.flags) { const u = pt(f.x, f.z, true); x.fillStyle = f.owner < 0 ? '#fff1dc' : f.owner === p.team ? '#62c4f5' : '#ff6a3d'; x.font = '800 26px "Saira Extra Condensed"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f.name, u[0], u[1]); }
  for (const e of m.ents) {
    if (e === p || !e.alive) continue; if (m.friends(e, p)) { const u = pt(e.x, e.z); if (!u) continue; x.save(); x.translate(...u); x.rotate(p.yaw - e.yaw); x.fillStyle = '#62c4f5'; x.beginPath(); x.moveTo(0, -8); x.lineTo(5.5, 6); x.lineTo(-5.5, 6); x.fill(); x.restore(); } else { const age = m.time - (e.pingAt ?? -9), see = uav && e.perk !== 'ghost'; if (!see && age > 1.6) continue; const u = see ? pt(e.x, e.z) : pt(e.pingX, e.pingZ, true); if (!u) continue; x.globalAlpha = see ? 1 : 1 - age / 1.6; x.fillStyle = '#ff5a2e'; x.beginPath(); x.arc(...u, 6.5, 0, 7); x.fill(); x.globalAlpha = 1; }
  }
  x.fillStyle = '#ffb547'; x.beginPath(); x.moveTo(R, R - 10); x.lineTo(R + 7, R + 8); x.lineTo(R, R + 4); x.lineTo(R - 7, R + 8); x.fill();
}

// Everything drawn over the match. Values are only written when they change.
import { I, badge } from './icons.js';
import { CLASSES, DROP, killName } from '../sim/weapons.js';
import { GUNS } from '../sim/vehicles.js';
import { QUICK } from '../sim/personas.js';
import { isTouch } from '../input.js';
import { label, stickName } from '../binds.js';
import { profile } from '../profile.js';
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id) => document.getElementById(id), last = new Map();
const set = (el, k, v) => { const q = el.id ? el.id + k : el; const m = typeof q === 'string' ? last : null; if (m) { if (m.get(q) === v) return false; m.set(q, v); } if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else if (k === 'show') el.hidden = !v; else if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; return true; };
export const re = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const TCH = [['fire', 'fire', 5, 15], ['ads', 'ads', 28, 11], ['jump', 'jump', 7, 38], ['crouch', 'sm', 24, 29], ['nade', 'sm', 22, 45], ['reload', 'sm', 45, 6], ['swap', 'sm', 59, 6], ['melee', 'sm', 40, 23], ['gad', 'sm', 38, 38]];
export const dead = { v: false };
// The controller button for an action, on foot unless told otherwise. relabel() redraws the prompts already on screen.
export const btn = (a, set = 'foot') => label(profile.set.pad[set][a]), kb = (a) => `<kbd class="pk" data-k="${a}">${btn(a)}</kbd>`;
export const relabel = () => { for (const e of $('hud').querySelectorAll('kbd[data-k]')) e.textContent = btn(e.dataset.k); };
let M, mapImg, K = 1, popN = 0, popT = 0, holdPop, mode;

export function build(cb) {
  $('hud').innerHTML = `<div id="hurt"></div><div id="scope" hidden><i></i></div><div id="marks"></div><div id="tags"></div><canvas id="map" width="220" height="220"></canvas><div id="top"><div class="side"><b id="s0">0</b><div class="meter"><i id="m0"></i></div></div><div id="clock">5:00</div><div class="side foes"><b id="s1">0</b><div class="meter"><i id="m1"></i></div></div><div id="modeName"></div></div><div id="flags"></div><div id="net"></div>
  <div id="news" hidden role="status"></div><div id="feed"></div><div id="log" class="log"></div><div id="radio"></div><div id="cross"><i></i><i></i><i></i><i></i><i></i></div><div id="hitm"><i></i><i></i><i></i><i></i></div><div id="dirs"></div><div id="foe"></div><div id="medal"></div><div id="pop"></div><div id="capbar" hidden><span></span><div class="bar"><i></i></div></div><div id="banner"></div><div id="hp"><i></i></div><div id="ammo"><b></b> <span></span><p></p></div><div id="veh" hidden><div class="vt"><i class="vi"></i><b></b><small></small></div><div class="vh"><i></i></div><div class="vs"></div><div class="vg"><span></span><i><u></u></i></div></div><div id="gunpt" hidden></div><div id="gadget"></div><div id="use" hidden></div><div id="vtags"></div><div id="kc" hidden></div><div id="help"></div><div id="sb" hidden></div>
  <button class="hbtn" id="bBoard" aria-label="Scoreboard">${I.board}</button><button class="hbtn" id="bChat" aria-label="Chat">${I.chat}</button><button class="hbtn" id="bPause" aria-label="Pause">${I.pause}</button>
  <div id="quick" hidden></div><div id="say" hidden><form><input maxlength="80" placeholder="Say something to the lobby" aria-label="Chat message" autocomplete="off"><button class="txt">Send</button><button type="button" class="txt" id="sayX">Close</button></form><div class="q">${QUICK.map((q) => `<button type="button">${q}</button>`).join('')}</div></div>`;
  document.body.classList.toggle('touchy', isTouch); if (isTouch) $('top').onclick = () => cb.board();
  $('touch').innerHTML = `<div id="stick"><i></i></div>` + TCH.map(([a, c, r, b]) => `<button class="tb2 ${c}" data-act="${a}" aria-label="${{ fire: 'Fire', ads: 'Aim', jump: 'Jump', crouch: 'Crouch or slide', nade: 'Grenade', reload: 'Reload', swap: 'Swap weapon', melee: 'Knife', gad: 'Gadget' }[a]}" style="right:calc(var(--r) + ${r}vmin);bottom:calc(var(--b) + ${b}vmin)">${I[{ melee: 'knife', gad: 'crate' }[a] || a]}</button>`).join('') + `<button class="tb2 use" data-act="use" hidden><i></i><span></span></button>`;
  $('bPause').onclick = cb.pause; $('bChat').onclick = () => openSay(true); $('bBoard').onclick = () => cb.board();
  $('say').querySelector('form').onsubmit = (e) => { e.preventDefault(); const i = $('say').querySelector('input'), t = i.value.trim(); i.value = ''; openSay(false); if (t) cb.say(t); }; $('sayX').onclick = () => openSay(false); $('say').querySelector('.q').onclick = (e) => { if (e.target.tagName === 'BUTTON') { openSay(false); cb.say(e.target.textContent); } }; $('say').querySelector('input').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') openSay(false); };
  openSay.cb = cb.typing; quickPad.say = cb.say; $('kc').onclick = (e) => { if (e.target.closest('button')) cb.skip(); };
}
export function openSay(on) { if ($('say').hidden === !on) return; $('say').hidden = !on; openSay.cb(on); const i = $('say').querySelector('input'); if (on && !isTouch) setTimeout(() => i.focus(), 20); else if (!on) i.blur(); }
// Quick chat on a controller: two actions open four phrases each, then the d-pad says one. True while it has the d-pad.
const SAY = { up: ['Nice shot', 'Need backup', 'My bad', 'gg'], left: ['Push B', 'Sit down', 'Who is camping?', 'lol'] }; let quickT = 0, quickS = null;
export function quickPad(L, H) {
  const i = [12, 15, 13, 14].findIndex((b) => H[b]), q = $('quick'); if (quickS) { if (i < 0 && performance.now() < quickT) return true; const t = i >= 0 && quickS[i]; quickS = null; q.hidden = true; if (t) quickPad.say(t); return true; }
  if (!H[L.chat] && !H[L.chat2]) return false; quickS = H[L.chat] ? SAY.up : SAY.left; quickT = performance.now() + 3500; q.innerHTML = quickS.map((t, j) => `<p><kbd>${'▴▸▾◂'[j]}</kbd>${t}</p>`).join(''); q.hidden = false; return true;
}
// A newer version is waiting: said in full for a while, then only a small reminder.
let newsT = 0; export function news(v) { const e = $('news'); e.hidden = !v?.ready; clearTimeout(newsT); if (e.hidden) return; news.v = v; e.className = 'full'; e.textContent = `Version ${v.version} is ready. Update from the menu`; newsT = setTimeout(() => { e.className = ''; e.textContent = 'Update ready'; }, 12000); }
export const show = (on) => { $('hud').hidden = !on; $('touch').hidden = !(on && isTouch); };

export function reset(m, img) {
  M = m; mapImg = img; mode = m.mode; last.clear(); for (const k of ['feed', 'log', 'radio', 'medal', 'pop', 'banner', 'dirs', 'help', 'marks', 'tags']) $(k).innerHTML = ''; $('banner').className = ''; for (const c of $('hud').children) c.style.visibility = ''; $('touch').style.visibility = ''; $('kc').hidden = $('sb').hidden = $('scope').hidden = true; dead.v = false; popN = 0; news(news.v);
  $('modeName').textContent = `${m.cfg.name}, ${m.map.name}`; $('gadget').innerHTML = `<i></i>${isTouch ? '' : `<kbd class="kk">X</kbd>${kb('gad')}`}`; useK = ''; seatK = '';
  $('flags').innerHTML = mode === 'dom' ? m.flags.map((f) => `<div class="flag"><span>${f.name}</span></div>`).join('') : ''; $('marks').innerHTML = mode === 'dom' ? m.flags.map((f) => `<div class="mark"><div class="flag"><span>${f.name}</span></div><small></small></div>`).join('') : ''; $('tags').innerHTML = m.ents.map((e) => (m.friends(e, m.player) ? `<div class="tagn ${e.squad === m.player.squad ? 'squad' : ''}" hidden><span>${esc(e.name)}</span><em>${I.support}</em></div>` : '<div class="tagn foem" hidden><u></u></div>')).join(''); $('vtags').innerHTML = m.vehicles.map((v) => `<div class="vtag" hidden>${I[v.type]}<b>${v.D.name}</b><p><s></s><i></i></p></div>`).join(''); vsee.length = 0;
}
const kids = {}; const nm = (e) => `<span class="${e === M.player ? 'me' : M.friends(e, M.player) ? 'us' : 'them'}">${e.p.clan && e !== M.player ? `[${e.p.clan}] ` : ''}${esc(e.name)}</span>`;
const fade = (p, ms) => { setTimeout(() => p.classList.add('out'), ms); setTimeout(() => p.remove(), ms + 420); };
const add = (id, html, ms, max = 6, cls = '') => { const p = document.createElement('p'); p.innerHTML = html; p.className = cls; const el = $(id); el.append(p); while (el.children.length > max) el.firstChild.remove(); if (ms) fade(p, ms); return p; };
export function feed(ev) { const { a, v, w, head } = ev, how = killName(w); add('feed', `${a && a !== v ? nm(a) : ''}<i>${how}</i>${head ? I.head : ''}${nm(v)}`, 5200, 5, a === M.player || v === M.player ? 'mine' : ''); }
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
export function killcam(on, title, e, gun) { $('kc').hidden = !on; if (on) $('kc').innerHTML = `<h2>${title}</h2><div class="cardk">${badge(e.p.level)}<div><b class="${e === M.player ? 'me' : M.friends(e, M.player) ? 'us' : 'them'}">${e.p.clan ? `[${e.p.clan}] ` : ''}${esc(e.name)}</b><div>Level ${e.p.level}, ${gun}</div></div></div>${title === 'Final kill' ? '' : `<button class="txt">${isTouch ? 'Skip' : `<span class="kk">Space to skip</span><span class="pk"><kbd data-k="jump">${btn('jump')}</kbd> Skip</span>`}</button>`}`; if (on) { $('dirs').innerHTML = ''; $('help').textContent = ''; } for (const k of ['news', 'cross', 'ammo', 'hp', 'gadget', 'use', 'veh', 'vtags', 'gunpt', 'foe', 'map', 'top', 'flags', 'log', 'feed', 'radio', 'net', 'bBoard', 'bChat', 'bPause', 'marks', 'tags', 'hurt', 'medal', 'capbar']) $(k).style.visibility = on ? 'hidden' : ''; $('touch').style.visibility = on ? 'hidden' : ''; }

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
  S.cam = cam; const p = m.player, W = innerWidth, H = innerHeight, w = p.w[p.cur], live = p.alive && !dead.v; const c = Math.ceil(m.clock); set($('clock'), 'text', `${(c / 60) | 0}:${String(c % 60).padStart(2, '0')}`); $('clock').classList.toggle('low', c <= 30 && m.state === 'live');
  let a, b; if (m.mode === 'ffa') { const r = m.ranking(); a = p.kills; b = (r[0] === p ? r[1] : r[0]).kills; } else { a = m.score[p.team]; b = m.score[1 - p.team]; } if (tally($('s0'), a)) re($('s0'), 'bump'); if (tally($('s1'), b)) re($('s1'), 'bump'); set($('m0'), 'transform', `scaleX(${a / m.cfg.limit})`); set($('m1'), 'transform', `scaleX(${b / m.cfg.limit})`);
  set($('net'), 'text', `${Math.round(p.p.ping + Math.sin(m.time * 0.7) * 3)} ms`);
  const am = $('ammo').children; $('ammo').classList.toggle('no', !!p.veh && !p.veh.D.seats[p.seat].own); if (last.get('am') !== w.ammo + '/' + w.left + w.id + p.nades) { last.set('am', w.ammo + '/' + w.left + w.id + p.nades); am[0].textContent = w.ammo; am[0].className = w.ammo <= w.mag * 0.25 ? 'low' : ''; am[1].textContent = w.left === Infinity ? '∞' : w.left; am[2].textContent = `${w.name}${p.nades || isTouch ? '' : ', no grenade'}`; if (isTouch) $('touch').querySelector('[data-act=nade]').classList.toggle('out', !p.nades); } if (last.get('gun') !== w.id) { last.set('gun', w.id); re($('ammo'), 'fresh'); }
  const hp = $('hp'); set(hp, 'opacity', p.hp >= 100 || !live ? 0 : 1); if (last.get('hpv') !== (p.hp | 0)) { last.set('hpv', p.hp | 0); hp.firstChild.style.transform = `scaleX(${Math.max(0, p.hp) / 100})`; } set($('hurt'), 'opacity', live ? Math.max(0, (1 - p.hp / 88)).toFixed(2) : m.state === 'over' ? 0 : 0.6);
  // crosshair
  const vs = p.veh?.D.seats[p.seat], ride = !!vs && !vs.own, opt = !ride && p.ads > 0.7, sp = ride ? 9 : ((w.hip * (1 + p.crouch * -0.25 + Math.min(1, p.speed / 6) * 0.35 + (p.grounded ? 0 : 0.8)) + p.bloom) * (1 - p.ads)) * H / S.fov * 0.62 + 3, X = $('cross'); set(X, 'opacity', opt || !live || p.sprinting || (ride && !vs.gun) ? 0 : 0.95); K += (sp - K) * Math.min(1, dt * 18); const i = X.children; i[0].style.transform = `translateY(${-K - 9}px)`; i[1].style.transform = `translateY(${K}px)`; i[2].style.transform = `translateX(${-K - 9}px)`; i[3].style.transform = `translateX(${K}px)`; X.classList.toggle('foe', !!S.over); set($('foe'), 'text', S.over && live ? S.over.name : '');
  set($('scope'), 'show', live && S.scope && p.ads > 0.86);
  if (popT > 0 && (popT -= dt) <= 0) { $('pop').classList.add('out'); clearTimeout(holdPop); holdPop = setTimeout(() => { if (popT <= 0) $('pop').innerHTML = ''; }, 400); popN = 0; }
  for (const d of $('dirs').children) { const ang = Math.atan2(-(d.dataset.x - p.x), -(d.dataset.z - p.z)) - p.yaw; d.style.transform = `rotate(${-ang}rad)`; }
  gadget(m, p, live); vehicle(m, p, live, S);
  // world markers
  const proj = (x, y, z) => { P.x = x; P.y = y; P.z = z; S.v.set(x, y, z).project(cam); return S.v; };
  if (m.mode === 'dom') m.flags.forEach((f, j) => { const cl = `flag ${f.owner < 0 ? '' : f.owner === p.team ? 'a' : 'b'} ${f.fight ? 'fight' : ''}`, els = [$('flags').children[j], $('marks').children[j].firstChild]; for (const e of els) { if (e.className !== cl) e.className = cl; e.style.setProperty('--v', f.cap.toFixed(2)); e.style.setProperty('--k', f.capTeam === p.team ? '#62c4f5' : '#ff6a3d'); } const v = proj(f.x, f.y + 4.2, f.z), mk = $('marks').children[j]; let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; } x = Math.max(-0.88, Math.min(0.88, x)); y = Math.max(-0.5, Math.min(0.6, y)); mk.style.transform = `translate(${((x + 1) / 2 * W - 12) | 0}px, ${((1 - y) / 2 * H - 12) | 0}px)`; mk.style.opacity = Math.hypot(x, y) < 0.15 ? 0.35 : 0.9; mk.lastChild.textContent = `${Math.round(Math.hypot(f.x - p.x, f.z - p.z))} m`; });
  for (const e of m.ents) { if (e === p) continue; const el = $('tags').children[e.id]; if (!el) continue; const d = Math.hypot(e.x - p.x, e.z - p.z), us = m.friends(e, p), hurt = us && !e.alive && m.canRevive(e) && m.mode !== 'ffa' && d < (p.cls === 'support' ? 60 : 30), sq = us && e.squad === p.squad; let on = !dead.v && (us ? hurt || (e.alive && d < (sq ? 70 : 32) && !(e.veh && e.veh === p.veh)) : e.alive && m.marked(e, p)); if (us && el.classList.contains('hurt') !== hurt) el.classList.toggle('hurt', hurt); if (on) { const v = proj(e.x, e.y + (hurt ? 0.7 : (e.veh ? e.eye + 0.3 : e.h) + 0.28), e.z); on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !(Math.hypot(v.x, v.y) < 0.12 && p.ads > 0.5); if (on) el.style.transform = `translate(${((v.x + 1) / 2 * W) | 0}px, ${((1 - v.y) / 2 * H) | 0}px) translate(-50%, -100%)`; if (on && ((S.f + e.id) % 8 === 0)) el.dataset.o = m.world.clear(p.x, p.y + p.eye, p.z, e.x, e.y + 1.6, e.z) ? 1 : 0.4; el.style.opacity = el.dataset.o || 1; } if (el.hidden === on) el.hidden = !on; }
  const f = m.mode === 'dom' && live ? m.flags.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < m.wide && Math.abs(q.y - p.y) < 2) : null, cb = $('capbar'), cap = f && f.owner !== p.team; if (cb.hidden === !!cap) cb.hidden = !cap; if (cap) { cb.firstChild.textContent = f.fight ? 'Contested. Clear them out' : `Capturing ${f.name}`; cb.lastChild.firstChild.style.transform = `scaleX(${f.capTeam === p.team ? f.cap : 0})`; }
  if (!$('sb').hidden && (boardT -= dt) <= 0) { boardT = 0.5; $('sb').innerHTML = table(m); }
  if (S.f % 2 === 0) drawMap(m, p);
}
// The gadget: how long until it is ready, or how many rounds are left.
function gadget(m, p, live) {
  const k = CLASSES[p.cls].gadget, w = p.w[2], n = w ? w.ammo + w.left : 0, v = w ? (n ? 1 : 0) : 1 - p.gadT / DROP[k].wait, ok = w ? n > 0 : p.gadT <= 0, on = p.cur === 2, q = `${k}${v.toFixed(2)}${n}${on}`; if (last.get('gad') === q) return; last.set('gad', q);
  const el = isTouch ? $('touch').querySelector('[data-act=gad]') : $('gadget'); if (last.get('gadI') !== k) { last.set('gadI', k); if (isTouch) el.innerHTML = `${I[k]}<b></b>`; else el.firstChild.innerHTML = `${I[k]}<b></b>`; } el.style.setProperty('--v', v); el.classList.toggle('ok', ok); el.classList.toggle('out', !ok); el.classList.toggle('held', on); el.querySelector('b').textContent = w ? n : '';
}
// What the Use button does now, and the panel for the vehicle someone is in.
let useK = '', seatK = '';
const vsee = []; // when each vehicle was last in plain sight
function vehicle(m, p, live, S) {
  const u = live && m.state === 'live' ? m.usable(p) : null, v = p.veh, d = p.doing, key = u ? `${u.k}${u.v?.id ?? ''}${u.o?.id ?? ''}${!!u.mend}` : ''; const tb = isTouch && $('touch').querySelector('.use'), box = $('use');
  if (key !== useK) { useK = key; const seat = u?.k === 'enter' && u.v.D.seats[m.seatFor(u.v, p)], text = !u ? '' : u.k === 'exit' ? 'Get out' : u.k === 'revive' ? `Hold to revive ${u.o.name}` : u.k === 'repair' ? `Hold to repair` : u.mend ? `${seat.name}, or hold to repair` : `${u.v.D.name}: ${seat.name.toLowerCase()} seat`, ic = !u ? '' : I[{ exit: 'exit', revive: 'support', repair: 'engineer' }[u.k] || u.v.type]; if (isTouch) { tb.hidden = !u; tb.firstChild.innerHTML = ic; tb.querySelector('span').textContent = text; tb.classList.toggle('exit', u?.k === 'exit'); } else { box.hidden = !u || u.k === 'exit'; box.innerHTML = `<kbd class="kk">E</kbd>${kb('use')}${ic}<span>${esc(text)}</span>`; } }
  const pr = d ? d.p : 0; (isTouch ? tb : box).style.setProperty('--v', pr.toFixed(2));
  const T = $('touch').classList, seat = v && v.D.seats[p.seat], sk = live && v ? `${v.id}|${p.seat}|${v.seats.map((e) => (e ? e.id : '-')).join()}` : ''; if (sk !== seatK) {
    const was = seatK.split('|')[0], fresh = sk && was !== String(v.id); seatK = sk; $('veh').hidden = !sk; T.toggle('riding', !!sk); T.toggle('nogun', !!sk && !seat.gun && !seat.own); T.toggle('own', !!sk && !!seat.own); T.toggle('driver', !!sk && p.seat === 0); if (isTouch) { $('touch').querySelector('[data-act=swap]').innerHTML = sk ? I.seat : I.swap; $('touch').querySelector('[data-act=jump]').innerHTML = sk ? I.brake : I.jump; }
    if (sk) { const el = $('veh'); el.querySelector('.vi').innerHTML = I[v.type]; el.querySelector('b').textContent = v.D.name; el.querySelector('small').textContent = seat.name; el.querySelector('.vs').innerHTML = v.D.seats.map((s, i) => `<span class="${i === p.seat ? 'me' : v.seats[i] ? 'us' : ''}">${v.seats[i] ? esc(i === p.seat ? 'You' : v.seats[i].name) : s.name}</span>`).join(''); el.querySelector('.vg').hidden = !seat.gun; el.querySelector('.vg span').textContent = seat.gun ? GUNS[seat.gun].name : ''; if (fresh || p.seat) help(p.seat === 0 ? `${isTouch ? 'The stick drives.' : pad() ? `${stickName(profile.set.pad.car.move)} drives, ${btn('jump', 'car')} brakes.` : 'WASD drives, Space brakes.'} ${isTouch ? 'Tap the seat button' : pad() ? btn('swap', 'car') : 'Q'} to change seat${isTouch ? '.' : pad() ? `, ${btn('use', 'car')} to get out.` : ', E to get out.'}` : '', 5000); }
  }
  if (sk) { const el = $('veh'), h = v.hp / v.D.hp; if (last.get('vhp') !== (h * 100 | 0)) { last.set('vhp', h * 100 | 0); el.querySelector('.vh i').style.transform = `scaleX(${h})`; el.classList.toggle('low', h < 0.3); } if (seat.gun) { const W = GUNS[seat.gun], jam = v.jam === seat.gun, q = W.heat ? Math.min(1, v.heat[seat.gun]) : 1 - Math.max(0, v.cd[seat.gun]) * W.rpm / 60; el.querySelector('.vg u').style.transform = `scaleX(${q})`; const c = `vg ${jam ? 'jam' : W.heat ? 'heat' : q < 1 ? 'load' : ''}`, g = el.querySelector('.vg'); if (g.className !== c) { g.className = c; g.firstChild.textContent = jam ? 'Too hot' : c === 'vg load' ? 'Loading' : W.name; } } }
  const gp = $('gunpt'), G = S.gun; if (gp.hidden === !!G) gp.hidden = !G; if (G) { S.v.set(G.x, G.y, G.z).project(S.cam); gp.style.transform = `translate(${((S.v.x + 1) / 2 * innerWidth) | 0}px, ${((1 - S.v.y) / 2 * innerHeight) | 0}px)`; gp.style.opacity = S.v.z < 1 ? 1 : 0; }
  // Vehicles: an enemy one shows its health while it is in sight, spotted, or just hit by the player. Ones to get into show only their picture and bar.
  m.vehicles.forEach((q, i) => {
    const el = $('vtags').children[i], dd = Math.hypot(q.x - p.x, q.z - p.z), crew = q.seats.some(Boolean), mine = q.by === p && m.time - q.hitAt < 3 && q.team !== p.team, foe = (crew || mine) && (m.mode === 'ffa' ? q !== v : q.team !== p.team);
    if (foe && live && q.alive && (S.f + i) % 6 === 0 && m.world.clear(p.x, p.y + p.eye, p.z, q.x, q.y + q.D.h + 0.3, q.z)) vsee[i] = m.time; const see = m.time - (vsee[i] ?? -9) < 0.7;
    let on = live && q.alive && q !== v && (foe ? see || mine || q.markT > m.time || q.seats.some((e) => e && m.marked(e, p)) : !v && dd < 55 && m.seatFor(q, p) >= 0);
    if (on) {
      S.v.set(q.x, q.y + q.D.h + 1.1, q.z).project(S.cam); on = S.v.z < 1 && Math.abs(S.v.x) < 1 && S.v.y > -1 && S.v.y < (foe && dd < 25 ? 3 : 1);
      if (on) { const h = q.hp / q.D.hp, c = `vtag ${foe ? 'foe' : crew ? 'us' : ''} ${foe && h < 0.3 ? 'low' : ''}`; el.style.transform = `translate(${((S.v.x + 1) / 2 * innerWidth) | 0}px, ${((1 - Math.min(S.v.y, foe ? 0.45 : 1)) / 2 * innerHeight) | 0}px) translate(-50%, -100%)`; el.style.setProperty('--h', h); if (el.className !== c) el.className = c; }
    }
    if (el.hidden === on) el.hidden = !on;
  });
}
const pad = () => document.documentElement.classList.contains('pad');
function drawMap(m, p) {
  const c = $('map'), x = c.getContext('2d'), R = 110, z = p.veh ? 2 : m.map.size === 's' ? 3 : 2.5, k = z / 8; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 220, 220); x.save(); x.beginPath(); x.arc(R, R, R - 2, 0, 7); x.clip(); x.translate(R, R); x.rotate(p.yaw); x.scale(k, k); x.drawImage(mapImg, -(p.x + m.world.hw) * 8, -(p.z + m.world.hd) * 8); x.restore();
  const s = Math.sin(p.yaw), q = Math.cos(p.yaw), pt = (wx, wz, edge) => { const dx = (wx - p.x) * z, dz = (wz - p.z) * z; let a = dx * q - dz * s, b = dx * s + dz * q; const l = Math.hypot(a, b); if (l > R - 9) { if (!edge) return null; a *= (R - 9) / l; b *= (R - 9) / l; } return [R + a, R + b]; };
  for (const d of m.devices) if (d.kind === 'sensor' && m.friends(d.by, p)) { const u = pt(d.x, d.z), t = 1 - Math.max(0, d.pulse) / 1.6; if (!u) continue; x.strokeStyle = `rgba(98,196,245,${0.8 * (1 - t)})`; x.lineWidth = 3; x.beginPath(); x.arc(...u, 18 * z * t, 0, 7); x.stroke(); }
  if (m.mode === 'dom') for (const f of m.flags) { const u = pt(f.x, f.z, true); x.fillStyle = f.owner < 0 ? '#fff1dc' : f.owner === p.team ? '#62c4f5' : '#ff6a3d'; x.font = '800 26px "Saira Extra Condensed"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f.name, u[0], u[1]); }
  for (const v of m.vehicles) { if (!v.alive) continue; const crew = v.seats.some(Boolean), us = m.mode === 'ffa' ? v === p.veh : v.team === p.team, see = !crew || us || v.markT > m.time || m.time - Math.max(v.shotAt, v.mgAt) < 1.6 || v.seats.some((e) => e && m.marked(e, p)); if (!see) continue; const u = pt(v.x, v.z); if (!u) continue; const w = v.D.hw * z + 2.5, l = v.D.hl * z + 2.5; x.save(); x.translate(...u); x.rotate(p.yaw - v.yaw); x.fillStyle = !crew ? '#fff1dc' : us ? '#62c4f5' : '#ff5a2e'; x.strokeStyle = 'rgba(23,26,56,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -l - 3); x.lineTo(w, -l + 5); x.lineTo(w, l); x.lineTo(-w, l); x.lineTo(-w, -l + 5); x.closePath(); x.fill(); x.stroke(); x.restore(); }
  for (const e of m.ents) {
    if (e === p || !e.alive || e.veh) continue; if (m.friends(e, p)) { const u = pt(e.x, e.z); if (!u) continue; x.save(); x.translate(...u); x.rotate(p.yaw - e.yaw); x.fillStyle = e.squad === p.squad ? '#7fe08a' : '#62c4f5'; x.beginPath(); x.moveTo(0, -8); x.lineTo(5.5, 6); x.lineTo(-5.5, 6); x.fill(); x.restore(); } else { const age = m.time - (e.pingAt ?? -9), see = m.marked(e, p); if (!see && age > 1.6) continue; const u = see ? pt(e.x, e.z) : pt(e.pingX, e.pingZ, true); if (!u) continue; x.globalAlpha = see ? 1 : 1 - age / 1.6; x.fillStyle = '#ff5a2e'; x.beginPath(); x.arc(...u, 6.5, 0, 7); x.fill(); x.globalAlpha = 1; }
  }
  x.fillStyle = '#ffb547'; x.beginPath(); x.moveTo(R, R - 10); x.lineTo(R + 7, R + 8); x.lineTo(R, R + 4); x.lineTo(R - 7, R + 8); x.fill();
}

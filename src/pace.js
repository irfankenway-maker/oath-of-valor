// Frame pacing. The browser offers a frame at every screen refresh. This decides which ones to draw, how far the game moves in each, and how sharp the picture can be.
export const LIMITS = [0, 30, 45, 60, 90, 120];
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// How many refreshes each drawn frame stays up. Always a whole number, because 60 on a 90 Hz screen would hold frames for 11, 22, 11, 22 ms, which looks like stutter.
// Never faster than the limit, unless that would mean fewer than 30 frames a second.
export const hold = (limit, screen) => { let k = limit ? Math.max(1, Math.ceil(1000 / limit / screen - 0.1)) : 1; while (k > 1 && k * screen > 36) k--; return k; };
export class Pacer {
  constructor() { this.raw = []; this.took = []; this.seen = []; this.prev = this.last = this.debt = this.n = 0; this.every = 1; this.limit = -1; this.screen = 1000 / 60; this.rough = false; this.panel = this.slot = this.ask = 0; this.told = false; this.dry = this.hole = this.owe = this.came = this.soon = this.hit = this.next = 0; this.vain = 1; this.lags = []; this.skips = 2; }
  // The Deck's frame limit slows its screen down without telling the browser, which most likely goes on ticking at the old rate: 90 ticks for a 60 Hz screen. The Deck build passes the true rate in here.
  set hz(v) { const p = v > 0 ? 1000 / v : 0; this.told = !!p; this.ask = 0; if (Math.abs(p - this.panel) < 0.01) return; this.panel = p; this.fresh(); }
  fresh() { this.slot = this.took.length = this.debt = this.hole = this.owe = 0; this.every = hold(this.limit, this.screen); }
  // The browser's ticks don't match the screen, so counting ticks would be wrong.
  get apart() { return this.panel > 0 && Math.abs(this.panel / this.screen - 1) > 0.06; }
  // How long a picture stays up then: whole refreshes of the real screen. More than one only works well if the ticks can hit it, otherwise a limit close below the screen's rate gives way to it, because that stays even.
  up(limit) { const k = hold(limit, this.panel), n = k * this.panel / this.screen; return k > 1 && Math.abs(n - Math.round(n)) > 0.04 * n && 1000 / this.panel < limit * 1.6 ? this.panel : k * this.panel; }
  // Without the true rate, draw at every tick for a moment. If the ticks then come slower, something outside is holding pictures back, and that is the screen's real pace. Pictures that take 12 to 15 ms can look the same on a 90 Hz screen, but missing a real 60 costs more than a wrong one. Only for the Deck, and only while a match is being drawn.
  probe() { if (this.told || this.ask) return; this.panel = 0; this.fresh(); this.ask = 45; }
  probed(work) {
    if (--this.ask) return; const a = this.raw.slice(-32), top = this.screen * 3.5, b = a.filter((x) => x < top), m = mean(b.length ? b : a), near = [30, 40, 50, 60].map((x) => 1000 / x).find((x) => Math.abs(m / x - 1) < 0.04); if (near && m > this.screen * 1.15 && work < (this.limit === 45 ? this.screen : m * 0.94)) this.panel = near; this.fresh();
  }
  // now: the time the browser gives the refresh, always one of its own beats. lag: how much later it really came, which is when there was room for another picture. held: the part of that when the game wasn't still busy with the last frame. work: how long the game itself is busy with a frame. Returns 0 to skip the refresh, or the milliseconds the game should move on.
  step(now, limit, work = 0, lag = 0, held = lag) {
    const r = now - this.prev; if (this.prev && r <= 0) return 0; this.prev = now;
    const g = now + (lag > 0 && lag < 250 ? lag : 0) - this.came; this.came += g; if (held >= 0 && held < 250) this.lags.push(held); if (this.lags.length > 40) this.lags.shift();
    if (Math.max(r, g) > this.screen * 3) { const again = now - this.hit < 500; this.hit = now; if (again || now > this.next) { this.skips = 2; this.vain = 1; this.next = now + 8000; this.soon = now + 5000; this.dry = Math.min(this.dry, now + 500); } } // a single small one counts once in eight seconds, or it would cost more pictures than it saves
    if (r > 250) { this.raw.length = this.took.length = this.debt = 0; this.last = now; return 100; }
    this.raw.push(r); if (this.raw.length > 48) this.raw.shift(); if (limit !== this.limit) { this.limit = limit; this.fresh(); }
    if (!this.ask && (this.moved() || ++this.n % 12 === 0 && this.raw.length >= 12)) this.look();
    // This also holds when the game is slow for a moment. Drawing sooner to catch up is what makes a limit stutter.
    const d = now - this.last; if (this.ask) { this.last = now; const e = this.even(d, work); this.probed(work); return e; }
    if (this.apart) return this.beats(now, work); if (d < (this.every - 0.5) * this.screen) return 0; this.last = now; return this.even(d, work);
  }
  // Draws on the tick nearest to each beat. The screen shows the pictures evenly, so the game moves by whole beats too, whatever the ticks did. Beats are a hair longer than the screen's own, so pictures don't pile up waiting for it.
  beats(now, work) {
    const b = this.up(this.limit) * (now < this.soon ? 1.004 : 1.001), d = now - this.last, slow = Math.max(this.screen, b) * 1.15; if (b < this.screen * 1.03 || mean(this.raw.slice(-24)) > slow && mean(this.raw.slice(-12)) > slow * 0.94) { if (b > this.panel * 1.5 && now - this.slot < b - this.screen / 2) return 0; this.slot = this.last = now; return this.even(d, work); } // ticks slower than the beat: something else sets the pace, so draw them all. Once the last twelve are quick again it is over
    const late = now - this.slot; if (!this.slot || late > 250) { this.slot = this.last = now; return b; } const n = Math.floor((late + this.screen / 2) / b); if (n < 1 || this.hole && n < 2 || this.drain(now, b)) return 0;
    this.slot += n * b; this.last = now; this.rough = false; let e = n * b; if (this.hole) { e -= b; this.owe += b * 0.96; } this.hole = 0; const back = Math.min(this.owe, b * 0.12); this.owe -= back; e += back; this.took.push(e); if (this.took.length > 30) this.took.shift(); return e;
  }
  // After a busy moment finished pictures wait in a row in front of the screen, and everything is shown late from then on. While the row is full the browser has to wait for the screen, so its refreshes come later than the time they carry. Leaving out two pictures, a quarter of a second apart, empties most of it, and slightly longer beats for five seconds do the rest. The game makes up the time over the next eight pictures, so nothing jumps, and a hair less than all of it, so it stays in time with the match's own steps.
  // If the row is full again without a busy moment, the pictures most likely take that long, so the next goes come later and later. Pictures that stay up for two refreshes empty it by themselves. True when a picture is to be left out.
  drain(now, b) {
    if (this.hole || now - this.slot > b * 1.5 || now < this.dry || b > this.panel * 1.5) return false;
    if (this.skips !== 1) { const a = this.lags, low = Math.min(...a); if (a.slice(-6).filter((x) => x > low + this.screen * 0.3).length < 2) return false; this.skips = 2; }
    this.hole = 1; if (--this.skips) this.dry = now + 250; else { this.dry = now + 2000 * this.vain; this.vain = Math.min(64, this.vain * 4); } return true;
  }
  // The screen itself changed, as when the Deck's menu sets another refresh rate: eight equal refreshes that aren't a multiple of the old one. Slow frames always are a multiple.
  moved() { const a = this.raw.slice(-8), m = mean(a), k = m / this.screen; if (a.length < 8 || Math.abs(k - Math.max(1, Math.round(k))) < 0.2 || a.some((x) => Math.abs(x - m) > m * 0.25)) return false; this.raw = a; this.seen.length = this.took.length = this.debt = 0; return true; }
  look() {
    const s = [...this.raw].sort((a, b) => a - b), low = s[Math.floor(s.length * 0.15)], one = mean(s.filter((x) => x > low * 0.8 && x < low * 1.25)), fits = s.filter((x) => Math.abs(x / one - Math.max(1, Math.round(x / one))) < 0.25).length;
    if (fits >= s.length * 0.8) { let ms = 0, n = 0; for (const x of s) if (x < one * 6) { ms += x; n += Math.max(1, Math.round(x / one)); } this.seen.push(ms / n); if (this.seen.length > 300) this.seen.shift(); } // counting refreshes over the whole stretch evens out jitter
    if (this.seen.length) this.screen = Math.min(...this.seen); this.every = hold(this.limit, this.screen);
  }
  // The Deck's limiter shows frames evenly but lets the browser start them unevenly. Moving the game by the uneven times would shake the picture, so a rough rhythm is replaced by its average, unless the game's own work is what makes it rough.
  // Time owed is paid back a little per frame, so the game clock stays right.
  even(d, work) {
    const t = this.took; t.push(d); if (t.length > 30) t.shift(); const m = mid(t), avg = mean(t), odd = t.filter((x) => Math.abs(x - m) > m * 0.25).length / t.length; if (t.length >= 12) this.rough = odd > (this.rough ? 0.08 : 0.2) && work < avg * 0.75;
    if (Math.abs(this.debt) > 60) this.debt = 0; const k = Math.round(d / this.screen), whole = k * this.screen, base = this.rough ? avg : k && Math.abs(d - whole) < this.screen * 0.3 ? whole : d, out = Math.max(1, base + this.debt * 0.08); this.debt += d - out; return out;
  }
  // How long a frame is meant to stay up. Sharpness is never given up for more than 60 a second. A screen that seems slower than 60 may just be a slow device that never managed more, so Tuner gets to try.
  get goal() { return this.apart ? Math.max(1000 / 60, this.up(this.limit)) : Math.max(1000 / 60, this.screen > 17.5 ? (this.limit ? 1000 / this.limit : 0) : this.every * this.screen); }
  // What a limit gives on this screen, for Settings.
  shown(limit) { const s = this.panel || this.screen; return { hz: Math.round(1000 / s), rate: Math.round(1000 / (this.apart ? this.up(limit) : s * hold(limit, s))) }; }
  // Pictures really drawn a second lately. Called with every one that was.
  drew(now) { const a = this.at ||= []; if (a.length && now - a.at(-1) > 400) a.length = 0; a.push(now); if (a.length > 90) a.shift(); }
  get real() { const a = this.at || []; return a.length > 20 ? Math.round(1000 * (a.length - 1) / (a.at(-1) - a[0])) : 0; }
}
export const pacer = new Pacer();

// Picks the picture's sharpness (0.55 to 1) for the Auto setting from the share of late frames. A held-down frame rate is not a slow device, so it asks how long the graphics chip was busy where the browser can tell, and takes back any drop that didn't help.
export class Tuner {
  constructor() { this.reset(); }
  reset() { this.scale = 1; this.cap = this.capN = this.gpu = 0; this.trial = null; this.wait = 900; this.capFor = 2700; this.calm = 0; this.rose = false; this.rest(); }
  rest() { this.t = []; this.g = []; this.trial = null; }
  busy(ms) { this.g.push(ms); if (this.g.length > 45) this.g.shift(); }
  // ms: how long the last frame was up. goal: how long it was meant to be. Returns true when the scale changed.
  step(ms, goal) {
    if (ms > 100) return false; this.t.push(ms); if (this.t.length < 90) return false;
    const aim = Math.max(goal, this.cap), late = this.t.filter((x) => x > aim * 1.4).length / 90, avg = mean(this.t), g = this.gpu = this.g.length >= 8 ? mid(this.g) : 0, old = this.scale, was = this.trial; this.t = []; this.g = []; this.load = g / aim;
    if (this.cap && ((this.capN += 90) > this.capFor || avg < this.cap * 0.85)) { this.cap = 0; this.capFor *= 2; }
    if (was) { this.trial = null; if (late > was.late * 0.6 && avg > was.avg * 0.95) { this.cap = avg; this.capN = 0; this.scale = was.scale; return true; } }
    if (late > 0.04 && (!this.cap || avg > this.cap * 1.12) && (!g || g > aim * 0.8)) {
      if (this.scale > 0.55) { this.trial = { late, avg, scale: this.scale }; this.scale = Math.max(0.55, this.scale * (g ? Math.min(0.93, Math.max(0.7, Math.sqrt(aim * 0.8 / g))) : 0.87)); }
      if (this.rose) { this.wait = Math.min(28800, this.wait * 2); this.rose = false; } this.calm = 0;
    } else if (this.scale < 1) {
      // Sharper again when the chip clearly has room. When it can't tell, a rare try, and rarer after each one that failed.
      const next = Math.min(1, this.scale * 1.1), then = g * (next / this.scale) ** 2; this.calm += 90; if (this.calm >= 1800) this.rose = false;
      if (late <= 0.04 && (g ? then < aim * 0.8 && this.calm >= 360 : this.calm >= this.wait)) { this.scale = next; this.calm = 0; this.rose = true; }
    }
    return this.scale !== old;
  }
}

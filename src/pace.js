// Frame pacing. The browser offers a frame at every screen refresh. This decides which ones to draw, how far the game moves in each, and how sharp the picture can be.
export const LIMITS = [0, 30, 45, 60, 90, 120];
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// How many refreshes each drawn frame stays up. Always a whole number, because 60 on a 90 Hz screen would hold frames for 11, 22, 11, 22 ms, which looks like stutter.
// Never faster than the limit, unless that would mean fewer than 30 frames a second.
export const hold = (limit, screen) => { let k = limit ? Math.max(1, Math.ceil(1000 / limit / screen - 0.1)) : 1; while (k > 1 && k * screen > 36) k--; return k; };
export class Pacer {
  constructor() { this.raw = []; this.took = []; this.seen = []; this.prev = this.last = this.debt = this.n = 0; this.every = 1; this.limit = -1; this.screen = 1000 / 60; this.rough = false; }
  // now: the time the browser gives the refresh. work: how long the game itself is busy with a frame. Returns 0 to skip the refresh, or the milliseconds the game should move on.
  step(now, limit, work = 0) {
    const r = now - this.prev; if (this.prev && r <= 0) return 0; this.prev = now;
    if (r > 250) { this.raw.length = this.took.length = this.debt = 0; this.last = now; return 100; }
    this.raw.push(r); if (this.raw.length > 48) this.raw.shift(); if (limit !== this.limit) { this.limit = limit; this.took.length = this.debt = 0; this.every = hold(limit, this.screen); }
    if (this.moved() || ++this.n % 12 === 0 && this.raw.length >= 12) this.look();
    // This also holds when the game is slow for a moment. Drawing sooner to catch up is what makes a limit stutter.
    const d = now - this.last; if (d < (this.every - 0.5) * this.screen) return 0; this.last = now; return this.even(d, work);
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
  get goal() { return Math.max(1000 / 60, this.screen > 17.5 ? (this.limit ? 1000 / this.limit : 0) : this.every * this.screen); }
  // What a limit gives on this screen, for Settings.
  shown(limit) { return { hz: Math.round(1000 / this.screen), rate: Math.round(1000 / this.screen / hold(limit, this.screen)) }; }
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

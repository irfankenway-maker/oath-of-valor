// Asks the Deck how fast its screen really runs. The Deck's frame limit slows the screen itself down (60 on the OLED makes it a 60 Hz screen),
// but the game's own X display goes on saying 90. Gamescope writes the true rate on the root window of Steam's display, so this reads it there,
// over the socket, with just the four X11 messages it takes. Anywhere else, or if anything fails, it stays silent.
const net = require('node:net'), PROP = 'GAMESCOPE_DISPLAY_REFRESH_RATE_FEEDBACK', pad = (n) => (n + 3) & ~3;
const words = (op, data, extra = Buffer.alloc(0)) => { const b = Buffer.alloc(4 + data.length * 4 + pad(extra.length)); b[0] = op; b.writeUInt16LE(b.length / 4, 2); data.forEach((x, i) => b.writeUInt32LE(x, 4 + i * 4)); extra.copy(b, 4 + data.length * 4); return b; };

// Calls tell(hz) once the rate is known and again whenever it changes. Calls gone(reached) once at the end. Returns a function that stops it.
function follow(address, tell, gone, every) {
  const s = net.connect(address); let buf = Buffer.alloc(0), wait = null, timer = 0, over = false, reached = false, last = 0;
  const end = () => { if (over) return; over = true; clearTimeout(timer); s.destroy(); gone(reached); }, ask = (msg, then) => { wait = then; s.write(msg); };
  const read = (root, atom) => ask(words(20, [root, atom, 6, 0, 1]), (r) => { // GetProperty, as a whole number
    const hz = r[1] === 32 && r.length >= 36 && r.readUInt32LE(16) === 1 ? r.readUInt32LE(32) : 0; if (!(hz >= 20 && hz <= 500)) return end();
    reached = true; if (hz !== last) tell(last = hz); s.setTimeout(0); timer = setTimeout(() => { s.setTimeout(3000); read(root, atom); }, every); timer.unref?.();
  });
  s.setTimeout(3000, end); s.on('error', end); s.on('close', end); s.unref?.();
  s.on('connect', () => { const hi = Buffer.alloc(12); hi[0] = 0x6c; hi[2] = 11; ask(hi, (r) => { // little-endian, X11
    const root = r.readUInt32LE(40 + pad(r.readUInt16LE(24)) + r[29] * 8), name = Buffer.from(PROP), q = words(16, [0], name); q[1] = 1; q.writeUInt16LE(name.length, 4); // InternAtom, only if it exists
    ask(q, (a) => { const atom = a.readUInt32LE(8); if (atom) read(root, atom); else end(); });
  }); });
  let hello = true; s.on('data', (d) => {
    buf = Buffer.concat([buf, d]); try {
      for (;;) {
        if (buf.length < 8) return; let n; if (hello) { if (buf[0] !== 1) return end(); n = 8 + buf.readUInt16LE(6) * 4; } else { if (buf.length < 32) return; if (buf[0] === 0) return end(); n = 32 + (buf[0] === 1 ? buf.readUInt32LE(4) * 4 : 0); }
        if (n > 1 << 20) return end(); if (buf.length < n) return; const r = Buffer.from(buf.subarray(0, n)); buf = buf.subarray(n); if (hello || r[0] === 1) { hello = false; const f = wait; wait = null; f?.(r); } // anything else is an event nobody asked for
      }
    } catch { end(); }
  });
  return end;
}
// Steam's display is :0 on a Deck. The other name for the same socket still works from inside a container that hides /tmp.
exports.watchScreen = (tell, { addresses = ['/tmp/.X11-unix/X0', '\0/tmp/.X11-unix/X0'], every = 1000, again = 20000 } = {}) => {
  let stop = () => {}, i = 0, t = 0, off = false; const next = () => { stop = follow(addresses[i], tell, (reached) => { if (off) return; if (!reached) i = (i + 1) % addresses.length; t = setTimeout(next, reached ? 1000 : i ? 50 : again); t.unref?.(); }, every); }; next();
  return () => { off = true; clearTimeout(t); stop(); };
};

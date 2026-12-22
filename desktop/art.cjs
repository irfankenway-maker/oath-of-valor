// Gives this game its own pictures in the Steam library. Steam keeps them as plain files named after the shortcut's number,
// so on opening, the game finds the shortcut that starts it and puts its pictures there. The shortcut list is only ever read.
// Each picture is set once: one you chose yourself afterwards stays, and one that was there before is kept in the game's own data folder.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { createHash } = require('node:crypto');
const SLOTS = { 'capsule.png': 'p', 'wide-capsule.png': '', 'hero.png': '_hero', 'logo.png': '_logo' }, KINDS = ['png', 'jpg', 'jpeg', 'webp', 'ico'];
const squash = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''), sha = (b) => createHash('sha256').update(b).digest('hex'), real = (f) => { try { return fs.realpathSync(f); } catch { return f; } };
// Steam's binary list: 0 starts a map, 1 is text, 2 a number, 8 ends a map.
function parse(b) {
  let i = 0; const text = () => { const j = b.indexOf(0, i); if (j < 0) throw new Error('cut short'); const s = b.toString('utf8', i, j); i = j + 1; return s; };
  const map = () => { const o = {}; for (;;) { const k = b[i++]; if (k === 8) return o; if (k !== 0 && k !== 1 && k !== 2) throw new Error('unknown entry'); const n = text().toLowerCase(); if (k === 0) o[n] = map(); else if (k === 1) o[n] = text(); else { o[n] = b.readUInt32LE(i); i += 4; } } };
  return map();
}
const program = (exe) => { const s = String(exe ?? '').trim(); return s[0] === '"' ? s.slice(1).split('"')[0] : s; };
// The shortcut that starts this very file; failing that, one with the game's name.
function mine(all, file, word) {
  const list = Object.values(all).filter((g) => g && g.appid), exact = list.filter((g) => real(program(g.exe)) === real(file));
  return exact.length ? exact : list.filter((g) => squash(g.appname).includes(word) || squash(path.basename(program(g.exe))).includes(word));
}
exports.dress = async ({ pictures, word, data, file = process.env.APPIMAGE, home = os.homedir() }) => {
  if (!file) return 0; let set = 0;
  try {
    const lists = new Set();
    for (const r of ['.local/share/Steam', '.steam/steam', '.steam/root', '.var/app/com.valvesoftware.Steam/.local/share/Steam']) {
      const users = path.join(home, r, 'userdata'); let ids = []; try { ids = fs.readdirSync(users); } catch {}
      for (const id of ids) { const f = path.join(users, id, 'config', 'shortcuts.vdf'); if (fs.existsSync(f)) lists.add(real(f)); }
    }
    const notes = path.join(data, 'steam-art.json'); let seen = {}; try { seen = JSON.parse(fs.readFileSync(notes, 'utf8')) || {}; } catch {}
    const pics = Object.entries(SLOTS).map(([n, end]) => { const b = fs.readFileSync(path.join(pictures, n)); return { b, end, sum: sha(b) }; });
    for (const f of lists) try {
      const grid = path.join(path.dirname(f), 'grid');
      for (const g of mine(parse(fs.readFileSync(f)).shortcuts || {}, file, word)) for (const { b, end, sum } of pics) {
        const stem = `${g.appid}${end}`, to = path.join(grid, `${stem}.png`), key = path.join(grid, stem), was = seen[key]; if (was === sum) continue;
        const there = KINDS.map((k) => path.join(grid, `${stem}.${k}`)).filter((p) => fs.existsSync(p)), same = (p, s) => sha(fs.readFileSync(p)) === s;
        if (was && !(there.length === 1 && there[0] === to && same(to, was))) { seen[key] = sum; continue; }   // changed or removed by hand since
        if (!(there.length === 1 && there[0] === to && same(to, sum))) {
          fs.mkdirSync(grid, { recursive: true }); const part = `${to}.part`; fs.writeFileSync(part, b);
          if (!was) for (const p of there) { const old = path.join(data, 'replaced-art'); fs.mkdirSync(old, { recursive: true }); fs.copyFileSync(p, path.join(old, path.basename(p))); }
          fs.renameSync(part, to); for (const p of there) if (p !== to) fs.rmSync(p, { force: true }); set++;
        }
        seen[key] = sum;
      }
    } catch (e) { console.log('library pictures:', e.message); }
    fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(notes, JSON.stringify(seen));
  } catch (e) { console.log('library pictures:', e.message); }
  return set;
};

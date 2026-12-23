// Keeps the installed file current. Looks at the latest GitHub release, downloads a newer file beside this one,
// checks it, and renames it over this one. Linux lets that happen while the game runs, so the Steam shortcut
// keeps working and the next start is the new version. Any failure just leaves the game as it was.
const { app, net } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const FEED = process.env.OATH_FEED || 'https://api.github.com/repos/irfankenway-maker/oath-of-valor/releases/latest', NAME = 'Oath-of-Valor-SteamDeck.AppImage', EVERY = 30 * 60e3;
const nums = (v) => v.replace(/^v/, '').split('.').map(Number), newer = (a, b) => { const x = nums(a), y = nums(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const hashOf = (f) => new Promise((ok, no) => { const h = createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no); });

exports.watch = (tell) => {
  const file = process.env.APPIMAGE; if (!file) return; let have = app.getVersion(), busy = false; const dir = path.dirname(file), mark = `.${path.basename(file)}.`;
  const sweep = (keep) => { for (const f of fs.readdirSync(dir)) if (f.startsWith(mark) && f.endsWith('.part') && f !== keep) fs.rmSync(path.join(dir, f), { force: true }); };
  async function check() {
    if (busy) return; busy = true;
    try {
      const r = await net.fetch(FEED, { headers: { accept: 'application/vnd.github+json' }, cache: 'no-store' }); if (!r.ok) return; const rel = await r.json(), a = rel.assets?.find((x) => x.name === NAME && x.state === 'uploaded'), sum = /^sha256:([0-9a-f]{64})$/.exec(a?.digest || '')?.[1];
      if (!sum || !/^v?\d+\.\d+\.\d+$/.test(rel.tag_name) || !newer(rel.tag_name, have)) { sweep(); return; }
      // A download that was cut off carries on from where it stopped.
      const part = path.join(dir, `${mark}${sum.slice(0, 12)}.part`), version = rel.tag_name.replace(/^v/, ''); sweep(path.basename(part)); let got = fs.existsSync(part) ? fs.statSync(part).size : 0;
      if (got < a.size) {
        const d = await net.fetch(a.browser_download_url, { headers: got ? { range: `bytes=${got}-` } : {} }); if (!d.ok) return; if (d.status !== 206) got = 0; const out = await fs.promises.open(part, got ? 'a' : 'w'); let shown = -1;
        try { for await (const c of d.body) { await out.write(c); got += c.length; const p = Math.floor(got / a.size * 100); if (p !== shown) { shown = p; tell({ version, percent: Math.min(99, p) }); } } await out.sync(); } finally { await out.close(); }
      }
      if (await hashOf(part) !== sum) { fs.rmSync(part, { force: true }); tell(null); return; }
      fs.chmodSync(part, 0o755); fs.renameSync(part, file); have = version; tell({ version, ready: true });
    } catch (e) { console.log('update:', e.message); tell(have === app.getVersion() ? null : { version: have, ready: true }); } finally { busy = false; }
  }
  setTimeout(check, 4000); setInterval(check, EVERY);
};
exports.restart = () => { app.relaunch({ execPath: process.env.APPIMAGE, args: process.argv.slice(1) }); app.quit(); };

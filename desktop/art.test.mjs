// node <this file>: checks art.cjs against a pretend Steam folder.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const { dress } = createRequire(import.meta.url)('./art.cjs'), Z = Buffer.from([0]), s = (k, v) => Buffer.concat([Buffer.from([1]), Buffer.from(k), Z, Buffer.from(v), Z]), n = (k, v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return Buffer.concat([Buffer.from([2]), Buffer.from(k), Z, b]); }, m = (k, ...x) => Buffer.concat([Z, Buffer.from(k), Z, ...x, Buffer.from([8])]);
const setup = () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'steam-')), cfg = path.join(home, '.local/share/Steam/userdata/42/config'), pictures = path.join(home, 'art'), file = path.join(home, 'My Game.AppImage'), data = path.join(home, 'data');
  fs.mkdirSync(cfg, { recursive: true }); fs.mkdirSync(pictures); fs.mkdirSync(path.join(home, '.steam')); fs.symlinkSync('../.local/share/Steam', path.join(home, '.steam/steam')); fs.writeFileSync(file, '');
  for (const f of ['capsule', 'wide-capsule', 'hero', 'logo']) fs.writeFileSync(path.join(pictures, f + '.png'), f + 1);
  const list = Buffer.concat([m('shortcuts', m('0', n('appid', 4000000001), s('AppName', 'Renamed'), s('Exe', `"${file}"`), m('tags')), m('1', n('appid', 3000000002), s('appname', 'Firefox'), s('exe', '/usr/bin/firefox'))), Buffer.from([8])]); fs.writeFileSync(path.join(cfg, 'shortcuts.vdf'), list);
  return { home, cfg, pictures, file, data, list, grid: path.join(cfg, 'grid'), go: (x = {}) => dress({ pictures, word: 'thisgame', data, file, home, ...x }) };
};
test('sets four pictures on the shortcut that starts this file, once', async () => {
  const t = setup(); assert.equal(await t.go(), 4); assert.deepEqual(fs.readdirSync(t.grid).sort(), ['4000000001.png', '4000000001_hero.png', '4000000001_logo.png', '4000000001p.png']);
  assert.equal(fs.readFileSync(path.join(t.grid, '4000000001p.png'), 'utf8'), 'capsule1'); assert.equal(await t.go(), 0); assert.ok(fs.readFileSync(path.join(t.cfg, 'shortcuts.vdf')).equals(t.list));
});
test('keeps earlier pictures, and leaves later choices alone', async () => {
  const t = setup(); fs.mkdirSync(t.grid); fs.writeFileSync(path.join(t.grid, '4000000001p.jpg'), 'before'); await t.go(); assert.equal(fs.existsSync(path.join(t.grid, '4000000001p.jpg')), false); assert.equal(fs.readFileSync(path.join(t.data, 'replaced-art/4000000001p.jpg'), 'utf8'), 'before');
  fs.writeFileSync(path.join(t.grid, '4000000001_hero.png'), 'my own'); fs.rmSync(path.join(t.grid, '4000000001_logo.png')); assert.equal(await t.go(), 0);
  for (const f of fs.readdirSync(t.pictures)) fs.writeFileSync(path.join(t.pictures, f), f + 2); assert.equal(await t.go(), 2); assert.equal(fs.readFileSync(path.join(t.grid, '4000000001_hero.png'), 'utf8'), 'my own'); assert.equal(fs.existsSync(path.join(t.grid, '4000000001_logo.png')), false);
});
test('finds the game by name when the file has moved, and never fails', async () => {
  const t = setup(); assert.equal(await t.go({ file: '/elsewhere', word: 'renamed' }), 4); assert.equal(await t.go({ file: '/elsewhere', word: 'nothing' }), 0); assert.equal(await t.go({ file: '' }), 0);
  fs.writeFileSync(path.join(t.cfg, 'shortcuts.vdf'), t.list.subarray(0, 40)); assert.equal(await t.go({ data: t.home + '/d2' }), 0); assert.equal(await t.go({ home: '/nowhere' }), 0); assert.equal(await t.go({ pictures: '/nowhere' }), 0);
});

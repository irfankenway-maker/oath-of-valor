// node <this file>: checks screen.cjs against a real X server where there is one (Xvfb and xprop), and against a pretend one that misbehaves.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { watchScreen } = createRequire(import.meta.url)('./screen.cjs'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), has = (c) => !spawnSync('which', [c]).status, until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await sleep(50); assert.ok(f()); };
test('follows the rate a real X server shows', { skip: !(has('Xvfb') && has('xprop')) }, async () => {
  const n = 71 + process.pid % 900, at = `/tmp/.X11-unix/X${n}`, x = spawn('Xvfb', [`:${n}`, '-ac', '-noreset'], { stdio: 'ignore' }); try {
    await until(() => fs.existsSync(at)); const set = (hz) => assert.equal(spawnSync('xprop', ['-display', `:${n}`, '-root', '-f', 'GAMESCOPE_DISPLAY_REFRESH_RATE_FEEDBACK', '32c', '-set', 'GAMESCOPE_DISPLAY_REFRESH_RATE_FEEDBACK', String(hz)]).status, 0);
    for (const addresses of [[at], ['\0' + at], ['/nowhere', at]]) {
      const got = [], stop = watchScreen((hz) => got.push(hz), { addresses, every: 40, again: 60 }); await sleep(100); if (!got.length) set(90);
      await until(() => got.length); set(60); await until(() => got.at(-1) === 60); set(90); await until(() => got.at(-1) === 90); stop(); const k = got.length; set(60); await sleep(150); assert.equal(got.length, k); set(90);
    }
  } finally { x.kill(); }
});
test('says nothing when there is no such display, or it answers nonsense', async () => {
  const at = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'x-')), 's'), got = []; let mode = 0, calls = 0; const srv = net.createServer((c) => { calls++; c.on('error', () => {}); c.on('data', () => { if (mode === 0) c.end(Buffer.from([0, 0, 11, 0, 0, 0, 0, 0])); else if (mode === 1) c.write(Buffer.alloc(64, 1)); else c.destroy(); }); }); await new Promise((r) => srv.listen(at, r));
  const stop = watchScreen((hz) => got.push(hz), { addresses: ['/nowhere', at], every: 20, again: 20 }); for (mode of [0, 2, 1]) { calls = 0; await sleep(mode === 1 ? 300 : 200); if (mode !== 1) assert.ok(calls > 1); } stop(); srv.close(); assert.deepEqual(got, []);
});

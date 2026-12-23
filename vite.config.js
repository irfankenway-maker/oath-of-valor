import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
const VERSION = JSON.parse(readFileSync('desktop/package.json')).version;
// Writes sw.js with the exact list of built files, so the installed app opens and plays offline. A new one waits until the player applies it (src/update.js).
const sw = () => ({
  name: 'sw', apply: 'build', generateBundle(_, bundle) {
    const pub = ['bake', 'maps'].flatMap((d) => readdirSync(`public/${d}`).map((f) => `/${d}/${f}`)).concat('/manifest.webmanifest', '/icon-192.png', '/icon-512.png');
    const files = Object.keys(bundle).filter((f) => !f.endsWith('.woff') && f !== 'index.html').map((f) => '/' + f).concat('/', pub);
    const h = createHash('sha1'); for (const f of Object.values(bundle)) h.update(f.code ?? f.source ?? ''); for (const f of pub) h.update(readFileSync('public' + f)); const v = 'oath-of-valor-' + h.digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C=${JSON.stringify(v)},F=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('message',e=>{if(e.data==='go')self.skipWaiting();else if(e.data==='what')e.ports[0].postMessage({version:${JSON.stringify(VERSION)},files:F});});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('oath-of-valor-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 if(r.mode==='navigate'){if(u.pathname!=='/')return;e.respondWith(caches.open(C).then(c=>c.match('/',{ignoreVary:true})).then(m=>m||fetch(r)));return;}
 e.respondWith(caches.open(C).then(c=>c.match(r,{ignoreVary:true})).then(m=>m||fetch(r)));});` });
  },
});
export default defineConfig({ define: { __VERSION__: JSON.stringify(VERSION) }, build: { target: 'esnext', chunkSizeWarningLimit: 1100 }, plugins: [sw()] });

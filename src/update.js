// Tells the menus when a newer version is waiting. The Deck build downloads its own file; in the browser a new service worker waits until the player says yes, so a running game never mixes two versions.
export const VERSION = window.deck?.version || __VERSION__;
export let news = null; // { version, percent } while it downloads, { version, ready: true } when it can be applied.
const told = new Set(); let waiting = null, going = false;
const set = (n) => { news = n; for (const f of told) f(n); };
export const onNews = (f) => { told.add(f); f(news); return () => told.delete(f); };
export const apply = () => { if (!news?.ready) return; if (window.deck) return window.deck.restart(); going = true; waiting.postMessage('go'); setTimeout(() => location.reload(), 4000); };
const ask = (w) => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(e.data); w.postMessage('what', [c.port2]); setTimeout(() => ok(null), 3000); });
async function found(w) {
  const o = await ask(w); if (!o) return; const mine = [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map((e) => new URL(e.src || e.href).pathname).filter((f) => f.startsWith('/assets/'));
  if (mine.every((f) => o.files.includes(f))) w.postMessage('go'); /* This page is already that version. */ else { waiting = w; set({ version: o.version, ready: true }); }
}
export async function watch() {
  if (window.deck) return window.deck.onUpdate(set); if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  try {
    const sw = navigator.serviceWorker, reg = await sw.register('/sw.js'), look = () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && reg.waiting) found(w); }); };
    sw.addEventListener('controllerchange', () => { if (going) location.reload(); }); reg.addEventListener('updatefound', look); if (reg.waiting) found(reg.waiting); else look(); reg.update().catch(() => {});
    let last = Date.now(); const again = () => { if (document.hidden || Date.now() - last < 60e3) return; last = Date.now(); reg.update().catch(() => {}); }; setInterval(again, 10 * 60e3); document.addEventListener('visibilitychange', again);
  } catch { /* Private windows may refuse. The game still plays. */ }
}

# Oath of Valor

A first-person shooter for phone and desktop browsers. Three maps, three modes, twelve weapons, and a lobby of computer players who talk, tilt, camp and trash talk like real ones. Installs as a web app and plays offline.

- `npm install`, then `npm run dev` (port 3000)
- `npm run build` writes `dist/` with an offline service worker
- `npm test` runs the rules without a browser
- `npm run bake` must be re-run after any change to map geometry, lamps or colours (it writes `public/bake/`)

Start with [docs/STATE.md](docs/STATE.md) for how it fits together.

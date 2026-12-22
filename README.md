# Oath of Valor

A first-person shooter for phone and desktop browsers. Take flags on foot, in jeeps, troop carriers and tanks. Four classes, squads, revives, nine maps from six against six to ten against ten, three modes, and a lobby of computer players who talk, tilt, camp and trash talk like real ones. Installs as a web app and plays offline.

- `npm install`, then `npm run dev` (port 3000)
- `npm run build` writes `dist/` with an offline service worker
- `npm test` runs the rules without a browser
- `npm run bake` must be re-run after any change to map geometry, lamps or colours (it writes `public/bake/`)

Start with [docs/STATE.md](docs/STATE.md) for how it fits together.

## Steam Deck

1. In Desktop Mode, download `Oath-of-Valor-SteamDeck.AppImage` from the [latest release](https://github.com/irfankenway-maker/oath-of-valor/releases/latest).
2. Right-click the file, choose Properties, then Permissions, and tick "Is executable".
3. Right-click it again and choose "Add to Steam". Or in Steam, use Games, "Add a Non-Steam Game", Browse.
4. Go back to Gaming Mode and start it from Library, Non-Steam. If the sticks don't respond, open the controller settings there and pick the "Gamepad with Joystick Trackpad" template.

To build it yourself: `npm install`, then `npm install && npm run build` inside `desktop/`.

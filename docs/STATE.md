# State

**Promise:** it feels like jumping into a full online lobby, in five minutes, on a phone.

## Decisions (from the interview)
- Computer players that act like real people. No networking.
- Modern day. Real 3D, low-poly and faceted, warm sun and violet shade (same family as Sky Ace). No flat pictures.
- Fire button with aim assist. Firing by itself is a setting, off by default.
- Matches last about five minutes. Ranks unlock weapons, kills with a weapon unlock its attachments.
- Chat mixes cheeky, rowdy (swearing censored) and tactical voices. A setting hides the swearing.

## Direction since version 1.3 (asked for by the owner)
- More like Battlefield than Call of Duty: vehicles on the medium and large maps, classes, no killstreaks.
- Conquest (mode key `dom`) is the main mode: tickets run down for each loss and while the other side holds more flags. Team Deathmatch and Free-for-All stay.
- Classes are in `CLASSES` (`weapons.js`): Assault (grenade launcher), Engineer (rockets, repairs), Support (supply crate, quick revive), Recon (motion sensor, marks enemies). Gadgets live in `gear.js`.
- Vehicles are in `vehicles.js`: Coyote jeep, Bison troop carrier (medium maps), Mammoth tank (large maps). The view side is `src/view/garage.js`. `cmd.mz` of 1 is forwards.
- Squads of four. After the killcam, `src/ui/deploy.js` offers a class and a place: base, a held flag, a squad mate, a vehicle seat.
- Bots get their orders for vehicles, repairs and revives from `crew.js`. They leave the wheel of the nearest vehicle to the player for the first nine seconds.
- `roads.js` lists props taken off the bigger maps so vehicles fit. The build fails if a listed prop no longer exists.

## Map of the code
| Where | What |
| --- | --- |
| `src/sim/` | The match with no DOM or three.js: maps, collision, navigation, bots, weapons, modes, chat. Runs in Node. |
| `src/view/` | Everything drawn in 3D. `stage.js` owns the renderer. `env.js` holds the shared sky, fog and light patch. |
| `src/ui/` | HUD, menus, icons, styles. |
| `src/input.js` | Touch, mouse and keys, gamepad, merged into one command object. |
| `src/pad.js`, `src/ui/padnav.js` | Controllers: one layout for every pad, rumble, and menu navigation. |
| `src/audio.js` | All sound is synthesised. Voices use the device's own speech, or `public/voice/` where there is none. |
| `desktop/` | The Steam Deck and Linux build: Electron around `dist`, packed as one AppImage. |
| `tools/` | Records the voice lines. Run it again after changing a callout, a place name or an announcer line. |
| `src/main.js` | Lobby flow, frame loop, aim assist, killcam, event wiring. |

## Things to know
- Nine maps in three sizes (`size` in `src/sim/maps.js`): `s` 12 players, `m` 16, `l` 20 (Free-for-All 8, 10, 12). `rules()` in `match.js` gives player counts and limits. The first three maps are in `maps.js`, the larger ones in `large.js` and `huge.js`, built with `bigkit.js` (houses, wagons, planes, trees).
- A new map also needs: an entry in `ZONES` (`personas.js`), voice lines for new place names (`tools/`), a bake (`node scripts/bake.js ID`) and a picture in `public/maps/`.
- Map choice is `profile.set.pick`: empty means the lobby votes between three random maps, an id means always that map. If a bigger map wins the vote, more people join before the start.
- On bigger maps (`reach > 32`) players come back near the fight and bots look for enemies after four quiet seconds. Route searches are capped and limited to one new route a step, so steps stay short.
- The world is drawn in blocks of 24 m so what is out of view is skipped, with baked light in `public/bake/`. Material 18 (`glow`) lights itself. Vertex counts must match the geometry, so re-bake after map edits.
- Bots walk a navigation grid. `node scripts/mapcheck.mjs` checks it; `node scripts/drivecheck.mjs` shows how vehicles get around and where they park; `node scripts/simcheck.mjs` plays bot-only matches and prints balance numbers.
- The controller layout is in `src/binds.js`: one set for on foot, one for vehicles, saved in `profile.set.pad`. Read buttons in play through it, never with a fixed number, and write prompts with `btn()` in `hud.js`. Menus and the deploy screen keep fixed buttons. The Controls screen shows only while a controller is in use.
- The frame limit (Settings, `src/pace.js`) skips screen refreshes. It can only lower the rate: a 60 Hz screen never shows more than 60.
- Reset progress is in Settings from the home screen, not during a match or in Free Play (`resetProgress` in `src/profile.js`). It keeps the name, settings and button layout.
- Updates: `src/update.js` tells the home screen, pause menu and HUD when a newer version is waiting. In the browser the new service worker waits for the button (or for the game to be fully closed), and pages come from the cache, so a release needs a new number in `desktop/package.json` for players to see the right version.
- Difficulty is a button on the home screen as well as a row in Settings.
- Free Play is a button on the home screen (`freePlay` in `src/profile.js`). It has its own save, everything unlocked, very easy opponents (`FREE` in `levels.js`), ammo that never runs out, and only the friendly chat lines in `KIND` (`personas.js`). Switching reloads the page.
- Difficulty is in `src/sim/levels.js` (Easy to Extreme, Normal by default: the owner found 1.2 far too easy and Hard too hard, so Normal sits between). `profile.tune` shifts it a little after each match.
- The simulation steps at 60 Hz and frames are interpolated, so 120 Hz phones stay smooth. Resolution drops by itself when frames run long.
- Test hooks: `render_game_to_text()`, `advanceTime(ms)`, and the URL flags `?map=`, `?mode=`, `?autoplay`, `?fast`, `?touch`, `?play`.

- `src/ui/layout.js` is the layout editor ("Arrange the screen", in Settings and Pause). It stores offsets from the default place in `profile.set.lay`, in vmin, so defaults can still change. Anything new on the HUD that should be movable needs an entry in `NAME`.
- Hit sounds go around the compressor (`clear` in `src/audio.js`), or gunfire buries them. Reload sounds per kind of gun are in `RELOAD` in `src/main.js`, timed to the hands in `viewmodel.js`.
- `window.deck` exists only in the desktop build. It turns touch controls off, because the Deck has a touchscreen.
- Steam's virtual pad may reach the browser without the standard mapping. `src/pad.js` reorders it.
- On touch, the fire button raises the sights first, then fires (`trigger()` in `src/sim/match.js`). It is the setting "Fire button aims first": on by default on phones, off for controllers and mouse, which have their own aim button.
- The Deck build updates itself (`desktop/update.cjs`): it looks at the latest GitHub release, downloads the AppImage beside the running one, checks its SHA-256 and renames it over. `OATH_FEED` points it at a test feed.
- On opening, the Deck build puts its own pictures (`desktop/art/`) into the Steam library (`desktop/art.cjs`, checked by `desktop/art.test.mjs`). Each picture is set once per version of it, and one the player chose stays.
- To release: raise the version in `desktop/package.json`, push, and publish a GitHub release tagged `vX.Y.Z`. The workflow builds the AppImage with the tag's version and attaches it. Installed copies pick it up from there, so keep the asset's name.

## Next
- Play on a real Steam Deck and tune stick speed and aim assist.
- Play on the real phone and tune look speed, aim assist and button places.
- Helicopters, walls that break, more weapons, daily challenges.

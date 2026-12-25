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
- Classes are in `CLASSES` (`weapons.js`): Assault (grenade launcher), Engineer (rockets, repairs), Medic (key `support`: healing station, revives in half a second), Recon (motion sensor, marks enemies). Gadgets live in `gear.js`.
- Vehicles are in `vehicles.js`: Coyote jeep, Bison troop carrier (medium maps), Mammoth tank (large maps). The view side is `src/view/garage.js`. `cmd.mz` of 1 is forwards.
- Squads of four. After the killcam, `src/ui/deploy.js` offers a class and a place: base, a held flag, a squad mate, a vehicle seat.
- Ammo for ordinary guns never runs out (`left` is Infinity). Only launchers, rockets and grenades are limited; stations give some back.
- Revives (`gear.js`): 0.5 s by a medic, 1.5 s by others, for 12 s after going down. Nobody can come back elsewhere while hands are on them (`saving`, `waits`). `stepHelp` always sends the best placed teammate to the player.
- What bots set out to do is in `roles.js`: a plan per squad (one flag, or following the player when they are in the squad) and a job per class. Assault leads and throws grenades in first, engineers look after vehicles and ambush enemy ones, medics stay behind the squad, recon watches from roofs and towers. Fighting itself is in `bot.js`.
- The owner wants short, medium and long fights on every map. `simcheck` prints the share of kills under 18 m, 18 to 40 m and beyond.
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
| `tools/` | Records the voice lines. Run it again after changing a callout, a place name or an announcer line; it only records what is missing. |
| `src/main.js` | Lobby flow, frame loop, aim assist, killcam, event wiring. |

## Things to know
- Nine maps in three sizes (`size` in `src/sim/maps.js`): `s` 16 players, `m` 20, `l` 24 (Free-for-All 10, 12, 14). `rules()` in `match.js` gives player counts and limits. The first three maps are in `maps.js`, the larger ones in `large.js` and `huge.js`, built with `bigkit.js` (houses, wagons, planes, trees).
- `outskirts.js` puts open ground, a ring road, houses and watchtowers round every map, opens the old outer wall, and moves flags out there. `map.core` is the size of the built-up middle; `map.perches` lists the high places outside it.
- Soldiers (`soldier.js`) are built from a class and a number (`lookOf`): twelve looks per class and side. Cloth and accent colours always show the side.
- The red dot sight (`redDot` in `guns.js`) copies a picture the owner sent: wide window, flat top, bulging sides, small red dot. `DOT` keeps it as wide as the rail: the owner found the full size too big. A gun's own scope comes off when it goes on. Reloads end on one click at one pitch, with nothing falling.
- A new map also needs: an entry in `ZONES` (`personas.js`), voice lines for new place names (`tools/`), a bake (`node scripts/bake.js ID`) and a picture in `public/maps/`.
- Map choice is `profile.set.pick`: empty means the lobby votes between three random maps, an id means always that map. If a bigger map wins the vote, more people join before the start.
- On bigger maps (`reach > 32`) players come back near the fight and bots look for enemies after four quiet seconds. Route searches are capped and limited to one new route a step, so steps stay short.
- The world is drawn in blocks of 24 m so what is out of view is skipped, with baked light in `public/bake/`. Material 18 (`glow`) lights itself. Vertex counts must match the geometry, so re-bake after map edits.
- Bots walk a navigation grid. `node scripts/mapcheck.mjs` checks it; `node scripts/drivecheck.mjs` shows how vehicles get around and where they park; `node scripts/simcheck.mjs` plays bot-only matches and prints balance numbers.
- The controller layout is in `src/binds.js`: one set for on foot, one for vehicles, saved in `profile.set.pad`. Read buttons in play through it, never with a fixed number, and write prompts with `btn()` in `hud.js`. Menus and the deploy screen keep fixed buttons. The Controls screen shows only while a controller is in use.
- Frame pacing (`src/pace.js`): `Pacer` holds every drawn frame for a whole number of screen refreshes, never above the limit, so 60 on a 90 Hz screen is a steady 45 (Settings says so). When something outside the game caps it with a rough rhythm, the game moves by the average step. `Tuner` sets the sharpness for Auto graphics from the graphics chip's own time where the browser gives it, and takes back a drop that didn't help. The Deck's own limiter was imitated with made-up refresh times, never seen on a real Deck.
- Frame limit on the Deck: its own limit slows the panel itself down (60 on the OLED makes it a 60 Hz screen), but the game's X display is not told, so the browser most likely goes on ticking at 90. `desktop/screen.cjs` reads the true rate from gamescope's root window on display `:0` (X11 over the socket, no package) and the page hands it to `pacer.hz`. When ticks and screen differ, `Pacer.beats` draws on the tick nearest each beat of the real screen. After a busy moment finished pictures can wait in a row in front of the screen, so every press shows late; `drain` sees it because refreshes then come later than the time they carry (`lag`, from `performance.now()`; Chrome always hands over one of its own beats), leaves out two pictures, and the game makes up the time over the next eight. If the reader fails, `probe()` (Deck build only, during a match) draws every tick for half a second to see whether the ticks slow down. The owner plays on a Deck OLED with 60 set in both places. Settings shows the screen's rate and the pictures really drawn. `node desktop/screen.test.mjs` runs with a real X server if Xvfb and xprop are there.
- The player's own view uses the live look angles, not the ones in between two steps, and when frames keep time with the steps (`simulate`) the newest step is drawn. Otherwise everything is up to a step late.
- Enemy aim: `AIM` in `src/sim/bot.js`. The owner called 1.10.0 (which could also see through damaged walls) too perfect and 1.10.1 (`AIM` 1.7) way too bad, so change it in small steps. With three or more on the player, only the nearest two aim steadily, and the rest also fire less often.
- Reset progress is in Settings from the home screen, not during a match or in Free Play (`resetProgress` in `src/profile.js`). It keeps the name, settings and button layout.
- Updates: `src/update.js` tells the home screen, pause menu and HUD when a newer version is waiting. In the browser the new service worker waits for the button (or for the game to be fully closed), and pages come from the cache, so a release needs a new number in `desktop/package.json` for players to see the right version.
- Difficulty is a button on the home screen as well as a row in Settings.
- Free Play is a button on the home screen (`freePlay` in `src/profile.js`). It has its own save, everything unlocked, very easy opponents (`FREE` in `levels.js`), ammo that never runs out, and only the friendly chat lines in `KIND` (`personas.js`). Switching reloads the page.
- Difficulty is in `src/sim/levels.js` (Easy to Extreme, Normal by default: the owner found 1.2 far too easy and Hard too hard, so Normal sits between). `profile.tune` shifts it a little after each match.
- The simulation steps at 60 Hz and frames in between are interpolated, so 120 Hz phones stay smooth. Resolution drops by itself when the graphics chip can't keep up.
- Test hooks: `render_game_to_text()`, `advanceTime(ms)`, and the URL flags `?map=`, `?mode=`, `?autoplay`, `?fast`, `?touch`, `?play`.

- `src/ui/layout.js` is the layout editor ("Arrange the screen", in Settings and Pause). It stores offsets from the default place in `profile.set.lay`, in vmin, so defaults can still change. Anything new on the HUD that should be movable needs an entry in `NAME`.
- Hit sounds go around the compressor (`clear` in `src/audio.js`), or gunfire buries them. Reload sounds per kind of gun are in `RELOAD` in `src/main.js`, timed to the hands in `viewmodel.js`.
- `window.deck` exists only in the desktop build. It turns touch controls off, because the Deck has a touchscreen.
- Steam's virtual pad may reach the browser without the standard mapping. `src/pad.js` reorders it.
- On touch, the fire button raises the sights first, then fires (`trigger()` in `src/sim/match.js`). It is the setting "Fire button aims first": on by default on phones, off for controllers and mouse, which have their own aim button.
- The Deck build updates itself (`desktop/update.cjs`): it looks at the latest GitHub release, downloads the AppImage beside the running one, checks its SHA-256 and renames it over. `OATH_FEED` points it at a test feed.
- On opening, the Deck build puts its own pictures (`desktop/art/`) into the Steam library (`desktop/art.cjs`, checked by `desktop/art.test.mjs`). Each picture is set once per version of it, and one the player chose stays.
- To release: raise the version in `desktop/package.json`, push, and publish a GitHub release tagged `vX.Y.Z`. The workflow builds the AppImage with the tag's version and attaches it. Installed copies pick it up from there, so keep the asset's name.

- Since 1.9.0 there are 35 guns. The stats are in `weapons.js`, the older models in `guns.js`, the newer ones in `moreguns.js`. Extra fields: `act` (pump, bolt, lever), `load` (shell, wheel, belt, twin: the reload sound), `quiet` (built-in suppressor), `scope`, and `pierce` (damage to any vehicle; other players never pick such a gun). Models: `scoped`, `lever`, `zf` and `zr` (where the front and rear sights stand).
- Enemy aim against the player is softer than against others (`bot.js`): slower to react at range, late when the player changes direction, worse when hurt, and worse when several enemies already aim at the player. The owner found it unfair before.
- Pressing sprint while crouched stands up and runs (`read` in `input.js`). Sprinting and then crouching still slides.
- The spawn screen keeps every place in a fixed spot. The owner found moving buttons annoying. Keep it so.
- Aim assist on a controller is 0.4 of full by default, with a slider (`set.pull`).
- Since 1.10.0 nearly everything breaks (`src/sim/ruins.js`): each box is a grid of cells with a toughness by material, blasts and heavy guns take cells out, and whatever loses its support falls, hurting whoever is below. The view side is `src/view/ruinview.js`. The navigation grid is updated as walls go. Boxes marked `keep` never break; beams and railings only come down with what held them.
- Daily challenges and gun camos are in `src/goals.js` (picked from the date and the player's level), the camo shader in `src/view/camo.js`. Free Play has every camo and no challenges.
- Squad orders are in `src/sim/orders.js`: one button (d-pad down, Z, or the flag on touch). Look at something and press to attack or defend it; press again within three seconds for "follow me", and once more for "defend here".
- Gun, reload and explosion sounds are recordings: `src/sounds/pack.bin`, cut by `tools/shots.py` from the Free Firearms SFX Library (github.com/buddingmonkey/FreeFirearmsSFXLibrary, CC0 1.0, recordings by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney). The synthesised ones in `audio.js` play until the pack is read. They were measured, not listened to. The owner wants one single sound at the end of a reload, never falling in pitch.
- How a body flinches and falls is worked out in `struck` (`main.js`) and `flinch`/`die` (`soldier.js`), from where and what it was hit by. It is only for show: the hit boxes do not move.
- In bots-only Conquest the first team wins somewhat more often (it did before 1.10.0 too), most of all on Villa.
- 1.10.1: until then, the cells left of a damaged wall or floor had lost their flags (`World.remove` clears them), so they were drawn but stopped nothing. Keep `P.flags`. Computer players see through `sightOf` in `match.js`, never through something that stops bullets. New things to hide behind need a SHOT or SIGHT box as big as they look.
- Aim (`bot.js`): the hand is a damped spring, with a new error a few times a second (`AIM` scales it) that grows with flicks and with crossing speed. The owner found the enemies' aim too perfect in 1.10.0.

## Next
- Play on a real Steam Deck and tune stick speed and aim assist.
- Play on the real phone and tune look speed, aim assist and button places.
- Helicopters.

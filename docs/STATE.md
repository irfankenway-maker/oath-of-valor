# State

**Promise:** it feels like jumping into a full online lobby, in five minutes, on a phone.

## Decisions (from the interview)
- Computer players that act like real people. No networking.
- Modern day. Real 3D, low-poly and faceted, warm sun and violet shade (same family as Sky Ace). No flat pictures.
- Fire button with aim assist. Firing by itself is a setting, off by default.
- Matches last about five minutes. Ranks unlock weapons, kills with a weapon unlock its attachments.
- Chat mixes cheeky, rowdy (swearing censored) and tactical voices. A setting hides the swearing.

## Map of the code
| Where | What |
| --- | --- |
| `src/sim/` | The match with no DOM or three.js: maps, collision, navigation, bots, weapons, modes, chat. Runs in Node. |
| `src/view/` | Everything drawn in 3D. `stage.js` owns the renderer. `env.js` holds the shared sky, fog and light patch. |
| `src/ui/` | HUD, menus, icons, styles. |
| `src/input.js` | Touch, mouse and keys, gamepad, merged into one command object. |
| `src/audio.js` | All sound is synthesised. Voices use the device's own speech. |
| `src/main.js` | Lobby flow, frame loop, aim assist, killcam, event wiring. |

## Things to know
- The world is one draw call with baked light in `public/bake/`. Vertex counts must match the geometry, so re-bake after map edits.
- Bots walk a navigation grid. `node scripts/mapcheck.mjs` checks it; `node scripts/simcheck.mjs` plays bot-only matches and prints balance numbers.
- Bot skill follows the player: `profile.mmr` moves a little after each match.
- The simulation steps at 60 Hz and frames are interpolated, so 120 Hz phones stay smooth. Resolution drops by itself when frames run long.
- Test hooks: `render_game_to_text()`, `advanceTime(ms)`, and the URL flags `?map=`, `?mode=`, `?autoplay`, `?fast`, `?touch`, `?play`.

## Next
- Play on the real phone and tune look speed, aim assist and button places.
- A fourth map, more weapons, daily challenges.

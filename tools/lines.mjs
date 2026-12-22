// Lists every spoken line: the announcer once, radio lines once per radio voice.
import { ZONES } from '../src/sim/personas.js';
import { STREAKS } from '../src/sim/weapons.js';
const cap = (s) => s[0].toUpperCase() + s.slice(1), out = [], names = Object.values(STREAKS).map((s) => s.name);
const ann = ['First blood', 'Double kill', 'Triple kill', 'Fury kill', 'Frenzy kill', 'Shutdown', 'One minute left', 'We are winning. Keep it up', 'We are falling behind', 'Team deathmatch. Take them down', 'Domination. Capture the flags', 'Free for all. Trust nobody', 'Draw', 'Victory. Good work', 'We lost this one',
  ...names.flatMap((n) => [`${n} ready`, `Friendly ${n} inbound`, `Enemy ${n} incoming`]), ...['A', 'B', 'C'].flatMap((f) => [`We have secured ${f}`, `Enemy has taken ${f}`, `We are losing ${f}`])];
for (const t of ann) out.push({ v: 'a', t });
const zones = [...new Set(Object.values(ZONES).flat().map((z) => z[0]).concat('mid'))];
const radio = ['Frag out!', 'Throwing frag!', 'Reloading!', 'Cover me, reloading!', 'Man down!', "I'm hit!", 'Taking fire!', ...zones.flatMap((z) => [`Contact, ${z}!`, `Enemy at ${z}!`, `I see one, ${z}!`, `${cap(z)}, ${z}!`, `We lost one at ${z}!`])];
for (const v of ['0', '1', '2']) for (const t of radio) out.push({ v, t });
console.log(JSON.stringify(out));

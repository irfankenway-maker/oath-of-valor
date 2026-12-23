// The people in the lobby: names, habits, and everything they type or say.
import { CLASSES, CLS, PRIMARIES, WEAPONS } from './weapons.js';
const R = Math.random;
const pick = (a) => a[(R() * a.length) | 0];

const NAMES = `xX_QuickSc0pe_Xx TacoTuesdayy ItzMarcus_ NoobSlayer2009 KopiKosong sweatlord99 GrandmaGotAim Zyphrr. BushWookie pwnstar_dan LagSwitchLarry
NasiLemakOps Reaper_Kai notabot_7 CertifiedCamper DadOf3Gaming m1ndfr3ak ShadowFenix_ Toasterbath UncleRoger.. HeadshotHana iiVortexii CrispyWaffles
SniperMonkey42 TehTarikMaster BigBadBoris jellybean.exe OneTapTina Kr4kenZ SilentNiko AimAssistAndy PingOf300 Wolfpack_Jay ayeitzmina FridgeRaider
v1per_strike CtrlAltDefeat TTVblaze_ lil_pixel DrDropshot Ghost_of_Leo milkmoneymike ProneToFail QueenBeeGG MrSteelYoKill RedPandaRJ zeroChillz
CaptnCrouton 420blazer NightOwl_SG Kr1spyKremlin BangBangBella EzClapEddie Hafiz_FPS SirCampsALot TrickshotTheo YourMomsWifi potato_aim durian_dude AlphaWolf1987 xoLunaxo
RespawnRick Jugger_Naut fpsJesus.. SpawnTrappd CheeseBurgler Aizat_GG WhoLetHimCook 1nchworm GoatedGary not_your_medic Kaiju_Kev`.split(/\s+/).filter((n) => !/420|Jesus/i.test(n));
const CLANS = ['', '', '', '', 'FaZd', 'SG', 'OG', 'GGWP', 'LOL', 'TTV', 'NRG', 'XI', 'BRB', 'DAD', '1SHT', 'KILO', 'MY', 'EZ'];

// Styles: salty and rowdy players trash talk, tactical ones make callouts, wholesome ones say nice shot.
const STYLES = ['salty', 'cheeky', 'cheeky', 'rowdy', 'rowdy', 'tactical', 'tactical', 'nice', 'quiet', 'clown'];

export const calm = { on: false }; // true: only gentle names
export function makePersona(taken, skill, forceStyle) {
  let name; do name = pick(NAMES); while (taken.has(name) || (calm.on && /sweat|kill|mom|blaze|reaper|clap|bang/i.test(name)));
  taken.add(name);
  const talent = (R() + R() - 1) * 0.42, s = Math.max(0.05, Math.min(0.98, skill + talent));
  const style = forceStyle || pick(STYLES), level = Math.max(1, Math.min(40, Math.round(s * 30 + (R() - 0.4) * 16))), cls = pick(['assault', 'assault', 'assault', 'engineer', 'engineer', 'engineer', 'support', 'support', 'support', 'recon', 'recon', 'recon']);
  const guns = PRIMARIES.filter((k) => WEAPONS[k].by.includes(cls)), own = guns.filter((k) => WEAPONS[k].lvl <= level + 4 && !WEAPONS[k].pierce);
  return {
    name, clan: pick(CLANS), style, talent, skill: s, level, cls,
    ping: 18 + ((R() * R() * 90) | 0), aggro: 0.25 + R() * 0.75, camper: R() < 0.16, talk: style === 'quiet' ? 0.1 : 0.4 + R() * 0.6,
    fav: pick(own.length ? own : [CLASSES[cls].gun]), lower: R() < 0.75, typo: R() < 0.35,
  };
}

const T = {
  hello: {
    any: ['hi', 'yo', 'hey all', 'sup', 'gl hf', 'gl', 'hf everyone'], cheeky: ['who else is supposed to be working rn', 'be gentle its my first day (its not)', 'ok this time i win'],
    rowdy: ['lets f***ing gooo', 'not this map again wtf', 'free kills lobby'], tactical: ['gl team, stick together', 'someone go engineer pls', 'play the objective this time'],
    salty: ['if we get the same team as last time i swear', 'laggy already great'], nice: ['good luck everyone!', 'have fun all :)'], clown: ['does anyone know how to turn off the lights', 'my cat is playing this one'],
  },
  mode: { dom: ['cap B or we lose', 'im going B who is with me', 'PLEASE play the flags', 'who is driving', 'medics pls revive people'], tdm: ['dont feed', 'slow and steady boys', 'hold the middle'], ffa: ['no teaming', '1v1 me', 'every man for himself', 'sorry in advance everyone'] },
  die: {
    any: ['bruh', 'how', 'nice', 'ok', 'where was he', 'lag'], cheeky: ['i was tying my shoes', 'my controller died', 'i let you have that one', 'my screen was off'],
    rowdy: ['WTF', 'bulls***', 'how did that not hit wtf', 'im gonna lose my s***', 'get f***ed... wait no thats me'], tactical: ['one sitting {zone}', 'hes weak, one shot {zone}', 'careful {zone}'],
    salty: ['aimbot much', 'i shot first??', 'hitreg is a joke', '{ping} ping btw', 'nice desync'], nice: ['nice shot', 'good one', 'ok that was clean'], clown: ['tell my wife i said hello', 'i have fallen and i cant get up'],
  },
  dieTo: {
    any: ['{who} again', '{who} chill', 'ok {who} is good'], cheeky: ['{who} go outside', '{who} is it past your bedtime', 'does {who} live in this game'], rowdy: ['{who} you sweaty a**', 'f*** off {who}', '{who} is so annoying omg'],
    tactical: ['somebody watch {who}, hes {zone}', '{who} is carrying them, focus him'], salty: ['reported {who}', '{who} is walling 100%', '{who} camping AGAIN'], nice: ['{who} youre cracked', 'wp {who}'], clown: ['{who} has taken my lunch money', 'dear {who}, why'],
  },
  kill: {
    any: ['ez', 'gotem', 'nt', 'yoink'], cheeky: ['thanks for standing still {who}', '{who} have a nap', 'sit down {who}', 'say hi to spawn for me {who}'], rowdy: ['GET S*** ON {who}', 'haha {who} wtf was that', 'trash', 'holy s*** did you see that'],
    tactical: ['{zone} clear', 'one down {zone}', 'got one {zone}, push'], salty: ['finally', 'about time that registered'], nice: ['sorry {who}', 'close one {who}'], clown: ['{who} has left the chat', 'bonk'],
  },
  streak: { any: ['{n} streak lets go', 'im on fire', 'someone stop me'], cheeky: ['is this a bot lobby', '{n} and counting, tell your friends'], rowdy: ['{n} F***ING KILLS LETS GO', 'cant stop me wont stop me b****es'], tactical: ['on a {n}, keep covering {zone}'], clown: ['i have no idea what im doing and its working'] },
  shut: { any: ['shutdown', 'streak over buddy'], cheeky: ['and hes grounded', 'streak cancelled, no refunds'], rowdy: ['SIT DOWN {who}', 'haha get wrecked {who}'], nice: ['good run {who}'] },
  snipe: { any: ['snipers man', 'nice snipe'], cheeky: ['bro is hunting elephants', 'does that gun come with a chair'], rowdy: ['f***ing snipers', 'hardscoping loser'], salty: ['quickscope garbage'], nice: ['what a shot'] },
  shotty: { any: ['shotgun really', 'shotguns in 2026'], rowdy: ['shotgun noob wtf', 'uninstall that thing'], cheeky: ['skill issue but its mine', 'that was from another postcode'], salty: ['nerf shotgun'] },
  nade: { any: ['nade lol', 'random nade'], cheeky: ['special delivery', 'he threw that yesterday'], rowdy: ['F***ING NADES'], salty: ['lucky nade'] },
  flagCap: { any: ['we got {f}', '{f} is ours'], tactical: ['{f} secured, moving up', 'got {f}, someone stay on it'], cheeky: ['youre welcome for {f}', 'did i do that ({f})'], rowdy: ['{f} IS OURS B****ES'] },
  flagLost: { any: ['{f} is gone', 'losing {f}', '{f} pls'], tactical: ['theyre on {f}, need two back', '{f} lost, theyll spawn {zone} now'], salty: ['does anyone on this team see the flags', 'im the only one playing obj'], rowdy: ['who the f*** left {f}'] },
  ahead: { any: ['easy', 'keep it up', 'we got this'], cheeky: ['do they know the match started'], rowdy: ['absolute f***ing clinic'], tactical: ['dont throw, hold positions'] },
  behind: { any: ['guys', 'we are throwing', 'need help here'], salty: ['this team i swear', 'my team is actually bots', 'carrying as usual'], tactical: ['regroup, stop going one by one', 'slow down and trade kills'], rowdy: ['wtf is this team', 'wake the f*** up'], nice: ['we can still win this!'], clown: ['this is all part of the plan'] },
  close: { any: ['omg so close', 'sweaty', 'last minute lets go', 'dont choke'], tactical: ['no solo pushes, last minute'], rowdy: ['DONT F***ING CHOKE'] },
  win: { any: ['gg', 'ggs', 'gg ez', 'wp', 'gg all'], cheeky: ['gg, autographs later', 'that was my warm up'], rowdy: ['LETS F***ING GOOO', 'EZ EZ EZ'], nice: ['gg everyone, well played!'], salty: ['gg finally a team'], tactical: ['gg good comms'], clown: ['i contributed (2 kills)'] },
  lose: { any: ['gg', 'gg wp', 'rematch', 'unlucky'], cheeky: ['i demand a recount', 'gg, my dog ate our strategy'], rowdy: ['garbage f***ing team', 'wtf was that'], salty: ['laggy lobby', 'their team was stacked', 'leaving'], nice: ['gg that was fun', 'close one, gg'], clown: ['we won in our hearts'] },
  ran: { any: ['i got run over lol', 'who gave them a licence'], cheeky: ['that was a pedestrian crossing', 'did he at least indicate'], rowdy: ['HE F***ING RAN ME OVER'], salty: ['nice driving, reported'], clown: ['tell the car i forgive it'] },
  tanked: { any: ['that tank man', 'someone deal with that thing'], tactical: ['armour {zone}, need rockets', 'engineers, vehicle {zone}'], rowdy: ['SOMEBODY SHOOT THE F***ING TANK'], salty: ['vehicle campers'], cheeky: ['bringing a tank to a gunfight, brave'] },
  wreck: { any: ['vehicle down', 'boom'], tactical: ['armour down, push now'], cheeky: ['i hope they had insurance', 'free parking {zone}'], rowdy: ['GET F***ED, NICE CAR'], clown: ['i only wanted to check the oil'] },
  revived: { any: ['ty', 'thanks for the res', 'legend'], cheeky: ['i was just resting', 'ow, but thanks'], rowdy: ['F*** YES, IM BACK'], tactical: ['up, moving'], nice: ['best medic ever, thank you'] },
  praise: { any: ['nice {who}', 'ns {who}', '{who} popping off'], cheeky: ['{who} do you take students', 'can {who} just play for all of us'], rowdy: ['{who} is f***ing cracked', 'HOLY {who}'], tactical: ['good work {who}, keep that angle', 'follow {who}'], nice: ['great job {who}!', 'love it {who}'], clown: ['{who} is my dad now'], salty: ['ok {who} can stay'] },
};
const TALKS = [
  [['a', 'who keeps camping {zone}'], ['b', 'its called map control'], ['a', 'its called being scared']],
  [['a', 'anyone else lagging'], ['b', 'no'], ['c', 'its your wifi'], ['a', 'im on ethernet :(']],
  [['a', 'best gun rn?'], ['b', 'wasp up close'], ['c', 'kestrel if you can control it'], ['a', 'i cannot']],
  [['a', 'brb food'], ['b', 'dude we are mid match'], ['a', 'its noodles']],
  [['a', '{p} what sens are you on'], ['b', 'he plays on phone lol'], ['a', 'no way']],
  [['a', '{b} how are you level {lb}'], ['b', 'i dont sleep'], ['c', 'we can tell']],
  [['a', 'is that a bot'], ['b', 'no thats just {c}'], ['c', 'rude']],
  [['a', 'one more after this?'], ['b', 'you said that 3 games ago'], ['a', 'one more']],
  [['a', 'mic check'], ['b', 'please no'], ['c', 'we can hear your fan bro']],
  [['a', 'why does {b} have a tag from {tag}'], ['b', 'its my clan'], ['a', 'its just you in it'], ['b', 'exclusive']],
  [['a', '1v1 after this {b}'], ['b', 'you lost last time'], ['a', 'i was eating']],
  [['a', 'shipment vibes on this map ngl'], ['b', 'nothing is shipment'], ['c', 'good times tho']],
];
// The only lines used when a match is made with `kind`: nothing rude, nothing about losing.
export const KIND = {
  hello: ['hi everyone', 'hello', 'good luck', 'have fun'], mode: ['lets go team', 'good luck team'], die: ['oops', 'good one', 'nice shot'], kill: ['nice try', 'good game so far'], streak: ['this is fun', 'yay'], flagCap: ['we got {f}', '{f} is ours'], flagLost: ['lets get {f} back'],
  ahead: ['great job team', 'keep it up'], behind: ['we can still win this', 'lets go team'], close: ['so close', 'almost there'], win: ['good game', 'well played', 'yay we won'], lose: ['good game', 'that was fun', 'again?'], wreck: ['boom', 'got the truck'], revived: ['thank you', 'thanks for helping'], praise: ['nice one {who}', 'great job {who}', '{who} is so good', 'wow {who}'], reply: ['hi {p}', 'nice', 'good job {p}', 'haha', 'yes', 'lets go {p}'],
};
for (const [k, to] of [['dieTo', 'die'], ['snipe', 'die'], ['shotty', 'die'], ['nade', 'die'], ['ran', 'die'], ['tanked', 'die'], ['shut', 'kill']]) KIND[k] = KIND[to];
const REPLY = [
  [/\b(gg|wp|good game)\b/i, ['gg', 'gg wp', 'ggs', 'rematch?']], [/\b(ez|easy|trash|noob|bad|sit)\b/i, ['ok big man', 'you have 2 kills', 'screenshotting this for later', 'say that again when you lose', 'lol ok', 'wtf did i do', 'talk is cheap {p}']],
  [/\b(hi|hello|hey|yo|sup)\b/i, ['hey {p}', 'yo', 'sup {p}', 'hi hi']], [/\b(lag|ping)\b/i, ['same here', 'its not lag its {p}', 'working fine for me', 'unplug your toaster']],
  [/\b(b|flag|flags|cap|a|c)\b.*\b(cap|need|go|push|help|on|take|flag)\b|\b(cap|push|take)\b/i, ['on it', 'omw', 'going now', 'cover me', 'ok {p}']], [/\b(help|cover|backup)\b/i, ['coming', 'omw {p}', 'hold on 5 sec']],
  [/\b(nice|ns|good shot|great)\b/i, ['ty', 'thanks {p}', 'i know', 'lucky honestly', ':)']], [/\b(camp|camper|camping)\b/i, ['its strategy', 'i live here now', 'come get me then']],
  [/\b(bot|bots|ai|real)\b/i, ['bot?? im literally eating cereal', 'beep boop', 'youre the bot {p}', 'my mom says im real']], [/\b(sorry|sry|mb|my bad)\b/i, ['np', 'all good', 'happens']],
  [/\?$/, ['no idea', 'yes', 'nah', 'who knows', 'ask {r}']], [/./, ['lol', 'fr', 'true', 'facts', 'what', 'haha', '{p} is typing essays over here', 'focus {p}']],
];
export const QUICK = ['gg', 'Nice shot', 'Need backup', 'Push B', 'My bad', 'Sit down', 'Who is camping?', 'lol'];

export const ZONES = {
  drydock: [['shed', 0, 0, 8.5], ['gantry', -7, 0, 4], ['containers', -18, 0, 13], ['truck', 16, 0, 8], ['cranes', 16, 11, 6], ['north yard', 0, -20, 12], ['south yard', 0, 20, 12], ['west lane', -16, -14, 9], ['quay', 17, -12, 9]],
  market: [['fountain', 0, 0, 7], ['hotel', -15, 0, 9], ['spice shop', 14, -7, 6], ['textile shop', 14, 7, 6], ['back alley', 22, 0, 9], ['north arch', 0, -15, 7], ['south arch', 0, 15, 7], ['courtyard', 0, 23, 12], ['car park', 0, -23, 12]],
  station: [['lab', 0, 0, 10], ['lookout', 6, 2, 6], ['garage', 21, 0, 8], ['ice trench', -18, 0, 10], ['tanks', -14, -18, 8], ['helipad', 0, 20, 8], ['trucks', -10, 18, 6], ['north snow', 4, -18, 12], ['radio mast', 20, 14, 7]],
  railyard: [['shed', 0, 0, 12], ['wagons', -20, -20, 13], ['wagons', -20, 20, 13], ['bridge', -21, 0, 6], ['office', 22, 0, 10], ['containers', 22, -21, 11], ['trucks', 21, 24, 11], ['north yard', 0, -29, 10], ['south yard', 0, 29, 10]],
  villa: [['villa', 0, 0, 11], ['pool', 0, 18.5, 9], ['vines', -24, 7, 13], ['winery', -23.5, -24, 9], ['fountain', 0, -20, 9], ['guest house', 25.5, -1.5, 8], ['garden', 25, -22, 9], ['garage', 25, 19.5, 8], ['south yard', 0, 31, 9]],
  foundry: [['furnace', 0, 0, 13], ['mill', 27, 0, 11], ['coal yard', -26, 0, 11], ['tanks', -26, -24, 10], ['containers', 15, -22, 12], ['containers', 23, 22, 10], ['office', -15, 22, 8], ['trucks', -1, 22, 8], ['north yard', -4, -24, 10]],
  airfield: [['tower', 0, 0, 10], ['hangar', 28, -34, 14], ['hangar', 28, 34, 14], ['barracks', 29, 0, 14], ['plane', -31, 3, 12], ['runway', -33, -24, 15], ['helipad', -28, 34, 13], ['north yard', 0, -34, 13], ['south yard', 0, 34, 13]],
  frostholm: [['bridge', 0, 0, 8], ['inn', -14, 17, 9], ['shop', 13, 16, 9], ['church', 16, -15, 10], ['school', -14, -15, 9], ['square', 0, -30, 9], ['rink', 35, -36, 10], ['sawmill', -33, -20, 11], ['south yard', 0, 36, 11]],
  city: [['plaza', 0, 0, 10], ['bank', -24, -25, 14], ['arcade', 25, -25, 14], ['car park', -24, 25, 14], ['park', 25, 28, 14], ['hotel', -25, 0, 10], ['diner', 25, 0, 10], ['avenue', 0, -30, 11], ['avenue', 0, 30, 11]],
};
export function zoneName(map, x, z) {
  let best = 'mid', bd = 1.15;
  for (const [n, a, b, r] of ZONES[map]) { const d = Math.hypot(x - a, z - b) / r; if (d < bd) { bd = d; best = n; } }
  if (best !== 'mid' || Math.hypot(x, z) < 26) return best; return Math.abs(x) > Math.abs(z) ? (x < 0 ? 'west field' : 'east field') : z < 0 ? 'north yard' : 'south yard'; // the open ground round the outside
}
export const OUTER = ['west field', 'east field', 'north yard', 'south yard'];

export class Chatter {
  constructor(match, kind = false) { this.kind = kind; this.m = match; this.queue = []; this.next = 3; this.busy = new Map(); this.used = []; this.rowdy = 0; }

  line(kind, p, v = {}) {
    if (this.kind) return KIND[kind] ? this.fill(pick(KIND[kind]), p, v) : null;
    const t = T[kind]; if (!t) return null;
    const own = t[p.style] || [], pool = R() < 0.72 && own.length ? own : (t.any || own);
    if (!pool.length) return null;
    for (let i = 0; i < 6; i++) { const s = pick(pool); if (!this.used.includes(s)) { this.used.push(s); if (this.used.length > 26) this.used.shift(); return this.fill(s, p, v); } }
    return null;
  }
  fill(s, p, v) {
    const short = (n) => { const q = n.replace(/^[xX_i]+|[._xX]+$/g, '').split(/[_.\d]/)[0]; return (q.length > 2 ? q : n).toLowerCase(); };
    s = s.replace(/\{(\w+)\}/g, (_, k) => (k === 'who' || k === 'p' || k === 'r' ? short(v[k] || 'someone') : v[k] ?? ''));
    if (p.typo && R() < 0.12 && s.length > 8) { const i = 2 + ((R() * (s.length - 4)) | 0); s = s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2); }
    return p.lower ? s : s[0].toUpperCase() + s.slice(1);
  }
  // Someone types: people need time, and the living mostly keep shooting.
  say(e, text, { team = false, wait = 0.6, force = false } = {}) {
    if (!text || !e || e.isPlayer || (team && this.m.player && !this.m.friends(e, this.m.player))) return;
    if (this.busy.get(e.id) > this.m.time) return;
    if (!force && this.queue.length > 3) return;
    const at = this.m.time + wait + text.length * (0.045 + R() * 0.05);
    this.busy.set(e.id, at + 2); this.queue.push({ at, e, text, team });
  }
  react(kind, e, v, chance = 0.4, o = {}) { if (e && !e.isPlayer && R() < chance * e.p.talk) this.say(e, this.line(kind, e.p, { ping: e.p.ping, ...v }), o); }
  bots(f = () => true) { return this.m.ents.filter((e) => !e.isPlayer && f(e)); }
  anyone(f) { const b = this.bots(f); return b.length ? pick(b) : null; }

  on(ev) {
    const m = this.m, team = m.mode !== 'ffa';
    if (ev.t === 'live') { for (const e of this.bots()) { this.react('hello', e, {}, 0.3, { wait: R() * 5 }); } const e = this.anyone((x) => !team || !m.player || x.team === m.player.team); if (e) this.say(e, pick(this.kind ? KIND.mode : T.mode[m.mode]), { team, wait: 3 + R() * 4 }); }
    if (ev.t === 'kill') {
      const { a, v } = ev, zone = zoneName(m.map.id, (a || v).x, (a || v).z), who = a?.name;
      const memo = a ? (v.killedBy[a.id] || 0) : 0;
      if (a && a !== v) {
        if (memo >= 3) this.react('dieTo', v, { who, zone }, a.isPlayer ? 0.6 : 0.3);
        else if (WEAPONS[ev.w]?.scope) this.react('snipe', v, { who }, 0.3); else if (WEAPONS[ev.w]?.pellets) this.react('shotty', v, { who }, 0.35);
        else if (ev.w === 'ram') this.react('ran', v, { who }, 0.6); else if (ev.w === 'cannon' || ev.w === 'auto' || ev.w === 'mg') this.react('tanked', v, { who, zone }, 0.3, { team: team && R() < 0.5 });
        else if (ev.w === 'frag' || ev.w === 'thumper') this.react('nade', v, { who }, 0.4); else this.react('die', v, { who, zone }, a.isPlayer ? 0.24 : 0.12);
        if (ev.shut >= 4) this.react('shut', a, { who: v.name }, 0.6, { wait: 1.5 }); else if (a.streak >= 4 && a.streak % 2 === 0) this.react('streak', a, { n: a.streak, zone }, 0.5, { wait: 1.5 });
        else this.react('kill', a, { who: v.name, zone }, v.isPlayer ? 0.2 : 0.07, { wait: 1.6 });
        if (a.isPlayer && a.streak >= 3 && R() < 0.5) this.react('praise', this.anyone((e) => (team ? e.team === a.team : e !== v)), { who }, 0.8, { wait: 0.8, team });
      }
    }
    if (ev.t === 'flag' && ev.owner >= 0) {
      this.react('flagCap', ev.by && !ev.by.isPlayer ? ev.by : this.anyone((e) => e.team === ev.owner), { f: ev.name }, 0.35, { team: true });
      this.react('flagLost', this.anyone((e) => e.team !== ev.owner), { f: ev.name, zone: zoneName(m.map.id, ev.x, ev.z) }, 0.4, { team: true });
    }
    if (ev.t === 'vboom' && ev.a) this.react('wreck', ev.a, { zone: zoneName(m.map.id, ev.v.x, ev.v.z) }, 0.7, { wait: 1.2 }); if (ev.t === 'revive') this.react('revived', ev.e, {}, ev.by.isPlayer ? 0.7 : 0.25, { team: true, wait: 1 });
    if (ev.t === 'lead') { this.react(ev.up ? 'ahead' : 'behind', this.anyone((e) => (ev.up ? e.team === ev.team : e.team !== ev.team)), {}, 0.7, { team }); }
    if (ev.t === 'last') this.react('close', this.anyone(), {}, 1);
    if (ev.t === 'over') { this.queue.length = 0; this.busy.clear(); for (const e of this.bots()) this.react(m.won(e) ? 'win' : 'lose', e, {}, 0.95, { wait: 0.8 + R() * 6, force: true }); }
  }

  // The human typed something: one or two people answer.
  heard(text) {
    const p = this.m.player, pool = this.kind ? KIND.reply : REPLY.find(([r]) => r.test(text))[1];
    const n = R() < 0.35 ? 2 : 1, seen = new Set();
    for (let i = 0; i < n; i++) {
      const e = this.anyone((x) => !seen.has(x) && x.p.style !== 'quiet'); if (!e) return; seen.add(e);
      this.busy.delete(e.id); this.say(e, this.fill(pick(pool), e.p, { p: p.name, r: this.anyone()?.name }), { wait: 0.7 + i * 1.6, force: true });
    }
  }

  talk() { // small talk between two or three people
    if (this.kind) return;
    const s = this.m.ents.filter((e) => !e.isPlayer).sort(() => R() - 0.5), k = pick(TALKS);
    if (s.length < 3 || this.lastTalk === k) return; this.lastTalk = k;
    const by = { a: s[0], b: s[1], c: s[2] }; let at = this.m.time + 0.5;
    for (const [w, t] of k) {
      const e = by[w], text = this.fill(t.replace('{b}', by.b.name).replace('{c}', by.c.name).replace('{lb}', by.b.p.level).replace('{tag}', by.b.p.clan || 'nobody').replace('{zone}', pick(ZONES[this.m.map.id])[0]), e.p, { p: this.m.player?.name || 'you' });
      at += 1.3 + text.length * 0.07; this.queue.push({ at, e, text, team: false });
    }
  }

  step() {
    const t = this.m.time;
    if (t > this.next) { this.next = t + 22 + R() * 26; if (this.m.state === 'live') this.talk(); }
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].at <= t) { const q = this.queue.splice(i, 1)[0]; this.m.emit({ t: 'chat', from: q.e, text: q.text, team: q.team }); }
  }
}

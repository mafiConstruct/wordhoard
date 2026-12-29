// WORDHOARD test: headless simulations with a simple policy.
const V = require('./verbo.js');

let fails = 0;
let checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log('FAIL:', msg); } }

// 1. Deterministic traits
ok(V.traits('ember').growth === V.traits('ember').growth, 'deterministic traits');
ok(V.familyOf('ember') === 'light', 'ember is light, got ' + V.familyOf('ember'));
ok(V.familyOf('salt') === 'water', 'salt is water');
ok(V.familyOf('bark') === 'earth', 'bark is earth');
ok(V.familyOf('flint') === 'stone', 'flint is stone');
ok(V.blend('ember', 'frost') === 'embost', 'blend ember+frost = ' + V.blend('ember', 'frost'));

// 2. Same seed, same game
{
  const a = V.newGame('fixed-test'), b = V.newGame('fixed-test');
  ok(JSON.stringify(a.pouch) === JSON.stringify(b.pouch), 'same seed -> same pouch: ' + JSON.stringify(a.pouch));
}

// 3. Simple player policy: water, shelter, plant, graft sometimes
function playRun(code, grafty) {
  const g = V.newGame(code);
  const events = [];
  while (!g.over) {
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const p = g.beds[i];
      if (p && p.water === 0 && (p.traits.thirst > 0 || p.stage < 4)) V.water(g, i);
    }
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const p = g.beds[i];
      if (p && !p.sheltered && g.forecast - p.traits.hardiness >= 1 && p.health <= 3) V.shelter(g, i);
    }
    if (grafty && g.actions >= 2) {
      const grown = g.beds.map((p, i) => p && p.stage >= 2 ? i : -1).filter(i => i >= 0);
      if (grown.length >= 2 && g.rng() < 0.7) {
        const w = V.graft(g, grown[0], grown[1]);
        events.push('graft:' + w);
      }
    }
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const planted = g.beds.filter(Boolean).length;
      if (!g.beds[i] && g.pouch.length && planted < 6) V.plantAt(g, i, g.pouch[0]);
    }
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const p = g.beds[i];
      if (p && p.stage >= 2 && !p.lit) { V.light(g, i); }
    }
    V.endDay(g);
  }
  return { g, events };
}

const endings = {};
let poems = 0, graftRuns = 0, minDays = 99, maxDays = 0;
for (let i = 0; i < 60; i++) {
  const { g, events } = playRun('sim-' + i, i % 2 === 0);
  ok(g.over, 'run ' + i + ' ended');
  ok(g.ending && g.ending.title, 'run ' + i + ' has ending');
  ok(g.ending.lines.length >= 2, 'run ' + i + ' poem has lines');
  endings[g.ending.title] = (endings[g.ending.title] || 0) + 1;
  if (g.bloomed > 0) poems++;
  if (g.grafts > 0) graftRuns++;
  minDays = Math.min(minDays, g.ending.days); maxDays = Math.max(maxDays, g.ending.days);
  if (i < 3) {
    console.log('--- run', i, '(' + g.code + '):', g.ending.title, '| bloomed:', g.bloomed, '| grafts:', g.grafts, '| diversity:', g.ending.diversity);
    console.log(g.ending.lines.map(l => '    ' + l).join('\n'));
  }
}
console.log('---');
console.log('60 runs | endings:', JSON.stringify(endings));
console.log('runs with poem:', poems, '| runs with grafts:', graftRuns, '| days min/max:', minDays, maxDays);
ok(poems >= 45, 'most runs bloom something (' + poems + '/60)');
ok(graftRuns >= 10, 'grafts are frequent (' + graftRuns + '/60)');
ok(endings['Silence'] === undefined || endings['Silence'] <= 10, 'silence is rare with decent play');

// 4. Total neglect -> silence or almost nothing
{
  const g = V.newGame('neglect');
  while (!g.over) V.endDay(g);
  ok(['Silence', 'Almost nothing'].includes(g.ending.title), 'neglect -> ' + g.ending.title);
  console.log('total neglect:', g.ending.title);
}


// 7. Words have weather
{
  // night words shrug off frost; flame words suffer extra
  const g = V.newGame('weather-frost');
  V.plantAt(g, 0, 'snow');   // night theme
  V.plantAt(g, 1, 'ember');  // flame theme
  g.actions = 3; g.forecast = 1;
  // frostDamage predicts the night exactly, so the UI can warn honestly
  ok(V.frostDamage(g, g.beds[0]) === 0, 'snow takes 0 from frost 1');
  ok(V.frostDamage(g, g.beds[1]) === 2, 'ember takes 2 from frost 1, got ' + V.frostDamage(g, g.beds[1]));
  g.forecast = 0;
  ok(V.frostDamage(g, g.beds[1]) === 0, 'no frost, no damage');
  g.forecast = 1;
  V.endDay(g);
  const snow = g.beds[0], ember = g.beds[1];
  ok(snow && snow.health === 4, 'snow unharmed by frost 1, health ' + (snow && snow.health));
  ok(ember && ember.health === 2, 'ember takes extra frost damage, health ' + (ember && ember.health));
}
{
  // wet words freeze harder: watering into a frost night is a gamble
  const g = V.newGame('weather-wet');
  V.plantAt(g, 0, 'fern');   // a word that is neither night nor flame — beds 0 and 3: different rows, no splash
  V.plantAt(g, 3, 'fern');
  g.actions = 3; g.forecast = 1;
  const dry = V.frostDamage(g, g.beds[0]);
  V.water(g, 3);             // wet the second one
  const wet = V.frostDamage(g, g.beds[3]);
  ok(wet === dry + 1, 'wet word takes one more bite: dry ' + dry + ', wet ' + wet);
  const before = g.beds[3].health;
  V.endDay(g);
  ok(g.beds[3] && g.beds[3].health === before - wet, 'the night applies the predicted wet bite, health ' + (g.beds[3] && g.beds[3].health));
  ok(g.beds[0] && g.beds[0].health === 4 - dry, 'the dry word takes only the plain bite, health ' + (g.beds[0] && g.beds[0].health));
  ok(g.log.some(l => l.includes('froze harder')), 'the log names the wet bite');
}
{
  // tide words hold water (3 nights per watering); others get 2
  const g = V.newGame('weather-tide');
  V.plantAt(g, 0, 'river');  // tide
  V.plantAt(g, 3, 'peat');   // loam, different row
  V.water(g, 0); V.water(g, 3);
  ok(g.beds[0].water === 3, 'river holds 3 water, got ' + g.beds[0].water);
  ok(g.beds[3].water === 2, 'peat holds 2 water, got ' + g.beds[3].water);
}
{
  // a lit flame word grows 3 per night (base 1 + light 1 + flame 1)
  const g = V.newGame('weather-flame');
  V.plantAt(g, 0, 'ember');
  V.water(g, 0); V.light(g, 0);
  g.forecast = 0; V.endDay(g);
  ok(g.beds[0].progress === 3, 'lit ember progressed 3, got ' + g.beds[0].progress);
}
{
  // a lamp lights the whole row for the night
  const g = V.newGame('lamp-row');
  V.plantAt(g, 0, 'snow'); V.plantAt(g, 1, 'ivy'); V.plantAt(g, 4, 'peat');
  V.light(g, 0);
  ok(g.beds[0].lit && g.beds[1].lit, 'lamp lights row mates');
  ok(!g.beds[4].lit, 'lamp does not reach another row');
}
{
  // a night word shuns the light: lit, it still grows 1 per night
  const g = V.newGame('weather-nightlight');
  V.plantAt(g, 0, 'snow');
  V.water(g, 0); V.light(g, 0);
  g.forecast = 0; V.endDay(g);
  ok(g.beds[0].progress === 1, 'lit snow progressed 1, got ' + g.beds[0].progress);
}
// 8. The poem remembers
{
  // a word that took frost and lived is marked
  const g = V.newGame('scar-test');
  V.plantAt(g, 0, 'ember');
  g.forecast = 1; V.endDay(g);
  ok(g.scarred.ember === true, 'ember carries a scar');
}
{
  // graft records parents
  const g = V.newGame('parents-test');
  V.plantAt(g, 0, 'ember'); V.plantAt(g, 1, 'frost');
  g.beds[0].stage = 2; g.beds[1].stage = 2;
  const w = V.graft(g, 0, 1);
  ok(w && g.parents[w] && g.parents[w].join('+') === 'ember+frost', 'parents of ' + w + ': ' + JSON.stringify(g.parents[w]));
}
{
  // a bloomed scarred word gets its own verse
  const g = V.newGame('scar-poem');
  V.plantAt(g, 0, 'ember');
  g.sky = g.sky.map(() => 0); // calm season; only night 1 bites
  g.forecast = 1;
  while (!g.over) {
    if (g.actions > 0 && g.beds[0]) V.water(g, 0);
    V.endDay(g);
  }
  // the thaw asks the engine which line is the hero's, never its words
  const hero = g.ending.hero;
  ok(hero && hero.includes('ember') && g.ending.lines.includes(hero), 'poem names the scarred word: ' + JSON.stringify(g.ending.lines));
}
// 9. The sky is dealt with the game and never moves
{
  const a = V.newGame('seed-2xk5l0'), b = V.newGame('seed-2xk5l0');
  ok(JSON.stringify(a.sky) === JSON.stringify(b.sky), 'same seed, same sky');
  ok(JSON.stringify(a.sky.slice(0, 8)) === '[1,0,0,0,2,1,1,2]', 'seed-2xk5l0 opens ' + JSON.stringify(a.sky.slice(0, 8)) + ' (pinned: UI tests play this weather)');
  ok(a.forecast === 1, 'night 1 forecast comes from the sky');
  // play consumes rng (water, shelter, wind) but the sky does not move
  const g = V.newGame('seed-2xk5l0');
  V.plantAt(g, 0, g.pouch[0]);
  for (let n = 1; n <= 6 && !g.over; n++) {
    ok(g.forecast === g.sky[g.day - 1], 'night ' + n + ' forecast = sky[' + (g.day - 1) + ']');
    if (g.actions > 0 && g.beds[0]) V.water(g, 0);
    V.endDay(g);
  }
  ok(g.day > 1 && g.forecast === g.sky[g.day - 1], 'sky still authoritative after rng-consuming nights');
}
// 10. The frost that kills freezes the bed for two nights
{
  const g = V.newGame('freeze-test');
  g.sky = g.sky.map(() => 0); g.sky[0] = 3; g.forecast = 3;
  V.plantAt(g, 0, 'ember'); // flame, hardiness 0: takes 4 on a force-3 night
  V.endDay(g);
  ok(g.beds[0] === null && g.lost.includes('ember'), 'ember died on the force-3 night');
  ok(g.frozenBeds[0] === 3, 'bed frozen through night 3, got ' + g.frozenBeds[0]);
  const before = g.pouch.length;
  const r = V.plantAt(g, 0, 'crow');
  ok(r === false && g.beds[0] === null && g.pouch.length === before && g.actions === 3, 'planting in a frozen bed is refused without cost');
  V.endDay(g); // night 2 -> 3: still frozen
  ok(V.plantAt(g, 0, 'crow') === false && g.beds[0] === null, 'still frozen on night 3');
  V.endDay(g); // night 3 -> 4: the thaw
  const r2 = V.plantAt(g, 0, 'crow');
  ok(r2 !== false && g.beds[0] && g.beds[0].word === 'crow', 'bed takes root again after the thaw');
}
{
  // thirst does not freeze a bed
  const g = V.newGame('thirst-nofreeze');
  g.sky = g.sky.map(() => 0); g.forecast = 0;
  V.plantAt(g, 0, 'marrow'); // thirst 1
  let diedAt = 0;
  while (!g.over && g.beds[0]) { V.endDay(g); if (!g.beds[0]) diedAt = g.day - 1; }
  ok(diedAt > 0, 'marrow died of thirst on night ' + diedAt);
  ok(Object.keys(g.frozenBeds).length === 0, 'a thirsty death leaves no frozen bed');
}
// 11. Graft refuses anything below stem stage, like the garden says
{
  const g = V.newGame('graft-bar');
  g.sky = g.sky.map(() => 0); g.forecast = 0;
  V.plantAt(g, 0, 'marrow'); V.plantAt(g, 1, 'crow');
  g.beds[0].stage = 1; g.beds[1].stage = 1; // two sprouts
  const r = V.graft(g, 0, 1);
  ok(r === null && g.beds[0] && g.beds[1] && g.grafts === 0, 'sprouts cannot be grafted');
  g.beds[0].stage = 2; g.beds[1].stage = 2; g.actions = 3;
  const r2 = V.graft(g, 0, 1);
  ok(r2 !== null && g.grafts === 1, 'two stems graft into a new word');
}
{
  // la semilla que vuelve es una palabra nueva si al jardín le quedan; si no, la misma
  const g = V.newGame('semilla-a');
  g.forecast = 0;
  V.plantAt(g, 0, 'ember');
  g.beds[0].stage = 4; g.beds[0].progress = 99; g.beds[0].water = 1;
  const stockAntes = g.windStock.length;
  V.endDay(g);
  ok(g.poem.length === 1 && g.poem[0] === 'ember', 'the bloom still goes to the poem');
  ok(g.windStock.length === stockAntes - 1 && g.pouch[g.pouch.length - 1] !== 'ember', 'the seed that comes back is a word the garden had not dealt');
  const vacio = V.newGame('semilla-b');
  vacio.forecast = 0;
  vacio.windStock = [];
  V.plantAt(vacio, 0, 'ember');
  vacio.beds[0].stage = 4; vacio.beds[0].progress = 99; vacio.beds[0].water = 1;
  V.endDay(vacio);
  ok(vacio.pouch[vacio.pouch.length - 1] === 'ember', 'with no new words left, the same word comes back');
}

{
  // el poema trabaja de noche: el premio es la noche en que se cierra un verso
  const con = V.newGame('bonus-a');
  con.forecast = 0;
  con.poem = ['ember'];
  con.bloomRecords = [{ word: 'ember', grafted: false, theme: 'flame' }];
  V.plantAt(con, 0, 'ash');
  con.beds[0].stage = 4; con.beds[0].progress = 99; con.beds[0].water = 1;
  V.endDay(con);
  ok(con.poem.length === 2 && con.actions === V.ACTIONS_PER_DAY + 1 && con.bonus === true, 'the night a verse closes starts with one more action');
  V.endDay(con);
  ok(con.actions === V.ACTIONS_PER_DAY && con.bonus === false, 'the next night, with nothing new closed, keeps three actions');
  const sin = V.newGame('bonus-b');
  sin.forecast = 0;
  sin.poem = ['ember', 'crow'];
  sin.bloomRecords = [{ word: 'ember', grafted: false }, { word: 'crow', grafted: false }];
  V.endDay(sin);
  ok(sin.actions === V.ACTIONS_PER_DAY && sin.bonus === false, 'with no verse closing there is no extra action');
  // dos versos cerrados del mismo tema pagan dos, no cuatro
  const mismo = V.newGame('bonus-c');
  mismo.poem = ['ember', 'ash', 'anvil', 'flint'];
  mismo.bloomRecords = mismo.poem.map(w => ({ word: w, grafted: false }));
  const gv = V.groupVerses(mismo);
  ok(gv.closedThemes.length === 1 && V.closedThemeCount(mismo) === 1, 'two closed verses of one theme pay once');
}

{
  // la semilla que vuelve es una palabra nueva si al jardín le quedan; si no, la misma
  const g = V.newGame('semilla-a');
  g.forecast = 0;
  V.plantAt(g, 0, 'ember');
  g.beds[0].stage = 4; g.beds[0].progress = 99; g.beds[0].water = 1;
  const stockAntes = g.windStock.length;
  V.endDay(g);
  ok(g.poem.length === 1 && g.poem[0] === 'ember', 'the bloom still goes to the poem');
  ok(g.windStock.length === stockAntes - 1 && g.pouch[g.pouch.length - 1] !== 'ember', 'the seed that comes back is a word the garden had not dealt');
  const vacio = V.newGame('semilla-b');
  vacio.forecast = 0;
  vacio.windStock = [];
  V.plantAt(vacio, 0, 'ember');
  vacio.beds[0].stage = 4; vacio.beds[0].progress = 99; vacio.beds[0].water = 1;
  V.endDay(vacio);
  ok(vacio.pouch[vacio.pouch.length - 1] === 'ember', 'with no new words left, the same word comes back');
}

{
  // hoard value counts distinct words, and a bloomed born word is worth three
  const g = V.newGame('hoard-a');
  g.poem = ['ember', 'ivy', 'owl']; g.bloomRecords = g.poem.map(word=>({word,grafted:false})); g.vigorous = {}; V.finish(g);
  ok(g.ending.value === 5 && g.ending.born === 0, 'plain blooms count once, plus the closed verse');
  const h = V.newGame('hoard-b');
  h.poem = ['ember', 'ivy', 'owl']; h.vigorous = { ivy: true }; h.bloomRecords=h.poem.map(word=>({word,grafted:word==='ivy'})); V.finish(h);
  ok(h.ending.born === 1 && h.ending.value === 7 && h.ending.bloomed === 0, 'one born bloom is worth three: 3 words + 2 for the born + 2 for the closed verse = 7');
  const k = V.newGame('hoard-c');
  k.poem = V.LEXICON.slice(0, 11); k.bloomRecords = k.poem.map((w, i) => ({ word: w, grafted: i < 4 })); V.finish(k);
  ok(k.ending.value >= 19 && k.ending.title === 'The hoard sings', 'born blooms lift the title past 19');
  const corto = V.newGame('hoard-c3');
  corto.poem = ['ember', 'ivy', 'owl', 'elm']; corto.vigorous = { ivy: true, owl: true }; corto.bloomRecords=corto.poem.map(word=>({word,grafted:word==='ivy'||word==='owl'})); V.finish(corto);
  ok(corto.ending.value < 19 && corto.ending.title !== 'The hoard sings', 'below 19 the hoard does not sing');
  const dup = V.newGame('hoard-e');
  dup.poem = ['salt','salt','salt','salt','salt','salt']; dup.bloomRecords = dup.poem.map(word=>({word,grafted:false})); V.finish(dup);
  ok(dup.ending.value === 1 && dup.ending.title === 'Almost nothing', 'six blooms of one word are worth one word');
  const z = V.newGame('hoard-d'); z.poem = []; V.finish(z);
  ok(z.ending.value === 0 && z.ending.title === 'Silence', 'no blooms, no value');
}
{
  const g=V.newGame('salt-collision');
  g.pouch=['salt','sap','silt'];
  V.plantAt(g,0,'salt'); g.beds[0].stage=4;g.beds[0].health=20;g.forecast=0;V.endDay(g);
  ok(g.bloomRecords[0].grafted===false,'plain salt records its origin at bloom');
  V.plantAt(g,0,'salt'); // another plain salt planted BEFORE the name is grafted
  const oldPlant=g.beds[0];
  V.plantAt(g,1,'sap');V.plantAt(g,2,'silt');g.beds[1].stage=2;g.beds[2].stage=2;g.actions=3;
  ok(V.graft(g,1,2)==='salt','collision really produces existing salt');
  V.finish(g);ok(g.ending.value===1&&g.ending.born===0,'grafting salt cannot revalue its earlier bloom');
  ok(!g.ending.lines.some(line=>line.includes('child of')||line.includes('never heard')), 'unbloomed graft cannot rewrite the earlier plain bloom verse');
  g.over=false;oldPlant.stage=4;oldPlant.health=20;g.forecast=0;V.endDay(g);
  ok(g.bloomRecords.length===2&&!g.bloomRecords[1].grafted,'plain plant retains origin after same-name graft');
  g.over=false;V.plantAt(g,1,'salt');g.beds[1].stage=4;g.beds[1].health=20;g.forecast=0;V.endDay(g);V.finish(g);
  ok(g.ending.value===3&&g.ending.born===1,'repeating one word cannot farm value: 1 distinct word + 2 for the born = 3');
  ok(g.ending.lines.some(line=>line.includes('child of «sap» and «silt»')), 'grafted bloom carries the parents actually planted');
  g.parents.salt=['elm','owl']; V.finish(g);
  ok(g.ending.lines.some(line=>line.includes('child of «sap» and «silt»')), 'later name metadata cannot rewrite recorded bloom parents');
}
{
  const g=V.newGame('theme-origin');g.pouch=['salt','sap','silt'];
  V.plantAt(g,0,'salt');V.water(g,0);
  V.plantAt(g,1,'sap');V.plantAt(g,2,'silt');g.beds[1].stage=2;g.beds[2].stage=2;g.actions=3;
  V.graft(g,1,2); V.water(g,0);
  ok(g.beds[0].water===3 && V.plantTheme(g.beds[0],g)==='tide','existing salt keeps tide water capacity after salt graft');
  V.plantAt(g,1,'salt');ok(V.plantTheme(g.beds[1],g)==='leaf','new salt graft receives first parent leaf theme');
  g.beds[0].stage=4;g.beds[0].health=20;g.forecast=0;V.endDay(g);
  ok(g.bloomRecords[0].theme==='tide','bloom stores its plant theme');
  // A second copy scars, survives that night, and then dies. The first bloom was never scarred.
  const h=V.newGame('scar-origin');h.pouch=['salt'];V.plantAt(h,0,'salt');h.beds[0].stage=4;h.forecast=0;V.endDay(h);
  V.plantAt(h,0,'salt');h.beds[0].health=2;h.forecast=1;V.endDay(h);h.forecast=1;V.endDay(h);V.finish(h);
  ok(h.lost.includes('salt')&&!h.ending.hero,'unscarred bloom cannot inherit a later dead copy scar');
  h.over=false;h.frozenBeds={};V.plantAt(h,0,'salt');h.beds[0].stage=4;h.beds[0].health=20;h.forecast=1;V.endDay(h);V.finish(h);
  ok(h.bloomRecords.some(r=>r.scarred)&&!!h.ending.hero,'a genuinely scarred bloom earns its own verse');
}

// 12. A born word refuses a second graft: the night is better spent on a bloom
{
  const g = V.newGame('graft-line');
  g.pouch = ['elm', 'silt', 'frost', 'bark'];
  V.plantAt(g, 0, 'elm'); V.plantAt(g, 1, 'silt');
  for (let n = 0; n < 4; n++) {
    g.actions = 9;
    for (const bed of [0, 1]) { V.water(g, bed); V.light(g, bed); }
    V.endDay(g);
    if (g.beds[0] && g.beds[0].stage >= 2 && g.beds[1] && g.beds[1].stage >= 2) break;
  }
  ok(g.beds[0] && g.beds[0].stage >= 2 && g.beds[1] && g.beds[1].stage >= 2, 'two grown stems for the first graft');
  g.actions = 3;
  const born = V.graft(g, 0, 1);
  ok(!!born, 'first graft makes a word: ' + born);
  ok(g.vigorous[born] === true, 'the born word arrives vigorous');
  V.plantAt(g, 2, born);
  ok(g.beds[2] && g.beds[2].grafted === true && g.beds[2].stage === 0 && g.beds[2].progress === 2, 'a born word is planted as a sprout with a head start');
  V.plantAt(g, 3, 'bark');
  g.beds[2].stage = 2; g.beds[3].stage = 2;
  ok(g.beds[2].stage === 2 && g.beds[3].stage === 2, 'born word and fresh word both stand as stems');
  const before = g.actions;
  const second = V.graft(g, 2, 3);
  ok(second === null, 'a born word refuses a second graft');
  ok(g.actions === before && g.beds[2] && g.beds[3], 'the refusal costs nothing: both stems stay');
}

// 13. The first born word explains what it is worth, once
{
  const g = V.newGame('graft-hint');
  g.pouch = ['elm', 'silt', 'frost', 'bark'];
  V.plantAt(g, 0, 'elm'); V.plantAt(g, 1, 'silt');
  for (let n = 0; n < 4; n++) {
    g.actions = 9;
    for (const bed of [0, 1]) { V.water(g, bed); V.light(g, bed); }
    V.endDay(g);
    if (g.beds[0] && g.beds[0].stage >= 2 && g.beds[1] && g.beds[1].stage >= 2) break;
  }
  g.actions = 3;
  const born = V.graft(g, 0, 1);
  const hint = 'A born word is vigorous';
  const countHint = () => g.log.filter(l => l.indexOf(hint) > -1).length;
  ok(!!born && countHint() === 1, 'the first born word gets the hint, once: ' + countHint());
  V.plantAt(g, 2, 'bark'); V.plantAt(g, 3, 'frost');
  g.beds[2].stage = 2; g.beds[3].stage = 2;
  g.actions = 3;
  V.graft(g, 2, 3);
  ok(countHint() === 1, 'the hint is not repeated on later grafts: ' + countHint());
}

// a word the poem does not have
{
  // the closing line follows the garden, is deterministic, names nothing absent
  const policies = ['variety', 'naive', 'one', 'none'];
  const play = (code, kind) => {
    const g = V.newGame(code);
    while (!g.over) {
      let guard = 0;
      while (g.actions > 0 && guard++ < 20) {
        if (kind === 'none') break;
        const beds = g.beds.map((p, i) => ({ p, i })).filter(x => x.p);
        const dry = beds.find(x => x.p.water === 0 && x.p.stage < 4);
        if (dry) { V.water(g, dry.i); continue; }
        if (kind === 'one') {
          if (!g.beds[0] && g.pouch.length) { V.plantAt(g, 0, g.pouch[0]); continue; }
          break;
        }
        if (kind === 'naive') {
          const empty = g.beds.findIndex(b => !b);
          if (empty > -1 && g.pouch.length) { V.plantAt(g, empty, g.pouch[0]); continue; }
          break;
        }
        const doomed = beds.find(x => !x.p.sheltered && V.frostDamage(g, x.p) >= x.p.health);
        if (doomed) { V.shelter(g, doomed.i); continue; }
        const empty = g.beds.findIndex(b => !b);
        if (empty > -1 && g.pouch.length) {
          const fresh = g.pouch.filter(w => !g.poem.includes(w));
          if (!fresh.length) break;
          V.plantAt(g, empty, fresh[0]);
          continue;
        }
        break;
      }
      V.endDay(g);
    }
    return g;
  };
  const closingOf = lines => lines.filter(l => !l.includes('«') && l !== 'the thaw came.');
  const seen = new Set();
  for (let i = 0; i < 20; i++) {
    const g = play('close-' + i, policies[i % policies.length]);
    const lines = V.composePoem(g);
    const closing = closingOf(lines).join(' | ');
    ok(closing.length > 0, 'every garden gets a closing line');
    ok(closing.split(' | ').length === 1, 'one dry line');
    seen.add(closing);
    closingOf(lines).forEach(c => (c.match(/«[^»]+»/g) || []).forEach(w => {
      ok(lines.some(l => l !== c && l.includes(w)), 'closing names only words the poem has: ' + w);
    }));
  }
  ok(seen.size >= 6, 'twenty gardens give at least six different closings, got ' + seen.size);
  // the same seed and the same nights give the same closing
  const a = V.composePoem(play('close-same', 'variety'));
  const b = V.composePoem(play('close-same', 'variety'));
  ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, same poem: ' + JSON.stringify(a));
}

{
  // at least eight closing forms across many gardens
  const seen = new Set();
  const kinds = ['variety', 'naive', 'one', 'none'];
  for (let i = 0; i < 120; i++) {
    const g = V.newGame('forms-' + i);
    const kind = kinds[i % 4];
    while (!g.over) {
      let guard = 0;
      while (g.actions > 0 && guard++ < 20) {
        if (kind === 'none') break;
        const beds = g.beds.map((p, x) => ({ p, i: x })).filter(y => y.p);
        const dry = beds.find(x => x.p.water === 0 && x.p.stage < 4);
        if (dry) { V.water(g, dry.i); continue; }
        if (kind === 'one') {
          if (!g.beds[0] && g.pouch.length) { V.plantAt(g, 0, g.pouch[0]); continue; }
          break;
        }
        if (kind === 'naive') {
          const empty = g.beds.findIndex(b => !b);
          if (empty > -1 && g.pouch.length) { V.plantAt(g, empty, g.pouch[0]); continue; }
          break;
        }
        const doomed = beds.find(x => !x.p.sheltered && V.frostDamage(g, x.p) >= x.p.health);
        if (doomed) { V.shelter(g, doomed.i); continue; }
        const empty = g.beds.findIndex(b => !b);
        if (empty > -1 && g.pouch.length) {
          const fresh = g.pouch.filter(w => !g.poem.includes(w));
          if (!fresh.length) break;
          V.plantAt(g, empty, fresh[0]);
          continue;
        }
        break;
      }
      V.endDay(g);
    }
    V.composePoem(g).filter(l => !l.includes('«') && l !== 'the thaw came.').forEach(c => seen.add(c));
  }
  ok(seen.size >= 8, 'at least eight closing forms, got ' + seen.size);
}

// 30. The hero verse says what happened, and the thaw finds it by structure
{
  const formas = new Set();
  let conHeroe = 0;
  const play = g => {
    while (!g.over) {
      let guard = 0;
      while (g.actions > 0 && guard++ < 30) {
        const beds = g.beds.map((p, j) => ({ p, j })).filter(x => x.p);
        const dry = beds.find(x => x.p.water === 0 && x.p.stage < 4);
        if (dry) { const c = Math.floor(dry.j / 3) * 3 + 1; V.water(g, g.beds[c] ? c : dry.j); continue; }
        const empty = g.beds.findIndex(b => !b);
        if (empty > -1 && g.pouch.length) { V.plantAt(g, empty, g.pouch[0]); continue; }
        break;
      }
      V.endDay(g);
    }
    return g;
  };
  for (let i = 0; i < 20; i++) {
    const g = play(V.newGame('hero-test-' + i));
    if (g.ending.hero) { conHeroe++; formas.add(g.ending.hero.replace(/«[^»]+»/g, 'W')); }
  }
  ok(conHeroe >= 10, 'twenty gardens give a marked word to write about: ' + conHeroe);
  ok(formas.size >= 3, 'the hero verse varies with what happened: ' + [...formas].join(' | '));
  let semilla = null, a = null;
  for (let i = 0; i < 40 && !a; i++) { const g = play(V.newGame('hero-same-' + i)); if (g.ending.hero) { semilla = 'hero-same-' + i; a = g; } }
  const b = play(V.newGame(semilla));
  ok(!!semilla && a.ending.hero === b.ending.hero, 'two runs of one seed say the same line: ' + semilla);
  ok(a.ending.hero === V.heroVerse(a) && a.ending.lines.includes(a.ending.hero), 'the thaw finds the hero line by asking, not by reading its words');
}

// ---------- the word carried out of a winter ----------
{
  // with a carry, the word comes first and the rest of the winter is untouched:
  // same pouch behind it, same sky, same nights
  const plain = V.newGame('carry-base');
  const carried = V.newGame('carry-base', { word: 'ember', from: 'carry-from' });
  ok(carried.pouch[0] === 'ember', 'the carried word goes first: ' + JSON.stringify(carried.pouch));
  ok(JSON.stringify(carried.pouch.slice(1)) === JSON.stringify(plain.pouch), 'the pouch behind it is the same pouch');
  ok(JSON.stringify(carried.sky) === JSON.stringify(plain.sky), 'the sky is the same sky');
  ok(carried.carry && carried.carry.word === 'ember' && carried.carry.from === 'carry-from', 'the game remembers where it came from');
  ok(plain.carry === null, 'no carry, nothing to remember');
  ok(carried.pouch.length === plain.pouch.length + 1, 'exactly one more seed');
}
{
  // a word that has never been heard of still arrives: it is just a word
  const g = V.newGame('carry-odd', { word: 'zzz', from: 'x' });
  ok(g.pouch[0] === 'zzz');
  ok(typeof V.traits('zzz').growth === 'number');
}
{
  // it blooms like any other word and counts in the poem
  const g = V.newGame('carry-bloom', { word: 'ember', from: 'seed-old' });
  const bed = g.beds.findIndex(b => !b);
  V.plantAt(g, bed, 'ember');
  for (let n = 0; n < V.DAYS && !g.over; n++) {
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const p = g.beds[i];
      if (p && p.water === 0) V.water(g, i);
    }
    for (let i = 0; i < V.BEDS && g.actions > 0; i++) {
      const p = g.beds[i];
      if (p && !p.sheltered && g.forecast - p.traits.hardiness >= 1) V.shelter(g, i);
    }
    V.endDay(g);
  }
  ok(g.poem.includes('ember'), 'the carried word blooms and keeps: ' + JSON.stringify(g.poem));
  ok(g.ending.value >= 1, 'it is worth what any word is worth');
}

console.log('checks run: ' + checks);
console.log(fails === 0 ? 'MEMORY OK' : 'MEMORY FAILURES: ' + fails);
console.log(fails === 0 ? 'WEATHER OK' : 'WEATHER FAILURES: ' + fails);
console.log(fails === 0 ? 'ALL OK' : fails + ' FAILURES');

process.exit(fails === 0 ? 0 : 1);


// the row is a rule a player has to be shown: the first lamp that covers more
// than one word names them, the first sip that reaches a neighbour says so, and
// neither line comes back later in the same run
{
  // the first lamp over a row names the words it covers, once
  const g = V.newGame('row-lamp');
  V.plantAt(g, 3, g.pouch[0]); V.plantAt(g, 4, g.pouch[0]); V.plantAt(g, 5, g.pouch[0]);
  const words = [g.beds[3].word, g.beds[4].word, g.beds[5].word];
  V.light(g, 4);
  const line = g.log.filter(l => /the lamp covers the row/.test(l));
  ok(line.length, 1);
  words.forEach(w => ok(line[0].includes('«' + w + '»'), 'names ' + w));
  V.light(g, 3);
  ok(g.log.filter(l => /the lamp covers the row/.test(l)).length, 1, 'not repeated');
}

{
  // a lamp over a single word stays quiet
  const g = V.newGame('row-lamp-one');
  V.plantAt(g, 0, g.pouch[0]);
  V.light(g, 0);
  ok(g.log.filter(l => /the lamp covers the row/.test(l)).length, 0);
}

{
  // the first watering that reaches a neighbour says so, once
  const g = V.newGame('row-sip');
  V.plantAt(g, 0, g.pouch[0]); V.plantAt(g, 1, g.pouch[0]);
  V.water(g, 0);
  const line = g.log.filter(l => /the water reaches along the row/.test(l));
  ok(line.length, 1);
  ok(line[0].includes('«' + g.beds[1].word + '»'));
  V.water(g, 1);
  ok(g.log.filter(l => /the water reaches along the row/.test(l)).length, 1, 'not repeated');
}

{
  // watering a bed with no neighbour stays quiet
  const g = V.newGame('row-sip-one');
  V.plantAt(g, 3, g.pouch[0]);
  V.water(g, 3);
  ok(g.log.filter(l => /the water reaches along the row/.test(l)).length, 0);
}

// the closing line comes from what happened in the garden, not from a dominant
// family: at least eight forms, one dry line, deterministic, and it never names

/* WORDHOARD — a greenhouse of words
   Game engine. No DOM: pure logic, testable in node.
   Author: Mafalda. Nov 2026. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VERBO = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- RNG ----------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---------- Lexicon ----------
  // Seed words of the world. Criterion: concrete texture, no big abstractions.
  const LEXICON = [
    'ember', 'acorn', 'ivy', 'orchard', 'echo', 'owl', 'ash', 'elm', 'anvil', 'inlet',
    'loam', 'moss', 'mist', 'nest', 'north', 'river', 'salt', 'sap', 'silt', 'reed',
    'rain', 'lantern', 'marrow', 'nettle', 'snow', 'bark', 'burrow', 'dawn', 'grove',
    'peat', 'pollen', 'tinder', 'thorn', 'dew', 'bramble', 'grain', 'turf', 'bole',
    'flint', 'frost', 'hollow', 'coal', 'crow', 'kettle', 'wick', 'quartz', 'husk',
    'furrow', 'cinder', 'wren', 'yarrow',
    // salto 9: el léxico crece a 120 comunes, para que cincuenta inviernos
    // sigan mostrando palabras nuevas
    'spark', 'torch', 'blaze', 'fire', 'hearth', 'forge', 'brand', 'candle', 'amber', 'iron',
    'oven', 'oil', 'fern', 'birch', 'willow', 'vine', 'petal', 'oak', 'alder', 'elder',
    'olive', 'dusk', 'moon', 'star', 'shadow', 'dark', 'chill', 'hush', 'gloom', 'ice',
    'feather', 'talon', 'beak', 'plume', 'perch', 'flock', 'egg', 'eagle', 'osprey', 'wave',
    'foam', 'brook', 'pool', 'creek', 'spray', 'tide', 'oar', 'oyster', 'eel', 'eddy',
    'clay', 'clod', 'root', 'tuber', 'soil', 'straw', 'earth', 'oat', 'onion', 'gravel',
    'slate', 'marble', 'chalk', 'shale', 'basalt', 'cobble', 'agate', 'ore', 'urn',
  ];
  const RARE = ['word', 'seed', 'shelter', 'name', 'verb'];

  // ---------- Themes: what a word is ABOUT (not how it sounds) ----------
  // Hand-authored over the lexicon; grafted words inherit their first parent's theme.
  const THEME_MAP = {
    ember: 'flame', ash: 'flame', tinder: 'flame', coal: 'flame', cinder: 'flame',
    wick: 'flame', lantern: 'flame', kettle: 'flame', anvil: 'flame',
    river: 'tide', rain: 'tide', mist: 'tide', dew: 'tide', inlet: 'tide',
    silt: 'tide', reed: 'tide', salt: 'tide',
    acorn: 'leaf', elm: 'leaf', bark: 'leaf', bole: 'leaf', grove: 'leaf',
    orchard: 'leaf', sap: 'leaf', ivy: 'leaf', thorn: 'leaf', bramble: 'leaf',
    nettle: 'leaf', yarrow: 'leaf', pollen: 'leaf', grain: 'leaf',
    loam: 'loam', peat: 'loam', turf: 'loam', moss: 'loam', furrow: 'loam', husk: 'loam',
    snow: 'night', frost: 'night', north: 'night', echo: 'night', hollow: 'night',
    dawn: 'night', marrow: 'night',
    owl: 'wing', crow: 'wing', wren: 'wing', nest: 'wing', burrow: 'wing',
    flint: 'stone', quartz: 'stone',
    // salto 9: las palabras nuevas, cada una con su tema
    spark: 'flame', torch: 'flame', blaze: 'flame', fire: 'flame', hearth: 'flame', forge: 'flame',
    brand: 'flame', candle: 'flame', amber: 'flame', iron: 'flame', oven: 'flame', oil: 'flame',
    wave: 'tide', foam: 'tide', brook: 'tide', pool: 'tide', creek: 'tide', spray: 'tide',
    tide: 'tide', oar: 'tide', oyster: 'tide', eel: 'tide', eddy: 'tide',
    fern: 'leaf', birch: 'leaf', willow: 'leaf', vine: 'leaf', petal: 'leaf', oak: 'leaf',
    alder: 'leaf', elder: 'leaf', olive: 'leaf',
    clay: 'loam', clod: 'loam', root: 'loam', tuber: 'loam', soil: 'loam', straw: 'loam',
    earth: 'loam', oat: 'loam', onion: 'loam',
    dusk: 'night', moon: 'night', star: 'night', shadow: 'night', dark: 'night', chill: 'night',
    hush: 'night', gloom: 'night', ice: 'night',
    feather: 'wing', talon: 'wing', beak: 'wing', plume: 'wing', perch: 'wing', flock: 'wing',
    egg: 'wing', eagle: 'wing', osprey: 'wing',
    gravel: 'stone', slate: 'stone', marble: 'stone', chalk: 'stone', shale: 'stone', basalt: 'stone',
    cobble: 'stone', agate: 'stone', ore: 'stone', urn: 'stone',
  };
  function themeOf(w, state) {
    return (state && state.bornThemes && state.bornThemes[w]) || THEME_MAP[w] || 'loam';
  }

  function plantTheme(p, state) { return p.theme || themeOf(p.word, state); }

  // ---------- Traits derived from the word itself ----------
  const VOWELS = 'aeiou';
  function traits(word) {
    const w = word.toLowerCase();
    const letters = [...w];
    const vowels = letters.filter(c => VOWELS.includes(c)).length;
    const hardHits = (w.match(/ck|qu|[kjqxz]/g) || []).length;
    return {
      growth: Math.min(6, 2 + Math.floor(w.length / 3)), // nights from stem to bloom
      thirst: vowels >= 4 ? 2 : vowels >= 2 ? 1 : 0,     // damage per dry night
      hardiness: Math.min(3, hardHits),                  // frost it shrugs off alone
      fam: familyOf(w),
    };
  }
  function familyOf(w) {
    const c = [...(w || '').toLowerCase()][0] || '';
    if ('aeiou'.includes(c)) return 'light';
    if ('lmnrs'.includes(c)) return 'water';
    if ('bdgpt'.includes(c)) return 'earth';
    return 'stone';
  }
  function blend(a, b) {
    const x = a.toLowerCase(), y = b.toLowerCase();
    return x.slice(0, Math.ceil(x.length / 2)) + y.slice(Math.floor(y.length / 2));
  }

  // ---------- State ----------
  const BEDS = 9, DAYS = 14, STAGES = ['seed', 'sprout', 'stem', 'bud', 'bloom'];
  const ACTIONS_PER_DAY = 3;

  // The sky is dealt with the game and never re-rolled: tonight's forecast is
  // a fact, and tomorrow's can be shown honestly. Frost draws live on their own
  // stream so showing the future never disturbs the world's other rolls.
  function frostFor(d, r) {
    if (d <= 3)  return r < 0.40 ? 1 : 0;
    if (d <= 8)  return r < 0.65 ? (1 + Math.floor(r * 2)) : 0;
    if (d <= 12) return r < 0.45 ? 1 : 0;
    return r < 0.30 ? 1 : 0;
  }
  const SKY_SALT = 1586;
  function dealSky(code) {
    const r = mulberry32(hashStr(code + ':sky' + SKY_SALT));
    const sky = [];
    for (let d = 1; d <= DAYS; d++) sky.push(frostFor(d, r()));
    return sky;
  }

  function newGame(seedCode, carry) {
    const code = (seedCode && String(seedCode).trim()) || ('seed-' + Math.floor(Math.random() * 1e9).toString(36));
    const rng = mulberry32(hashStr(code));
    const lex = LEXICON.slice();
    const pouch = [];
    for (let i = 0; i < 5; i++) pouch.push(lex.splice(Math.floor(rng() * lex.length), 1)[0]);
    if (rng() < 0.25) pouch.push(RARE[Math.floor(rng() * RARE.length)]);
    // the word carried out of the last winter is a word like any other: it goes
    // first in the pouch and changes nothing else, so the same seed still deals
    // the same nights, the same sky and the same pouch behind it
    let llevada = null;
    if (carry && typeof carry.word === 'string' && carry.word) {
      llevada = { word: carry.word, from: String(carry.from || '') };
      pouch.unshift(carry.word);
    }
    const state = {
      code, rng, day: 1, actions: ACTIONS_PER_DAY,
      beds: new Array(BEDS).fill(null),
      pouch, poem: [], bloomRecords: [], grafts: 0, bloomed: 0, vigorous: {}, lost: [], bornThemes: {}, carry: llevada,
      scarred: {}, parents: {}, frozenBeds: {},
      log: [], over: false, ending: null,
      windStock: lex.concat(RARE.filter(w => !pouch.includes(w))),
    };
    state.sky = dealSky(code);
    state.forecast = state.sky[0];
    return state;
  }

  function say(state, msg) { state.log.push('Night ' + state.day + ' — ' + msg); }

  function names(list) { return list.map(w => '«' + w + '»').join(', '); }

  function stageCost(t) { return Math.min(3, Math.max(1, t.growth - 2)); }

  function plantAt(state, bed, word) {
    if (state.frozenBeds && state.frozenBeds[bed] >= state.day) {
      say(state, 'the bed is still frozen; «' + word + '» would not take root.');
      return false;
    }
    const t = traits(word);
    const vig = !!state.vigorous[word];
    state.beds[bed] = { word, theme: themeOf(word, state), scarred: false, grafted: vig, parents: vig && state.parents[word] ? state.parents[word].slice() : null, stage: 0, progress: vig ? 2 : 0, water: 0, health: vig ? 5 : 4, age: 0, dry: 0, lit: false, sheltered: false, traits: t };
    state.pouch.splice(state.pouch.indexOf(word), 1);
    state.actions--;
    say(state, 'you planted «' + word + '».');
  }

  function water(state, bed) {
    // row watering: the chosen bed drinks fully; its row neighbors get a sip
    // a water word holds water well: one watering lasts longer
    state.beds[bed].water = plantTheme(state.beds[bed], state) === 'tide' ? 3 : 2;
    const row = Math.floor(bed / 3);
    for (const n of [bed - 1, bed + 1]) {
      if (n >= 0 && n < BEDS && Math.floor(n / 3) === row && state.beds[n]) {
        state.beds[n].water = Math.max(state.beds[n].water, 1);
      }
    }
    state.actions--;
    // the first sip that reaches a neighbour says so, once per run: the row is a
    // rule a player has to be shown, not guessed
    if (!state.taughtSip) {
      const sipped = [];
      for (const n of [bed - 1, bed + 1]) {
        if (n >= 0 && n < BEDS && Math.floor(n / 3) === row && state.beds[n]) sipped.push(state.beds[n].word);
      }
      if (sipped.length) {
        state.taughtSip = true;
        say(state, 'the water reaches along the row: ' + names(sipped) + '.');
      }
    }
  }
  function light(state, bed) {
    // the lamp covers the whole row, like watering
    const row = Math.floor(bed / 3);
    for (let n = row * 3; n < row * 3 + 3; n++) if (state.beds[n]) state.beds[n].lit = true;
    state.actions--;
    // and the first time it covers more than one word, it names them
    if (!state.taughtLamp) {
      const covered = [];
      for (let n = row * 3; n < row * 3 + 3; n++) if (state.beds[n]) covered.push(state.beds[n].word);
      if (covered.length > 1) {
        state.taughtLamp = true;
        say(state, 'the lamp covers the row: ' + names(covered) + '.');
      }
    }
  }
  function shelter(state, bed) { state.beds[bed].sheltered = true; state.actions--; }
  function graft(state, bedA, bedB) {
    const A = state.beds[bedA], B = state.beds[bedB];
    if (!A || !B) return null;
    // same bar the garden shows: only grown stems intertwine
    if (A.stage < 2 || B.stage < 2) { say(state, 'graft needs two grown words (bigger stems); keep tending these.'); return null; }
    // measured twice: a born word that can be grafted again becomes the main way
    // to spend a night for less than it costs. See DECISIONS 2026-11-30 and 2026-12-28.
    if (A.grafted || B.grafted) { say(state, 'a born word will not take a second graft; let it bloom.'); return null; }
    const w = blend(A.word, B.word);
    // a cutting, not the plant: both parents stay in their bed one stage behind,
    // keeping their water, their health and their frost. Measured: with the old
    // rule (both plants gone) grafting every time cost four flowers for one word.
    const cortar = p => { p.stage = Math.max(0, p.stage - 1); p.progress = p.stage * stageCost(p.traits); };
    cortar(A); cortar(B);
    state.pouch.push(w);
    state.vigorous[w] = true;
    state.parents[w] = [A.word, B.word];
    state.bornThemes[w] = plantTheme(A, state); // a born word keeps its first parent's theme
    state.grafts++;
    state.actions -= 2;
    say(state, 'you took a cutting from «' + A.word + '» and «' + B.word + '»: «' + w + '» was born, and both keep growing.');
    // the first born word teaches the line: a born word is a stem too
    if (state.grafts === 1) say(state, 'A born word is vigorous: it starts with a head start and blooms fast.');
    return w;
  }

  function aliveCount(state) {
    return state.beds.filter(Boolean).length + state.pouch.length;
  }

  // the exact harm tonight's frost would do to this plant, unsheltered:
  // hardiness soaks the first points, night words shrug one more,
  // fire words always feel the cold
  // ---------- the families that do something on the board ----------
  // a stone word in a row shields the whole row from one point of frost; a tide
  // word keeps the row's water one night longer; a wing word calls one more seed
  // when it blooms. The three are exposed so a measurement can read them.
  const EFFECT_THEMES = ['stone', 'tide', 'wing'];
  function rowHasTheme(state, bed, theme) {
    if (bed < 0 || bed >= BEDS) return false;
    const first = Math.floor(bed / 3) * 3;
    for (let i = first; i < first + 3; i++) {
      const q = state.beds[i];
      if (q && plantTheme(q, state) === theme) return true;
    }
    return false;
  }
  function rowEffect(state, bed) {
    return {
      stone: rowHasTheme(state, bed, 'stone'),
      tide: rowHasTheme(state, bed, 'tide'),
      wing: rowHasTheme(state, bed, 'wing'),
    };
  }

  function frostDamage(state, p) {
    if (state.forecast <= 0) return 0;
    const base = Math.max(0, state.forecast - p.traits.hardiness);
    const th = plantTheme(p, state);
    // wet words freeze harder: watering grows a word, but into a frost night
    // it is a gamble — dry words take less. At dusk the engine stamps
    // wetAtDusk so growth spending the water does not dry the word first.
    const wet = (p.wetAtDusk !== undefined ? p.wetAtDusk : p.water > 0) ? 1 : 0;
    const raw = th === 'night' ? Math.max(0, base - 1) + wet
      : th === 'flame' ? base + 1 + wet
      : base + wet;
    // the stone in the row takes one bite less: exactly one, after the theme
    // and the water have had their say, so the same bed with a flint beside it
    // always reads one point lower than the same bed without
    const stone = rowHasTheme(state, state.beds.indexOf(p), 'stone');
    return stone ? Math.max(0, raw - 1) : raw;
  }

  function endDay(state) {
    // cuántos temas tenían un verso cerrado antes de esta noche: el premio es
    // para la noche en que se cierra un verso, no para todas las que siguen
    const cerradosAntes = closedThemeCount(state);
    const frost = state.forecast;
    if (frost > 0) say(state, 'frost, force ' + frost + '.');

    // a bloomed word returns to the pouch twice, so several beds can hold the
    // same word; when they do, the log names the bed it means
    const dup = {};
    for (const q of state.beds) if (q) dup[q.word] = (dup[q.word] || 0) + 1;
    const tag = (p, i) => '«' + p.word + '»' + (dup[p.word] > 1 ? ' (bed ' + (i + 1) + ')' : '');

    let frostHurt = false; // a word with no shelter took frost damage tonight
    let tideHeld = false;  // a tide word kept its row's water one night longer
    for (let i = 0; i < BEDS; i++) {
      const p = state.beds[i];
      if (!p) continue;
      const tideRow = rowHasTheme(state, i, 'tide');
      p.age++;
      p.wetAtDusk = p.water > 0;
      // growth
      if (p.water > 0 && p.stage < 4) {
        // a fire word feeds on light: lit, it grows twice as fast again
        // a night word shuns the light: being lit does not speed it up
        const th0 = plantTheme(p, state);
        p.progress += 1 + (p.lit && th0 !== 'night' ? 1 : 0) + (p.lit && th0 === 'flame' ? 1 : 0);
        p.stage = Math.min(4, Math.floor(p.progress / stageCost(p.traits)));
        if (tideRow && !p.waterHold) { p.waterHold = true; tideHeld = true; } else { p.water--; p.waterHold = false; }
        p.dry = 0;
      } else if (p.water <= 0 && p.traits.thirst > 0 && p.age >= 2) {
        p.health--;
        p.dryEver = true;
        say(state, tag(p, i) + ' went thirsty (−1 health).');
      } else if (p.water > 0) {
        if (tideRow && !p.waterHold) { p.waterHold = true; tideHeld = true; } else { p.water--; p.waterHold = false; }
        p.dry = 0;
      }
      // frost: night words are at home in it; fire words suffer
      let frostTookIt = false;
      if (frost > 0 && !p.sheltered) {
        const th = plantTheme(p, state);
        const base = Math.max(0, frost - p.traits.hardiness);
        const dmg = frostDamage(state, p);
        if (dmg > 0) {
          frostHurt = true; p.health -= dmg;
          // what the bite was like, kept for the poem: a hard bite, a wet one,
          // and whether the glass was over it that night
          p.frost = (p.frost || 0) + dmg;
          if (!p.biteNight) p.biteNight = state.day;
          if (p.wetAtDusk) p.frozeWet = true;
          if (p.sheltered) p.shelteredEver = true;
          const stone = rowHasTheme(state, i, 'stone');
          say(state, 'the frost hit ' + tag(p, i) + ' (−' + dmg + ')' + (p.wetAtDusk ? ' — wet, it froze harder.' : '.') + (stone ? ' The stone in the row takes one bite less.' : ''));
          if (p.health > 0) { p.scarred = true; state.scarred[p.word] = true; } else frostTookIt = true;
        }
        else if (th === 'night' && base > 0) say(state, tag(p, i) + ' is at home in the frost.');
      }
      // death
      if (p.health <= 0) {
        say(state, tag(p, i) + ' went dark.');
        state.lost.push(p.word);
        state.beds[i] = null;
        // the frost does not only take the word: its bed lies frozen all of
        // the next night, and nothing takes root there until it thaws
        if (frostTookIt) {
          state.frozenBeds[i] = state.day + 2;
          say(state, 'the bed lies frozen; nothing will take root there for two nights.');
        }
        continue;
      }
      p.lit = false; p.sheltered = false;
      delete p.wetAtDusk;
    }

    // one hint per night, said after the damage lines, only if an unsheltered word was hurt
    if (frostHurt) say(state, 'A shelter would have turned it away.');
    if (tideHeld) say(state, 'The tide in the row keeps the water one night longer.');

    // blooming at dawn
    for (let i = 0; i < BEDS; i++) {
      const p = state.beds[i];
      if (p && p.stage >= 4) {
        state.poem.push(p.word);
        state.bloomRecords.push({word:p.word, grafted:!!p.grafted, theme:plantTheme(p, state), scarred:!!p.scarred, frost:p.frost || 0, wet:!!p.frozeWet, sheltered:!!p.shelteredEver, dry:!!p.dryEver, biteNight:p.biteNight || 0, night:state.day, parents:p.parents ? p.parents.slice() : null});
        state.bloomed++;
        // one bloom, one seed back: si al jardín todavía le quedan palabras que
        // no vio, la que vuelve es una de esas; si no queda ninguna, vuelve la
        // misma de siempre. El poema deja de llenarse de copias.
        let semilla = p.word;
        if (state.windStock.length) {
          semilla = state.windStock.splice(Math.floor(state.rng() * state.windStock.length), 1)[0];
        }
        state.pouch.push(semilla);
        // a wing word calls one more seed at dawn: the row that sang pays back
        if (plantTheme(p, state) === 'wing' && state.windStock.length) {
          const extra = state.windStock.splice(Math.floor(state.rng() * state.windStock.length), 1)[0];
          state.pouch.push(extra);
          say(state, tag(p, i) + ' bloomed and called one more seed: «' + extra + '».');
        } else {
          say(state, tag(p, i) + ' bloomed. The word is safe now.');
        }
        state.beds[i] = null;
      }
    }

    // wind: the world is still blowing words
    const total = aliveCount(state);
    if ((total < 3 || state.rng() < 0.3) && state.windStock.length) {
      const w = state.windStock.splice(Math.floor(state.rng() * state.windStock.length), 1)[0];
      state.pouch.push(w);
      say(state, 'the wind brought a seed: «' + w + '».');
    }

    state.day++;
    // el poema trabaja de noche: con un verso cerrado la noche empieza con una
    // acción más. El premio es monotónico (el poema no pierde palabras), así que
    // se recalcula cada noche y nunca hay que descontarlo.
    const cerrado = closedThemeCount(state) > cerradosAntes;
    state.actions = ACTIONS_PER_DAY + (cerrado ? 1 : 0);
    state.bonus = cerrado;
    state.forecast = state.day <= DAYS ? state.sky[state.day - 1] : 0;

    // the last night: planting or grafting now can never bloom,
    // so say so before the player spends their final actions on it
    if (state.day === DAYS && aliveCount(state) > 0)
      say(state, 'the last night. new seeds would not have time to bloom; tend what is already growing.');

    if (aliveCount(state) === 0 || state.day > DAYS) finish(state);
    return state;
  }

  function dominantFamily(poem) {
    const c = { light: 0, water: 0, earth: 0, stone: 0 };
    poem.forEach(w => c[traits(w).fam]++);
    return Object.keys(c).sort((a, b) => c[b] - c[a])[0];
  }

  // the closing line comes from what happened in this garden, not from which
  // family happened to dominate: how many frosts, what was lost, what was born,
  // whether anything was planted at all. Same seed and same nights, same line.
  function cierre(state) {
    const nights = Math.max(0, Math.min(state.day - 1, DAYS));
    const frosts = state.sky.slice(0, nights).filter(f => f > 0).length;
    const bloomed = new Set(state.poem).size;
    const keptOut = [...new Set(state.lost)].filter(w => !state.poem.includes(w));
    const lost = keptOut.length;
    const born = new Set(state.bloomRecords.filter(r => r.grafted).map(r => r.word)).size;
    const planted = bloomed + lost;
    const pick = list => list[hashStr(String(state.code) + ':close') % list.length];
    if (!planted) {
      return frosts
        ? pick(['nothing was planted, and the frost had nothing to take.', 'an empty garden, and a winter that came anyway.'])
        : pick(['nothing was planted, so the garden stayed as it was.', 'the beds were never touched, and the thaw found them bare.']);
    }
    if (!bloomed) {
      return frosts
        ? pick(['the frost took everything that was planted.', 'nothing was left standing when the thaw came.'])
        : pick(['the garden kept nothing, and no frost can be blamed.', 'everything planted was let go before the thaw.']);
    }
    if (!lost && !born) {
      return pick(['nothing was lost this time, and nothing was born.', 'every word planted here made it, as itself.']);
    }
    if (!lost && born) {
      return pick(['nothing was lost, and one word here was born.', 'the garden lost nothing and grew a word of its own.']);
    }
    if (born && lost) {
      return pick([
        'one word here was born, and ' + (lost === 1 ? 'one went' : lost + ' went') + ' to the frost.',
        'the frost took ' + lost + ', and two other words made a third.',
      ]);
    }
    if (frosts >= 4) {
      return pick(['the frost came ' + frosts + ' nights; this is what answered.', 'a hard winter: ' + frosts + ' frosts, and these words.']);
    }
    if (bloomed === 1) {
      return pick(['one word held on, and it is the whole poem.', 'a single word came through, and it is enough to say.']);
    }
    if (bloomed >= 6) {
      return pick(['the garden kept more than it lost.', 'more words came through than the frost took.']);
    }
    return pick(['the thaw came, and this is what the garden had.', 'winter kept its share, and these words stayed.']);
  }

  function winterKeeps(kept) {
    if (kept.length === 1) return 'winter keeps «' + kept[0] + '».';
    if (kept.length === 2) return 'winter keeps «' + kept[0] + '» and «' + kept[1] + '».';
    return 'winter keeps «' + kept[0] + '», and ' + (kept.length - 1) + ' names more.';
  }

  // One line for the word that took frost and lived. Which line depends on how
  // the cold met it, and never on chance: the same garden says the same thing.
  // The thaw labels this line FROST by asking for it, not by reading its words,
  // so the verse is free to stop repeating "frost" in every garden.
  function heroLine(state, word) {
    const recs = state.bloomRecords.filter(r => r.word === word && r.scarred);
    const rec = recs.find(r => r.wet) || recs.find(r => (r.frost || 0) >= 2) || recs.find(r => r.sheltered) || recs.find(r => r.dry) || recs[0] || {};
    const w = '«' + word + '»';
    const kept = [];
    for (const x of state.poem) if (!kept.includes(x)) kept.push(x);
    // the garden's shape first: a word the frost left alone is a different
    // story from one that opened the morning after its bite
    if (kept.length === 1) return w + ' was the only word left standing.';
    if (rec.biteNight && rec.night === rec.biteNight + 1) return w + ' was bitten and opened the next morning.';
    if ((rec.frost || 0) >= 2) return w + ' took a hard bite from the frost and lived.';
    if (rec.sheltered) return w + ' spent the cold night under glass and lived.';
    if (rec.dry) return w + ' went thirsty and cold and still opened.';
    if (rec.wet) return w + ' froze with the water still on it and lived.';
    return w + ' stood in the frost and lived.';
  }

  // the hero verse of a garden, or null: the thaw asks this instead of reading
  // the line's words, so the label survives any wording
  function heroVerse(state) {
    const kept = [];
    for (const w of state.poem) if (!kept.includes(w)) kept.push(w);
    const hero = kept.find(w => state.bloomRecords.some(r => r.word === w && r.scarred));
    return hero ? heroLine(state, hero) : null;
  }

  // --- el poema como forma -------------------------------------------------
  // Un verso lleva hasta dos palabras. Cierra cuando sus dos palabras son de la
  // misma familia o cuando junta 16 letras: ahí el deshielo lo cuenta como
  // verso cerrado y le paga dos al valor. Las palabras raras van sueltas.
  const VERSE_WORDS = 2, VERSE_LETTERS = 16;
  const THEME_ORDER = ['flame', 'tide', 'leaf', 'loam', 'night', 'wing', 'stone'];

  function verseClosed(ws) {
    // el verso ya se agrupa por tema: dos palabras de la misma línea cierran.
    // Una palabra sola cierra si junta 16 letras.
    if (ws.join('').length >= VERSE_LETTERS) return true;
    return ws.length >= VERSE_WORDS;
  }

  function groupVerses(state) {
    const kept = [];
    for (const w of state.poem) if (!kept.includes(w)) kept.push(w);
    const hero = kept.find(w => state.bloomRecords.some(r => r.word === w && r.scarred));
    const bornRecord = state.bloomRecords.find(record => record.grafted && record.parents && kept.includes(record.word));
    const bornChild = bornRecord ? bornRecord.word : null;
    const words = kept.filter(w => w !== hero && w !== bornChild).slice(0, 9);
    const groups = [];
    const themes = [];
    const rares = [];
    const byTheme = {};
    for (const w of words) {
      if (RARE.includes(w)) { rares.push(w); continue; }
      const t = state.bloomRecords.find(r => r.word === w)?.theme || themeOf(w, state);
      (byTheme[t] = byTheme[t] || []).push(w);
    }
    let verse = [], verseTheme = null;
    const pushVerse = () => {
      if (verse.length) { groups.push(verse); themes.push(verseTheme); verse = []; verseTheme = null; }
    };
    for (const t of THEME_ORDER) {
      const group = byTheme[t];
      if (!group) continue;
      group.sort((a, b) => a.length - b.length);
      for (const w of group) {
        if (verse.length >= VERSE_WORDS) pushVerse();
        verse.push(w);
        if (!verseTheme) verseTheme = t;
      }
    }
    pushVerse();
    const closed = groups.map(verseClosed);
    // paga el primer cierre de cada tema: cerrar dos veces el mismo tema no suma dos veces
    const closedThemes = [...new Set(themes.filter((t, i) => closed[i] && t))];
    return {
      kept, hero, bornRecord, bornChild, words, rares, groups, themes, closed,
      closedThemes,
      themed: groups.map(g => g.join(', ')),
      closedCount: closed.filter(Boolean).length,
      closedThemeCount: closedThemes.length,
    };
  }

  function closedVerseCount(state) { return groupVerses(state).closedCount; }
  function closedThemeCount(state) { return groupVerses(state).closedThemeCount; }

  function composePoem(state) {
    // a word that bloomed anywhere is saved, even if another copy of it died:
    // winter can only keep what never bloomed
    const lostNames = [...new Set(state.lost)].filter(w => !state.poem.includes(w));
    if (!state.poem.length) {
      const bleak = ['the thaw came.', cierre(state)];
      if (lostNames.length) bleak.push(winterKeeps(lostNames));
      return bleak;
    }
    const gv = groupVerses(state);
    const { kept, hero, bornRecord, bornChild, words, themed, rares } = gv;
    const bloomedBorn = w => state.bloomRecords.some(record => record.word === w && record.grafted);
    const bornLast = line => {
      const ws = line.split(', ');
      if (!ws.some(w => bloomedBorn(w))) return line;
      return ws.filter(w => !bloomedBorn(w)).concat(ws.filter(w => bloomedBorn(w))).join(', ');
    };
    // quote every harvested word: the verse is a word your garden grew,
    // and the quotes tie it to the flowers standing below
    const lines = themed.map(bornLast).map(line => line.split(', ').map(w => '«' + w + '»').join(', ')).concat(rares.map(w => '«' + w + '»'));
    if (hero) lines.push(heroLine(state, hero));
    if (bornChild) lines.push('«' + bornChild + '», child of «' + bornRecord.parents[0] + '» and «' + bornRecord.parents[1] + '».');
    else if (words.some(w => bloomedBorn(w))) lines.push('one of these words was never heard before.');
    lines.push(cierre(state));
    if (lostNames.length) lines.push(winterKeeps(lostNames));
    return lines;
  }

  // cutting a word that will not make it: the bed comes free, the word is gone,
  // and the poem never gets to quote it. The price is the action, and the word.
  function prune(state, bed) {
    const p = state.beds[bed];
    if (!p) return null;
    state.beds[bed] = null;
    state.actions--;
    state.pruned = (state.pruned || []).concat([p.word]);
    say(state, 'you cut «' + p.word + '» out of the garden: the bed is free, and nothing of it reaches the poem.');
    return p.word;
  }

  // the winter's own name: two words of its poem, from the two themes it leans
  // on most, joined by "and". It is a name only: it never touches the value.
  function winterName(state) {
    const poem = state.poem || [];
    if (!poem.length) return null;
    const cuenta = new Map();
    const primero = new Map();
    poem.forEach(w => {
      const t = themeOf(w, state);
      cuenta.set(t, (cuenta.get(t) || 0) + 1);
      if (!primero.has(t)) primero.set(t, w);
    });
    const temas = [...cuenta.keys()].sort((a, b) => (cuenta.get(b) - cuenta.get(a)) || a.localeCompare(b));
    const cap = w => w.charAt(0).toUpperCase() + w.slice(1);
    if (temas.length === 1 || poem.length === 1) {
      const uno = primero.get(temas[0]);
      return poem.length === 1 ? cap(poem[0]) : cap(uno);
    }
    return cap(primero.get(temas[0])) + ' and ' + cap(primero.get(temas[1]));
  }

  function finish(state) {
    state.over = true;
    const fams = new Set(state.poem.map(w => traits(w).fam)).size;
    // the hoard counts words, not copies: a word that blooms three times is one
    // word. A born (grafted) word is worth three, once: one for being a word and
    // two for the pair and the actions it cost. That is what the graft panel
    // promises, so grafting pays for itself instead of being a worse move.
    const distinct = [...new Set(state.poem)];
    const bornWords = [...new Set(state.bloomRecords.filter(r => r.grafted).map(r => r.word))].filter(w => distinct.includes(w));
    const born = bornWords.length;
    const closed = closedThemeCount(state);
    const value = distinct.length + born * 2 + closed * 2;
    let title;
    if (value >= 19) title = 'The hoard sings';
    else if (value >= 5) title = 'Just enough';
    else if (state.poem.length >= 1) title = 'Almost nothing';
    else title = 'Silence';
    const lostUniq = [...new Set(state.lost)].length;
    let subtitle = null;
    if (state.poem.length >= 1 && lostUniq >= 3) subtitle = 'the frost took its share';
    else if (!state.poem.length && lostUniq > 0) subtitle = 'only the names of the dead';
    state.ending = {
      title,
      name: winterName(state),
      subtitle,
      lines: composePoem(state),
      days: Math.min(state.day - 1, DAYS),
      bloomed: state.bloomed,
      born, value, closed,
      hero: heroVerse(state),
      grafts: state.grafts,
      lost: state.lost.length,
      diversity: fams,
      code: state.code,
    };
    return state;
  }

  return {
    newGame, endDay, plantAt, water, light, shelter, graft, prune, finish, stageCost,
    traits, blend, familyOf, themeOf, plantTheme, composePoem, aliveCount, frostDamage,
    LEXICON, RARE, THEME_MAP, STAGES, BEDS, DAYS, ACTIONS_PER_DAY, frostFor, dealSky,
    mulberry32, hashStr, heroVerse, heroLine, rowEffect, rowHasTheme, EFFECT_THEMES,
    groupVerses, closedVerseCount, closedThemeCount, verseClosed, VERSE_WORDS, VERSE_LETTERS, winterName,
  };
});

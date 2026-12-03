"use strict";

/*
 * ALIBI engine: generates logic-deduction murder cases with exactly one solution.
 * No DOM. Used by app.js (browser) and tools/gen-test.js (Node).
 *
 * A "world" is { w: weaponIndexPerSuspect[], r: roomIndexPerSuspect[], m: murdererIndex }.
 * Every person had exactly one weapon and was in exactly one room (both are permutations).
 * The killer used their own weapon in their own room.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Alibi = api;
})(typeof self !== "undefined" ? self : globalThis, function () {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const shuffle = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];

  /* ------------------------------------------------------------ content */
  const SUSPECTS = [
    { name: "Arjun Mehta", role: "the chef", tags: ["tattoo"], look: { skin: 2, hair: 3, hairColor: 0, bg: 1 } },
    { name: "Priya Nair", role: "the doctor", tags: ["glasses", "tall"], look: { skin: 3, hair: 2, hairColor: 0, bg: 2 } },
    { name: "Rahul Verma", role: "the journalist", tags: ["left"], look: { skin: 2, hair: 5, hairColor: 0, bg: 5 } },
    { name: "Ananya Iyer", role: "the architect", tags: ["tall", "left"], look: { skin: 3, hair: 1, hairColor: 0, bg: 3 } },
    { name: "Vikram Singh", role: "the lawyer", tags: ["glasses"], look: { skin: 2, hair: 4, hairColor: 0, bg: 0 } },
    { name: "Meera Pillai", role: "the singer", tags: ["left"], look: { skin: 4, hair: 0, hairColor: 0, bg: 4 } },
    { name: "Karan Kapoor", role: "the influencer", tags: ["cap"], look: { skin: 1, hair: 3, hairColor: 1, bg: 3 } },
    { name: "Divya Reddy", role: "the art dealer", tags: ["glasses"], look: { skin: 3, hair: 2, hairColor: 0, bg: 1 } },
    { name: "Rohan Das", role: "the gardener", tags: ["tattoo", "cap"], look: { skin: 4, hair: 3, hairColor: 0, bg: 2 } },
    { name: "Sneha Joshi", role: "the writer", tags: ["glasses", "tattoo"], look: { skin: 1, hair: 1, hairColor: 1, bg: 4 } },
    { name: "Aditya Rao", role: "the DJ", tags: ["cap", "tattoo"], look: { skin: 3, hair: 4, hairColor: 0, bg: 5 } },
    { name: "Kavya Menon", role: "the businesswoman", tags: ["tall"], look: { skin: 2, hair: 0, hairColor: 0, bg: 0 } }
  ];
  const WEAPONS = [
    { name: "brass lamp", tags: ["heavy", "metal"], glyph: "🪔" },
    { name: "poison bottle", tags: ["light", "glass"], glyph: "🧪" },
    { name: "rope", tags: ["light"], glyph: "🪢" },
    { name: "old pistol", tags: ["metal"], glyph: "🔫" },
    { name: "kitchen knife", tags: ["metal", "sharp"], glyph: "🔪" },
    { name: "cricket bat", tags: ["heavy", "wood"], glyph: "🏏" },
    { name: "heavy book", tags: ["heavy"], glyph: "📕" },
    { name: "glass bottle", tags: ["glass", "heavy"], glyph: "🍾" },
    { name: "silk shawl", tags: ["light", "cloth"], glyph: "🧣" },
    { name: "syringe", tags: ["light", "sharp"], glyph: "💉" }
  ];
  const ROOMS = [
    { name: "Library", tags: ["inside", "upstairs", "window"], glyph: "📚" },
    { name: "Puja Room", tags: ["inside", "ground"], glyph: "🪔" },
    { name: "Kitchen", tags: ["inside", "ground"], glyph: "🍴" },
    { name: "Study", tags: ["inside", "upstairs"], glyph: "🖋" },
    { name: "Hall", tags: ["inside", "ground", "window"], glyph: "🛋" },
    { name: "Garage", tags: ["inside", "ground"], glyph: "🚗" },
    { name: "Terrace", tags: ["outside", "upstairs"], glyph: "🌃", prep: "on" },
    { name: "Store Room", tags: ["inside", "ground"], glyph: "📦" },
    { name: "Balcony", tags: ["outside", "upstairs", "window"], glyph: "🏙", prep: "on" },
    { name: "Garden", tags: ["outside", "ground"], glyph: "🌿" }
  ];
  const TAGS = {
    suspect: { glasses: "wears glasses", tattoo: "has a tattoo", tall: "is tall", cap: "wears a cap", left: "is left-handed" },
    weapon: { heavy: "heavy", light: "light", metal: "made of metal", glass: "made of glass", cloth: "made of cloth", wood: "made of wood", sharp: "sharp" },
    room: { inside: "inside the house", outside: "outside", upstairs: "upstairs", ground: "on the ground floor", window: "in a room with windows" }
  };

  const SETTINGS = [
    { place: "the Sethi Art Gallery, Mumbai", victim: "Kavita Sethi, the gallery owner", blurb: "The art show opened at 7 pm. At 9 pm the lights went off for one minute. When they came back, Kavita Sethi was lying dead near her own painting. Every guest says they saw nothing." },
    { place: "Rathore Haveli, Jaipur", victim: "Devendra Rathore, the host", blurb: "Six guests came for dinner. Before dessert, Devendra Rathore was found dead in the dark. The storm had cut the phone lines, so nobody could leave." },
    { place: "a rooftop party in Bandra", victim: "Dev Khanna, the party organiser", blurb: "The rooftop party had loud music and a view of the sea. Between two songs, Dev Khanna stopped answering his phone. He was found a few minutes later." },
    { place: "the Rangmanch Theatre, Delhi", victim: "Nandini Desai, the lead actress", blurb: "The show never started. Nandini Desai was found backstage ten minutes before her entry. The understudy was already wearing her costume." },
    { place: "the Rajdhani Express", victim: "Mr. Sharma, the courier", blurb: "A night train, one locked briefcase, and a courier who never reached the last station. Every passenger has a ticket. Only one has a reason." },
    { place: "the Chopra bungalow, Shimla", victim: "Harish Chopra, the head of the family", blurb: "The family met to settle the property. Harish Chopra died before the papers were read. Everyone had been in the house all afternoon." },
    { place: "an auction house in Delhi", victim: "Mr. Bose, the auctioneer", blurb: "Lot 41 sold for a record price. Lot 42 never came up. The auctioneer was found in the corridor with the hammer still in his hand." },
    { place: "the hill observatory, Ooty", victim: "Dr. Leela Krishnan, the director", blurb: "The telescope dome was open under a clear sky. Dr. Krishnan invited five people to see the comet. Four of them watched it. One of them was busy." }
  ];

  /* Chapter cases: each one adds a new kind of clue. */
  const CASES = [
    { id: 1, n: 3, setting: 0, title: "Opening Night", newTitle: "The notebook", newText: "Tap a box once for ✗ (not possible). Tap twice for ✓ (sure). Each person had one weapon and was in one room. Find the killer, the weapon and the room.", types: ["sus_room", "sus_weapon", "weapon_room", "scene"], neg: false, minClues: 4, maxClues: 6 },
    { id: 2, n: 3, setting: 1, title: "Dinner at the Haveli", newTitle: "Ruling out", newText: "Some clues tell you what did NOT happen. Mark those with ✗. They are as useful as ✓.", types: ["sus_room", "sus_weapon", "weapon_room", "scene"], neg: true, minClues: 4, maxClues: 7 },
    { id: 3, n: 4, setting: 2, title: "The Rooftop Party", newTitle: "Four suspects", newText: "Now there are three grids, and they must agree with each other. Example: if Arjun had the rope, and the rope was in the Garage, then Arjun was in the Garage.", types: ["sus_room", "sus_weapon", "weapon_room", "scene"], neg: true, minClues: 5, maxClues: 9 },
    { id: 4, n: 4, setting: 3, title: "Backstage", newTitle: "Descriptions", newText: "Some clues do not give a name. They describe a person, a weapon or a room. Check the small text under each card.", types: ["sus_room", "sus_weapon", "weapon_room", "scene", "attr"], neg: true, minClues: 5, maxClues: 8 },
    { id: 5, n: 4, setting: 4, title: "The Night Train", newTitle: "Only one is true", newText: "A clue may say: only one of these two things is true. Test each one against the other clues. One of them will not fit.", types: ["sus_room", "sus_weapon", "weapon_room", "scene", "attr", "either"], neg: true, minClues: 5, maxClues: 8 },
    { id: 6, n: 4, setting: 5, title: "The Family Meeting", newTitle: "Someone is lying", newText: "Every person gives a statement. All statements are true, except the killer's statement, which is false. Find the statement that cannot be true.", types: ["sus_room", "sus_weapon", "weapon_room", "attr"], neg: true, liar: true, minClues: 2, maxClues: 5 },
    { id: 7, n: 5, setting: 6, title: "Lot 42", newTitle: "Five people", newText: "Fewer direct clues now. Use ✗ marks: when only one empty box is left in a row, that box must be ✓.", types: ["sus_room", "sus_weapon", "weapon_room", "scene", "attr", "either"], neg: true, maxDirect: 2, minClues: 6, maxClues: 10 },
    { id: 8, n: 5, setting: 7, title: "The Comet", newTitle: "Everything together", newText: "Statements, descriptions and 'only one is true' clues, all in one case. Go slowly and mark everything.", types: ["sus_room", "sus_weapon", "weapon_room", "attr", "either"], neg: true, liar: true, maxDirect: 2, minClues: 3, maxClues: 6 }
  ];

  /* ------------------------------------------------------------ solver */
  const permCache = {};
  function permutations(n) {
    if (permCache[n]) return permCache[n];
    const out = [];
    const used = Array(n).fill(false);
    const cur = [];
    (function rec() {
      if (cur.length === n) { out.push(cur.slice()); return; }
      for (let i = 0; i < n; i += 1) { if (used[i]) continue; used[i] = true; cur.push(i); rec(); cur.pop(); used[i] = false; }
    })();
    permCache[n] = out;
    return out;
  }

  /** Counts worlds consistent with all clues, stopping early at `limit`. */
  function countSolutions(clues, n, limit = 2, keep = false) {
    const perms = permutations(n);
    let count = 0;
    let found = null;
    const world = { w: null, r: null, m: 0 };
    for (const w of perms) {
      world.w = w;
      for (const r of perms) {
        world.r = r;
        for (let m = 0; m < n; m += 1) {
          world.m = m;
          let ok = true;
          for (let i = 0; i < clues.length && ok; i += 1) ok = clues[i].test(world);
          if (!ok) continue;
          count += 1;
          if (keep) found = { w: w.slice(), r: r.slice(), m };
          if (count >= limit) return keep ? { count, found } : count;
        }
      }
    }
    return keep ? { count, found } : count;
  }

  function solve(clues, n) {
    const r = countSolutions(clues, n, 2, true);
    return r.count === 1 ? r.found : null;
  }

  /* Bitmask solver used by the generator: one bit per possible world. */
  const worldCache = {};
  function allWorlds(n) {
    if (worldCache[n]) return worldCache[n];
    const perms = permutations(n);
    const out = [];
    for (const w of perms) for (const r of perms) for (let m = 0; m < n; m += 1) out.push({ w, r, m });
    worldCache[n] = out;
    return out;
  }
  function maskOf(clue, worlds) {
    const words = Math.ceil(worlds.length / 32);
    const mask = new Uint32Array(words);
    for (let i = 0; i < worlds.length; i += 1) if (clue.test(worlds[i])) mask[i >> 5] |= 1 << (i & 31);
    return mask;
  }
  function andMask(a, b) { const out = new Uint32Array(a.length); for (let i = 0; i < a.length; i += 1) out[i] = a[i] & b[i]; return out; }
  function popcount(mask) {
    let c = 0;
    for (let i = 0; i < mask.length; i += 1) {
      let v = mask[i];
      v -= (v >>> 1) & 0x55555555;
      v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
      c += Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
    }
    return c;
  }
  function fullMask(worlds) {
    const words = Math.ceil(worlds.length / 32);
    const mask = new Uint32Array(words).fill(0xffffffff);
    const spare = words * 32 - worlds.length;
    if (spare) mask[words - 1] = (0xffffffff >>> spare);
    return mask;
  }

  /* ------------------------------------------------------------ clue builders */
  const first = (s) => s.name.split(" ")[0];
  const hasTag = (item, tag) => item.tags.includes(tag);
  const holderOf = (world, w) => world.w.indexOf(w);

  function makeClues(cast, truth, cfg, rng) {
    const { suspects, weapons, rooms } = cast;
    const n = suspects.length;
    const S = (i) => first(suspects[i]);
    const Wn = (j) => `the ${weapons[j].name}`;
    const Rn = (k) => `the ${rooms[k].name}`;
    const At = (k) => `${rooms[k].prep || "in"} the ${rooms[k].name}`;
    const list = [];
    const add = (type, text, test, extra = {}) => list.push({ type, text, test, ...extra });
    const direct = cfg.types;

    for (let s = 0; s < n; s += 1) {
      for (let k = 0; k < n; k += 1) {
        const yes = truth.r[s] === k;
        if (direct.includes("sus_room")) {
          if (yes) add("direct", `${S(s)} was ${At(k)}.`, (w) => w.r[s] === k, { subj: s, me: `I was ${At(k)}.` });
          else if (cfg.neg) add("negative", `${S(s)} was not ${At(k)}.`, (w) => w.r[s] !== k, { subj: s, me: `I was not ${At(k)}.` });
        }
      }
      for (let j = 0; j < n; j += 1) {
        const yes = truth.w[s] === j;
        if (direct.includes("sus_weapon")) {
          if (yes) add("direct", `${S(s)} had ${Wn(j)}.`, (w) => w.w[s] === j, { subj: s, me: `I had ${Wn(j)}.` });
          else if (cfg.neg) add("negative", `${S(s)} did not have ${Wn(j)}.`, (w) => w.w[s] !== j, { subj: s, me: `I did not have ${Wn(j)}.` });
        }
      }
    }
    if (direct.includes("weapon_room")) {
      for (let j = 0; j < n; j += 1) for (let k = 0; k < n; k += 1) {
        const yes = truth.r[holderOf(truth, j)] === k;
        if (yes) add("direct", `${cap(Wn(j))} was ${At(k)}.`, (w) => w.r[holderOf(w, j)] === k);
        else if (cfg.neg) add("negative", `${cap(Wn(j))} was not ${At(k)}.`, (w) => w.r[holderOf(w, j)] !== k);
      }
    }
    if (direct.includes("scene")) {
      add("scene", `The murder happened ${At(truth.r[truth.m])}.`, (w) => w.r[w.m] === truth.r[truth.m]);
      add("scene", `The murder weapon was ${Wn(truth.w[truth.m])}.`, (w) => w.w[w.m] === truth.w[truth.m]);
      if (cfg.types.includes("attr")) {
        suspects[truth.m].tags.forEach((t) => add("scene", `The killer ${TAGS.suspect[t]}.`, (w) => hasTag(suspects[w.m], t)));
        weapons[truth.w[truth.m]].tags.forEach((t) => add("scene", `The murder weapon was ${TAGS.weapon[t]}.`, (w) => hasTag(weapons[w.w[w.m]], t)));
        rooms[truth.r[truth.m]].tags.forEach((t) => add("scene", `The murder happened ${TAGS.room[t]}.`, (w) => hasTag(rooms[w.r[w.m]], t)));
      }
    }
    if (direct.includes("attr")) {
      for (let j = 0; j < n; j += 1) {
        const holder = holderOf(truth, j);
        suspects[holder].tags.forEach((t) => add("attr", `The person who had ${Wn(j)} ${TAGS.suspect[t]}.`, (w) => hasTag(suspects[holderOf(w, j)], t)));
        rooms[truth.r[holder]].tags.forEach((t) => add("attr", `${cap(Wn(j))} was ${TAGS.room[t]}.`, (w) => hasTag(rooms[w.r[holderOf(w, j)]], t)));
      }
      for (let s = 0; s < n; s += 1) {
        weapons[truth.w[s]].tags.forEach((t) => add("attr", `${S(s)}'s weapon was ${TAGS.weapon[t]}.`, (w) => hasTag(weapons[w.w[s]], t), { subj: s, me: `My weapon was ${TAGS.weapon[t]}.` }));
        rooms[truth.r[s]].tags.forEach((t) => add("attr", `${S(s)} was ${TAGS.room[t]}.`, (w) => hasTag(rooms[w.r[s]], t), { subj: s, me: `I was ${TAGS.room[t]}.` }));
      }
    }
    if (direct.includes("either")) {
      // Exactly one of two simple facts is true; one true fact paired with one false fact.
      const trueFacts = list.filter((c) => c.type === "direct" || c.type === "attr");
      for (let i = 0; i < 10; i += 1) {
        const a = pick(trueFacts, rng);
        const s = Math.floor(rng() * n);
        const k = Math.floor(rng() * n);
        const j = Math.floor(rng() * n);
        const useRoom = rng() < 0.5;
        if (useRoom && truth.r[s] === k) continue;
        if (!useRoom && truth.w[s] === j) continue;
        const bText = useRoom ? `${S(s)} was ${At(k)}` : `${S(s)} had ${Wn(j)}`;
        const bTest = useRoom ? (w) => w.r[s] === k : (w) => w.w[s] === j;
        const aText = a.text.replace(/\.$/, "");
        const flip = rng() < 0.5;
        const firstFact = flip ? bText : aText;
        const secondFact = flip ? aText : bText;
        const text = `Only one sentence is true: (1) ${firstFact}. (2) ${secondFact}.`;
        add("either", text, (w) => a.test(w) !== bTest(w));
      }
    }
    return list;
  }

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  /** In liar cases every suspect speaks; only the killer's statement is false. */
  function makeStatements(cast, truth, pool, rng) {
    const n = cast.suspects.length;
    const statements = [];
    for (let s = 0; s < n; s += 1) {
      const own = pool.filter((c) => c.subj === s && c.me);
      const about = pool.filter((c) => (c.type === "direct" || c.type === "attr") && c.subj !== s && c.subj !== undefined);
      let inner;
      let text;
      if (s === truth.m) {
        // A false claim about themselves: a room or weapon they did not have.
        const k = pick([...Array(n).keys()].filter((x) => x !== truth.r[s]), rng);
        const j = pick([...Array(n).keys()].filter((x) => x !== truth.w[s]), rng);
        if (rng() < 0.5) { inner = (w) => w.r[s] === k; text = `I was ${cast.rooms[k].prep || "in"} the ${cast.rooms[k].name}.`; }
        else { inner = (w) => w.w[s] === j; text = `I had the ${cast.weapons[j].name}.`; }
      } else {
        const c = rng() < 0.5 && own.length ? pick(own, rng) : pick(about.length ? about : own, rng);
        inner = c.test;
        text = c.subj === s ? c.me : c.text;
      }
      const test = (w) => (w.m === s ? !inner(w) : inner(w));
      statements.push({ type: "statement", speaker: s, text: `${first(cast.suspects[s])}: “${text}”`, test });
    }
    return statements;
  }

  /* ------------------------------------------------------------ generator */
  function generate(cfg, seed) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const rng = mulberry32(seed + attempt * 7919);
      const n = cfg.n;
      const cast = {
        suspects: shuffle(SUSPECTS, rng).slice(0, n),
        weapons: shuffle(WEAPONS, rng).slice(0, n),
        rooms: shuffle(ROOMS, rng).slice(0, n)
      };
      const truth = { w: shuffle([...Array(n).keys()], rng), r: shuffle([...Array(n).keys()], rng), m: Math.floor(rng() * n) };
      const pool = makeClues(cast, truth, cfg, rng);
      const fixed = cfg.liar ? makeStatements(cast, truth, pool, rng) : [];

      // Order candidates: harder clue types first on later cases so direct clues are rare.
      const weight = (c) => {
        const base = { direct: 1, negative: 2, scene: 2, attr: 3, either: 4 }[c.type] || 2;
        const nudge = cfg.maxDirect !== undefined && c.type === "direct" ? -3 : 0;
        return base + nudge + rng() * 3;
      };
      const candidates = pool.map((c) => ({ c, k: weight(c) })).sort((a, b) => b.k - a.k).map((x) => x.c);

      const worlds = allWorlds(n);
      const masks = new Map();
      const mk = (c) => { if (!masks.has(c)) masks.set(c, maskOf(c, worlds)); return masks.get(c); };
      let cur = fullMask(worlds);
      fixed.forEach((c) => { cur = andMask(cur, mk(c)); });
      let count = popcount(cur);
      let chosen = [];
      let directUsed = 0;
      for (const c of candidates) {
        if (count <= 1) break;
        if (cfg.maxDirect !== undefined && c.type === "direct" && directUsed >= cfg.maxDirect) continue;
        const next = andMask(cur, mk(c));
        const nextCount = popcount(next);
        if (nextCount < count) { chosen.push(c); cur = next; count = nextCount; if (c.type === "direct") directUsed += 1; }
      }
      if (count !== 1) continue;

      // Drop clues that are no longer needed, trying the easiest ones first.
      const ranked = chosen.map((c) => ({ c, k: weight(c) })).sort((a, b) => a.k - b.k).map((x) => x.c);
      const combined = (list) => { let m = fullMask(worlds); fixed.concat(list).forEach((c) => { m = andMask(m, mk(c)); }); return m; };
      for (const c of ranked) {
        const trial = chosen.filter((x) => x !== c);
        if (popcount(combined(trial)) === 1) chosen = trial;
      }
      if (popcount(combined(chosen)) !== 1) continue;
      if (chosen.length < cfg.minClues || chosen.length > cfg.maxClues) continue;

      const clues = shuffle(chosen, rng).map((c) => ({ type: c.type, text: c.text, test: c.test }));
      const statements = fixed.map((c) => ({ type: c.type, text: c.text, speaker: c.speaker, test: c.test }));
      const setting = SETTINGS[cfg.setting !== undefined ? cfg.setting : Math.floor(rng() * SETTINGS.length)];
      return { cfg, seed: seed + attempt * 7919, n, ...cast, truth, clues, statements, setting };
    }
    return null;
  }

  /* Daily cases rotate through the harder configurations, seeded by the date. */
  function dailySeed(dateStr) {
    let h = 2166136261;
    for (const ch of dateStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function dailyConfig(dateStr) {
    const seed = dailySeed(dateStr);
    const base = [CASES[4], CASES[5], CASES[6], CASES[7]][seed % 4];
    return { ...base, id: "daily", title: "Daily case", setting: undefined, newTitle: null, newText: null, seed };
  }

  /** Pairs the player must mark ✓ to have the full picture (for hints). */
  function truthPairs(c) {
    const pairs = [];
    for (let s = 0; s < c.n; s += 1) {
      pairs.push({ grid: "sw", row: s, col: c.truth.w[s] });
      pairs.push({ grid: "sr", row: s, col: c.truth.r[s] });
      pairs.push({ grid: "wr", row: c.truth.w[s], col: c.truth.r[s] });
    }
    return pairs;
  }

  return { generate, dailyConfig, dailySeed, truthPairs, CASES, SETTINGS, SUSPECTS, WEAPONS, ROOMS, TAGS, countSolutions, solve, mulberry32 };
});

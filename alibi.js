"use strict";

/*
 * ALIBI v2 engine: quick logic-grid mysteries with exactly one solution.
 * No DOM. Used by app.js (browser) and tools/*.js (Node).
 *
 * A case has n suspects, n items and (in 3-category cases) n places.
 * Each suspect holds exactly one item and stands in exactly one place (both permutations).
 * One item is the "crime item" (the thing stolen, broken or eaten). Whoever holds it is the culprit.
 * A world is { w: itemIndexPerSuspect[], r: placeIndexPerSuspect[] | null }.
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
  const range = (n) => [...Array(n).keys()];

  /* ------------------------------------------------------------ people */
  const SUSPECTS = [
    { name: "Arjun Mehta", role: "chef", tags: ["tattoo"], look: { skin: 2, hair: 3, hairColor: 0, bg: 1 } },
    { name: "Priya Nair", role: "doctor", tags: ["glasses", "tall"], look: { skin: 3, hair: 2, hairColor: 0, bg: 2 } },
    { name: "Rahul Verma", role: "journalist", tags: ["left"], look: { skin: 2, hair: 5, hairColor: 0, bg: 5 } },
    { name: "Ananya Iyer", role: "architect", tags: ["tall", "left"], look: { skin: 3, hair: 1, hairColor: 0, bg: 3 } },
    { name: "Vikram Singh", role: "lawyer", tags: ["glasses"], look: { skin: 2, hair: 4, hairColor: 0, bg: 0 } },
    { name: "Meera Pillai", role: "singer", tags: ["left"], look: { skin: 4, hair: 0, hairColor: 0, bg: 4 } },
    { name: "Karan Kapoor", role: "influencer", tags: ["cap"], look: { skin: 1, hair: 3, hairColor: 1, bg: 3 } },
    { name: "Divya Reddy", role: "art dealer", tags: ["glasses"], look: { skin: 3, hair: 2, hairColor: 0, bg: 1 } },
    { name: "Rohan Das", role: "gardener", tags: ["tattoo", "cap"], look: { skin: 4, hair: 3, hairColor: 0, bg: 2 } },
    { name: "Sneha Joshi", role: "writer", tags: ["glasses", "tattoo"], look: { skin: 1, hair: 1, hairColor: 1, bg: 4 } },
    { name: "Aditya Rao", role: "DJ", tags: ["cap", "tattoo"], look: { skin: 3, hair: 4, hairColor: 0, bg: 5 } },
    { name: "Kavya Menon", role: "businesswoman", tags: ["tall"], look: { skin: 2, hair: 0, hairColor: 0, bg: 0 } }
  ];

  /* Trait words and icons. Used on cards, in picture clues and in captions. */
  const TAGS = {
    person: { glasses: { icon: "👓", word: "wears glasses" }, tattoo: { icon: "🖋", word: "has a tattoo" }, tall: { icon: "📏", word: "is tall" }, cap: { icon: "🧢", word: "wears a cap" }, left: { icon: "🫲", word: "is left-handed" } },
    item: { heavy: { icon: "🏋️", word: "heavy" }, light: { icon: "🪶", word: "light" }, metal: { icon: "⚙️", word: "made of metal" }, glass: { icon: "🫙", word: "made of glass" }, cloth: { icon: "🧵", word: "made of cloth" }, wood: { icon: "🪵", word: "made of wood" }, shiny: { icon: "✨", word: "shiny" } },
    place: { inside: { icon: "🏠", word: "inside" }, outside: { icon: "🌳", word: "outside" }, upstairs: { icon: "⬆️", word: "upstairs" }, ground: { icon: "⬇️", word: "on the ground floor" }, window: { icon: "🪟", word: "near a window" } }
  };

  /* ------------------------------------------------------------ content packs (cities) */
  const PLURAL = new Set(["bangles", "sunglasses", "files", "car keys", "binoculars"]);
  const I = (name, glyph, tags) => ({ name, glyph, tags, plural: PLURAL.has(name) });
  const P = (name, glyph, tags, prep) => ({ name, glyph, tags, prep: prep || "in" });
  const C = (item, text) => ({ item, text });

  const PACKS = [
    { id: "mumbai", name: "Mumbai Flat", unlock: { kind: "start" },
      items: [I("gold necklace", "📿", ["light", "metal", "shiny"]), I("brass lamp", "🪔", ["heavy", "metal"]), I("cricket bat", "🏏", ["heavy", "wood"]), I("phone", "📱", ["light", "glass", "shiny"]), I("silk shawl", "🧣", ["light", "cloth"]), I("glass bottle", "🍾", ["glass", "heavy"]), I("heavy book", "📕", ["heavy"]), I("wallet", "👛", ["light", "cloth"])],
      places: [P("Hall", "🛋", ["inside", "ground", "window"]), P("Kitchen", "🍴", ["inside", "ground"]), P("Balcony", "🏙", ["outside", "upstairs", "window"], "on"), P("Study", "🖋", ["inside", "upstairs"]), P("Terrace", "🌃", ["outside", "upstairs"], "on"), P("Store Room", "📦", ["inside", "ground"]), P("Puja Room", "🪔", ["inside", "ground"]), P("Garden", "🌿", ["outside", "ground"])],
      crimes: [C("gold necklace", "Aunty's gold necklace is missing."), C("phone", "Someone took Dadi's phone."), C("wallet", "The wallet with the Diwali money is gone."), C("brass lamp", "The antique brass lamp vanished during the party.")] },

    { id: "goa", name: "Goa Beach House", unlock: { kind: "streak", n: 3 },
      items: [I("camera", "📷", ["light", "metal", "shiny"]), I("surfboard", "🏄", ["heavy", "wood"]), I("sunglasses", "🕶", ["light", "glass", "shiny"]), I("guitar", "🎸", ["heavy", "wood"]), I("cooler box", "🧊", ["heavy"]), I("beach towel", "🏖", ["light", "cloth"]), I("coconut", "🥥", ["heavy"]), I("car keys", "🔑", ["light", "metal", "shiny"])],
      places: [P("Beach", "🏝", ["outside", "ground"], "on"), P("Shack", "🛖", ["inside", "ground"]), P("Pool", "🏊", ["outside", "ground"], "at"), P("Veranda", "🪑", ["outside", "ground", "window"], "on"), P("Bedroom", "🛏", ["inside", "upstairs", "window"]), P("Kitchen", "🍴", ["inside", "ground"]), P("Roof Deck", "🌅", ["outside", "upstairs"], "on"), P("Garage", "🚗", ["inside", "ground"])],
      crimes: [C("camera", "The holiday camera is missing."), C("car keys", "The car keys have disappeared."), C("sunglasses", "Someone took the new sunglasses."), C("guitar", "The guitar is gone from the shack.")] },

    { id: "delhi", name: "Delhi Office", unlock: { kind: "solved", n: 25 },
      items: [I("laptop", "💻", ["heavy", "metal", "shiny"]), I("coffee mug", "☕", ["light", "glass"]), I("files", "📁", ["heavy"]), I("umbrella", "☂️", ["light", "cloth"]), I("trophy", "🏆", ["heavy", "metal", "shiny"]), I("lunch box", "🍱", ["light", "metal"]), I("scarf", "🧣", ["light", "cloth"]), I("pen drive", "💾", ["light", "shiny"])],
      places: [P("Cabin", "🚪", ["inside", "upstairs", "window"]), P("Pantry", "🍴", ["inside", "ground"]), P("Meeting Room", "📊", ["inside", "upstairs"]), P("Reception", "🛎", ["inside", "ground", "window"], "at"), P("Parking", "🅿️", ["outside", "ground"]), P("Rooftop", "🌇", ["outside", "upstairs"], "on"), P("Server Room", "🖥", ["inside", "ground"]), P("Canteen", "🍛", ["inside", "ground", "window"])],
      crimes: [C("laptop", "The boss's laptop is missing."), C("pen drive", "The pen drive with the report is gone."), C("trophy", "The team trophy vanished overnight."), C("lunch box", "Someone ate from the wrong lunch box.")] },

    { id: "shaadi", name: "Big Fat Wedding", unlock: { kind: "streak", n: 7 },
      items: [I("mangalsutra", "📿", ["light", "metal", "shiny"]), I("dhol", "🥁", ["heavy", "wood"]), I("gift box", "🎁", ["heavy"]), I("mehendi cone", "🌿", ["light"]), I("dupatta", "🧣", ["light", "cloth"]), I("sweets box", "🍬", ["heavy"]), I("bangles", "💍", ["light", "glass", "shiny"]), I("video camera", "🎥", ["heavy", "metal"])],
      places: [P("Mandap", "⛩", ["outside", "ground"], "at"), P("Stage", "🎤", ["inside", "ground"], "on"), P("Bride's Room", "💄", ["inside", "upstairs", "window"]), P("Food Counter", "🍛", ["outside", "ground"], "at"), P("Parking", "🅿️", ["outside", "ground"]), P("Lawn", "🌿", ["outside", "ground"], "on"), P("Dance Floor", "💃", ["inside", "ground"], "on"), P("Balcony", "🏙", ["outside", "upstairs", "window"], "on")],
      crimes: [C("mangalsutra", "The mangalsutra is missing before the ceremony!"), C("gift box", "A gift box has disappeared from the stage."), C("bangles", "The bride's bangles are gone."), C("sweets box", "Someone finished the whole sweets box.")] },

    { id: "hill", name: "Hill Station", unlock: { kind: "streak", n: 14 },
      items: [I("binoculars", "🔭", ["heavy", "metal"]), I("thermos", "🫖", ["light", "metal"]), I("woollen cap", "🧶", ["light", "cloth"]), I("walking stick", "🦯", ["light", "wood"]), I("map", "🗺", ["light"]), I("torch", "🔦", ["light", "metal", "shiny"]), I("backpack", "🎒", ["heavy", "cloth"]), I("snow globe", "🔮", ["heavy", "glass", "shiny"])],
      places: [P("Cottage", "🏡", ["inside", "ground", "window"]), P("Viewpoint", "🏞", ["outside", "upstairs"], "at"), P("Tea Stall", "🍵", ["outside", "ground"], "at"), P("Attic", "🪜", ["inside", "upstairs"]), P("Fireplace", "🔥", ["inside", "ground"], "by"), P("Garden", "🌲", ["outside", "ground"]), P("Balcony", "🏙", ["outside", "upstairs", "window"], "on"), P("Kitchen", "🍴", ["inside", "ground"])],
      crimes: [C("binoculars", "The binoculars are missing from the viewpoint."), C("snow globe", "The snow globe is broken."), C("map", "The trekking map has vanished."), C("thermos", "Someone drank all the chai from the thermos.")] },

    { id: "stadium", name: "Cricket Stadium", unlock: { kind: "streak", n: 30 },
      items: [I("match ball", "🥎", ["light", "shiny"]), I("helmet", "⛑", ["heavy", "metal"]), I("jersey", "👕", ["light", "cloth"]), I("water bottle", "🧴", ["light"]), I("trophy", "🏆", ["heavy", "metal", "shiny"]), I("scorebook", "📒", ["light"]), I("bat", "🏏", ["heavy", "wood"]), I("flag", "🚩", ["light", "cloth"])],
      places: [P("Dressing Room", "🚪", ["inside", "ground"]), P("Dugout", "🪑", ["outside", "ground"]), P("Commentary Box", "🎙", ["inside", "upstairs", "window"]), P("Pitch", "🟩", ["outside", "ground"], "on"), P("VIP Stand", "🎟", ["outside", "upstairs"]), P("Canteen", "🍛", ["inside", "ground"]), P("Gym", "🏋️", ["inside", "ground"]), P("Press Room", "📰", ["inside", "upstairs", "window"])],
      crimes: [C("trophy", "The trophy is missing before the final!"), C("match ball", "The signed match ball has disappeared."), C("scorebook", "The scorebook is gone from the box."), C("helmet", "The captain's helmet has vanished.")] }
  ];

  /* ------------------------------------------------------------ themes, ranks, rewards */
  const THEMES = [
    { id: "noir", name: "Classic Noir", unlock: { kind: "start" } },
    { id: "midnight", name: "Midnight Blue", unlock: { kind: "streak", n: 2 } },
    { id: "paper", name: "Old Paper", unlock: { kind: "streak", n: 5 } },
    { id: "monsoon", name: "Mumbai Monsoon", unlock: { kind: "streak", n: 10 } },
    { id: "diwali", name: "Diwali Gold", unlock: { kind: "streak", n: 21 } },
    { id: "red", name: "Red File", unlock: { kind: "solved", n: 50 } }
  ];
  const RANKS = [
    { name: "Trainee", xp: 0, icon: "🎓" }, { name: "Constable", xp: 100, icon: "🪪" }, { name: "Head Constable", xp: 300, icon: "📋" },
    { name: "Sub-Inspector", xp: 700, icon: "⭐" }, { name: "Inspector", xp: 1500, icon: "🌟" }, { name: "ACP", xp: 3000, icon: "🎖" },
    { name: "DCP", xp: 6000, icon: "🏅" }, { name: "Commissioner", xp: 12000, icon: "👑" }
  ];
  const BADGES = [
    { id: "first", name: "First Case", icon: "🔍", unlock: { kind: "solved", n: 1 } },
    { id: "week", name: "One Week Streak", icon: "🔥", unlock: { kind: "streak", n: 7 } },
    { id: "month", name: "30-Day Detective", icon: "🏆", unlock: { kind: "streak", n: 30 } },
    { id: "hundred", name: "100 Cases", icon: "💯", unlock: { kind: "solved", n: 100 } },
    { id: "level25", name: "Level 25", icon: "🧠", unlock: { kind: "level", n: 25 } },
    { id: "level50", name: "Level 50", icon: "🕵️", unlock: { kind: "level", n: 50 } }
  ];

  /* ------------------------------------------------------------ difficulty ladder */
  /**
   * Endless career: level number -> generation config. Each band adds one idea.
   * cats = 2 means suspects + items (one grid); cats = 3 adds places (three grids).
   */
  function levelConfig(level) {
    const L = Math.max(1, Math.floor(level));
    const base = { level: L, types: ["direct"], neg: false, liar: false, attr: false, either: false, maxDirect: Infinity };
    if (L <= 4) return { ...base, n: 3, cats: 2, tier: "Easy", minClues: 2, maxClues: 3, newIdea: L === 1 ? "grid" : null };
    if (L <= 8) return { ...base, n: 3, cats: 2, neg: true, tier: "Easy", minClues: 2, maxClues: 4, newIdea: L === 5 ? "neg" : null };
    if (L <= 12) return { ...base, n: 3, cats: 3, neg: true, tier: "Easy", minClues: 4, maxClues: 6, newIdea: L === 9 ? "places" : null };
    if (L <= 18) return { ...base, n: 4, cats: 3, neg: true, tier: "Medium", minClues: 5, maxClues: 8, newIdea: L === 13 ? "four" : null };
    if (L <= 24) return { ...base, n: 4, cats: 3, neg: true, attr: true, tier: "Medium", minClues: 5, maxClues: 8, newIdea: L === 19 ? "attr" : null };
    if (L <= 30) return { ...base, n: 4, cats: 3, neg: true, attr: true, either: true, tier: "Medium", minClues: 5, maxClues: 8, newIdea: L === 25 ? "either" : null };
    if (L <= 36) return { ...base, n: 4, cats: 3, neg: true, attr: true, liar: true, tier: "Hard", minClues: 2, maxClues: 5, newIdea: L === 31 ? "liar" : null };
    if (L <= 44) return { ...base, n: 5, cats: 3, neg: true, attr: true, either: true, maxDirect: 2, tier: "Hard", minClues: 6, maxClues: 10, newIdea: L === 37 ? "five" : null };
    if (L <= 52) return { ...base, n: 5, cats: 3, neg: true, attr: true, liar: true, maxDirect: 2, tier: "Expert", minClues: 3, maxClues: 7, newIdea: L === 45 ? "expert" : null };
    if (L <= 64) return { ...base, n: 5, cats: 3, neg: true, attr: true, either: true, liar: true, maxDirect: 1, tier: "Expert", minClues: 3, maxClues: 7, newIdea: null };
    // Master: alternate six-person single-grid cases and five-person three-grid cases with almost no direct clues.
    if (L % 2 === 1) return { ...base, n: 6, cats: 2, neg: true, attr: true, either: true, maxDirect: 1, tier: "Master", minClues: 5, maxClues: 9, newIdea: L === 65 ? "six" : null };
    return { ...base, n: 5, cats: 3, neg: true, attr: true, either: true, liar: true, maxDirect: 0, tier: "Master", minClues: 3, maxClues: 7, newIdea: null };
  }

  const NEW_IDEAS = {
    grid: { title: "Fill the grid", text: "Each person had one item. Tap a box once for ✗ (no), twice for ✓ (yes). When the grid is complete and correct, the case closes by itself." },
    neg: { title: "✗ clues", text: "Some clues say what did NOT happen. Put a ✗ there. With one ✗ in a row of three, you are already halfway." },
    places: { title: "Places", text: "Now people also stood somewhere. Two grids: People × Items and People × Places. The third small grid (Items × Places) is your scratch pad." },
    four: { title: "Four people", text: "Bigger grid, same rules. When only one empty box is left in a row, it must be ✓." },
    attr: { title: "Trait clues", text: "A clue can point at a trait instead of a name: 👓 means 'the person who wears glasses'. Check the small icons under each name." },
    either: { title: "One of two", text: "'ONE of these is true' means exactly one. Test each half against your grid; one of them will break." },
    liar: { title: "Someone is lying", text: "Every person makes a statement. All are true except the culprit's. Find the statement that cannot fit." },
    five: { title: "Five people", text: "Fewer direct clues now. Chains get longer: ✗, ✗, ✗ ... then the last box must be ✓." },
    expert: { title: "Expert", text: "Liars plus trait clues with five people. Take it slow. The grid is your memory." },
    six: { title: "Six people", text: "A six-by-six grid. One grid only, but almost no direct clues. Master level." }
  };

  /* Daily set: three cases a day, same for everyone. */
  function dailySeed(dateStr) {
    let h = 2166136261;
    for (const ch of dateStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function dailySet(dateStr) {
    const seed = dailySeed(dateStr);
    const slots = [
      { slot: "quick", label: "Quick", level: 7 + (seed % 3) },
      { slot: "medium", label: "Medium", level: 20 + (seed % 7) },
      { slot: "hard", label: "Hard", level: 40 + (seed % 12) }
    ];
    return slots.map((s, i) => ({ ...s, cfg: levelConfig(s.level), seed: (seed + i * 7919) >>> 0, packIndex: (seed + i) % PACKS.length }));
  }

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
  const worldCache = {};
  function allWorlds(n, cats) {
    const key = `${n}:${cats}`;
    if (worldCache[key]) return worldCache[key];
    const perms = permutations(n);
    const out = [];
    if (cats === 2) for (const w of perms) out.push({ w, r: null });
    else for (const w of perms) for (const r of perms) out.push({ w, r });
    worldCache[key] = out;
    return out;
  }
  function maskOf(clue, worlds) {
    const mask = new Uint32Array(Math.ceil(worlds.length / 32));
    for (let i = 0; i < worlds.length; i += 1) if (clue.test(worlds[i])) mask[i >> 5] |= 1 << (i & 31);
    return mask;
  }
  const andMask = (a, b) => { const out = new Uint32Array(a.length); for (let i = 0; i < a.length; i += 1) out[i] = a[i] & b[i]; return out; };
  function popcount(mask) {
    let c = 0;
    for (let i = 0; i < mask.length; i += 1) { let v = mask[i]; v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); c += Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; }
    return c;
  }
  function fullMask(worlds) {
    const words = Math.ceil(worlds.length / 32);
    const mask = new Uint32Array(words).fill(0xffffffff);
    const spare = words * 32 - worlds.length;
    if (spare) mask[words - 1] = 0xffffffff >>> spare;
    return mask;
  }
  /** Returns the single consistent world, or null if zero or several. */
  function solve(clues, n, cats) {
    const worlds = allWorlds(n, cats);
    let found = null;
    for (const world of worlds) {
      let ok = true;
      for (let i = 0; i < clues.length && ok; i += 1) ok = clues[i].test(world);
      if (!ok) continue;
      if (found) return null;
      found = world;
    }
    return found;
  }

  /* ------------------------------------------------------------ clue builders */
  const first = (s) => s.name.split(" ")[0];
  const has = (entity, tag) => entity.tags.includes(tag);
  const holder = (world, j) => world.w.indexOf(j);
  const culprit = (world, crimeItem) => world.w.indexOf(crimeItem);

  /** Picture parts: {k:'person',i} {k:'item',j} {k:'place',p} {k:'trait',cat,tag} {k:'op',v} */
  const person = (i) => ({ k: "person", i });
  const item = (j) => ({ k: "item", j });
  const place = (p) => ({ k: "place", p });
  const trait = (cat, tag) => ({ k: "trait", cat, tag });
  const op = (v) => ({ k: "op", v }); // has | not | at | notat | is | culprit | crime

  function makeClues(cast, truth, cfg, crimeItem, rng) {
    const { suspects, items, places } = cast;
    const n = suspects.length;
    const N = (i) => first(suspects[i]);
    const It = (j) => `the ${items[j].name}`;
    const At = (p) => `${places[p].prep} the ${places[p].name}`;
    const be = (j) => (items[j].plural ? "were" : "was");
    const list = [];
    const add = (type, parts, text, test, extra = {}) => list.push({ type, parts, text, test, ...extra });

    for (let s = 0; s < n; s += 1) {
      for (let j = 0; j < n; j += 1) {
        if (truth.w[s] === j) add("direct", [person(s), op("has"), item(j)], `${N(s)} had ${It(j)}.`, (w) => w.w[s] === j, { subj: s, me: `I had ${It(j)}.` });
        else if (cfg.neg) add("negative", [person(s), op("not"), item(j)], `${N(s)} did not have ${It(j)}.`, (w) => w.w[s] !== j, { subj: s, me: `I did not have ${It(j)}.` });
      }
      if (cfg.cats === 3) {
        for (let p = 0; p < n; p += 1) {
          if (truth.r[s] === p) add("direct", [person(s), op("at"), place(p)], `${N(s)} was ${At(p)}.`, (w) => w.r[s] === p, { subj: s, me: `I was ${At(p)}.` });
          else if (cfg.neg) add("negative", [person(s), op("notat"), place(p)], `${N(s)} was not ${At(p)}.`, (w) => w.r[s] !== p, { subj: s, me: `I was not ${At(p)}.` });
        }
      }
    }
    if (cfg.cats === 3) {
      for (let j = 0; j < n; j += 1) for (let p = 0; p < n; p += 1) {
        if (truth.r[holder(truth, j)] === p) add("direct", [item(j), op("at"), place(p)], `${cap(It(j))} ${be(j)} ${At(p)}.`, (w) => w.r[holder(w, j)] === p);
        else if (cfg.neg) add("negative", [item(j), op("notat"), place(p)], `${cap(It(j))} ${be(j)} not ${At(p)}.`, (w) => w.r[holder(w, j)] !== p);
      }
      // Crime place: the culprit (holder of the crime item) stood here.
      const cp = truth.r[culprit(truth, crimeItem)];
      add("scene", [op("crime"), item(crimeItem), op("at"), place(cp)], `${cap(It(crimeItem))} ${be(crimeItem)} taken ${At(cp)}.`, (w) => w.r[culprit(w, crimeItem)] === cp);
      if (cfg.neg) for (let p = 0; p < n; p += 1) if (p !== cp) add("scene", [op("crime"), item(crimeItem), op("notat"), place(p)], `${cap(It(crimeItem))} ${be(crimeItem)} not taken ${At(p)}.`, (w) => w.r[culprit(w, crimeItem)] !== p);
    }
    if (cfg.attr) {
      const cul = culprit(truth, crimeItem);
      suspects[cul].tags.forEach((t) => add("scene", [op("culprit"), op("is"), trait("person", t)], `The culprit ${TAGS.person[t].word}.`, (w) => has(suspects[culprit(w, crimeItem)], t)));
      for (let j = 0; j < n; j += 1) {
        const h = holder(truth, j);
        suspects[h].tags.forEach((t) => add("attr", [item(j), op("has"), trait("person", t)], `The person with ${It(j)} ${TAGS.person[t].word}.`, (w) => has(suspects[holder(w, j)], t)));
        if (cfg.cats === 3) places[truth.r[h]].tags.forEach((t) => add("attr", [item(j), op("at"), trait("place", t)], `${cap(It(j))} ${be(j)} ${TAGS.place[t].word}.`, (w) => has(places[w.r[holder(w, j)]], t)));
      }
      for (let s = 0; s < n; s += 1) {
        items[truth.w[s]].tags.forEach((t) => add("attr", [person(s), op("has"), trait("item", t)], `${N(s)}'s item was ${TAGS.item[t].word}.`, (w) => has(items[w.w[s]], t), { subj: s, me: `My item was ${TAGS.item[t].word}.` }));
        if (cfg.cats === 3) places[truth.r[s]].tags.forEach((t) => add("attr", [person(s), op("at"), trait("place", t)], `${N(s)} was ${TAGS.place[t].word}.`, (w) => has(places[w.r[s]], t), { subj: s, me: `I was ${TAGS.place[t].word}.` }));
      }
    }
    if (cfg.either) {
      const facts = list.filter((c) => c.type === "direct" || c.type === "attr");
      for (let k = 0; k < 12; k += 1) {
        const a = pick(facts, rng);
        const s = Math.floor(rng() * n);
        const j = Math.floor(rng() * n);
        const p = Math.floor(rng() * n);
        const usePlace = cfg.cats === 3 && rng() < 0.5;
        if (usePlace && truth.r[s] === p) continue;
        if (!usePlace && truth.w[s] === j) continue;
        const bParts = usePlace ? [person(s), op("at"), place(p)] : [person(s), op("has"), item(j)];
        const bText = usePlace ? `${N(s)} was ${At(p)}` : `${N(s)} had ${It(j)}`;
        const bTest = usePlace ? (w) => w.r[s] === p : (w) => w.w[s] === j;
        const flip = rng() < 0.5;
        const [x, y] = flip ? [{ parts: bParts, text: bText }, { parts: a.parts, text: a.text.replace(/\.$/, "") }] : [{ parts: a.parts, text: a.text.replace(/\.$/, "") }, { parts: bParts, text: bText }];
        add("either", [], `ONE of these is true: (1) ${x.text}. (2) ${y.text}.`, (w) => a.test(w) !== bTest(w), { halves: [x, y] });
      }
    }
    return list;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /** Liar cases: everyone speaks; only the culprit's statement is false. */
  function makeStatements(cast, truth, pool, crimeItem, rng) {
    const n = cast.suspects.length;
    const cul = culprit(truth, crimeItem);
    return range(n).map((s) => {
      const own = pool.filter((c) => c.subj === s && c.me);
      const about = pool.filter((c) => (c.type === "direct" || c.type === "attr") && c.subj !== undefined && c.subj !== s);
      let inner; let text; let parts;
      if (s === cul) {
        const j = pick(range(n).filter((x) => x !== truth.w[s]), rng);
        inner = (w) => w.w[s] === j; text = `I had the ${cast.items[j].name}.`; parts = [person(s), op("has"), item(j)];
      } else {
        const c = rng() < 0.5 && own.length ? pick(own, rng) : pick(about.length ? about : own, rng);
        inner = c.test; text = c.subj === s ? c.me : c.text; parts = c.parts;
      }
      const test = (w) => (culprit(w, crimeItem) === s ? !inner(w) : inner(w));
      return { type: "statement", speaker: s, parts, text: `${first(cast.suspects[s])}: “${text}”`, test };
    });
  }

  /* ------------------------------------------------------------ generator */
  /**
   * cfg: from levelConfig(). seed: integer. pack: a PACKS entry.
   * Returns a case with a proven unique solution, or null if 60 attempts fail.
   */
  function generate(cfg, seed, pack = PACKS[0]) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const rng = mulberry32((seed + attempt * 7919) >>> 0);
      const n = cfg.n;
      const crime = pick(pack.crimes, rng);
      const crimeItemDef = pack.items.find((it) => it.name === crime.item);
      const otherItems = shuffle(pack.items.filter((it) => it.name !== crime.item), rng).slice(0, n - 1);
      const cast = {
        suspects: shuffle(SUSPECTS, rng).slice(0, n),
        items: shuffle([crimeItemDef, ...otherItems], rng),
        places: cfg.cats === 3 ? shuffle(pack.places, rng).slice(0, n) : []
      };
      const crimeItem = cast.items.indexOf(crimeItemDef);
      const truth = { w: shuffle(range(n), rng), r: cfg.cats === 3 ? shuffle(range(n), rng) : null };
      const pool = makeClues(cast, truth, cfg, crimeItem, rng);
      const fixed = cfg.liar ? makeStatements(cast, truth, pool, crimeItem, rng) : [];

      const weight = (c) => ({ direct: 1, negative: 2, scene: 2, attr: 3, either: 4 }[c.type] || 2) + (cfg.maxDirect !== Infinity && c.type === "direct" ? -3 : 0) + rng() * 3;
      const candidates = pool.map((c) => ({ c, k: weight(c) })).sort((a, b) => b.k - a.k).map((x) => x.c);

      const worlds = allWorlds(n, cfg.cats);
      const masks = new Map();
      const mk = (c) => { if (!masks.has(c)) masks.set(c, maskOf(c, worlds)); return masks.get(c); };
      let cur = fullMask(worlds);
      fixed.forEach((c) => { cur = andMask(cur, mk(c)); });
      let count = popcount(cur);
      let chosen = [];
      let directUsed = 0;
      for (const c of candidates) {
        if (count <= 1) break;
        if (c.type === "direct" && directUsed >= cfg.maxDirect) continue;
        const next = andMask(cur, mk(c));
        const nextCount = popcount(next);
        if (nextCount < count) { chosen.push(c); cur = next; count = nextCount; if (c.type === "direct") directUsed += 1; }
      }
      if (count !== 1) continue;

      const combined = (list) => { let m = fullMask(worlds); fixed.concat(list).forEach((c) => { m = andMask(m, mk(c)); }); return m; };
      const ranked = chosen.map((c) => ({ c, k: weight(c) })).sort((a, b) => a.k - b.k).map((x) => x.c);
      for (const c of ranked) {
        const trial = chosen.filter((x) => x !== c);
        if (popcount(combined(trial)) === 1) chosen = trial;
      }
      if (popcount(combined(chosen)) !== 1) continue;
      if (chosen.length < cfg.minClues || chosen.length > cfg.maxClues) continue;

      const strip = (c) => ({ type: c.type, parts: c.parts, text: c.text, test: c.test, halves: c.halves, speaker: c.speaker });
      return {
        cfg, seed: (seed + attempt * 7919) >>> 0, n, cats: cfg.cats, pack: { id: pack.id, name: pack.name },
        ...cast, truth, crimeItem, crime: crime.text,
        clues: shuffle(chosen, rng).map(strip), statements: fixed.map(strip),
        culprit: culprit(truth, crimeItem)
      };
    }
    return null;
  }

  /** Grid cells a hint may reveal. grid: "sw" (people×items), "sr" (people×places), "wr" (items×places). */
  function truthPairs(c) {
    const pairs = [];
    for (let s = 0; s < c.n; s += 1) {
      pairs.push({ grid: "sw", row: s, col: c.truth.w[s] });
      if (c.cats === 3) { pairs.push({ grid: "sr", row: s, col: c.truth.r[s] }); pairs.push({ grid: "wr", row: c.truth.w[s], col: c.truth.r[s] }); }
    }
    return pairs;
  }

  /** Reads a player's completed grids into a world, or null if a grid is incomplete. */
  function worldFromMarks(marks, n, cats) {
    const rowPick = (grid) => {
      const out = [];
      for (let r = 0; r < n; r += 1) {
        const cols = range(n).filter((col) => grid[r][col] === 2);
        if (cols.length !== 1) return null;
        out.push(cols[0]);
      }
      return new Set(out).size === n ? out : null;
    };
    const w = rowPick(marks.sw);
    if (!w) return null;
    if (cats === 2) return { w, r: null };
    const r = rowPick(marks.sr);
    return r ? { w, r } : null;
  }

  function rankFor(xp) {
    let rank = RANKS[0];
    for (const r of RANKS) if (xp >= r.xp) rank = r;
    const next = RANKS[RANKS.indexOf(rank) + 1] || null;
    return { ...rank, next };
  }

  return {
    SUSPECTS, TAGS, PACKS, THEMES, RANKS, BADGES, NEW_IDEAS,
    levelConfig, dailySet, dailySeed, generate, solve, truthPairs, worldFromMarks, rankFor, mulberry32
  };
});

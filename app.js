"use strict";

(function () {
  const A = window.Alibi;
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (sec) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shiftDay = (key, delta) => { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d + delta)); };
  const first = (s) => s.name.split(" ")[0];

  /* ------------------------------------------------------------ storage + progression */
  const KEY = "alibi.v2";
  const fresh = () => ({ level: 1, levelStars: {}, daily: {}, xp: 0, solved: 0, streak: 0, bestStreak: 0, lastDaily: null, freezes: 0, theme: "noir", pack: "mumbai", seenHelp: false, seenIdeas: {}, autoElim: true, demo: false, claimed: {} });
  const store = {
    data: fresh(),
    load() { try { const raw = localStorage.getItem(KEY); if (raw) this.data = { ...fresh(), ...JSON.parse(raw) }; } catch (e) { /* no storage */ } },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } },
    dayDone(key) { const d = this.data.daily[key]; return !!(d && d.quick && d.medium && d.hard); },
    /** Streak shown on home: today counts if done; otherwise yesterday's streak still stands until midnight. */
    currentStreak() {
      const today = dayKey();
      if (this.data.lastDaily === today || this.data.lastDaily === shiftDay(today, -1)) return this.data.streak;
      if (this.data.freezes > 0 && this.data.lastDaily === shiftDay(today, -2)) return this.data.streak;
      return 0;
    },
    /** Called when all three daily cases are done. Returns true when the streak grew. */
    completeDay(key) {
      if (this.data.lastDaily === key) return false;
      const yesterday = shiftDay(key, -1);
      if (this.data.lastDaily === yesterday) this.data.streak += 1;
      else if (this.data.freezes > 0 && this.data.lastDaily === shiftDay(key, -2)) { this.data.streak += 1; this.data.freezes -= 1; }
      else this.data.streak = 1;
      this.data.lastDaily = key;
      this.data.bestStreak = Math.max(this.data.bestStreak, this.data.streak);
      return true;
    },
    meets(unlock) {
      if (this.data.demo) return true;
      if (unlock.kind === "start") return true;
      if (unlock.kind === "streak") return this.data.bestStreak >= unlock.n;
      if (unlock.kind === "solved") return this.data.solved >= unlock.n;
      if (unlock.kind === "level") return this.data.level > unlock.n;
      return false;
    }
  };

  const REWARDS = () => [
    ...A.PACKS.map((p) => ({ id: `pack:${p.id}`, kind: "City", icon: "🏙", name: p.name, unlock: p.unlock })),
    ...A.THEMES.map((t) => ({ id: `theme:${t.id}`, kind: "Theme", icon: "🎨", name: t.name, unlock: t.unlock })),
    ...A.BADGES.map((b) => ({ id: `badge:${b.id}`, kind: "Badge", icon: b.icon, name: b.name, unlock: b.unlock })),
    { id: "freeze", kind: "Power", icon: "🧊", name: "Streak freeze (miss one day safely)", unlock: { kind: "streak", n: 14 } }
  ];
  const describe = (u) => u.kind === "start" ? "Available from the start" : u.kind === "streak" ? `Reach a ${u.n}-day streak` : u.kind === "solved" ? `Solve ${u.n} cases` : `Pass level ${u.n}`;

  /** Newly satisfied rewards since last check. Grants the freeze token once. */
  function claimNewUnlocks() {
    const fresh = [];
    for (const r of REWARDS()) {
      if (r.unlock.kind === "start" || store.data.claimed[r.id] || !store.meets(r.unlock)) continue;
      store.data.claimed[r.id] = true;
      if (r.id === "freeze") store.data.freezes += 1;
      fresh.push(r);
    }
    return fresh;
  }

  /* ------------------------------------------------------------ avatars */
  const SKIN = ["#f1d2b6", "#dcae8b", "#c38a62", "#a06a45", "#7a4a2c"];
  const HAIR = ["#1d1a1f", "#4a2d1c", "#8a5a2b"];
  const BG = ["#2b3a55", "#4a2b3f", "#2f4a3a", "#55402b", "#3a2b55", "#2b4a4f"];
  function avatar(s, size = 30) {
    const L = s.look; const skin = SKIN[L.skin]; const hair = HAIR[L.hairColor % HAIR.length]; const bg = BG[L.bg];
    const hairShapes = [
      `<path d="M14 26 q18-22 36 0 v6 q-18-10-36 0z" fill="${hair}"/>`,
      `<path d="M13 30 q19-26 38 0 v16 h-6 v-12 q-13-8-26 0 v12 h-6z" fill="${hair}"/>`,
      `<path d="M12 34 q20-30 40 0 v22 q-4-6-8-4 v-14 q-12-8-24 0 v14 q-4-2-8 4z" fill="${hair}"/>`,
      `<path d="M15 28 q17-18 34 0 v4 h-34z" fill="${hair}"/>`,
      `<path d="M16 27 q16-14 32 0 v3 q-16-6-32 0z" fill="${hair}"/>`,
      `<path d="M14 30 q18-24 36 0 l-3 4 q-15-10-30 0z" fill="${hair}"/>`
    ];
    const glasses = s.tags.includes("glasses") ? `<g fill="none" stroke="#111" stroke-width="2.4"><circle cx="25" cy="34" r="5.5"/><circle cx="39" cy="34" r="5.5"/><path d="M30.5 34h3"/></g>` : "";
    const cap = s.tags.includes("cap") ? `<path d="M14 27 h36 v3 h-36z M18 27 v-8 q14-7 28 0 v8z" fill="#222"/>` : "";
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/><rect x="10" y="48" width="44" height="16" fill="#1b1b22"/><rect x="27" y="40" width="10" height="10" fill="${skin}"/><circle cx="32" cy="32" r="13" fill="${skin}"/>${hairShapes[L.hair % hairShapes.length]}${cap}<circle cx="27" cy="34" r="1.5" fill="#1b1b22"/><circle cx="37" cy="34" r="1.5" fill="#1b1b22"/><path d="M29 40 q3 2 6 0" stroke="#7a4a3a" stroke-width="1.2" fill="none"/>${glasses}</svg>`;
  }

  /* ------------------------------------------------------------ case state */
  const state = { mode: null, slot: null, cfg: null, c: null, marks: null, hints: 0, wrong: 0, startedAt: 0, pausedAt: 0, elapsed: 0, timer: null, solved: false, active: null };
  const blank = (n) => Array.from({ length: n }, () => Array(n).fill(0)); // 0 blank, 1 ✗, 2 ✓

  function currentPack() { return A.PACKS.find((p) => p.id === store.data.pack && store.meets(p.unlock)) || A.PACKS[0]; }

  function openCareer() {
    const level = store.data.level;
    openCase({ mode: "career", cfg: A.levelConfig(level), seed: level * 100003, pack: currentPack(), label: `LEVEL ${level}`, title: currentPack().name });
  }
  function openDaily(slotName) {
    const key = dayKey();
    const set = A.dailySet(key);
    const done = store.data.daily[key] || {};
    const slot = slotName ? set.find((s) => s.slot === slotName) : set.find((s) => !done[s.slot]) || set[0];
    openCase({ mode: "daily", slot: slot.slot, cfg: slot.cfg, seed: slot.seed, pack: A.PACKS[slot.packIndex], label: `TODAY · ${slot.label.toUpperCase()}`, title: A.PACKS[slot.packIndex].name });
  }

  function openCase(spec) {
    const c = A.generate(spec.cfg, spec.seed, spec.pack);
    if (!c) { window.alert("Could not build this case. Please try again."); return; }
    Object.assign(state, { mode: spec.mode, slot: spec.slot || null, cfg: spec.cfg, c, hints: 0, wrong: 0, elapsed: 0, solved: false, pausedAt: 0, active: null, startedAt: Date.now() });
    state.marks = { sw: blank(c.n), sr: blank(c.n), wr: blank(c.n) };
    state.tab = "sw";
    $("#home").hidden = true;
    $("#caseScreen").hidden = false;
    $("#caseLabel").textContent = spec.label;
    $("#caseTitle").textContent = spec.title;
    window.scrollTo({ top: 0 });
    renderCase();
    window.clearInterval(state.timer);
    state.timer = window.setInterval(tick, 1000);
    tick();
    const idea = spec.cfg.newIdea;
    const banner = $("#newBanner");
    banner.hidden = !(idea && !store.data.seenIdeas[idea]);
    if (!banner.hidden) { $("#newTitle").textContent = A.NEW_IDEAS[idea].title; $("#newText").textContent = A.NEW_IDEAS[idea].text; store.data.seenIdeas[idea] = true; store.save(); }
  }

  function tick() {
    if (state.solved || state.pausedAt) return;
    state.elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    $("#timer").textContent = fmt(state.elapsed);
  }

  function goHome() {
    window.clearInterval(state.timer);
    $("#resultOverlay").classList.add("hidden");
    $("#caseScreen").hidden = true;
    $("#home").hidden = false;
    syncModal();
    renderHome();
  }

  /* ------------------------------------------------------------ render case */
  function renderCase() {
    const { c } = state;
    const culpritName = "Who had it?";
    $("#crimeText").textContent = c.crime;
    $("#crimeQuestion").textContent = `${culpritName} Fill the grid to find out.`;

    const legend = $("#legend"); legend.innerHTML = "";
    c.suspects.forEach((s, i) => {
      const p = el("div", "person");
      p.dataset.person = i;
      const traits = c.cfg.attr ? s.tags.map((t) => A.TAGS.person[t].icon).join("") : "";
      p.innerHTML = `${avatar(s)}<span><strong>${first(s)}</strong>${traits ? ` <span class="tr" title="${s.tags.map((t) => A.TAGS.person[t].word).join(", ")}">${traits}</span>` : ""}</span>`;
      legend.appendChild(p);
    });
    renderGrids();
    renderClues();
    $("#feedback").textContent = "";
    $("#feedback").classList.remove("bad");
    $("#autoElim").checked = store.data.autoElim !== false;
  }

  const GRIDS = {
    sw: { rows: "suspects", cols: "items", title: "People × Items" },
    sr: { rows: "suspects", cols: "places", title: "People × Places" },
    wr: { rows: "items", cols: "places", title: "Items × Places (scratch)" }
  };

  const ROW_HEAD = 46; // px, row header column
  const sideBySide = (cats) => cats === 3 && window.innerWidth > 720;

  /** Cell size so every grid fits the screen width. Grids stack on phones, sit side by side on desktop. */
  function cellSize(n, cats) {
    const width = Math.min(window.innerWidth, 720) - 20;
    const across = sideBySide(cats) ? 2 : 1;
    const perGrid = (width - (across - 1) * 10) / across;
    const size = Math.floor((perGrid - ROW_HEAD - 16 - n * 4) / n); // grid padding + borders, cell padding
    return Math.max(26, Math.min(52, size));
  }

  function headerCell(kind, entity, idx, width) {
    const th = el("th");
    th.dataset[kind] = idx;
    th.style.width = `${width}px`; th.style.maxWidth = `${width}px`;
    const label = kind === "person" ? first(entity) : shortName(entity.name);
    const icon = kind === "person" ? avatar(entity, 20) : `<span class="g">${entity.glyph}</span>`;
    th.innerHTML = `${icon}<span class="lbl">${label}</span>`;
    th.title = entity.name + (entity.tags ? ` · ${entity.tags.map((t) => (A.TAGS[kind] || {})[t]?.word || t).join(", ")}` : "");
    return th;
  }
  const shortName = (name) => (name.length > 9 ? name.split(" ").map((w, i, a) => (a.length > 1 && i < a.length - 1 ? w[0] + "." : w)).join(" ") : name);
  const kindOf = (cat) => (cat === "suspects" ? "person" : cat === "items" ? "item" : "place");

  function buildGrid(key) {
    const { c, marks } = state;
    const g = GRIDS[key];
    const size = cellSize(c.n, c.cats);
    const wrap = el("div", "grid");
    wrap.dataset.grid = key;
    const table = el("table");
    const thead = el("thead"); const hr = el("tr");
    const corner = el("th"); corner.style.width = `${ROW_HEAD}px`; hr.appendChild(corner);
    c[g.cols].forEach((entity, i) => hr.appendChild(headerCell(kindOf(g.cols), entity, i, size)));
    thead.appendChild(hr); table.appendChild(thead);
    const tbody = el("tbody");
    c[g.rows].forEach((entity, r) => {
      const tr = el("tr");
      tr.appendChild(headerCell(kindOf(g.rows), entity, r, ROW_HEAD));
      c[g.cols].forEach((_, col) => {
        const td = el("td");
        const b = el("button", "cell"); b.type = "button";
        b.style.width = `${size}px`; b.style.height = `${size}px`;
        b.dataset.grid = key; b.dataset.row = r; b.dataset.col = col;
        b.setAttribute("aria-label", `${g.title}: ${first(entity) || entity.name} and ${c[g.cols][col].name}`);
        paint(b, marks[key][r][col]);
        b.addEventListener("click", () => cycle(key, r, col));
        td.appendChild(b); tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody); wrap.appendChild(table);
    return wrap;
  }

  function renderGrids() {
    const box = $("#grids"); box.innerHTML = "";
    if (state.c.cats === 2) { const row = el("div", "grid-row"); row.appendChild(buildGrid("sw")); box.appendChild(row); return; }
    if (sideBySide(state.c.cats)) {
      const row = el("div", "grid-row"); row.appendChild(buildGrid("sw")); row.appendChild(buildGrid("sr")); box.appendChild(row);
      const row2 = el("div", "grid-row"); row2.appendChild(buildGrid("wr")); box.appendChild(row2);
      return;
    }
    // Phone: one grid at a time, with tabs, so the pinned board stays short.
    const TAB_LABEL = { sw: "People × Items", sr: "People × Places", wr: "Items × Places" };
    const tabs = el("div", "grid-tabs");
    ["sw", "sr", "wr"].forEach((k) => {
      const b = el("button", k === state.tab ? "active" : ""); b.type = "button"; b.dataset.tab = k;
      const done = state.marks[k].filter((row) => row.includes(2)).length;
      b.innerHTML = `${TAB_LABEL[k]}<span class="tab-count">${done}/${state.c.n}</span>`;
      b.addEventListener("click", () => { state.tab = k; renderGrids(); });
      tabs.appendChild(b);
    });
    box.appendChild(tabs);
    const row = el("div", "grid-row"); row.appendChild(buildGrid(state.tab)); box.appendChild(row);
  }
  function paint(b, v) { b.classList.toggle("x", v === 1); b.classList.toggle("yes", v === 2); b.textContent = v === 1 ? "✗" : v === 2 ? "✓" : ""; }
  function repaint() {
    document.querySelectorAll(".cell").forEach((b) => paint(b, state.marks[b.dataset.grid][b.dataset.row][b.dataset.col]));
    document.querySelectorAll(".grid-tabs button").forEach((b) => { b.querySelector(".tab-count").textContent = `${state.marks[b.dataset.tab].filter((row) => row.includes(2)).length}/${state.c.n}`; });
  }
  /** On phones, show the grid that holds the given cell before lighting it up. */
  function showGridFor(key) {
    if (state.c.cats === 3 && !sideBySide(state.c.cats) && state.tab !== key) { state.tab = key; renderGrids(); }
  }

  function cycle(grid, r, col) {
    if (state.solved) return;
    const m = state.marks[grid];
    m[r][col] = (m[r][col] + 1) % 3;
    if (m[r][col] === 2 && $("#autoElim").checked) {
      for (let i = 0; i < state.c.n; i += 1) { if (i !== col && m[r][i] === 0) m[r][i] = 1; if (i !== r && m[i][col] === 0) m[i][col] = 1; }
    }
    repaint();
    clearViolations();
    autoCheck();
  }

  /* ---------- picture clues ---------- */
  function chipFor(part) {
    const { c } = state;
    if (part.k === "person") { const s = c.suspects[part.i]; return `<span class="chip" data-person="${part.i}">${avatar(s, 22)}${first(s)}</span>`; }
    if (part.k === "item") { const it = c.items[part.j]; return `<span class="chip" data-item="${part.j}"><span class="g">${it.glyph}</span>${it.name}</span>`; }
    if (part.k === "place") { const p = c.places[part.p]; return `<span class="chip" data-place="${part.p}"><span class="g">${p.glyph}</span>${p.name}</span>`; }
    if (part.k === "trait") { const t = A.TAGS[part.cat][part.tag]; return `<span class="chip trait" data-trait="${part.cat}:${part.tag}"><span class="g">${t.icon}</span>${t.word}</span>`; }
    const ops = { has: `<span class="op">→</span>`, not: `<span class="op bad">✗</span>`, at: `<span class="op pin">📍</span>`, notat: `<span class="op bad">✗📍</span>`, is: `<span class="op">=</span>`, culprit: `<span class="chip">🕵️ culprit</span>`, crime: `<span class="op pin">🚨</span>` };
    return ops[part.v] || "";
  }
  const rowHtml = (parts) => `<span class="row">${parts.map(chipFor).join("")}</span>`;

  function renderClues() {
    const { c } = state;
    const KIND = { direct: "Clue", negative: "Not possible", scene: "Crime scene", attr: "Trait clue", either: "One of these", statement: "Statement" };
    const draw = (box, list, idx0) => {
      box.innerHTML = "";
      list.forEach((clue, i) => {
        const b = el("button", `clue ${clue.type}`);
        b.type = "button";
        b.dataset.index = idx0 + i;
        b.style.setProperty("--tilt", `${(((idx0 + i) * 37) % 5 - 2) * 0.3}deg`);
        let body;
        if (clue.type === "either") body = `<span class="either-label">ONE of these is true</span>${rowHtml(clue.halves[0].parts)}<span class="either-label">or</span>${rowHtml(clue.halves[1].parts)}`;
        else if (clue.type === "statement") body = `<span class="row">${chipFor({ k: "person", i: clue.speaker })}<span class="op">💬</span><span class="bubble">${rowHtml(clue.parts)}</span></span>`;
        else body = rowHtml(clue.parts);
        b.innerHTML = `<span class="kind">${KIND[clue.type] || "Clue"}</span>${body}<span class="caption">${clue.text}</span>`;
        b.addEventListener("click", () => toggleClue(b, clue));
        box.appendChild(b);
      });
    };
    draw($("#statements"), c.statements, 0);
    draw($("#clues"), c.clues, c.statements.length);
    $("#statements").hidden = !c.statements.length;
  }

  /** Tap a clue: light up every row/column it mentions; tap again to mark it done. */
  function toggleClue(button, clue) {
    document.querySelectorAll(".lit").forEach((x) => x.classList.remove("lit"));
    if (state.active === button) { button.classList.remove("active"); button.classList.toggle("done"); state.active = null; return; }
    document.querySelectorAll(".clue.active").forEach((x) => x.classList.remove("active"));
    button.classList.add("active");
    state.active = button;
    const parts = clue.type === "either" ? clue.halves.flatMap((h) => h.parts) : clue.parts.concat(clue.type === "statement" ? [{ k: "person", i: clue.speaker }] : []);
    const lit = (sel) => document.querySelectorAll(sel).forEach((x) => x.classList.add("lit"));
    parts.forEach((p) => {
      if (p.k === "person") lit(`th[data-person="${p.i}"], .person[data-person="${p.i}"]`);
      if (p.k === "item") lit(`th[data-item="${p.j}"]`);
      if (p.k === "place") lit(`th[data-place="${p.p}"]`);
      if (p.k === "trait" && p.cat === "person") state.c.suspects.forEach((s, i) => { if (s.tags.includes(p.tag)) lit(`th[data-person="${i}"], .person[data-person="${i}"]`); });
      if (p.k === "trait" && p.cat === "item") state.c.items.forEach((it, j) => { if (it.tags.includes(p.tag)) lit(`th[data-item="${j}"]`); });
      if (p.k === "trait" && p.cat === "place") state.c.places.forEach((pl, k) => { if (pl.tags.includes(p.tag)) lit(`th[data-place="${k}"]`); });
    });
    // Exact cell for two-entity clues; on phones switch to that grid first.
    const a = parts.find((p) => p.k === "person"); const it = parts.find((p) => p.k === "item"); const pl = parts.find((p) => p.k === "place");
    if (clue.type !== "either" && clue.type !== "statement") {
      const target = a && it ? ["sw", a.i, it.j] : a && pl ? ["sr", a.i, pl.p] : !a && it && pl ? ["wr", it.j, pl.p] : null;
      if (target) {
        showGridFor(target[0]);
        parts.forEach((p) => { if (p.k === "person") lit(`th[data-person="${p.i}"]`); if (p.k === "item") lit(`th[data-item="${p.j}"]`); if (p.k === "place") lit(`th[data-place="${p.p}"]`); });
        lit(`.cell[data-grid="${target[0]}"][data-row="${target[1]}"][data-col="${target[2]}"]`);
      }
    }
  }

  /* ---------- checking, hints, solving ---------- */
  function clearViolations() { document.querySelectorAll(".clue.violated, .cell.bad").forEach((x) => x.classList.remove("violated", "bad")); }

  /** Runs silently after each mark: closes the case when the grid is complete and right. */
  function autoCheck() {
    const world = A.worldFromMarks(state.marks, state.c.n, state.c.cats);
    if (!world) return;
    if (isTruth(world)) solveCase();
    else report(world, true);
  }
  const isTruth = (world) => world.w.join() === state.c.truth.w.join() && (state.c.cats === 2 || world.r.join() === state.c.truth.r.join());

  function checkButton() {
    if (state.solved) return;
    const world = A.worldFromMarks(state.marks, state.c.n, state.c.cats);
    const fb = $("#feedback");
    if (!world) { fb.textContent = "Not finished yet: every row needs exactly one ✓ (People × Items" + (state.c.cats === 3 ? " and People × Places" : "") + ")."; fb.classList.remove("bad"); return; }
    if (isTruth(world)) { solveCase(); return; }
    state.wrong += 1;
    report(world, false);
  }

  /** Grid is complete but wrong: show the first clue it breaks and shake the ✓ cells in it. */
  function report(world, silent) {
    const all = state.c.statements.concat(state.c.clues);
    const broken = all.map((cl, i) => ({ cl, i })).filter((x) => !x.cl.test(world));
    const fb = $("#feedback");
    clearViolations();
    if (!broken.length) { fb.textContent = "Grids disagree with each other. Check People × Items against People × Places."; fb.classList.add("bad"); return; }
    const firstBroken = broken[0];
    const card = document.querySelector(`.clue[data-index="${firstBroken.i}"]`);
    if (card) { card.classList.add("violated"); if (!silent) card.scrollIntoView({ behavior: "smooth", block: "center" }); }
    fb.textContent = `${silent ? "Grid complete, but" : "Not yet:"} ${broken.length === 1 ? "one clue" : broken.length + " clues"} break. The red card shows one.${silent ? "" : " A wrong check costs a star."}`;
    fb.classList.add("bad");
  }

  function hint() {
    if (state.solved) return;
    const open = A.truthPairs(state.c).filter((p) => (p.grid !== "wr") && state.marks[p.grid][p.row][p.col] !== 2);
    if (!open.length) { $("#feedback").textContent = "Every ✓ is already placed. Fix the ✗ marks or press Check."; return; }
    const p = open[Math.floor(Math.random() * open.length)];
    state.marks[p.grid][p.row][p.col] = 2;
    if ($("#autoElim").checked) { const m = state.marks[p.grid]; for (let i = 0; i < state.c.n; i += 1) { if (i !== p.col && m[p.row][i] === 0) m[p.row][i] = 1; if (i !== p.row && m[i][p.col] === 0) m[i][p.col] = 1; } }
    state.hints += 1;
    repaint();
    const cell = document.querySelector(`.cell[data-grid="${p.grid}"][data-row="${p.row}"][data-col="${p.col}"]`);
    if (cell) cell.classList.add("hinted");
    $("#feedback").textContent = `Hint ${state.hints}: one ✓ placed for you. Each hint costs a star.`;
    $("#feedback").classList.remove("bad");
    autoCheck();
  }

  function solveCase() {
    if (state.solved) return;
    state.solved = true;
    window.clearInterval(state.timer);
    const c = state.c;
    const stars = Math.max(1, 3 - state.hints - state.wrong);
    const tierXp = { Easy: 10, Medium: 20, Hard: 35, Expert: 50, Master: 70 }[state.cfg.tier] || 10;
    let xp = tierXp + stars * 5;
    const toasts = [];

    if (state.mode === "career") {
      const lvl = store.data.level;
      store.data.levelStars[lvl] = Math.max(store.data.levelStars[lvl] || 0, stars);
      store.data.level = lvl + 1;
    } else {
      const key = dayKey();
      store.data.daily[key] = store.data.daily[key] || {};
      if (!store.data.daily[key][state.slot]) store.data.daily[key][state.slot] = { stars, time: state.elapsed };
      if (store.dayDone(key) && store.completeDay(key)) { xp += 50; toasts.push(`🔥 Day complete! Streak: ${store.data.streak} day${store.data.streak === 1 ? "" : "s"} (+50 XP)`); }
    }
    store.data.solved += 1;
    const rankBefore = A.rankFor(store.data.xp).name;
    store.data.xp += xp;
    const rankAfter = A.rankFor(store.data.xp);
    if (rankAfter.name !== rankBefore) toasts.push(`${rankAfter.icon} Promoted to ${rankAfter.name}!`);
    claimNewUnlocks().forEach((r) => toasts.push(`${r.icon} Unlocked ${r.kind.toLowerCase()}: ${r.name}`));
    store.save();

    const cul = c.suspects[c.culprit];
    const it = c.items[c.crimeItem];
    const where = c.cats === 3 ? ` ${c.places[c.truth.r[c.culprit]].prep} the ${c.places[c.truth.r[c.culprit]].name}` : "";
    $("#resultTitle").textContent = `${cul.name} had the ${it.name}${where}.`;
    $("#resultText").textContent = ["Solved the hard way. Still solved!", "Solved with a little help.", "Perfect solve, no help."][stars - 1];
    $("#resultTime").textContent = fmt(state.elapsed);
    $("#resultStars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    $("#resultXp").textContent = `+${xp}`;
    const box = $("#resultUnlocks"); box.innerHTML = "";
    toasts.forEach((t) => box.appendChild(el("div", "unlock-toast", t)));
    const nextDaily = state.mode === "daily" && !store.dayDone(dayKey());
    $("#nextButton").textContent = state.mode === "career" ? `Level ${store.data.level}` : nextDaily ? "Next case of the day" : "Home";
    $("#nextButton").dataset.mode = state.mode === "career" ? "career" : nextDaily ? "daily" : "home";
    $("#shareButton").textContent = "Share";
    $("#resultOverlay").classList.remove("hidden");
    syncModal();
    $("#nextButton").focus();
  }

  function shareText() {
    const label = state.mode === "career" ? `Level ${state.cfg.level}` : `Today's ${state.slot} case`;
    const link = /^https?:/.test(location.protocol) ? `\nPlay: ${location.origin}${location.pathname}` : "";
    return `ALIBI · ${label} · ${fmt(state.elapsed)} · ${$("#resultStars").textContent}${link}`;
  }
  async function share() {
    const text = shareText();
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { /* cancelled */ } }
    try { await navigator.clipboard.writeText(text); $("#shareButton").textContent = "Copied"; } catch (e) { window.prompt("Copy your result:", text); }
  }

  /* ------------------------------------------------------------ home */
  function renderHome() {
    const d = store.data;
    const rank = A.rankFor(d.xp);
    $("#rankIcon").textContent = rank.icon;
    $("#rankName").textContent = rank.name;
    $("#rankXp").textContent = rank.next ? `${d.xp} / ${rank.next.xp} XP` : `${d.xp} XP`;
    $("#xpFill").style.width = rank.next ? `${Math.round(((d.xp - rank.xp) / (rank.next.xp - rank.xp)) * 100)}%` : "100%";

    const key = dayKey();
    const set = A.dailySet(key);
    const done = d.daily[key] || {};
    $("#dailyDate").textContent = key;
    const slots = $("#dailySlots"); slots.innerHTML = "";
    const nextSlot = set.find((s) => !done[s.slot]);
    set.forEach((s) => {
      const b = el("button", `slot${done[s.slot] ? " done" : ""}${nextSlot && nextSlot.slot === s.slot ? " next" : ""}`);
      b.type = "button";
      b.innerHTML = `<span class="lbl">${s.label}</span><span class="sub">${s.cfg.n} people · ${s.cfg.cats === 3 ? "3 grids" : "1 grid"}</span><span class="st">${done[s.slot] ? "★".repeat(done[s.slot].stars) : "○"}</span>`;
      b.addEventListener("click", () => openDaily(s.slot));
      slots.appendChild(b);
    });
    $("#streakValue").textContent = store.currentStreak();
    const allDone = store.dayDone(key);
    $("#dailyHint").textContent = allDone ? "All three done. Come back tomorrow to keep the streak." : `${Object.keys(done).length} of 3 done today.${d.freezes ? ` 🧊 ${d.freezes} streak freeze.` : ""}`;
    $("#dailyPlay").textContent = allDone ? "Replay today's cases" : nextSlot ? `Play: ${nextSlot.label} (${nextSlot.cfg.n} people)` : "Play today's case";

    const cfg = A.levelConfig(d.level);
    $("#careerLevel").textContent = d.level;
    $("#careerTier").textContent = cfg.tier;
    const ideaAt = (() => { for (let L = d.level; L < d.level + 40; L += 1) { const c2 = A.levelConfig(L); if (c2.newIdea) return { L, title: A.NEW_IDEAS[c2.newIdea].title }; } return null; })();
    $("#careerNext").textContent = `${cfg.n} people · ${cfg.cats === 3 ? "3 grids" : "1 grid"}${ideaAt ? ` · new at level ${ideaAt.L}: ${ideaAt.title}` : ""}`;
    const dots = $("#careerDots"); dots.innerHTML = "";
    const startDot = Math.max(1, d.level - 9);
    for (let L = startDot; L < startDot + 12; L += 1) { const i = el("i"); if (L < d.level) i.className = "on"; if (L === d.level) i.className = "cur"; dots.appendChild(i); }

    const sel = $("#packSelect"); sel.innerHTML = "";
    A.PACKS.forEach((p) => { const o = el("option", null, store.meets(p.unlock) ? p.name : `🔒 ${p.name}`); o.value = p.id; o.disabled = !store.meets(p.unlock); sel.appendChild(o); });
    sel.value = currentPack().id;

    $("#solvedCount").textContent = d.solved;
    $("#bestStreak").textContent = d.bestStreak;
    const demo = $("#demoButton");
    demo.setAttribute("aria-pressed", String(d.demo));
    demo.classList.toggle("toggle-on", d.demo);
    document.body.dataset.theme = d.theme;
  }

  function renderUnlocks() {
    const box = $("#unlocksList"); box.innerHTML = "";
    REWARDS().forEach((r) => {
      const open = store.meets(r.unlock);
      const row = el("div", `unlock ${open ? "open" : "locked"}`);
      row.innerHTML = `<span class="ic">${open ? r.icon : "🔒"}</span><span><span class="nm">${r.name}</span><br><span class="req">${r.kind} · ${describe(r.unlock)}</span></span><span class="state">${open ? "UNLOCKED" : "LOCKED"}</span>`;
      box.appendChild(row);
    });
  }

  function renderThemes() {
    const box = $("#themeList"); box.innerHTML = "";
    const swatches = { noir: "#141418", midnight: "#16203a", paper: "#efe6d3", monsoon: "#16302b", diwali: "#f0a21b", red: "#ff4d5a" };
    A.THEMES.forEach((t) => {
      const open = store.meets(t.unlock);
      const b = el("button", store.data.theme === t.id ? "active" : "");
      b.type = "button"; b.disabled = !open;
      b.innerHTML = `<span>${open ? "" : "🔒 "}${t.name}${open ? "" : ` <span class="req">· ${describe(t.unlock)}</span>`}</span><span class="swatch" style="background:${swatches[t.id]}"></span>`;
      b.addEventListener("click", () => { store.data.theme = t.id; store.save(); document.body.dataset.theme = t.id; renderThemes(); });
      box.appendChild(b);
    });
  }

  /* ------------------------------------------------------------ dialogs */
  function syncModal() { document.body.classList.toggle("modal-open", [...document.querySelectorAll(".overlay")].some((o) => !o.classList.contains("hidden"))); }
  function openDialog(id) {
    $(id).classList.remove("hidden");
    if (id === "#helpOverlay" && !$("#caseScreen").hidden && state.c && !state.solved) state.pausedAt = Date.now();
    syncModal();
    const close = $(id).querySelector(".ghost-button"); if (close) close.focus();
  }
  function closeDialog(id) {
    if ($(id).classList.contains("hidden")) return;
    $(id).classList.add("hidden");
    if (id === "#helpOverlay") { if (state.pausedAt) { state.startedAt += Date.now() - state.pausedAt; state.pausedAt = 0; } if (!store.data.seenHelp) { store.data.seenHelp = true; store.save(); } }
    syncModal();
  }
  const closeAll = () => ["#helpOverlay", "#unlocksOverlay", "#themeOverlay"].forEach(closeDialog);

  function init() {
    store.load();
    document.body.dataset.theme = store.data.theme;
    renderHome();
    $("#dailyPlay").addEventListener("click", () => openDaily());
    $("#careerPlay").addEventListener("click", openCareer);
    $("#packSelect").addEventListener("change", (e) => { store.data.pack = e.target.value; store.save(); });
    $("#backButton").addEventListener("click", goHome);
    $("#homeButton").addEventListener("click", goHome);
    $("#nextButton").addEventListener("click", (e) => {
      const mode = e.currentTarget.dataset.mode;
      $("#resultOverlay").classList.add("hidden"); syncModal();
      if (mode === "career") openCareer(); else if (mode === "daily") openDaily(); else goHome();
    });
    $("#shareButton").addEventListener("click", share);
    $("#hintButton").addEventListener("click", hint);
    $("#checkButton").addEventListener("click", checkButton);
    $("#autoElim").addEventListener("change", (e) => { store.data.autoElim = e.target.checked; store.save(); });
    $("#helpButton").addEventListener("click", () => openDialog("#helpOverlay"));
    $("#caseHelpButton").addEventListener("click", () => openDialog("#helpOverlay"));
    $("#helpClose").addEventListener("click", () => closeDialog("#helpOverlay"));
    $("#helpStart").addEventListener("click", () => closeDialog("#helpOverlay"));
    $("#unlocksButton").addEventListener("click", () => { renderUnlocks(); openDialog("#unlocksOverlay"); });
    $("#rankChip").addEventListener("click", () => { renderUnlocks(); openDialog("#unlocksOverlay"); });
    $("#unlocksClose").addEventListener("click", () => closeDialog("#unlocksOverlay"));
    $("#themeButton").addEventListener("click", () => { renderThemes(); openDialog("#themeOverlay"); });
    $("#themeClose").addEventListener("click", () => closeDialog("#themeOverlay"));
    document.querySelectorAll(".overlay").forEach((o) => o.addEventListener("click", (e) => { if (e.target === o && o.id !== "resultOverlay") closeDialog("#" + o.id); }));
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
    $("#demoButton").addEventListener("click", () => { store.data.demo = !store.data.demo; store.save(); renderHome(); });
    $("#resetButton").addEventListener("click", () => { if (window.confirm("Reset all progress, streak and unlocks?")) { store.data = { ...fresh(), seenHelp: true }; store.save(); renderHome(); } });
    window.addEventListener("resize", () => { if (state.c && !$("#caseScreen").hidden) renderGrids(); });
    if (!store.data.seenHelp) openDialog("#helpOverlay");
    window.__alibi = { state, store, openCareer, openDaily, openCase, cycle, hint, checkButton, goHome, renderHome, claimNewUnlocks };
  }

  window.addEventListener("DOMContentLoaded", init);
})();

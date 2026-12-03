"use strict";

(function () {
  const A = window.Alibi;
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (sec) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  // Local date, so the daily case changes at midnight where the player lives.
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

  /* ------------------------------------------------------------ storage */
  const KEY = "alibi.test.v1";
  const store = {
    data: { stars: {}, times: {}, daily: {}, unlockAll: false, autoElim: true, seenHelp: false },
    load() { try { const raw = localStorage.getItem(KEY); if (raw) this.data = { ...this.data, ...JSON.parse(raw) }; } catch (e) { /* no storage */ } },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } },
    isUnlocked(id) { return id === 1 || this.data.unlockAll || (this.data.stars[id - 1] || 0) > 0; },
    streak() {
      let n = 0; const d = new Date();
      const key = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
      for (;;) { if (!this.data.daily[key(d)]) break; n += 1; d.setDate(d.getDate() - 1); }
      return n;
    }
  };

  /* ------------------------------------------------------------ avatars */
  const SKIN = ["#f3d6c1", "#e0b092", "#c88b63", "#9c6342", "#5f3b26"];
  const HAIR = ["#1d1a1f", "#4a2d1c", "#8a5a2b", "#d9b56a", "#b23a3a"];
  const BG = ["#2b3a55", "#4a2b3f", "#2f4a3a", "#55402b", "#3a2b55", "#2b4a4f"];
  function avatar(s, size = 52) {
    const L = s.look; const skin = SKIN[L.skin]; const hair = HAIR[L.hairColor]; const bg = BG[L.bg];
    const hairShapes = [
      `<path d="M14 26 q18-22 36 0 v6 q-18-10-36 0z" fill="${hair}"/>`,
      `<path d="M13 30 q19-26 38 0 v16 h-6 v-12 q-13-8-26 0 v12 h-6z" fill="${hair}"/>`,
      `<path d="M12 34 q20-30 40 0 v22 q-4-6-8-4 v-14 q-12-8-24 0 v14 q-4-2-8 4z" fill="${hair}"/>`,
      `<path d="M15 28 q17-18 34 0 v4 h-34z" fill="${hair}"/>`,
      `<path d="M16 27 q16-14 32 0 v3 q-16-6-32 0z" fill="${hair}"/>`,
      `<path d="M14 30 q18-24 36 0 l-3 4 q-15-10-30 0z" fill="${hair}"/>`
    ];
    const glasses = s.tags.includes("glasses") ? `<g fill="none" stroke="#111" stroke-width="2"><circle cx="25" cy="34" r="5.5"/><circle cx="39" cy="34" r="5.5"/><path d="M30.5 34h3"/></g>` : "";
    const hat = s.tags.includes("cap") ? `<path d="M12 27 h40 v3 h-40z M18 27 v-9 q14-6 28 0 v9z" fill="#222"/>` : "";
    const tattoo = s.tags.includes("tattoo") ? `<path d="M46 52 l3 -4 l3 4 l-3 4z" fill="#2b5a7a" opacity="0.9"/>` : "";
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
      <rect width="64" height="64" fill="${bg}"/>
      <path d="M14 64 q18-18 36 0z" fill="${skin}" opacity="0.9"/>
      <rect x="10" y="48" width="44" height="16" fill="#1b1b22"/>
      <path d="M12 64 q20-16 40 0z" fill="#2c2c36"/>
      <rect x="27" y="40" width="10" height="10" fill="${skin}"/>
      <circle cx="32" cy="32" r="13" fill="${skin}"/>
      ${hairShapes[L.hair % hairShapes.length]}
      ${hat}
      <circle cx="27" cy="34" r="1.4" fill="#1b1b22"/><circle cx="37" cy="34" r="1.4" fill="#1b1b22"/>
      <path d="M29 40 q3 2 6 0" stroke="#7a4a3a" stroke-width="1.2" fill="none"/>
      ${glasses}${tattoo}
    </svg>`;
  }

  /* ------------------------------------------------------------ case state */
  const state = { cfg: null, c: null, marks: null, hints: 0, wrong: 0, startedAt: 0, elapsed: 0, timer: null, solved: false, isDaily: false, pausedAt: 0 };
  const GRIDS = [
    { key: "sw", title: "People × Weapons", rows: "suspects", cols: "weapons" },
    { key: "sr", title: "People × Rooms", rows: "suspects", cols: "rooms" },
    { key: "wr", title: "Weapons × Rooms", rows: "weapons", cols: "rooms" }
  ];

  function openCase(cfg, isDaily = false) {
    const seed = isDaily ? cfg.seed : cfg.id * 100003; // same seeds as tools/solutions.js
    const c = A.generate(cfg, seed);
    if (!c) { window.alert("Could not generate this case. Try again."); return; }
    Object.assign(state, { cfg, c, hints: 0, wrong: 0, elapsed: 0, solved: false, isDaily, startedAt: Date.now(), pausedAt: 0 });
    state.marks = { sw: blank(c.n), sr: blank(c.n), wr: blank(c.n) };
    $("#home").hidden = true;
    $("#caseScreen").hidden = false;
    window.scrollTo({ top: 0 });
    renderCase();
    window.clearInterval(state.timer);
    state.timer = window.setInterval(tick, 1000);
    tick();
  }
  const blank = (n) => Array.from({ length: n }, () => Array(n).fill(0)); // 0 blank, 1 ✗, 2 ✓

  function tick() {
    if (state.solved || state.pausedAt) return;
    state.elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    $("#timer").textContent = fmt(state.elapsed);
  }

  function closeCase() {
    window.clearInterval(state.timer);
    $("#caseScreen").hidden = true;
    $("#home").hidden = false;
    $("#verdictOverlay").classList.add("hidden");
    syncModal();
    renderHome();
  }

  /* ------------------------------------------------------------ render case */
  function renderCase() {
    const { c, cfg } = state;
    $("#caseLabel").textContent = state.isDaily ? `DAILY · ${todayKey()}` : `CASE ${cfg.id} OF ${A.CASES.length}`;
    $("#caseTitle").textContent = state.isDaily ? c.setting.place.replace(/^the /, "The ") : cfg.title;
    $("#briefPlace").textContent = c.setting.place.toUpperCase();
    $("#briefText").textContent = c.setting.blurb;
    $("#briefVictim").textContent = `Victim: ${c.setting.victim}. People: ${c.n}. Possible weapons: ${c.n}. Possible rooms: ${c.n}.`;
    const banner = $("#newBanner");
    banner.hidden = !cfg.newTitle;
    if (cfg.newTitle) { $("#newTitle").textContent = cfg.newTitle; $("#newText").textContent = cfg.newText; }

    const cast = $("#cast"); cast.innerHTML = "";
    c.suspects.forEach((s) => {
      const card = el("div", "suspect");
      card.innerHTML = `${avatar(s)}<div><strong>${s.name}</strong><span class="role">${s.role}</span><div class="traits">${s.tags.map((t) => A.TAGS.suspect[t]).join(" · ")}</div></div>`;
      cast.appendChild(card);
    });
    const chips = (box, items, tagMap) => {
      box.innerHTML = "";
      items.forEach((it) => {
        const chip = el("div", "chip");
        chip.innerHTML = `<span><span class="glyph">${it.glyph}</span>${cap(it.name)}</span><span class="traits">${it.tags.map((t) => tagMap[t]).join(" · ")}</span>`;
        box.appendChild(chip);
      });
    };
    chips($("#weapons"), c.weapons, A.TAGS.weapon);
    chips($("#rooms"), c.rooms, A.TAGS.room);

    const clueBox = (box, list, kindLabel) => {
      box.innerHTML = "";
      list.forEach((clue, i) => {
        const b = el("button", "clue");
        b.type = "button";
        b.style.setProperty("--tilt", `${((i * 37) % 5 - 2) * 0.4}deg`);
        b.innerHTML = `<span class="kind">${kindLabel(clue)}</span>${clue.text}`;
        b.addEventListener("click", () => b.classList.toggle("done"));
        box.appendChild(b);
      });
    };
    clueBox($("#statements"), c.statements, () => "Statement · only the killer's statement is false");
    clueBox($("#clues"), c.clues, (k) => ({ direct: "Clue", negative: "Not possible", scene: "Murder clue", attr: "Description", either: "Only one is true" }[k.type] || "Clue"));
    $("#statements").hidden = !c.statements.length;

    renderGrids();
    const fill = (sel, items) => { sel.innerHTML = ""; items.forEach((it, i) => { const o = el("option", null, cap(it.name)); o.value = i; sel.appendChild(o); }); };
    fill($("#accSuspect"), c.suspects); fill($("#accWeapon"), c.weapons); fill($("#accRoom"), c.rooms);
    $("#feedback").textContent = "";
    $("#feedback").classList.remove("bad");
    $("#autoElim").checked = store.data.autoElim !== false;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function renderGrids() {
    const { c, marks } = state;
    const box = $("#grids"); box.innerHTML = "";
    GRIDS.forEach((g) => {
      const wrap = el("div", "grid");
      wrap.appendChild(el("h4", null, g.title));
      const table = el("table");
      const thead = el("thead"); const hr = el("tr"); hr.appendChild(el("th"));
      c[g.cols].forEach((it) => { const th = el("th"); th.innerHTML = `<span class="glyph">${it.glyph}</span>${short(it.name)}`; hr.appendChild(th); });
      thead.appendChild(hr); table.appendChild(thead);
      const tbody = el("tbody");
      c[g.rows].forEach((rowItem, r) => {
        const tr = el("tr");
        const th = el("th", null, g.rows === "suspects" ? rowItem.name.split(" ")[0] : short(rowItem.name)); tr.appendChild(th);
        c[g.cols].forEach((_, col) => {
          const td = el("td");
          const b = el("button", "cell"); b.type = "button";
          b.dataset.grid = g.key; b.dataset.row = r; b.dataset.col = col;
          b.setAttribute("aria-label", `${g.rows} ${r + 1}, ${g.cols} ${col + 1}`);
          paint(b, marks[g.key][r][col]);
          b.addEventListener("click", () => cycle(g.key, r, col));
          td.appendChild(b); tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody); wrap.appendChild(table); box.appendChild(wrap);
    });
  }
  const short = (name) => name.length > 11 ? name.replace(/^(\w+)\s(\w).*/, "$1 $2.") : name;
  function paint(b, v) { b.classList.toggle("x", v === 1); b.classList.toggle("yes", v === 2); b.textContent = v === 1 ? "✗" : v === 2 ? "✓" : ""; }
  function repaint() {
    document.querySelectorAll(".cell").forEach((b) => paint(b, state.marks[b.dataset.grid][b.dataset.row][b.dataset.col]));
  }

  function cycle(grid, r, col) {
    if (state.solved) return;
    const m = state.marks[grid];
    const next = (m[r][col] + 1) % 3;
    m[r][col] = next;
    if (next === 2 && $("#autoElim").checked) {
      for (let i = 0; i < state.c.n; i += 1) { if (i !== col && m[r][i] === 0) m[r][i] = 1; if (i !== r && m[i][col] === 0) m[i][col] = 1; }
    }
    repaint();
  }

  /* ------------------------------------------------------------ hints + accusation */
  function hint() {
    if (state.solved) return;
    const open = A.truthPairs(state.c).filter((p) => state.marks[p.grid][p.row][p.col] !== 2);
    if (!open.length) { $("#feedback").textContent = "All correct ✓ marks are already in the notebook. Choose your final answer."; return; }
    const p = open[Math.floor(Math.random() * open.length)];
    state.marks[p.grid][p.row][p.col] = 2;
    if ($("#autoElim").checked) {
      const m = state.marks[p.grid];
      for (let i = 0; i < state.c.n; i += 1) { if (i !== p.col && m[p.row][i] === 0) m[p.row][i] = 1; if (i !== p.row && m[i][p.col] === 0) m[i][p.col] = 1; }
    }
    state.hints += 1;
    repaint();
    const cell = document.querySelector(`.cell[data-grid="${p.grid}"][data-row="${p.row}"][data-col="${p.col}"]`);
    if (cell) { cell.classList.add("hinted"); cell.scrollIntoView({ block: "center", behavior: "smooth" }); }
    $("#feedback").textContent = `Help ${state.hints}: one correct ✓ is shown. Using help gives fewer stars.`;
    $("#feedback").classList.remove("bad");
  }

  function accuse() {
    if (state.solved) return;
    const { c } = state;
    const s = Number($("#accSuspect").value); const w = Number($("#accWeapon").value); const r = Number($("#accRoom").value);
    const fb = $("#feedback");
    const right = s === c.truth.m && w === c.truth.w[s] && r === c.truth.r[s];
    if (!right) {
      state.wrong += 1;
      const parts = [];
      if (s !== c.truth.m) parts.push(`${c.suspects[s].name} is not the killer`);
      else { if (w !== c.truth.w[s]) parts.push("the weapon is wrong"); if (r !== c.truth.r[s]) parts.push("the room is wrong"); }
      fb.textContent = `That answer is not correct. ${cap(parts.join(". "))}. A wrong answer gives fewer stars.`;
      fb.classList.add("bad");
      return;
    }
    state.solved = true;
    window.clearInterval(state.timer);
    const stars = state.hints === 0 && state.wrong === 0 ? 3 : state.hints + state.wrong <= 2 ? 2 : 1;
    if (state.isDaily) store.data.daily[todayKey()] = { stars, time: state.elapsed };
    else { store.data.stars[state.cfg.id] = Math.max(store.data.stars[state.cfg.id] || 0, stars); store.data.times[state.cfg.id] = Math.min(store.data.times[state.cfg.id] || 1e9, state.elapsed); }
    store.save();
    $("#verdictTitle").textContent = `Correct: ${c.suspects[s].name} used the ${c.weapons[w].name} ${c.rooms[r].prep || "in"} the ${c.rooms[r].name}.`;
    $("#verdictText").textContent = ["Perfect! You solved it without help.", "Correct! You used a little help.", "Correct! Try again to earn more stars."][3 - stars];
    $("#verdictTime").textContent = fmt(state.elapsed);
    $("#verdictHints").textContent = `${state.hints} help · ${state.wrong} wrong`;
    $("#verdictStars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    resetShareLabel();
    const hasNext = !state.isDaily && state.cfg.id < A.CASES.length;
    $("#nextButton").textContent = hasNext ? "Next case" : "Back to cases";
    $("#nextButton").dataset.mode = hasNext ? "next" : "home";
    $("#verdictOverlay").classList.remove("hidden");
    syncModal();
    $("#nextButton").focus();
  }

  function shareText() {
    const label = state.isDaily ? `ALIBI ${todayKey()}` : `ALIBI · Case ${state.cfg.id}`;
    const stars = $("#verdictStars").textContent;
    const link = /^https?:/.test(location.protocol) ? `\nPlay: ${location.origin}${location.pathname}` : "";
    return `${label} · ${fmt(state.elapsed)} · ${stars} · ${state.hints} help used${link}`;
  }

  /* ------------------------------------------------------------ dialogs */
  // Stop the page behind a dialog from scrolling on phones.
  function syncModal() {
    const open = [...document.querySelectorAll(".overlay")].some((o) => !o.classList.contains("hidden"));
    document.body.classList.toggle("modal-open", open);
  }

  function openHelp() {
    const overlay = $("#helpOverlay");
    if (!overlay.classList.contains("hidden")) return;
    overlay.classList.remove("hidden");
    overlay.querySelector(".help-card").scrollTop = 0;
    // Reading the guide should not cost time in a running case.
    if (!$("#caseScreen").hidden && state.c && !state.solved) state.pausedAt = Date.now();
    syncModal();
    $("#helpClose").focus();
  }

  function closeHelp() {
    const overlay = $("#helpOverlay");
    if (overlay.classList.contains("hidden")) return;
    overlay.classList.add("hidden");
    if (state.pausedAt) { state.startedAt += Date.now() - state.pausedAt; state.pausedAt = 0; }
    if (!store.data.seenHelp) { store.data.seenHelp = true; store.save(); }
    syncModal();
  }

  function jumpTo(selector) {
    const target = document.querySelector(selector);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const resetShareLabel = () => { $("#shareButton").textContent = "Share result"; };

  async function shareResult() {
    const text = shareText();
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (e) { /* user cancelled or unsupported: fall through */ }
    }
    try { await navigator.clipboard.writeText(text); $("#shareButton").textContent = "Copied"; } catch (e) { window.prompt("Copy your result:", text); }
  }

  /* ------------------------------------------------------------ home */
  function renderHome() {
    const list = $("#caseList"); list.innerHTML = "";
    A.CASES.forEach((cfg) => {
      const unlocked = store.isUnlocked(cfg.id);
      const stars = store.data.stars[cfg.id] || 0;
      const b = el("button", "case-card"); b.type = "button"; b.disabled = !unlocked;
      b.innerHTML = `<span class="num">CASE ${pad(cfg.id)} · ${cfg.n} PEOPLE</span><span class="ttl">${unlocked ? cfg.title : "Locked"}</span><span class="new">New: ${cfg.newTitle}</span><span class="stars">${stars ? "★".repeat(stars) + "☆".repeat(3 - stars) : ""}</span>`;
      b.addEventListener("click", () => openCase(cfg));
      list.appendChild(b);
    });
    const key = todayKey();
    const daily = A.dailyConfig(key);
    $("#dailyDate").textContent = key;
    $("#dailyTitle").textContent = store.data.daily[key] ? "Solved today ✓" : "Daily case";
    $("#dailyMeta").textContent = store.data.daily[key] ? `${fmt(store.data.daily[key].time)} · ${"★".repeat(store.data.daily[key].stars)}. Come back tomorrow.` : `${daily.n} people · ${daily.liar ? "the killer is lying" : "only one statement is true"} · same case for everyone.`;
    $("#streakValue").textContent = store.streak();
    $("#solvedCount").textContent = Object.keys(store.data.stars).length + Object.keys(store.data.daily).length;
    const times = Object.values(store.data.times);
    $("#bestTime").textContent = times.length ? fmt(Math.min(...times)) : "—";
    const u = $("#unlockButton");
    u.setAttribute("aria-pressed", String(store.data.unlockAll));
    u.classList.toggle("toggle-on", store.data.unlockAll);
    u.textContent = store.data.unlockAll ? "Unlock all: on" : "Unlock all (demo)";
  }

  function init() {
    store.load();
    renderHome();
    $("#dailyButton").addEventListener("click", () => openCase(A.dailyConfig(todayKey()), true));
    $("#unlockButton").addEventListener("click", () => { store.data.unlockAll = !store.data.unlockAll; store.save(); renderHome(); });
    $("#resetButton").addEventListener("click", () => { if (window.confirm("Reset all progress?")) { store.data = { stars: {}, times: {}, daily: {}, unlockAll: false, autoElim: true, seenHelp: true }; store.save(); renderHome(); } });
    $("#backButton").addEventListener("click", closeCase);
    $("#closeVerdict").addEventListener("click", closeCase);
    $("#hintButton").addEventListener("click", hint);
    $("#accuseButton").addEventListener("click", accuse);
    $("#autoElim").addEventListener("change", (e) => { store.data.autoElim = e.target.checked; store.save(); });
    $("#nextButton").addEventListener("click", (e) => {
      $("#verdictOverlay").classList.add("hidden");
      syncModal();
      if (e.currentTarget.dataset.mode === "next") openCase(A.CASES[state.cfg.id]); else closeCase();
    });
    $("#shareButton").addEventListener("click", shareResult);
    document.querySelectorAll(".jump button").forEach((b) => b.addEventListener("click", () => jumpTo(b.dataset.jump)));
    ["#helpButton", "#caseHelpButton", "#quickHelpButton"].forEach((id) => $(id).addEventListener("click", openHelp));
    ["#helpClose", "#helpStart"].forEach((id) => $(id).addEventListener("click", closeHelp));
    $("#helpOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeHelp(); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeHelp(); });
    if (!store.data.seenHelp) openHelp(); // first visit: show the guide before the first case

    window.__alibi = { state, openCase, closeCase, store, cycle, accuse, hint, openHelp, closeHelp };
  }

  window.addEventListener("DOMContentLoaded", init);
})();

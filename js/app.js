(function () {
  const { TRAINING_TYPES, FRIEND_TYPE, DECK_SIZE, RACE_TYPES, RUNNING_STYLES, SCENARIOS, SUB_STATS, analyzeDeck } = window.UmaRules;
  const SUB_STAT_SLOTS = 3;
  const TYPES = [...TRAINING_TYPES, FRIEND_TYPE];
  const DECK_KEY = "uma-deck-v1";
  const COLLECTION_KEY = "uma-collection-v1";
  const SETTINGS_KEY = "uma-settings-v1";

  const $ = (id) => document.getElementById(id);
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    }
    if (text !== undefined) node.textContent = text;
    return node;
  };

  let cards = [];
  let byId = new Map();
  let deckIds = loadJSON(DECK_KEY, []);
  let ownedIds = new Set(loadJSON(COLLECTION_KEY, []));
  const DEFAULT_SETTINGS = { raceType: "", style: "", scenario: "", mood: 0, subStats: ["None", "None", "None"] };
  let settings = { ...DEFAULT_SETTINGS, ...loadJSON(SETTINGS_KEY, {}) };
  settings.subStats = Array.from({ length: SUB_STAT_SLOTS }, (_, i) => (settings.subStats || [])[i] || "None");

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback; // storage blocked or corrupt
    }
  }
  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* storage unavailable: the app still works for this visit */
    }
  }

  // ---- Tabs ----
  document.querySelectorAll(".tab").forEach((btn) =>
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", "false"));
      document.querySelectorAll(".panel").forEach((p) => (p.hidden = true));
      btn.setAttribute("aria-selected", "true");
      $(btn.dataset.panel).hidden = false;
    })
  );

  // ---- Database ----
  function fillSelect(select, values, label) {
    select.append(el("option", { value: "" }, label));
    values.forEach((v) => select.append(el("option", { value: v }, v)));
  }

  function wikiSearchUrl(card) {
    // The wiki's card pages are named inconsistently, so link to its search instead.
    const q = encodeURIComponent(card.title ? `${card.title} ${card.character}` : card.character);
    return `https://umamusu.wiki/index.php?search=${q}`;
  }

  function cardTile(card, { showAdd }) {
    const tile = el("article", { class: "card rarity-" + card.rarity.toLowerCase() + " band-" + card.type.toLowerCase() });
    const head = el("div", { class: "card-head" });
    head.append(el("span", { class: "badge" }, card.rarity), el("span", { class: "type type-" + card.type.toLowerCase() }, card.type));
    if (ownedIds.has(card.id)) head.append(el("span", { class: "owned" }, "Owned"));
    tile.append(head);
    tile.append(el("h3", {}, card.title || card.character));
    tile.append(el("p", { class: "char" }, card.character));
    const wiki = el("a", { class: "wiki", href: wikiSearchUrl(card), target: "_blank", rel: "noopener" }, "Find on wiki ↗");
    tile.append(wiki);

    if (card.stats) {
      const dl = el("dl", { class: "stats" });
      for (const [k, v] of Object.entries(card.stats)) {
        dl.append(el("dt", {}, k), el("dd", {}, String(v)));
      }
      tile.append(dl);
    } else {
      tile.append(el("p", { class: "muted small" }, "Stats not loaded yet"));
    }

    if (showAdd) {
      const inDeck = deckIds.includes(card.id);
      const btn = el("button", { type: "button", class: "btn" }, inDeck ? "In deck" : "Add to deck");
      btn.disabled = inDeck || deckIds.length >= DECK_SIZE;
      btn.addEventListener("click", () => addToDeck(card.id));
      tile.append(btn);
    }
    return tile;
  }

  function renderDatabase() {
    const q = $("search").value.trim().toLowerCase();
    const rarity = $("filter-rarity").value;
    const type = $("filter-type").value;
    const ownedOnly = $("filter-owned").checked;

    const list = cards.filter(
      (c) =>
        (!q || c.name.toLowerCase().includes(q)) &&
        (!rarity || c.rarity === rarity) &&
        (!type || c.type === type) &&
        (!ownedOnly || ownedIds.has(c.id))
    );

    $("db-count").textContent = `${list.length} of ${cards.length} cards`;
    const grid = $("db-grid");
    grid.replaceChildren(...list.slice(0, 300).map((c) => cardTile(c, { showAdd: true })));
    if (list.length > 300) {
      grid.append(el("p", { class: "muted" }, "Showing the first 300. Narrow your search to see more."));
    }
  }

  // ---- Deck ----
  function addToDeck(id) {
    if (deckIds.length >= DECK_SIZE || deckIds.includes(id)) return;
    deckIds.push(id);
    saveJSON(DECK_KEY, deckIds);
    renderAll();
  }
  function removeFromDeck(id) {
    deckIds = deckIds.filter((x) => x !== id);
    saveJSON(DECK_KEY, deckIds);
    renderAll();
  }

  function renderDeck() {
    const picked = deckIds.map((id) => byId.get(id)).filter(Boolean);
    const result = analyzeDeck(picked, settings);

    const slots = $("deck-slots");
    slots.replaceChildren();
    for (let i = 0; i < DECK_SIZE; i++) {
      const card = picked[i];
      if (card) {
        const slot = el("div", { class: "slot filled" });
        slot.append(cardTile(card, { showAdd: false }));
        const rm = el("button", { type: "button", class: "btn ghost" }, "Remove");
        rm.addEventListener("click", () => removeFromDeck(card.id));
        slot.append(rm);
        slots.append(slot);
      } else {
        slots.append(el("div", { class: "slot empty" }, `Slot ${i + 1}: pick a card from the Database`));
      }
    }

    const summary = $("type-summary");
    summary.replaceChildren(
      ...TYPES.map((t) => {
        const n = result.typeCounts[t] || 0;
        return el("div", { class: "pill" + (n === 0 ? " zero" : "") }, `${t}: ${n}`);
      })
    );

    fillList("substat-list", result.subStatLines, "No sub stats chosen.", "buff");
    fillList("buffs", result.buffs, "No buffs yet. Use 2 or more cards of one type.", "buff");
    fillList("debuffs", result.debuffs, "No debuffs.", "debuff");
    $("deck-power").textContent = result.power ? `Deck power estimate: ${result.power}` : "";
    $("deck-notes").textContent = result.notes.join(" ");
  }

  function fillList(id, items, emptyText, cls) {
    const ul = $(id);
    ul.replaceChildren(
      ...(items.length ? items : [emptyText]).map((text) => el("li", { class: items.length ? cls : "muted" }, text))
    );
  }

  function readSettings() {
    return {
      raceType: $("setting-race").value,
      style: $("setting-style").value,
      scenario: $("setting-scenario").value,
      mood: Number($("setting-mood").value) || 0,
      subStats: Array.from({ length: SUB_STAT_SLOTS }, (_, i) => $("setting-sub" + i).value || "None"),
    };
  }
  document.querySelectorAll("#panel-deck select").forEach((sel) =>
    sel.addEventListener("change", () => {
      settings = readSettings();
      saveJSON(SETTINGS_KEY, settings);
      renderDeck();
    })
  );

  $("deck-clear").addEventListener("click", () => {
    deckIds = [];
    saveJSON(DECK_KEY, deckIds);
    renderAll();
  });

  // ---- Collection (trainer uploads) ----
  // Accepts any of:
  //   ["ssr-speed-...", ...]
  //   {"owned": ["ssr-speed-...", ...]}
  //   [{"title": "...", "character": "..."}, ...]   (also "name" instead of "title")
  function matchCollection(data) {
    const entries = Array.isArray(data) ? data : Array.isArray(data?.owned) ? data.owned : null;
    if (!entries) throw new Error('Expected a JSON array, or an object with an "owned" array.');

    const matched = new Set();
    const unmatched = [];
    const byName = new Map(cards.map((c) => [`${c.title || c.character}|${c.character}`.toLowerCase(), c.id]));

    for (const entry of entries) {
      if (typeof entry === "string" && byId.has(entry)) {
        matched.add(entry);
      } else if (entry && typeof entry === "object") {
        if (typeof entry.id === "string" && byId.has(entry.id)) {
          matched.add(entry.id);
          continue;
        }
        const title = entry.title ?? entry.name ?? "";
        const character = entry.character ?? "";
        const key = `${title}|${character}`.toLowerCase();
        const id = byName.get(key) || byName.get(`${character}|${character}`.toLowerCase());
        if (id) matched.add(id);
        else unmatched.push(JSON.stringify(entry));
      } else {
        unmatched.push(JSON.stringify(entry));
      }
    }
    return { matched: [...matched], unmatched };
  }

  $("upload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    const out = $("upload-result");
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const { matched, unmatched } = matchCollection(data);
      ownedIds = new Set(matched);
      saveJSON(COLLECTION_KEY, matched);
      out.className = "result ok";
      out.textContent = `Saved ${matched.length} owned cards.` +
        (unmatched.length ? ` ${unmatched.length} entries did not match a card and were skipped.` : "");
      if (unmatched.length) {
        $("upload-unmatched").textContent = unmatched.slice(0, 20).join("\n");
      }
    } catch (err) {
      out.className = "result error";
      out.textContent = "Could not read that file: " + err.message;
    }
    e.target.value = "";
    renderAll();
  });

  $("collection-clear").addEventListener("click", () => {
    ownedIds = new Set();
    saveJSON(COLLECTION_KEY, []);
    $("upload-result").textContent = "";
    $("upload-unmatched").textContent = "";
    renderAll();
  });

  $("collection-template").addEventListener("click", () => {
    const template = {
      format: "umamusume-collection-v1",
      owned: cards.slice(0, 2).map((c) => ({ title: c.title, character: c.character })),
    };
    downloadJSON(template, "uma-collection-template.json");
  });

  $("collection-export").addEventListener("click", () => {
    downloadJSON({ format: "umamusume-collection-v1", owned: [...ownedIds] }, "uma-collection.json");
  });

  function downloadJSON(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a);
    a.click();
    a.remove();
  }

  function renderCollection() {
    const owned = cards.filter((c) => ownedIds.has(c.id));
    $("collection-count").textContent = `${owned.length} of ${cards.length} cards owned`;
    const counts = Object.fromEntries(TYPES.map((t) => [t, 0]));
    owned.forEach((c) => counts[c.type]++);
    $("collection-types").replaceChildren(...TYPES.map((t) => el("div", { class: "pill" }, `${t}: ${counts[t]}`)));
  }

  // ---- Shared ----
  function renderAll() {
    renderDatabase();
    renderDeck();
    renderCollection();
  }

  ["search", "filter-rarity", "filter-type", "filter-owned"].forEach((id) =>
    $(id).addEventListener(id === "search" ? "input" : "change", renderDatabase)
  );

  async function init() {
    try {
      const res = await fetch("data/cards.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cards = (await res.json()).cards;
    } catch (err) {
      $("load-error").hidden = false;
      $("load-error").textContent =
        "Could not load data/cards.json (" + err.message + "). Open the site over http, not as a local file.";
      return;
    }
    byId = new Map(cards.map((c) => [c.id, c]));
    fillSelect($("filter-rarity"), ["SSR", "SR", "R"], "All rarities");
    fillSelect($("filter-type"), TYPES, "All types");
    fillSelect($("setting-race"), Object.keys(RACE_TYPES), "No race type");
    fillSelect($("setting-style"), Object.keys(RUNNING_STYLES), "No running style");
    fillSelect($("setting-scenario"), SCENARIOS, "No scenario");
    const moodSel = $("setting-mood");
    for (let m = -20; m <= 20; m += 5) moodSel.append(el("option", { value: m }, `Mood ${m > 0 ? "+" : ""}${m}%`));
    for (let i = 0; i < SUB_STAT_SLOTS; i++) fillSelect($("setting-sub" + i), SUB_STATS, "None");
    $("setting-race").value = settings.raceType;
    $("setting-style").value = settings.style;
    $("setting-scenario").value = settings.scenario;
    moodSel.value = String(settings.mood);
    settings.subStats.forEach((s, i) => ($("setting-sub" + i).value = s));
    deckIds = deckIds.filter((id) => byId.has(id));
    ownedIds = new Set([...ownedIds].filter((id) => byId.has(id)));
    $("roster-note").textContent = `Roster: ${cards.length} Global cards.`;
    renderAll();
  }

  init();
})();

/*
 * Deck rules: buffs and debuffs for a set of support cards.
 *
 * These are SIMPLIFIED approximations so the site works end to end. They are
 * not a copy of the game's formulas. Tune the numbers below to match the
 * version of the game you play.
 */
(function (global) {
  const TRAINING_TYPES = ["Speed", "Stamina", "Power", "Guts", "Wit"];
  const FRIEND_TYPE = "Pal";
  const DECK_SIZE = 6;

  // Extra training bonus by how many cards of one type are in the deck.
  // Index = count of that type. Placeholder values.
  const TYPE_BONUS = [0, 0, 0.1, 0.2, 0.3, 0.4, 0.5];

  // Rough strength weight per rarity, used for the "deck power" estimate.
  const RARITY_WEIGHT = { SSR: 3, SR: 2, R: 1 };

  // Placeholder priorities. Which training types matter most for each setting.
  // Replace these with your own numbers once you have decided on them.
  const RACE_TYPES = {
    Sprint: ["Speed", "Power"],
    Mile: ["Speed", "Power", "Guts"],
    Medium: ["Speed", "Stamina", "Power"],
    Long: ["Stamina", "Guts", "Wit"],
  };
  const RUNNING_STYLES = {
    "Front Runner": ["Wit"],
    "Pace Chaser": ["Power"],
    "Late Surger": ["Speed"],
    "End Closer": ["Guts"],
  };

  const SCENARIOS = ["Grandmasters", "Trackblazers", "Unity Cup", "URA Finals", "Grand Concert"];
  const SUB_STATS = [
    "None", "Friendship Bonus", "Mood Effect", "Speed Bonus", "Stamina Bonus", "Power Bonus",
    "Guts Bonus", "Wit Bonus", "Training Effectiveness", "Initial Speed", "Initial Stamina",
    "Initial Power", "Initial Guts", "Initial Wit", "Initial Friendship Gauge", "Race Bonus",
    "Fan Bonus", "Hint Levels", "Hint Frequency", "Specialty Priority",
  ];
  // Sub stats this site can count from the deck. Others are listed as "not modeled yet".
  const MODELED_SUB_STATS = /^(Friendship Bonus|(Speed|Stamina|Power|Guts|Wit) Bonus|Initial (Speed|Stamina|Power|Guts|Wit))$/;

  // settings: { raceType, style, scenario, mood, subStats: [..] } (any may be empty)
  function analyzeDeck(cards, settings = {}) {
    const deck = cards.filter(Boolean).slice(0, DECK_SIZE);
    const typeCounts = {};
    [...TRAINING_TYPES, FRIEND_TYPE].forEach((t) => (typeCounts[t] = 0));
    deck.forEach((c) => (typeCounts[c.type] = (typeCounts[c.type] || 0) + 1));

    const buffs = [];
    const debuffs = [];
    const notes = [];

    const priority = [...new Set([...(RACE_TYPES[settings.raceType] || []), ...(RUNNING_STYLES[settings.style] || [])])];
    if (settings.raceType || settings.style) {
      const label = [settings.raceType, settings.style].filter(Boolean).join(", ");
      notes.push(`Priorities for ${label}: ${priority.join(", ") || "none"}.`);
    }
    for (const t of priority) {
      if (typeCounts[t] === 0) {
        debuffs.push(`Priority ${t} has no card in the deck`);
      } else if (typeCounts[t] >= 2) {
        buffs.push(`Priority ${t} training: extra boost from ${typeCounts[t]} ${t} cards`);
      }
    }

    for (const t of TRAINING_TYPES) {
      const n = typeCounts[t];
      if (n >= 2) {
        const pct = Math.round(TYPE_BONUS[Math.min(n, TYPE_BONUS.length - 1)] * 100);
        buffs.push(`${t} training +${pct}% (${n} ${t} cards)`);
      } else if (n === 0) {
        debuffs.push(`No ${t} card: ${t} training gets no card bonus`);
      }
    }

    if (typeCounts[FRIEND_TYPE] >= 2) {
      buffs.push(`Friendship training boosted (${typeCounts[FRIEND_TYPE]} Pal cards)`);
    } else if (typeCounts[FRIEND_TYPE] === 0) {
      debuffs.push("No Pal card: friendship training has no boost");
    }

    // Same character twice: their friendship progress overlaps.
    const byCharacter = {};
    deck.forEach((c) => (byCharacter[c.character] = (byCharacter[c.character] || 0) + 1));
    for (const [character, n] of Object.entries(byCharacter)) {
      if (n > 1) {
        debuffs.push(`${n} copies of ${character}: shared friendship, extra copies add less`);
      }
    }

    if (deck.length < DECK_SIZE) {
      notes.push(`Deck has ${deck.length} of ${DECK_SIZE} cards.`);
    }

    const subStatLines = [];
    const chosen = [...new Set((settings.subStats || []).filter((s) => s && s !== "None"))];
    for (const s of chosen) {
      if (!MODELED_SUB_STATS.test(s)) {
        subStatLines.push(`${s}: not modeled yet`);
      } else if (s === "Friendship Bonus") {
        subStatLines.push(`${s}: ${typeCounts[FRIEND_TYPE]} Pal cards in deck`);
      } else {
        const t = s.replace(/^Initial /, "").replace(/ Bonus$/, "");
        subStatLines.push(`${s}: ${typeCounts[t]} ${t} cards in deck`);
      }
    }
    if (settings.scenario) notes.push(`Scenario ${settings.scenario} is saved but not in the calculation yet.`);
    if (settings.mood) notes.push(`Average mood ${settings.mood > 0 ? "+" : ""}${settings.mood}% is saved but not in the calculation yet.`);

    const power = deck.reduce((sum, c) => sum + (RARITY_WEIGHT[c.rarity] || 0), 0);

    return { deck, typeCounts, buffs, debuffs, notes, power, subStatLines };
  }

  global.UmaRules = {
    TRAINING_TYPES,
    FRIEND_TYPE,
    DECK_SIZE,
    TYPE_BONUS,
    RARITY_WEIGHT,
    RACE_TYPES,
    RUNNING_STYLES,
    SCENARIOS,
    SUB_STATS,
    analyzeDeck,
  };
})(window);

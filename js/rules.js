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

  function analyzeDeck(cards) {
    const deck = cards.filter(Boolean).slice(0, DECK_SIZE);
    const typeCounts = {};
    [...TRAINING_TYPES, FRIEND_TYPE].forEach((t) => (typeCounts[t] = 0));
    deck.forEach((c) => (typeCounts[c.type] = (typeCounts[c.type] || 0) + 1));

    const buffs = [];
    const debuffs = [];
    const notes = [];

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

    const power = deck.reduce((sum, c) => sum + (RARITY_WEIGHT[c.rarity] || 0), 0);

    return { deck, typeCounts, buffs, debuffs, notes, power };
  }

  global.UmaRules = { TRAINING_TYPES, FRIEND_TYPE, DECK_SIZE, TYPE_BONUS, RARITY_WEIGHT, analyzeDeck };
})(window);

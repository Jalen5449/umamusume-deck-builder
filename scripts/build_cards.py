#!/usr/bin/env python3
"""Turn data/roster.txt into data/cards.json.

Run from the repo root:  python3 scripts/build_cards.py
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "roster.txt"
OUT = ROOT / "data" / "cards.json"
TYPES = {"Speed", "Stamina", "Power", "Guts", "Wit", "Pal"}
RARITIES = {"SSR", "SR", "R"}


def slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def main() -> None:
    cards, seen = [], {}
    for lineno, raw in enumerate(SRC.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) != 4:
            raise SystemExit(f"{SRC}:{lineno}: expected RARITY|TYPE|TITLE|CHARACTER")
        rarity, ctype, title, character = parts
        if rarity not in RARITIES or ctype not in TYPES or not character:
            raise SystemExit(f"{SRC}:{lineno}: bad rarity, type or character")

        base = f"{rarity.lower()}-{ctype.lower()}-{slug(title) or 'base'}-{slug(character)}"
        n = seen.get(base, 0) + 1
        seen[base] = n
        card_id = base if n == 1 else f"{base}-{n}"

        cards.append({
            "id": card_id,
            "rarity": rarity,
            "type": ctype,
            "title": title,
            "character": character,
            "name": f"{title} · {character}" if title else character,
            # Per-stat values are not loaded yet. Shape is ready for them.
            "stats": None,
        })

    OUT.write_text(json.dumps({"version": 1, "source": "umamusu.wiki (Global)",
                               "cards": cards}, ensure_ascii=False, indent=2) + "\n",
                   encoding="utf-8")
    print(f"Wrote {len(cards)} cards to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

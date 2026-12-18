# Uma Deck Builder

A static website for Umamusume: Pretty Derby support cards (Global roster, English names).

- **Card database**: browse and filter every Global support card.
- **Deck builder**: pick up to 6 cards and see type counts, buffs and debuffs.
- **My collection**: upload a JSON file of the cards you own. Owned cards are marked across the site.

Everything runs in the browser. Nothing is uploaded to a server.

## Run locally

Browsers block `fetch` from `file://`, so serve the folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish on GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repo, go to **Settings → Pages**.
3. Set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`.
4. The site appears at `https://<your-user>.github.io/<repo-name>/`.

## Update the card roster

The roster lives in `data/roster.txt`, one card per line:

```
RARITY|TYPE|TITLE|CHARACTER
SSR|Speed|Beyond This Shining Moment|Silence Suzuka
R|Stamina|Tracen Academy|Manhattan Cafe
```

Then regenerate the JSON:

```
python3 scripts/build_cards.py
```

Commit both `data/roster.txt` and `data/cards.json`.

Known gaps:
- **R Speed cards** are not in the roster yet.
- **Per-card stats** are not loaded. `stats` is `null` for every card. The UI shows the stats table as soon as a card has a `stats` object.
- Japanese-only card titles were left out.

## Collection file format

Trainers can upload any of these shapes:

```json
{ "owned": [
  { "title": "Beyond This Shining Moment", "character": "Silence Suzuka" },
  { "title": "Tracen Academy", "character": "Manhattan Cafe" }
] }
```

A plain array of the same objects works, and so does an array of card IDs
(such as `"ssr-speed-beyond-this-shining-moment-silence-suzuka"`).
Entries that don't match a card are listed on the page and skipped.

## Buffs and debuffs

The rules are simplified, and they are in `js/rules.js`:

- 2+ cards of one training type give a training bonus (`TYPE_BONUS`).
- A training type with no card gives a debuff.
- No Pal card gives a debuff for friendship training.
- Two cards of the same character share friendship, which gives a debuff.

Change the numbers and messages there to match the game version you play.

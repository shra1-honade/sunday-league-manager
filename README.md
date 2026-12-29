# Sunday League Manager

Pick your Sunday league team on a magnetic tactics board, share it to the group chat, and keep every result.

**Open the app: https://shra1-honade.github.io/sunday-league-manager/**

Works on any phone or computer, and keeps working without signal. To install it like an app:

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the link in Chrome, open the menu, then **Install app**.

Each device keeps its own team, saved in the browser. Download a backup from Settings to move to a new phone.

## Features

- **First-run setup**: name the team, choose 11, 9 or 7-a-side, paste the squad straight from the WhatsApp group, and get a suggested formation. Or try a sample team.
- **Tactics board**: drag player magnets anywhere on the pitch, draw arrows for runs and passes, add text notes, place opponents and the ball. Separate boards for corners, free kicks and other set pieces. Full-screen mode for the touchline.
  - **Pick best XI**: finds the best player-to-position assignment (Hungarian algorithm), using position fit, ability, recent form and past performance in that position.
  - **Formations**: 11, 9 and 7-a-side shapes, ranked by how well your squad fits them, each with a plain-English guide to what it suits and when to choose it.
- **Match plan**: captain, set-piece takers, and planned substitutions with playing time per player.
- **Share**: send the team sheet to WhatsApp as a picture of every board, or as text.
- **Squad**: shirt number, positions in order of preference, ability, foot, notes, and availability.
- **Matches and review**: log the result, minutes, goals, assists, ratings and cards, then get a review: how the shape is doing, players out of position, defensive trends and standout players.
- **Stats**: record by formation and opponent; per-player apps, goals, assists, average rating, form and points per game.
- **Data**: saved in the browser, with backup download and import in Settings. Inside a claude.ai artifact it syncs to your Claude account instead.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for lineup/stats logic
npm run build    # static site in dist/
```

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/pages.yml`.

## How the assistant scores things

| Piece | Formula |
| --- | --- |
| Position fit | 1.0 natural position · 0.92/0.86… other listed positions · otherwise compatibility table (e.g. RB→RWB 0.95, CB→CDM 0.7) |
| Player quality | `0.6 × ability/10 + 0.4 × avg(last 5 match ratings)/10` (ability only until rated) |
| Slot score | `fit × (quality + experience bonus in that position)` |
| Formation score | `0.75 × lineup strength + 0.25 × shrunk PPG / 3` (PPG shrunk toward team average with 3 phantom games so one lucky win doesn't dominate) |

Code lives in `src/lib/` (pure, tested); pages in `src/pages/`.

## Roadmap ideas

- Shared team across several people's phones (needs a small online database)
- Availability polls via a shareable link
- Chat with an assistant ("who should start at LB if Tom's out?") on top of the stats

# Sunday League Manager

A web app for running a Sunday league football team: keep your squad and their positions, build the team sheet on a tactics board, log every result, and let the assistant tell you which formations and players actually work.

## Features

- **Squad**: players with shirt number, positions in order of preference, ability (1–10), foot, notes, and active/inactive status.
- **Tactics board**: pick a formation (4-4-2, 4-3-3, 4-2-3-1, 4-1-4-1, 3-5-2, 3-4-3, 5-3-2) and tap to place or swap players. Each player is colour-coded by how well they fit that position. Tick players off if they can't make Sunday.
  - **Auto-pick best XI**: finds the optimal player→position assignment (Hungarian algorithm), using position fit × ability × recent form × past performance in that position.
  - **Best formations**: ranks every shape by how well the available players fit it, blended with your historical points-per-game in it.
- **Matches**: save a team sheet as a planned match, then fill in the result, minutes, position, goals, assists, ratings and cards per player, plus your own notes.
- **Match review**: rule-based insights such as how this shape's record now looks, players out of position, defensive trends, standout players, and better-performing shapes.
- **Stats**: record by formation and by opponent; per-player apps, goals, assists, average rating, last-5 form, positions played, and points per game when they start.
- **Data**: saved in the browser (localStorage). Export/import a JSON backup from Settings. Includes demo data to try it out.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for lineup/stats logic
npm run build    # static site in dist/ — host anywhere (Vercel, Netlify, Cloudflare Pages)
```

## How the assistant scores things

| Piece | Formula |
| --- | --- |
| Position fit | 1.0 natural position · 0.92/0.86… other listed positions · otherwise compatibility table (e.g. RB→RWB 0.95, CB→CDM 0.7) |
| Player quality | `0.6 × ability/10 + 0.4 × avg(last 5 match ratings)/10` (ability only until rated) |
| Slot score | `fit × (quality + experience bonus in that position)` |
| Formation score | `0.75 × lineup strength + 0.25 × shrunk PPG / 3` (PPG shrunk toward team average with 3 phantom games so one lucky win doesn't dominate) |

Code lives in `src/lib/` (pure, tested); pages in `src/pages/`.

## Roadmap ideas

- Cloud sync / multi-device (e.g. Supabase) and sharing the team sheet with players
- Availability polls via a shareable link
- 7-a-side / 9-a-side formats
- LLM chat ("who should start at LB if Tom's out?") on top of the stats
- Minutes played and rotation fairness tracking

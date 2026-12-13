<div align="center">

# Our Call · Web

**Which bets on today's matches are worth it: our chance next to the odds, and an honest record of how often what we said happened.**

[![CI](https://github.com/MCantuncer/our-call-web/actions/workflows/ci.yml/badge.svg)](https://github.com/MCantuncer/our-call-web/actions/workflows/ci.yml)
[![API](https://img.shields.io/badge/API-our--call--api-3776AB?logo=github&logoColor=white)](https://github.com/MCantuncer/our-call-api)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/UI_checks-Playwright-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev)

[Live app](https://our-call-web.vercel.app) · [Backend](https://github.com/MCantuncer/our-call-api) · [Report a bug](https://github.com/MCantuncer/our-call-web/issues)

</div>

---

## 🎯 Overview

Our Call starts with football. For every match it shows our chance for each bet (1 / 0 / 2, exact score, halves, HT/FT, totals) next to how often it usually happens in that league and iddaa's price. A call is a bold belief of ours: at least 1.3 times the league's usual rate, at least 25%, and of a kind our bold beliefs held up on in the blind record. Of those, the call (the Solid) is the one we are surest of from 50% up to 75% that iddaa prices 1.22 or more (nothing a 10-year-old would pick); the record it stands on counts only bets priced 1.22+: blind 2021-26 about 1,220 a season, said 59% happened 62%. When nothing passes, the match says **No call** and shows our likeliest result. Leagues the file lists in `no_call_leagues` show our chances only: no Solid, why not, plot twist or Kupon leg (the Championship since 2026-12-12, whose calls landed under what we said in 5 of the 6 seasons 2021-27).

The record sits one tap away from everywhere, always as **said X%, happened Y%**, including the bands where we are off.

- 📱 Phones first (360 to 430 px), desktop second.
- 🇹🇷 In Turkey odds come from iddaa only, in its own notation: 1 = home, 0 = draw, 2 = visitor, HT/FT as `1/2`.
- 🤝 Everyone is welcome: times show in the viewer's own time zone.
- 🚫 No links to place bets. We never take or send bets.

## 🧩 Features

| Area | What it does | Status |
| --- | --- | --- |
| Shell | Top bar, phone dock, light and dark themes | ✅ |
| Matchday | The day's matches on one timeline, the answer for each match at a glance | ✅ |
| Match | The score lantern, our call against the league's usual rate with how beliefs that bold did, every bet folded by group | ✅ |
| Lately | Each club's last 5 and their head to head behind one switch, oldest at the top and the latest at the bottom, every match as it was played with its half-time score; a fine line down the side carries the run (brush stroke for a win, ring for a draw, cut for a defeat). Context only, never a reason | ✅ |
| Table | Where both clubs stand in their league, one road each on a shared points scale, with the title, Europe and drop lines ruled across and each gap signed (+9 clear, −3 short); in the run-in the road shrinks to what's still reachable; the full league table one tap away. Context only | ✅ |
| Slip | Picked bets, total odds and our chance of the whole slip | 🛠️ |
| Record | Said X%, happened Y% for every bet and band, too-early bands marked, linked from each call | ✅ |
| Results | Scores, a green dot or coral cross for each call, what happened against what we said | ✅ |
| Goal watch (live) | While a top-flight match is live: the chance of another goal before half time and full time against the usual for that minute and score, alerts frozen as they fire and settled by the next goal or the final whistle. On Matchday a live row shows the minute, the chance line in words and its goal alerts; the match card adds the minute and score, a chart of our chance against the usual and every alert. Also who wins from here and a goal in the next 10 minutes, each with its usual and its own alert (`/api/live`) | 🛠️ |
| Live data | The week's real matches, iddaa's prices and our chances from the odds job, twice a day; a plain "Lines unavailable" when they can't load | ✅ |

## 🎨 Design

The look follows COURT's **Hard Light** design system: a dark room lit by its data, cream for the house's voice, gold only for you, live and Now, green and coral only for outcomes. No pills, no sportsbook look, no hype.

## 🏗️ Architecture

```
src/
  styles/      tokens.css (both themes), base.css, num-font.css (Court Numbers)
  lib/         theme, hash routes, football types, bets.ts (every bet, the usual rate, the bold-belief call rule, the record)
  data/        sample match day, 28-30 Nov 2026 (real chances and results, illustrative odds) for development
api/           matchday.ts: the Vercel function that serves the odds job's file
  components/  Shell (top bar + phone dock), Mark, Crest, UsualLine, BetGlyph, BetName, Lantern, CallLine, Pen (marks.css)
  pages/       one folder of styles per page, class names prefixed by page
e2e/           Playwright UI checks (audit.ts finds covered, overlapping, cut-off and off-screen text)
  fixtures/    a real snapshot of the live file (4 Dec 2026, 48 matches)
```

### 📡 Where the data comes from

| Step | What happens |
| --- | --- |
| Odds job (our-call-api) | Twice a day (13:23 and 17:40 Istanbul) it saves iddaa's prices with our chances and writes `site/matchday.json` on the `odds-log` branch |
| `api/matchday.ts` | Reads that file with a read-only token (`OUR_CALL_DATA_TOKEN` in Vercel), cached 1 minute |
| `api/live.ts` | Goal watch: one look a minute (Vercel cron) at iddaa's public live feed, chances from `src/data/goal-watch-model.json`, alerts kept in a private Vercel Blob file (`BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN`), cached 30 s for visitors |
| The pages | Load `/api/matchday` once; on failure they say **Lines unavailable** and offer Try again, never older numbers |

Plain CSS with page-prefixed class names, no CSS framework. A strict Content Security Policy is added at build time.

## 🚀 Getting started

```bash
npm ci
npm run dev        # http://localhost:5173
```

Development runs on the built-in sample day. `VITE_DATA=live npm run dev` reads `/api/matchday` instead (the dev
server sends `/api` to port 8000). The UI checks run the production build with `/api/matchday` answered from
`e2e/fixtures/` and a fixed clock.

## 📜 Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type check and production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |
| `npm run test:ui` | UI checks at 360, 390, 430 and 1280 px, light and dark (builds first: `npm run build`) |

## ✅ UI checks

Every pull request opens each page at phone and desktop widths in both themes and fails on covered, overlapping, cut-off or off-screen text, a page wider than the phone, tap targets under 44 px and console errors. A failure uploads a report with each problem boxed in red.

## 🚢 Deployment

Vercel, from `main` only: `scripts/vercel-ignore-build.sh` skips pull request previews (CI already builds and checks every PR) and `main` pushes that only touch docs, tests or CI. `vercel.json` adds the security headers and long caching for hashed assets and crests.

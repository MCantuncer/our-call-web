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

Our Call starts with football. For every match it shows our chance for each bet (1 / 0 / 2, exact score, halves, HT/FT, totals) against what the odds need to pay back (1 / odds). A bet is a call only when our chance clears that need. When nothing clears it, the match says **No bet**.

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
| Match | The score lantern, our call against what the odds need with its record, every bet folded by group | ✅ |
| Slip | Picked bets, total odds and our chance of the whole slip | 🛠️ |
| Record | Said X%, happened Y% for every bet and band, too-early bands marked, linked from each call | ✅ |
| Results | Scores, a green dot or coral cross for each call, what happened against what we said | ✅ |

## 🎨 Design

The look follows COURT's **Hard Light** design system: a dark room lit by its data, cream for the house's voice, gold only for you, live and Now, green and coral only for outcomes. No pills, no sportsbook look, no hype.

## 🏗️ Architecture

```
src/
  styles/      tokens.css (both themes), base.css, num-font.css (Court Numbers)
  lib/         theme, hash routes, football types, bets.ts (every bet, what the odds need, the call rule, the record veto)
  data/        sample match day, 28-30 Nov 2026 (real chances and results, illustrative odds) until the API serves football
  components/  Shell (top bar + phone dock), Mark, Crest, NeedLine, BetGlyph, BetName, Lantern, CallLine, Pen (marks.css)
  pages/       one folder of styles per page, class names prefixed by page
e2e/           Playwright UI checks (audit.ts finds covered, overlapping, cut-off and off-screen text)
```

Plain CSS with page-prefixed class names, no CSS framework. A strict Content Security Policy is added at build time.

## 🚀 Getting started

```bash
npm ci
npm run dev        # http://localhost:5173
```

The dev server sends `/api` to the backend on port 8000.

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

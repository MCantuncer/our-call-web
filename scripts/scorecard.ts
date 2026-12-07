/**
 * Scores every matchday in the site file with played matches: Solids, why nots, plot twists, no calls, Kupons and
 * each lost Solid with what happened in its match. The odds job (our-call-api, odds.yml) runs it right after the stamp,
 * so a day is judged with the answers frozen before each kickoff. Days that left the file keep their scorecard.
 *
 *     npm run scorecard -- <path to site/matchday.json>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { MatchdayData } from '../src/lib/football'
import { writeScorecards } from '../src/lib/scorecard'

const path = process.argv[2]
if (!path) {
  console.error('usage: npm run scorecard -- <matchday.json>')
  process.exit(2)
}
const data = JSON.parse(readFileSync(path, 'utf8')) as MatchdayData
if (!data || !Array.isArray(data.matches)) {
  console.error(`${path}: not a matchday file`)
  process.exit(1)
}
const days = writeScorecards(data, Date.now())
writeFileSync(path, JSON.stringify(data))
for (const day of days) {
  const c = data.scorecards![day]
  console.log(
    `${day}: ${c.played} of ${c.matches} played; Solids ${c.solids.landed} of ${c.solids.shown} (said ${c.solids.said}), ` +
      `why nots ${c.whyNots.landed} of ${c.whyNots.shown} (said ${c.whyNots.said})`,
  )
}

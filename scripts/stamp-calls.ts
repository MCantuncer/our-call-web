/**
 * Freezes each match's answer before kickoff. The odds job (our-call-api, odds.yml) runs this on the file it just
 * wrote: every match without a stamp gets the answer the site would show now. A match that already kicked off comes
 * back from the job with the stamp of its last run before kickoff, so it is left as it is.
 *
 *     npm run stamp -- <path to site/matchday.json>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { MatchdayData } from '../src/lib/football'
import { stampCalls } from '../src/lib/views'

const path = process.argv[2]
if (!path) {
  console.error('usage: npm run stamp -- <matchday.json>')
  process.exit(2)
}
const data = JSON.parse(readFileSync(path, 'utf8')) as MatchdayData
if (!data || !Array.isArray(data.matches)) {
  console.error(`${path}: not a matchday file`)
  process.exit(1)
}
const stamped = stampCalls(data)
writeFileSync(path, JSON.stringify(data))
console.log(`${stamped} of ${data.matches.length} matches stamped, the rest kept their stamp from before kickoff`)

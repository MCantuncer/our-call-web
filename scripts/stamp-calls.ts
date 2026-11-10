/**
 * Freezes each match's answer before kickoff, then the day's Kupons. The odds job (our-call-api, odds.yml) runs this
 * on the file it just wrote: every match without a stamp gets the answer the site would show now. A match that
 * already kicked off comes back from the job with the stamp of its last run before kickoff, so it is left as it is.
 * Kupons work the same way: one whose first leg kicked off comes back as it was, the rest are made from this run.
 *
 *     npm run stamp -- <path to site/matchday.json>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { MatchdayData } from '../src/lib/football'
import { stampKupons } from '../src/lib/kupons'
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
const kupons = stampKupons(data)
writeFileSync(path, JSON.stringify(data))
console.log(`${stamped} of ${data.matches.length} matches stamped, the rest kept their stamp from before kickoff`)
console.log(`${kupons} Kupons made from this run, ${(data.kupons?.length ?? 0) - kupons} kept from before kickoff`)

import sample from '../data/sample-matchday.json'
import { betsOf, callOf, recordLookup, type Bet, type MatchCall } from './bets'
import type { Match, MatchdayData } from './football'

/**
 * The sample match day (Sat 28 to Mon 30 Nov 2026) the app runs on until the API serves football: our real chances
 * and the real results, with illustrative odds. Its clock stands a few minutes after the lines were run, before the
 * first kickoff, so the day reads as it did that morning.
 */
export const SAMPLE = sample as unknown as MatchdayData
export const SAMPLE_NOW = Date.parse(SAMPLE.lines_as_of) + 8 * 60_000

export interface MatchView {
  match: Match
  bets: Bet[]
  answer: MatchCall
}

/** Every match with its bets and its answer, worked out once. */
export function viewsOf(data: MatchdayData): Map<string, MatchView> {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const views = new Map<string, MatchView>()
  for (const match of data.matches) {
    const bets = betsOf(match, lookup)
    views.set(match.id, { match, bets, answer: callOf(bets) })
  }
  return views
}

import { betsOf, boldLookup, callOf, recordLookup, whyNotLookup, type Bet, type MatchCall } from './bets'
import type { LeagueTable, Match, MatchdayData } from './football'

export interface MatchView {
  match: Match
  bets: Bet[]
  answer: MatchCall
  /** The match's league table, when the file has it. */
  table?: LeagueTable
}

/** Every match with its bets and its answer, worked out once. */
export function viewsOf(data: MatchdayData): Map<string, MatchView> {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const bolds = boldLookup(data.bold_record_2021_26)
  const whyNots = whyNotLookup(data.why_not_record_2014_26)
  const views = new Map<string, MatchView>()
  for (const match of data.matches) {
    const bets = betsOf(match, lookup, bolds, whyNots)
    views.set(match.id, { match, bets, answer: callOf(bets), table: data.tables?.[match.league] })
  }
  return views
}

import { betsOf, boldLookup, callOf, plotTwistsHeld, recordLookup, whyNotLookup, type Bet, type MatchCall } from './bets'
import type { LeagueTable, Match, MatchdayData, PlotTwistRecord, StampedCall } from './football'

export interface MatchView {
  match: Match
  bets: Bet[]
  answer: MatchCall
  /** The match's league table, when the file has it. */
  table?: LeagueTable
  /** How plot twists did, for the card's record lines. */
  plotTwists?: PlotTwistRecord
}

/** The answer a stamp names, from the match's own bets; null when a stamped key is not among them. */
export function answerOfStamp(stamp: StampedCall, bets: readonly Bet[]): MatchCall | null {
  const byKey = new Map(bets.map((b) => [b.key, b]))
  const pick = (key: string | null) => (key === null ? null : (byKey.get(key) ?? undefined))
  const call = pick(stamp.call)
  const whyNot = pick(stamp.why_not)
  const nearest = pick(stamp.nearest)
  const plotTwist = pick(stamp.plot_twist ?? null) // stamps from before plot twists have none
  if (call === undefined || whyNot === undefined || nearest === undefined || plotTwist === undefined) return null
  return { call, whyNot, nearest, short: stamp.short, plotTwist }
}

/** The answer as a stamp, the way the odds job saves it before kickoff. */
export function stampOf(answer: MatchCall, at: string): StampedCall {
  return {
    call: answer.call?.key ?? null,
    why_not: answer.whyNot?.key ?? null,
    plot_twist: answer.plotTwist?.key ?? null,
    nearest: answer.nearest?.key ?? null,
    short: answer.short,
    at,
  }
}

/**
 * Every match with its bets and its answer, worked out once. A match the odds job stamped keeps its stamped answer
 * (frozen at kickoff); only unstamped matches (the sample, older files) are judged here.
 */
export function viewsOf(data: MatchdayData): Map<string, MatchView> {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const bolds = boldLookup(data.bold_record_2021_26)
  const whyNots = whyNotLookup(data.why_not_record_2014_26)
  const twists = plotTwistsHeld(data.plot_twist_record_2014_26)
  const views = new Map<string, MatchView>()
  for (const match of data.matches) {
    const bets = betsOf(match, lookup, bolds, whyNots)
    const answer = (match.call && answerOfStamp(match.call, bets)) || callOf(bets, twists)
    views.set(match.id, { match, bets, answer, table: data.tables?.[match.league], plotTwists: data.plot_twist_record_2014_26 })
  }
  return views
}

/**
 * Stamps every match that has no stamp yet with the answer judged now. The odds job runs this right after writing
 * the file, so a match's stamp is the answer from its last run before kickoff; started matches keep theirs.
 */
export function stampCalls(data: MatchdayData): number {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const bolds = boldLookup(data.bold_record_2021_26)
  const whyNots = whyNotLookup(data.why_not_record_2014_26)
  const twists = plotTwistsHeld(data.plot_twist_record_2014_26)
  let stamped = 0
  for (const match of data.matches) {
    const then = match.judged_with
    delete match.judged_with
    if (match.call) continue
    // A match frozen before stamps existed is judged with the records the site had before its kickoff.
    const bets = then
      ? betsOf(
          match,
          recordLookup(then.record_said_vs_happened_2021_26 ?? []),
          boldLookup(then.bold_record_2021_26 ?? undefined),
          whyNotLookup(then.why_not_record_2014_26 ?? undefined),
        )
      : betsOf(match, lookup, bolds, whyNots)
    const held = then ? plotTwistsHeld(then.plot_twist_record_2014_26) : twists
    match.call = stampOf(callOf(bets, held), data.generated_at ?? data.lines_as_of)
    stamped++
  }
  return stamped
}

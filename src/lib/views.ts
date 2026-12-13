import { betsOf, boldLookup, boldLookupFor, callOf, plotTwistsIn, recordLookup, whyNotLookup, type Bet, type BoldLookup, type MatchCall } from './bets'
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
 * A match in a league shown with chances only (MatchdayData.no_call_leagues): its bets keep our chance, the usual rate
 * and the records, but none is a call, a "why not" or held, so the match shows "No call" and offers no Kupon leg.
 * The Championship since 2026-12-12: its Solids and why nots landed under what we said in 5 of the 6 seasons 2021-27.
 */
export const chancesOnly = (bets: Bet[]): Bet[] => bets.map((b) => ({ ...b, held: false, isCall: false, isWhyNot: false }))

const noCallsIn = (data: MatchdayData) => new Set(data.no_call_leagues ?? [])

/** The bold record a league's matches are judged by: its own cup record first where it has one, then the leagues'. */
function boldsByLeague(data: MatchdayData): (league: string) => BoldLookup {
  const shared = boldLookup(data.bold_record_2021_26)
  const own = new Map(Object.entries(data.cup_bold_records ?? {}).map(([league, rows]) => [league, boldLookup(rows)]))
  return (league) => boldLookupFor(own.get(league), shared)
}

/**
 * Every match with its bets and its answer, worked out once. A match the odds job stamped keeps its stamped answer
 * (frozen at kickoff); only unstamped matches (the sample, older files) are judged here.
 */
export function viewsOf(data: MatchdayData): Map<string, MatchView> {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const bolds = boldsByLeague(data)
  const whyNots = whyNotLookup(data.why_not_record_2014_26)
  const noCalls = noCallsIn(data)
  const views = new Map<string, MatchView>()
  for (const match of data.matches) {
    const calls = !noCalls.has(match.league)
    const judged = betsOf(match, lookup, bolds(match.league), whyNots)
    const bets = calls ? judged : chancesOnly(judged)
    const answer =
      (match.call && answerOfStamp(match.call, bets)) || callOf(bets, calls && plotTwistsIn(data.plot_twist_record_2014_26, match.league))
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
  const bolds = boldsByLeague(data)
  const whyNots = whyNotLookup(data.why_not_record_2014_26)
  const noCalls = noCallsIn(data)
  let stamped = 0
  for (const match of data.matches) {
    const then = match.judged_with
    delete match.judged_with
    if (match.call) continue
    // A match frozen before stamps existed is judged with the records the site had before its kickoff.
    const calls = !noCalls.has(match.league)
    const judged = then
      ? betsOf(
          match,
          recordLookup(then.record_said_vs_happened_2021_26 ?? []),
          boldLookup(then.bold_record_2021_26 ?? undefined),
          whyNotLookup(then.why_not_record_2014_26 ?? undefined),
        )
      : betsOf(match, lookup, bolds(match.league), whyNots)
    const bets = calls ? judged : chancesOnly(judged)
    const held = calls && plotTwistsIn(then ? then.plot_twist_record_2014_26 : data.plot_twist_record_2014_26, match.league)
    match.call = stampOf(callOf(bets, held), data.generated_at ?? data.lines_as_of)
    stamped++
  }
  return stamped
}

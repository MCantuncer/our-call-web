import { landed, type Bet } from './bets'
import type { Match, MatchdayData, MatchFacts, Score } from './football'
import { kuponState, type Kupon } from './kupons'
import { viewsOf, type MatchView } from './views'

/** How one kind of answer did on a day: how many were shown, how many landed, and how many we said would (the sum of
 * our chances). */
export interface Tally {
  shown: number
  landed: number
  said: number
}

/** A Solid that missed, with what happened in its match when the odds job has it. */
export interface LostCall {
  match: string
  league: string
  home: string
  away: string
  key: string
  ours: number
  odds: number
  result: { ft: Score; ht: Score }
  facts?: MatchFacts
}

/**
 * One matchday's said vs happened, judged with the answers frozen before each kickoff: Solids, why nots, plot twists,
 * and our likeliest result on matches with no call. Only played matches count; `played` of `matches` says how far the
 * day is. Written by the odds job (`npm run scorecard`) and kept in the site file after the day's matches leave it.
 */
export interface DayScorecard {
  day: string
  matches: number
  played: number
  solids: Tally
  whyNots: Tally
  plotTwists: Tally
  noCalls: Tally
  /** Solids by league, most shown first. */
  leagues: { league: string; solids: Tally }[]
  /** Goals scored in the played matches, and the goals we expected in them. */
  goals: { scored: number; expected: number }
  /** The day's Kupons: their price, our chance and where they stand. */
  kupons: { target: number; odds: number; chance: number; state: 'landed' | 'lost' | 'open' }[]
  lost: LostCall[]
  /** When this scorecard was written, ISO 8601. */
  at: string
}

const tally = (): Tally => ({ shown: 0, landed: 0, said: 0 })

function add(t: Tally, bet: Bet, result: { ft: Score; ht: Score }) {
  t.shown++
  t.said += bet.ours
  if (landed(bet.kind, result)) t.landed++
}

const round = (t: Tally): Tally => ({ ...t, said: Math.round(t.said * 100) / 100 })

/** The scorecard of one day (`day`, Istanbul date as matches carry it) from the file's frozen answers. */
export function scorecardOf(views: Iterable<MatchView>, kupons: readonly Kupon[], day: string, now: number, at: string): DayScorecard {
  const card = { solids: tally(), whyNots: tally(), plotTwists: tally(), noCalls: tally() }
  const leagues = new Map<string, Tally>()
  const lost: LostCall[] = []
  let matches = 0
  let played = 0
  let scored = 0
  let expected = 0
  for (const { match, answer } of views) {
    if (match.date !== day) continue
    matches++
    const r = match.result
    if (!r) continue
    played++
    scored += r.ft[0] + r.ft[1]
    expected += match.goals_expected[0] + match.goals_expected[1]
    if (answer.call) {
      add(card.solids, answer.call, r)
      const t = leagues.get(match.league) ?? tally()
      add(t, answer.call, r)
      leagues.set(match.league, t)
      if (!landed(answer.call.kind, r)) lost.push(lostCall(match, answer.call, r))
    } else if (answer.nearest) add(card.noCalls, answer.nearest, r)
    if (answer.whyNot) add(card.whyNots, answer.whyNot, r)
    if (answer.plotTwist) add(card.plotTwists, answer.plotTwist, r)
  }
  return {
    day,
    matches,
    played,
    solids: round(card.solids),
    whyNots: round(card.whyNots),
    plotTwists: round(card.plotTwists),
    noCalls: round(card.noCalls),
    leagues: [...leagues]
      .map(([league, t]) => ({ league, solids: round(t) }))
      .sort((a, b) => b.solids.shown - a.solids.shown || a.league.localeCompare(b.league)),
    goals: { scored, expected: Math.round(expected * 10) / 10 },
    kupons: kupons
      .filter((k) => k.day === day)
      .map((k) => {
        const s = kuponState(k, now)
        return { target: k.target, odds: k.odds, chance: k.chance, state: s === 'landed' || s === 'lost' ? s : 'open' }
      }),
    lost,
    at,
  }
}

function lostCall(match: Match, bet: Bet, result: { ft: Score; ht: Score }): LostCall {
  const out: LostCall = {
    match: match.id,
    league: match.league,
    home: match.home.short,
    away: match.away.short,
    key: bet.key,
    ours: bet.ours,
    odds: bet.odds,
    result,
  }
  if (match.facts) out.facts = match.facts
  return out
}

/**
 * Writes the scorecard of every day in the file that has a played match; days that left the file keep the scorecard
 * they had. Returns the days written.
 */
export function writeScorecards(data: MatchdayData, now: number): string[] {
  const views = [...viewsOf(data).values()]
  const at = new Date(now).toISOString()
  const days = [...new Set(views.filter((v) => v.match.result).map((v) => v.match.date))].sort()
  const cards = { ...(data.scorecards ?? {}) }
  for (const day of days) cards[day] = scorecardOf(views, data.kupons ?? [], day, now, at)
  data.scorecards = cards
  return days
}

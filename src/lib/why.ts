import { betsOf, type Bet, type MatchCall } from './bets'
import type { Chances, Match } from './football'

/** One matchup: a side's attack against the other side's defence, and how far it moves our chance (0 to 1, signed). */
export interface Step {
  attack: 'home' | 'away'
  attackRank: number
  defenceRank: number
  by: number
}

/**
 * Why we say a call, as the model built it: the chance two average clubs of this league would get, then each side's
 * attack against the other's defence. Averaged over both orders the two steps add up exactly to our chance.
 */
export interface Story {
  bet: Bet
  start: number
  /** Largest move first. */
  steps: Step[]
  end: number
  clubs: number
  goals: [number, number]
  average: [number, number]
}

const chanceIn = (match: Match, ours: Chances, key: string) => betsOf({ ...match, ours }, () => null).find((b) => b.key === key)?.ours

/** The story of the call the card leads with: the Solid, or the "why not" when there is no live Solid. */
export function storyOf(match: Match, answer: MatchCall): Story | null {
  const bet = answer.call ?? answer.whyNot
  const why = match.why
  if (!bet || bet.usual === null || !why?.steps || !why.attack_rank || !why.defence_rank || !why.clubs || !why.goals_if_average) return null
  const start = chanceIn(match, why.steps.average, bet.key)
  const homeOnly = chanceIn(match, why.steps.home_goals, bet.key)
  const awayOnly = chanceIn(match, why.steps.away_goals, bet.key)
  if (start === undefined || homeOnly === undefined || awayOnly === undefined) return null
  const end = bet.ours
  const steps: Step[] = [
    { attack: 'home', attackRank: why.attack_rank[0], defenceRank: why.defence_rank[1], by: (homeOnly - start + (end - awayOnly)) / 2 },
    { attack: 'away', attackRank: why.attack_rank[1], defenceRank: why.defence_rank[0], by: (awayOnly - start + (end - homeOnly)) / 2 },
  ]
  steps.sort((a, b) => Math.abs(b.by) - Math.abs(a.by))
  return { bet, start, steps, end, clubs: why.clubs, goals: match.goals_expected, average: why.goals_if_average }
}

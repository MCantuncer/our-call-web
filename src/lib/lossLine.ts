import { backs, type BetKind } from './bets'
import type { Match, MatchFacts, Team } from './football'

/** The minutes a bet depends on: first half 0-45 (45+x in), second half 46-90+ (45+x out), else the whole match. */
export type Minutes = 'firstHalf' | 'secondHalf' | 'match'

export const minutesOf = (kind: BetKind): Minutes =>
  kind.group === 'firstHalf' ? 'firstHalf' : kind.group === 'secondHalf' ? 'secondHalf' : 'match'

/** "45+7" -> 45: stoppage time stays in its half. */
const minuteOf = (min: string) => parseInt(min, 10)

const inMinutes = (min: string, minutes: Minutes) => {
  const at = minuteOf(min)
  return minutes === 'firstHalf' ? at <= 45 : minutes === 'secondHalf' ? at > 45 : true
}

const other = (side: Team): Team => (side === 'home' ? 'away' : 'home')
const at = (side: Team) => (side === 'home' ? 0 : 1)

/** One fact of the line. Pairs are in home-away order, the score's order; `ours` is our side's index, if the bet has one. */
export type LossFact =
  | { type: 'red'; club: string; min: string }
  | { type: 'pen'; club: string; min: string }
  | { type: 'pair'; label: 'xG' | 'on target'; values: [string, string]; ours: 0 | 1 | null }
  | { type: 'goals'; label: string; value: string }
  | { type: 'line'; label: 'line' | 'range'; value: string }

export interface LossLine {
  facts: LossFact[]
  /** The same line in plain words, for screen readers. */
  words: string
}

const MINUS = '−'
const f2 = (x: number) => x.toFixed(2).replace('-', MINUS)

const pairOf = (label: 'xG' | 'on target', v: [number, number], ours: Team | null): LossFact => ({
  type: 'pair',
  label,
  values: label === 'xG' ? [f2(v[0]), f2(v[1])] : [String(v[0]), String(v[1])],
  ours: ours ? at(ours) : null,
})

const wordsOf = (fact: LossFact) => {
  switch (fact.type) {
    case 'red':
      return `${fact.club} red card ${fact.min} minutes`
    case 'pen':
      return `${fact.club} penalty ${fact.min} minutes`
    case 'pair':
      return `${fact.label} ${fact.values[0]} to ${fact.values[1]}`
    case 'goals':
      return `${fact.label} ${fact.value}`
    case 'line':
      return `${fact.label} ${fact.value.replace('–', ' to ')}`
  }
}

/** The fact as the screen shows it: `Real Madrid red card 33′`, `xG 1.05–0.79`. */
export const textOf = (fact: LossFact) => {
  switch (fact.type) {
    case 'red':
      return `${fact.club} red card ${fact.min}′`
    case 'pen':
      return `${fact.club} penalty ${fact.min}′`
    case 'pair':
      return `${fact.label} ${fact.values[0]}–${fact.values[1]}`
    case 'goals':
      return `${fact.label} ${fact.value}`
    case 'line':
      return `${fact.label} ${fact.value}`
  }
}

/** A goal bet: the xG of the goals it counts, against its line. Both score reads the match's xG. */
function goalFacts(kind: BetKind, match: Match, f: MatchFacts): LossFact[] {
  const { xg, shots_on: on } = f
  if (!xg) return on ? [pairOf('on target', on, null)] : []
  if (kind.group === 'teamGoals')
    return [
      { type: 'goals', label: `${match[kind.team].short} xG`, value: f2(xg[at(kind.team)]) },
      { type: 'line', label: 'line', value: kind.line },
    ]
  if (kind.group === 'goals')
    return [
      { type: 'goals', label: 'Total xG', value: f2(xg[0] + xg[1]) },
      { type: 'line', label: 'line', value: kind.line },
    ]
  if (kind.group === 'range')
    return [
      { type: 'goals', label: 'Total xG', value: f2(xg[0] + xg[1]) },
      { type: 'line', label: 'range', value: kind.range.replace('-', '–') },
    ]
  return [pairOf('xG', xg, null)]
}

const GOAL_GROUPS: readonly BetKind['group'][] = ['goals', 'range', 'teamGoals', 'btts']

/**
 * How a lost call was lost, in at most two facts: our side's red card or the other side's scored penalty inside the
 * call's minutes leads (the earliest; a red card on a tie), then the match's xG, else shots on target. Without an
 * event, xG and on target. Goal bets read xG against their line. No facts, no line.
 */
export function lossLine(kind: BetKind, match: Match): LossLine | null {
  const f = match.facts
  if (!f) return null
  let facts: LossFact[]
  if (GOAL_GROUPS.includes(kind.group)) facts = goalFacts(kind, match, f)
  else {
    const ours = backs(kind)
    const minutes = minutesOf(kind)
    facts = []
    let lead: { type: 'red' | 'pen'; min: string } | undefined
    if (ours) {
      const events = [
        ...f.reds.filter((r) => r.side === ours && inMinutes(r.min, minutes)).map((r) => ({ type: 'red' as const, min: r.min })),
        ...f.pens
          .filter((p) => p.side === other(ours) && p.scored && inMinutes(p.min, minutes))
          .map((p) => ({ type: 'pen' as const, min: p.min })),
      ].sort((a, b) => minuteOf(a.min) - minuteOf(b.min) || (a.type === 'red' ? -1 : 1))
      lead = events[0]
      if (lead)
        facts.push({ type: lead.type, club: match[lead.type === 'red' ? ours : other(ours)].short, min: lead.min })
    }
    if (f.xg) facts.push(pairOf('xG', f.xg, ours))
    if (f.shots_on && (!f.xg || !lead)) facts.push(pairOf('on target', f.shots_on, ours))
  }
  facts = facts.slice(0, 2)
  if (!facts.length) return null
  return { facts, words: facts.map(wordsOf).join(', ') }
}

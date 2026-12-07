import { backs, type BetKind } from './bets'
import type { Match, Team } from './football'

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

/** What turned the match: our side's red card, or a penalty the other side scored. `side` is the club it belongs to. */
export interface LossEvent {
  type: 'red' | 'pen'
  side: Team
  min: string
}

/** A home-visitor pair: expected goals or shots on target. `ours` is our side's index, null when the bet backs nobody. */
export interface LossPair {
  kind: 'xg' | 'on'
  values: [number, number]
  ours: 0 | 1 | null
}

/** A goal bet: the expected goals it counts (one club's, or the total when `team` is null) against its line or range. */
export interface LossGoals {
  team: Team | null
  xg: number
  /** "2.5" for a line, "2–3" for a range. */
  line: string
  range: boolean
}

/**
 * How a lost call was lost, in at most two facts: an event and a pair, two pairs, or a goal bet's expected goals
 * against its line. `words` says it in plain language for screen readers, naming the clubs.
 */
export interface LossLine {
  event?: LossEvent
  pairs: LossPair[]
  goals?: LossGoals
  words: string
}

const MINUS = '−'
export const fmtXg = (x: number) => x.toFixed(2).replace('-', MINUS)

const GOAL_GROUPS: readonly BetKind['group'][] = ['goals', 'range', 'teamGoals', 'btts']

function wordsOf(line: Omit<LossLine, 'words'>, match: Match) {
  const club = (side: Team) => match[side].short
  const out: string[] = []
  if (line.event)
    out.push(
      line.event.type === 'red'
        ? `${club(line.event.side)} red card ${line.event.min} minutes`
        : `${club(line.event.side)} scored a penalty, ${line.event.min} minutes`,
    )
  for (const p of line.pairs) {
    const v = p.kind === 'xg' ? p.values.map(fmtXg) : p.values.map(String)
    out.push(`${p.kind === 'xg' ? 'expected goals' : 'shots on target'} ${club('home')} ${v[0]}, ${club('away')} ${v[1]}`)
  }
  if (line.goals) {
    const g = line.goals
    const who = g.team ? `${club(g.team)} expected goals` : 'total expected goals'
    out.push(
      g.range
        ? `${who} ${fmtXg(g.xg)}, range ${g.line.replace('–', ' to ')}`
        : `${who} ${fmtXg(g.xg)}, ${g.xg < Number(g.line) ? 'under' : 'over'} the ${g.line} line`,
    )
  }
  return out.join(', ')
}

/**
 * The rule: our side's red card or the other side's scored penalty inside the call's minutes leads (the earliest; a red
 * card on a tie), then the match's expected goals, else shots on target. Without an event, both pairs. Goal bets read
 * expected goals against their line; Both score reads the pair. No facts, no line.
 */
export function lossLine(kind: BetKind, match: Match): LossLine | null {
  const f = match.facts
  if (!f) return null
  const line: Omit<LossLine, 'words'> = { pairs: [] }
  const pair = (k: 'xg' | 'on', values: [number, number], ours: Team | null): LossPair => ({
    kind: k,
    values,
    ours: ours === 'home' ? 0 : ours === 'away' ? 1 : null,
  })
  if (GOAL_GROUPS.includes(kind.group)) {
    const xg = f.xg
    if (xg && kind.group === 'teamGoals')
      line.goals = { team: kind.team, xg: xg[kind.team === 'home' ? 0 : 1], line: kind.line, range: false }
    else if (xg && kind.group === 'goals') line.goals = { team: null, xg: xg[0] + xg[1], line: kind.line, range: false }
    else if (xg && kind.group === 'range') line.goals = { team: null, xg: xg[0] + xg[1], line: kind.range.replace('-', '–'), range: true }
    else if (xg) line.pairs.push(pair('xg', xg, null))
    else if (f.shots_on) line.pairs.push(pair('on', f.shots_on, null))
  } else {
    const ours = backs(kind)
    const minutes = minutesOf(kind)
    if (ours) {
      const events: LossEvent[] = [
        ...f.reds.filter((r) => r.side === ours && inMinutes(r.min, minutes)).map((r) => ({ type: 'red' as const, side: ours, min: r.min })),
        ...f.pens
          .filter((p) => p.side === other(ours) && p.scored && inMinutes(p.min, minutes))
          .map((p) => ({ type: 'pen' as const, side: other(ours), min: p.min })),
      ].sort((a, b) => minuteOf(a.min) - minuteOf(b.min) || (a.type === 'red' ? -1 : 1))
      if (events[0]) line.event = events[0]
    }
    if (f.xg) line.pairs.push(pair('xg', f.xg, ours))
    if (f.shots_on && (!f.xg || !line.event)) line.pairs.push(pair('on', f.shots_on, ours))
  }
  if (!line.event && !line.pairs.length && !line.goals) return null
  return { ...line, words: wordsOf(line, match) }
}

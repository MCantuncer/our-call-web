import { RECORD_MIN_MATCHES, flipRow, recordKeyOf, type BetKind, type RecordBand, type Side } from './bets'
import { GRID_SIZE, HT_FT, type Match, type RecordRow } from './football'

/** The record page's tabs: one per kind of bet. */
export type RecordTab = 'result' | 'firstHalf' | 'secondHalf' | 'htft' | 'goals' | 'score'

export const RECORD_TABS: readonly { tab: RecordTab; title: string }[] = [
  { tab: 'result', title: 'Match result' },
  { tab: 'firstHalf', title: 'First half' },
  { tab: 'secondHalf', title: 'Second half' },
  { tab: 'htft', title: 'HT/FT' },
  { tab: 'goals', title: 'Goals' },
  { tab: 'score', title: 'Exact score' },
]

/** One choice within a tab: a bet whose record we show. `id` is stable and goes in the address. */
export interface RecordOption {
  id: string
  kind: BetKind
}

const SIDE_IDS = ['home', 'draw', 'away'] as const
const SIDES: readonly Side[] = [0, 1, 2]

export function optionsOf(tab: RecordTab): RecordOption[] {
  switch (tab) {
    case 'result':
    case 'firstHalf':
    case 'secondHalf':
      return SIDES.map((side) => ({ id: SIDE_IDS[side], kind: { group: tab, side } }))
    case 'htft':
      return HT_FT.map((htft) => ({ id: htft.replace('/', '-'), kind: { group: 'htft', htft } }))
    case 'goals':
      return [
        { id: 'over2.5', kind: { group: 'goals', over: true, line: '2.5' } },
        { id: 'under2.5', kind: { group: 'goals', over: false, line: '2.5' } },
        { id: '0-1', kind: { group: 'range', range: '0-1' } },
        { id: '2-3', kind: { group: 'range', range: '2-3' } },
        { id: '4-5', kind: { group: 'range', range: '4-5' } },
        { id: '6plus', kind: { group: 'range', range: '6+' } },
      ]
    case 'score': {
      const out: RecordOption[] = []
      for (let home = 0; home < GRID_SIZE; home++) {
        for (let away = 0; away < GRID_SIZE; away++) out.push({ id: `${home}-${away}`, kind: { group: 'score', home, away } })
      }
      return out
    }
  }
}

/** The tab and option a bet's record lives under, or null when the record does not cover it (goal lines but 2.5). */
export function recordPlaceOf(kind: BetKind): { tab: RecordTab; option: string } | null {
  if (!recordKeyOf(kind)) return null
  if (kind.group === 'btts' || kind.group === 'teamGoals' || kind.group === 'handicap' || kind.group === 'resultGoals' || kind.group === 'resultBtts') return null
  const tab: RecordTab = kind.group === 'range' ? 'goals' : kind.group
  const option = optionsOf(tab).find((o) => sameKind(o.kind, kind))
  return option ? { tab, option: option.id } : null
}

function sameKind(a: BetKind, b: BetKind): boolean {
  switch (a.group) {
    case 'result':
    case 'firstHalf':
    case 'secondHalf':
      return b.group === a.group && b.side === a.side
    case 'goals':
      return b.group === 'goals' && b.over === a.over && b.line === a.line
    case 'range':
      return b.group === 'range' && b.range === a.range
    case 'htft':
      return b.group === 'htft' && b.htft === a.htft
    case 'score':
      return b.group === 'score' && b.home === a.home && b.away === a.away
    default:
      return false
  }
}

/** Points either way that count as on the mark. */
export const ON_THE_MARK = 3

/**
 * How far off still counts as on the mark: 3 points, or a quarter of what we said when that is less (never under 1
 * point), so a 4% exact score that happened 5.1% is a miss, not a hit.
 */
export const windowOf = (said: number) => Math.min(ON_THE_MARK, Math.max(1, said / 4))

export interface RecordLine extends RecordBand {
  /** Happened minus said, in points. */
  gap: number
  /** Fewer than RECORD_MIN_MATCHES: too early to judge by. */
  tooEarly: boolean
  /** Judged, and happened within the window of what we said. */
  within: boolean
}

/** The record's bands for one bet, lowest said first, turned to this bet's side. */
export function linesOf(rows: readonly RecordRow[], kind: BetKind): RecordLine[] {
  const where = recordKeyOf(kind)
  if (!where) return []
  const lines = rows
    .filter((r) => r.bet === where.bet && r.outcome === where.outcome)
    .map((r) => (where.flip ? flipRow(r) : { band: r.band, matches: r.matches, said: r.said, happened: r.happened }))
    .map((b) => {
      const gap = Math.round((b.happened - b.said) * 10) / 10
      const tooEarly = b.matches < RECORD_MIN_MATCHES
      return { ...b, gap, tooEarly, within: !tooEarly && Math.abs(gap) <= windowOf(b.said) + 1e-9 }
    })
  return lines.sort((a, b) => a.said - b.said)
}

export interface RecordSummary {
  /** Bands with enough matches to judge by. */
  judged: number
  /** Of those, how many happened on the mark. */
  within: number
}

export function summaryOf(lines: readonly RecordLine[]): RecordSummary {
  const judged = lines.filter((l) => !l.tooEarly)
  return { judged: judged.length, within: judged.filter((l) => l.within).length }
}

const NICE = [1, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100]

/** The chart's top, in percent: just past every said value and every judged happened value, on a round number. */
export function axisMaxOf(lines: readonly RecordLine[]): number {
  const top = Math.max(0, ...lines.map((l) => l.said), ...lines.filter((l) => !l.tooEarly).map((l) => l.happened))
  return NICE.find((v) => v >= top * 1.06) ?? 100
}

/** Tick spacing for an axis top. */
export const AXIS_STEP: Record<number, number> = { 1: 0.25, 2.5: 0.5, 5: 1, 10: 2.5, 15: 5, 20: 5, 25: 5, 30: 10, 40: 10, 50: 10, 60: 20, 80: 20, 100: 25 }

/** Our chance on a bet for one match (0 to 1), read straight from its chances; null for goal lines the record lacks. */
export function chanceOf(kind: BetKind, match: Match): number | null {
  const o = match.ours
  switch (kind.group) {
    case 'result':
      return o.ft[kind.side]
    case 'firstHalf':
      return o.ht[kind.side]
    case 'secondHalf':
      return o['2h'][kind.side]
    case 'htft':
      return o.htft[kind.htft]
    case 'goals':
      return kind.over ? o.over[kind.line] : 1 - o.over[kind.line]
    case 'range':
      return o.range[kind.range]
    case 'score':
      return o.score_grid_home_rows_away_cols_0to4[kind.home]?.[kind.away] ?? null
    default:
      return null
  }
}

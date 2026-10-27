import { RECORD_MIN_MATCHES, flipRow, recordKeyOf, type BetKind, type RecordBand, type Side } from './bets'
import { GRID_SIZE, HT_FT, type RecordRow } from './football'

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
  }
}

export interface RecordLine extends RecordBand {
  /** Happened minus said, in points. */
  gap: number
  /** Fewer than RECORD_MIN_MATCHES: too early to judge by. */
  tooEarly: boolean
}

/** The record's bands for one bet, lowest said first, turned to this bet's side. */
export function linesOf(rows: readonly RecordRow[], kind: BetKind): RecordLine[] {
  const where = recordKeyOf(kind)
  if (!where) return []
  const lines = rows
    .filter((r) => r.bet === where.bet && r.outcome === where.outcome)
    .map((r) => (where.flip ? flipRow(r) : { band: r.band, matches: r.matches, said: r.said, happened: r.happened }))
    .map((b) => ({ ...b, gap: Math.round((b.happened - b.said) * 10) / 10, tooEarly: b.matches < RECORD_MIN_MATCHES }))
  return lines.sort((a, b) => a.said - b.said)
}

/** Points either way that count as on the mark. */
export const ON_THE_MARK = 3

export interface RecordSummary {
  /** Bands with enough matches to judge by. */
  judged: number
  /** Of those, how many happened within ON_THE_MARK points of what we said. */
  within: number
  /** The judged band furthest off, either way. */
  furthest: RecordLine | null
}

export function summaryOf(lines: readonly RecordLine[]): RecordSummary {
  const judged = lines.filter((l) => !l.tooEarly)
  const within = judged.filter((l) => Math.abs(l.happened - l.said) <= ON_THE_MARK).length
  const furthest = judged.reduce<RecordLine | null>(
    (worst, l) => (!worst || Math.abs(l.happened - l.said) > Math.abs(worst.happened - worst.said) ? l : worst),
    null,
  )
  return { judged: judged.length, within, furthest }
}

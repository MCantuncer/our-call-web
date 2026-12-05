/* Lately: the form context under the match card (each side's last 5, their meetings). Never an input to our chances. */
import type { Club, FormResult, Match } from './football'

export type Res = 'W' | 'D' | 'L'
export const WORD: Record<Res, string> = { W: 'Won', D: 'Drew', L: 'Lost' }
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const resOf = (f: number, a: number): Res => (f > a ? 'W' : f === a ? 'D' : 'L')
const codeOf = (short: string, code?: string) => code ?? short.normalize('NFKD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()

/** "2 Dec", or "2 Dec 2025" when the year isn't this one; `long` spells the month out. */
export function dayOf(date: string, thisYear: string, { long = false, year = false } = {}) {
  const [y, m, d] = date.split('-')
  const month = (long ? MONTHS_LONG : MONTHS)[+m - 1]
  return `${+d} ${month}${year || y !== thisYear ? ` ${y}` : ''}`
}

/** One cell of a run: a side's league match, from its own view. */
export interface RunCell {
  date: string
  opponent: string
  code: string
  venue: 'H' | 'A'
  for: number
  against: number
  res: Res
  /** Half-time, from the same side's view; null where the source has none. */
  htFor: number | null
  htAgainst: number | null
}

export const runOf = (r: FormResult): RunCell => ({
  date: r.date,
  opponent: r.opponentShort,
  code: codeOf(r.opponentShort, r.opponentCode),
  venue: r.venue,
  for: r.for,
  against: r.against,
  res: resOf(r.for, r.against),
  htFor: r.htFor ?? null,
  htAgainst: r.htAgainst ?? null,
})

/** One meeting, told from nobody's side: who hosted it, who won it (null when drawn), and the score winner first. */
export interface MeetCell {
  date: string
  host: Club
  winner: Club | null
  hi: number
  lo: number
  homeGoals: number
  awayGoals: number
  homeHt: number | null
  awayHt: number | null
}

export function meetingsOf(match: Match): MeetCell[] {
  const clubOf = (short: string) => (short === match.away.short ? match.away : match.home)
  return (match.form?.meetings ?? []).map((m) => {
    const host = clubOf(m.home)
    const guest = host === match.home ? match.away : match.home
    const winner = m.homeGoals > m.awayGoals ? host : m.homeGoals < m.awayGoals ? guest : null
    return {
      date: m.date,
      host,
      winner,
      hi: Math.max(m.homeGoals, m.awayGoals),
      lo: Math.min(m.homeGoals, m.awayGoals),
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      homeHt: m.homeHtGoals ?? null,
      awayHt: m.awayHtGoals ?? null,
    }
  })
}

/** ", 0–1 at half time" for a sentence, or nothing when the half isn't known. */
export const halfWords = (a: number | null, b: number | null) => (a === null || b === null ? '' : `, ${a}–${b} at half time`)

import type { Club, LeagueTable, Stake, TableRow } from './football'

/* The Table section's model, from the API's fields only.
   Each zone line sits at the split: halfway between the points of the last club inside and the first club outside,
   so it lands at the same spot on both clubs' roads. */

export type LineKey = 'title' | 'europe' | 'drop'
export interface Line {
  key: LineKey
  name: string
  /** the last place inside the zone (for the drop: the last safe place) */
  k: number
  stake: Stake
  /** points at the split */
  at: number
}
export interface ClubLine extends Line {
  inside: boolean
  /** the first club out (to stay ahead of) or the last club in (to catch) */
  rival: TableRow
  gap: number
  live: boolean
  fight: boolean
  /** the nearest live line each way gets a number */
  measured: boolean
}
export type State = 'open' | 'settled' | 'champions' | 'relegated'
export interface Story {
  row: TableRow
  lines: ClubLine[]
  state: State
}

/** A fight: still open, within 3 points of the line, 8 or fewer games left (the API's stakes test uses the same). */
export const FIGHT_GAP = 3
export const FIGHT_LEFT = 8

export function linesOf(t: LeagueTable): Line[] {
  const n = t.rows.length
  const z = t.zones
  const out: Omit<Line, 'at'>[] = []
  if (z.title) out.push({ key: 'title', name: 'Title', k: z.title, stake: 'title' })
  if (z.europe) out.push({ key: 'europe', name: 'Europe', k: z.europe, stake: 'europe' })
  if (z.drop) out.push({ key: 'drop', name: 'Drop', k: n - z.drop, stake: 'safety' })
  return out
    .filter((l) => l.k >= 1 && l.k < n)
    .map((l) => ({ ...l, at: (t.rows[l.k - 1].points + t.rows[l.k].points) / 2 }))
}

export function storyOf(t: LeagueTable, row: TableRow, lines = linesOf(t)): Story {
  const n = t.rows.length
  const cl: ClubLine[] = lines.map((l) => {
    const inside = row.pos <= l.k
    const rival = inside ? t.rows[l.k] : t.rows[l.k - 1]
    const gap = inside ? row.points - rival.points : rival.points - row.points
    const live = row.open.includes(l.stake)
    return { ...l, inside, rival, gap, live, fight: live && gap <= FIGHT_GAP && row.left <= FIGHT_LEFT, measured: false }
  })
  const up = cl.filter((l) => l.live && !l.inside).sort((a, b) => a.at - b.at)[0]
  const down = cl.filter((l) => l.live && l.inside).sort((a, b) => b.at - a.at)[0]
  for (const l of cl) l.measured = l === up || l === down
  const z = t.zones
  let state: State = 'open'
  if (z.title && row.pos <= z.title && !row.open.includes('title')) state = 'champions'
  else if (z.drop && row.pos > n - z.drop && !row.open.includes('safety')) state = 'relegated'
  else if (lines.length && !row.open.length) state = 'settled'
  return { row, lines: cl, state }
}

const MINUS = '−'
/** "+9" clear of a line, "−3" short of it. */
export const signed = (l: ClubLine) => (l.gap === 0 ? '0' : `${l.inside ? '+' : MINUS}${l.gap}`)

export const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] || 'th'
  return { n, s }
}
const ord = (n: number) => `${n}${ordinal(n).s}`
const pts = (n: number) => `${n} point${n === 1 ? '' : 's'}`

/** The screen reader's sentence for one club. */
export function sentence(s: Story): string {
  const r = s.row
  const out = [`${r.club.short}, ${ord(r.pos)} on ${pts(r.points)}, ${r.left} game${r.left === 1 ? '' : 's'} left.`]
  if (s.state === 'champions') out.push('Champions.')
  if (s.state === 'relegated') out.push('Relegated.')
  if (s.state === 'settled') out.push('Nothing left to play for.')
  for (const l of s.lines.filter((x) => x.live)) {
    const rv = `${ord(l.rival.pos)}-placed ${l.rival.club.short}`
    if (l.key === 'title')
      out.push(l.inside ? `Top, ${pts(l.gap)} clear of ${rv}.` : `${pts(l.gap)} behind leaders ${l.rival.club.short} in the title race.`)
    if (l.key === 'europe')
      out.push(l.inside ? `${pts(l.gap)} clear of ${rv}, the first place outside Europe.` : `${pts(l.gap)} behind ${rv}, the last European place.`)
    if (l.key === 'drop')
      out.push(l.inside ? `${pts(l.gap)} clear of the drop zone, above ${rv}.` : `${pts(l.gap)} from safety, behind ${rv}.`)
  }
  if (s.state === 'open')
    for (const l of s.lines.filter((x) => !x.live))
      out.push(`${l.key === 'title' ? 'The title' : l.key === 'europe' ? 'Europe' : 'The drop'} out of reach.`)
  return out.join(' ')
}

/** Two letters for a club with no crest file yet: never an invented mark. */
export const initialsOf = (c: Club) => {
  const w = c.short.split(' ').filter(Boolean)
  return (w.length > 1 ? w[0][0] + w[1][0] : (c.code || c.short).slice(0, 2)).toUpperCase()
}

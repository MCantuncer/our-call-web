import type { Match } from './football'

/** Turkey keeps UTC+3 all year (no summer time since 2016), so an Istanbul kickoff maps to one instant. */
const ISTANBUL_OFFSET_MIN = 180

/** The kickoff as an instant (ms since epoch). */
export function kickoffOf(match: Pick<Match, 'date' | 'kickoff_istanbul'>): number {
  const [y, mo, d] = match.date.split('-').map(Number)
  const [h, mi] = match.kickoff_istanbul.split(':').map(Number)
  return Date.UTC(y, mo - 1, d, h, mi) - ISTANBUL_OFFSET_MIN * 60_000
}

/** "18:00" in the viewer's own time zone, 24-hour. */
export function clockOf(instant: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(instant)
}

/** The viewer's calendar date of an instant, "2026-11-28". */
export function dateOf(instant: number, timeZone?: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(instant)
}

export interface Day {
  /** The viewer's date, "2026-11-28". */
  date: string
  /** "Sat" */
  weekday: string
  /** 28 */
  day: number
  matches: Match[]
}

/** The match days in the viewer's time zone, in order, each with its matches by kickoff. */
export function daysOf(matches: readonly Match[], timeZone?: string): Day[] {
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone })
  const byDate = new Map<string, Day>()
  const sorted = [...matches].sort((a, b) => kickoffOf(a) - kickoffOf(b) || a.id.localeCompare(b.id))
  for (const m of sorted) {
    const ko = kickoffOf(m)
    const date = dateOf(ko, timeZone)
    let day = byDate.get(date)
    if (!day) {
      day = { date, weekday: weekday.format(ko), day: Number(date.slice(8)), matches: [] }
      byDate.set(date, day)
    }
    day.matches.push(m)
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** How long a match runs after its kickoff, at most: 90 minutes, half time, stoppage time and a margin. */
export const MATCH_SPAN_MS = 135 * 60_000

/** A day is over once its last match has had time to end, not at midnight: a late kickoff keeps it on. */
export function dayIsOver(day: Day, now: number): boolean {
  return day.matches.every((m) => now >= kickoffOf(m) + MATCH_SPAN_MS)
}

/** The Matchday's days: today onward, each staying until its last match ends. The played ones are the Results'. */
export function daysAhead(days: readonly Day[], now: number): Day[] {
  return days.filter((d) => !dayIsOver(d, now))
}

/** A date that is behind Now (its day over, or before today with nothing on it): its place is the Results. */
export function isPlayedDate(date: string, days: readonly Day[], now: number, timeZone?: string): boolean {
  const day = days.find((d) => d.date === date)
  return day ? dayIsOver(day, now) : date < dateOf(now, timeZone)
}

/** The Results open on the last day with a settled call; a day with nothing settled yet (today, early) waits. */
export function resultsOpeningDay(days: readonly Day[], settledCall: (m: Match) => boolean): Day | undefined {
  return [...days].reverse().find((d) => d.matches.some(settledCall)) ?? days.at(-1)
}

/** The day to open on: today if it has matches, else the next match day, else the last one. */
export function openingDay(days: readonly Day[], now: number, timeZone?: string): Day | undefined {
  const today = dateOf(now, timeZone)
  return days.find((d) => d.date >= today) ?? days.at(-1)
}

export interface KickoffGroup {
  kickoff: number
  matches: Match[]
}

/** Matches that kick off at the same minute share one channel on the timeline. */
export function kickoffGroups(matches: readonly Match[]): KickoffGroup[] {
  const groups: KickoffGroup[] = []
  for (const m of [...matches].sort((a, b) => kickoffOf(a) - kickoffOf(b))) {
    const ko = kickoffOf(m)
    const last = groups.at(-1)
    if (last && last.kickoff === ko) last.matches.push(m)
    else groups.push({ kickoff: ko, matches: [m] })
  }
  return groups
}

/**
 * Where Now lies across the day: before the group at this index (the first that has not kicked off), the
 * number of groups when every group has kicked off, or null when now is not on this day.
 */
export function nowSlot(groups: readonly KickoffGroup[], day: Day, now: number, timeZone?: string): number | null {
  if (dateOf(now, timeZone) !== day.date) return null
  const next = groups.findIndex((g) => g.kickoff > now)
  return next === -1 ? groups.length : next
}

/** The European cups lead on their nights, then Turkey's leagues for viewers in Turkey; the rest keep a fixed order, the big five first. */
export const LEAGUE_ORDER = [
  'Champions League',
  'Conference League',
  'Süper Lig',
  'Premier League',
  'La Liga',
  'Serie A',
  'Bundesliga',
  'Ligue 1',
  'Primeira Liga',
  'Eredivisie',
  'Belgian Pro League',
  'Scottish Premiership',
  'Greek Super League',
  'Russian Premier League',
  'Saudi Pro League',
  'Liga MX',
  'Ukrainian Premier League',
  'Danish Superliga',
  'Eliteserien',
  'Croatian HNL',
  'Serbian SuperLiga',
  'Hungarian NB I',
  'Bulgarian First League',
  'TFF 1. Lig',
  'Championship',
  'League One',
  'National League',
  'Eerste Divisie',
  'Austrian 2. Liga',
  'Polish I Liga',
  'Norwegian 1st Division',
]

export function leaguesOf(matches: readonly Match[]): { league: string; country?: string; count: number }[] {
  const counts = new Map<string, number>()
  const countries = new Map<string, string>()
  for (const m of matches) {
    counts.set(m.league, (counts.get(m.league) ?? 0) + 1)
    if (m.country) countries.set(m.league, m.country)
  }
  const rank = (l: string) => {
    const i = LEAGUE_ORDER.indexOf(l)
    return i === -1 ? LEAGUE_ORDER.length : i
  }
  return [...counts.entries()]
    .map(([league, count]) => ({ league, country: countries.get(league), count }))
    .sort((a, b) => rank(a.league) - rank(b.league) || a.league.localeCompare(b.league))
}

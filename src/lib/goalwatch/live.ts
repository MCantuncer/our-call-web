/**
 * Goal watch in the browser: reads /api/live (the server's one look a minute, through Vercel's 30 s cache) while a
 * match on the board is live, and says what a row or a card shows. All the deciding happens on the server
 * (api/live.ts): the page only shows the alerts it was given, frozen as they fired.
 */
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Match } from '../football'
import { kickoffOf } from '../matchday'
import type { Target } from './model'
import type { Alert, MatchWatch } from './watch'

export type { Alert, MatchWatch } from './watch'

export interface LiveDay {
  updated: string
  matches: Record<string, MatchWatch>
}

/** How often the page asks while something is live. */
const EVERY = 30_000
/** No word from the feed for this long: the row says how long ago it last moved. */
const STALL = 3 * 60_000

/** A match worth asking about: from 5 minutes before kickoff to 2 hours 45 after. */
export function liveWindow(matches: readonly Pick<Match, 'date' | 'kickoff_istanbul'>[], now: number): boolean {
  return matches.some((m) => {
    const ko = kickoffOf(m)
    return now >= ko - 5 * 60_000 && now <= ko + 165 * 60_000
  })
}

const LiveContext = createContext<LiveDay | null>(null)

/** Keeps the day's goal watch fresh while there is something live (and stops asking when the tab is hidden). */
export function LiveProvider({
  matches,
  now,
  children,
}: {
  matches: readonly Pick<Match, 'date' | 'kickoff_istanbul'>[]
  now: number
  children: ReactNode
}) {
  const [day, setDay] = useState<LiveDay | null>(null)
  const active = liveWindow(matches, now) || Boolean(day && Object.values(day.matches).some(openAlert))
  useEffect(() => {
    if (!active) return
    let stop = false
    let timer = 0
    const look = async () => {
      if (!document.hidden) {
        try {
          const res = await fetch('/api/live')
          if (res.ok) {
            const next = (await res.json()) as LiveDay
            if (!stop && next && typeof next.matches === 'object') setDay(next)
          }
        } catch {
          // A missed look: the next one catches up.
        }
      }
      if (!stop) timer = window.setTimeout(look, EVERY)
    }
    void look()
    const wake = () => {
      if (!document.hidden) {
        window.clearTimeout(timer)
        void look()
      }
    }
    document.addEventListener('visibilitychange', wake)
    return () => {
      stop = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [active])
  return createElement(LiveContext.Provider, { value: day }, children)
}

export function useLiveDay(): LiveDay | null {
  return useContext(LiveContext)
}

export function useMatchWatch(id: string): MatchWatch | undefined {
  return useContext(LiveContext)?.matches[id]
}

export const openAlert = (w: MatchWatch) => w.alerts.some((a) => a.outcome === 'open')

/** In play: first half, the break or second half, and heard from in the last quarter of an hour. */
export function inPlay(w: MatchWatch, now: number): boolean {
  return w.phase !== 'FT' && now - Date.parse(w.seen) < 15 * 60_000
}

/** Minutes since the feed last moved, when that is long enough to say so. */
export function stalledFor(w: MatchWatch, now: number): number | null {
  const age = now - Date.parse(w.seen)
  return inPlay(w, now) && age >= STALL ? Math.round(age / 60_000) : null
}

/** "49′", "HT", "45+2′" never (the feed holds the first half at 45), "90+3′". */
export function liveClockOf(w: MatchWatch): string {
  if (w.phase === 'HT') return 'HT'
  if (w.phase === 'FT') return 'FT'
  return w.minute > 90 ? `90+${w.minute - 90}′` : `${w.minute}′`
}

export function minuteWords(minute: number, half: 1 | 2): string {
  if (half === 2 && minute > 90) return `90+${minute - 90}′`
  return `${minute}′`
}

/** The chance that counts now: before half time in the first half (to 44′), else before full time. */
export function chanceNow(w: MatchWatch): { target: Target; said: number; usual: number } | null {
  const last = w.points[w.points.length - 1]
  if (!last || last.minute !== w.minute) return null
  const pick = last.ht && w.phase === '1H' ? ('ht' as const) : last.ft ? ('ft' as const) : null
  if (!pick) return null
  const [said, usual] = last[pick]!
  return { target: pick, said, usual }
}

export const pct = (x: number) => Math.round(x * 100)

const targetWords = (t: Target) => (t === 'ht' ? 'by half time' : 'by full time')

/** What a screen reader hears for a match's goal watch. */
export function watchWords(w: MatchWatch, now: number, names?: readonly [string, string]): string {
  const parts: string[] = []
  if (inPlay(w, now))
    parts.push(`live, ${w.phase === 'HT' ? 'half time' : `${w.minute} minutes`}, ${w.score[0]}-${w.score[1]}`)
  const c = inPlay(w, now) ? chanceNow(w) : null
  if (c) parts.push(`a goal ${targetWords(c.target)} ${pct(c.said)}%, usually ${pct(c.usual)}%`)
  for (const a of w.alerts) parts.push(alertWords(a, names))
  return `Goal watch: ${parts.join('; ')}`
}

export function alertWords(a: Alert, names?: readonly [string, string]): string {
  const at = `at ${a.minute} minutes, ${a.score[0]}-${a.score[1]}: ${pct(a.said)}%, usually ${pct(a.usual)}%`
  if (a.target === 'win') {
    const team = names?.[a.side === 'away' ? 1 : 0] ?? (a.side === 'away' ? 'the away side' : 'the home side')
    const out =
      a.outcome === 'open' ? 'waiting for full time' : a.outcome === 'landed' ? `${team} won` : `${team} did not win`
    return `${team} to win from here, ${at}, ${out}`
  }
  const out =
    a.outcome === 'open'
      ? a.target === 'n10'
        ? `waiting until ${a.minute + 10} minutes`
        : 'waiting for a goal'
      : a.outcome === 'missed'
        ? 'no goal'
        : a.goalMinute !== undefined && a.goalMinute >= 0
          ? `goal at ${a.goalMinute} minutes`
          : 'a goal came'
  const what = a.target === 'n10' ? 'in the next 10 minutes' : targetWords(a.target)
  return `goal alert ${what} ${at}, ${out}`
}

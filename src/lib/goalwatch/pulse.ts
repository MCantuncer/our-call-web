/**
 * The match card's picture of the goal watch: what the chart draws, read from the watch the API keeps.
 * First half: the chance of a goal before half time; second half: before full time. Each point is drawn as its gap over
 * the usual chance for that minute and score (in points), so the usual line lies flat and our chance moves around it.
 */
import { inPlay, stalledFor } from './live'
import type { Target } from './model'
import type { Alert, MatchWatch } from './watch'

export type PulsePhase = 'live' | 'ht' | 'stalled' | 'final' | 'lost'

export interface PulsePoint {
  minute: number
  /** Our chance minus the usual one, in points. */
  gap: number
}

export interface PulseGoal {
  minute: number
  half: 1 | 2
  /** The score after it, "2–1". */
  score: string
}

export interface PulseAlert {
  alert: Alert
  half: 1 | 2
  gap: number
  /** Landed: the goal's minute; missed: the whistle's. */
  endMinute?: number
}

export interface Pulse {
  id: string
  phase: PulsePhase
  minute: number
  first: PulsePoint[]
  second: PulsePoint[]
  goals: PulseGoal[]
  alerts: PulseAlert[]
  /** The chances the card names now: both while the first half runs, then full time only. */
  chances: { target: Target; said: number; usual: number }[]
  /** Minutes since the feed last moved, when long enough to say so. */
  age: number | null
}

const gapOf = (said: number, usual: number) => Math.round((said - usual) * 1000) / 10

export function pulseOf(w: MatchWatch, now: number): Pulse {
  const age = stalledFor(w, now)
  const phase: PulsePhase =
    w.phase === 'FT' ? 'final' : !inPlay(w, now) ? 'lost' : w.phase === 'HT' ? 'ht' : age ? 'stalled' : 'live'
  const first = w.points.filter((p) => p.half === 1 && p.ht).map((p) => ({ minute: p.minute, gap: gapOf(p.ht![0], p.ht![1]) }))
  const second = w.points.filter((p) => p.half === 2 && p.ft).map((p) => ({ minute: p.minute, gap: gapOf(p.ft![0], p.ft![1]) }))

  // Goals before our first look count in the score but have no minute to stand at.
  let h = 0
  let a = 0
  const goals: PulseGoal[] = []
  for (const g of w.goals) {
    if (g.side === 'home') h++
    else a++
    if (g.minute >= 0) goals.push({ minute: g.minute, half: g.half, score: `${h}–${a}` })
  }

  const alerts = w.alerts.map((alert): PulseAlert => {
    const half = alert.target === 'ht' || alert.minute <= 45 ? 1 : 2
    const endMinute =
      alert.outcome === 'landed' && alert.goalMinute !== undefined && alert.goalMinute >= 0
        ? alert.goalMinute
        : alert.outcome === 'missed'
          ? half === 1
            ? 45
            : Math.max(90, w.minute)
          : undefined
    return { alert, half, gap: gapOf(alert.said, alert.usual), endMinute }
  })

  const last = w.points[w.points.length - 1]
  const chances: Pulse['chances'] = []
  if (last && phase !== 'final' && phase !== 'lost') {
    if (last.ht && w.phase === '1H') chances.push({ target: 'ht', said: last.ht[0], usual: last.ht[1] })
    if (last.ft) chances.push({ target: 'ft', said: last.ft[0], usual: last.ft[1] })
  }
  return { id: w.id, phase, minute: w.minute, first, second, goals, alerts, chances, age }
}

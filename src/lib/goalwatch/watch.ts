/**
 * The day's goal watch: what every live match showed, minute by minute, and the alerts it raised. One look at the live
 * feed moves it on (`step`); it is kept in one file per day, so every visitor sees the same alerts, frozen as they
 * fired, and the record counts exactly what was shown.
 *
 * Alerts follow the blind-tested grid: a rule is read at the grid's minutes only (10, 15, 20, ... as in the backtest),
 * the first firing per match and half stands, and nothing about it changes afterwards except its outcome:
 *   landed  a goal came before the whistle it was about (its minute kept)
 *   missed  the whistle came first. Full time is settled only from the final result, never from the last live score:
 *           the feed can stop before stoppage time (Marseille 1-0 at 90+4', 6 Dec 2026).
 * Who wins from here is settled by the final result only; a goal in the next 10 minutes by the live minutes.
 */
import {
  LEAGUE,
  RULES,
  chanceAt,
  next10At,
  ruleMet,
  stateOf,
  winAt,
  type AlertKind,
  type GoalModel,
  type Rule,
} from './model.js'
import { placeIn, type Feed, type LiveSnap, type Phase } from './feed.js'

export interface WatchLine {
  /** Our match id (the matchday file's). */
  id: string
  eventId: number
  league: string
  kickoffUtc: string
  home: string[]
  away: string[]
  /** Pre-match goals expected, home and away. */
  goals: [number, number]
  /** Final score once the result is in. */
  final: [number, number] | null
}

export interface Alert {
  target: AlertKind
  rule: Rule
  /** Who wins: the side we said would win from here. */
  side?: 'home' | 'away'
  /** When it fired (ISO). */
  at: string
  minute: number
  score: [number, number]
  said: number
  usual: number
  outcome: 'open' | 'landed' | 'missed'
  /** The minute the goal came, for a landed alert (as the feed first showed it). */
  goalMinute?: number
  goalHalf?: 1 | 2
}

export interface Goal {
  /** As the feed first showed it; -1 when it came before our first look. */
  minute: number
  half: 1 | 2
  side: 'home' | 'away'
}

/** One reading of the chances, kept once per minute. */
export interface Point {
  minute: number
  half: 1 | 2
  score: [number, number]
  ht?: [number, number]
  ft?: [number, number]
  /** Who wins from here: ours home, draw, away, then usual home, draw, away. */
  win?: [number, number, number, number, number, number]
  /** A goal in the next 10 minutes: ours, usual. */
  n10?: [number, number]
}

export interface MatchWatch {
  id: string
  league: string
  phase: Phase
  minute: number
  score: [number, number]
  reds: number
  /** Last time the feed showed this match (ISO). */
  seen: string
  goals: Goal[]
  points: Point[]
  alerts: Alert[]
  /** Grid checks already made, "ht|25". */
  checked: string[]
}

export interface DayWatch {
  day: string
  updated: string
  matches: Record<string, MatchWatch>
}

const round3 = (x: number) => Math.round(x * 1000) / 1000

/** Matches worth a look at `now`: from 5 minutes before kickoff to 2 hours 45 after. */
export function inWindow(line: WatchLine, now: number): boolean {
  const ko = Date.parse(line.kickoffUtc)
  return now >= ko - 5 * 60_000 && now <= ko + 165 * 60_000
}

const ruleOk = (
  r: { from: number; to: number; ours: number; gap: number },
  minute: number,
  ours: number,
  usual: number,
) => minute >= r.from && minute <= r.to && ours >= r.ours && ours - usual >= r.gap

function gridDue(m: GoalModel, w: MatchWatch, target: AlertKind, minute: number): number | null {
  const grid =
    target === 'ht' ? m.HT_T : target === 'n10' ? m.N10_T.filter((g) => (minute <= 45 ? g <= 45 : g > 45)) : m.FT_T
  // The latest grid minute reached and not yet read (a missed look reads it late, with the score as it stands).
  const due = grid.filter((g) => g <= minute && !w.checked.includes(`${target}|${g}`))
  return due.length ? due[due.length - 1] : null
}

function settle(w: MatchWatch, line: WatchLine, snap: LiveSnap | null) {
  const total = w.score[0] + w.score[1]
  for (const a of w.alerts) {
    if (a.outcome !== 'open') continue
    const base = a.score[0] + a.score[1]
    if (a.target === 'win') {
      // Only the final score settles it.
      if (line.final) {
        const d = line.final[0] - line.final[1]
        a.outcome = (a.side === 'home' ? d > 0 : d < 0) ? 'landed' : 'missed'
      }
      continue
    }
    if (a.target === 'n10') {
      const end = a.minute + 10
      const goal = w.goals
        .slice(base)
        .find((g) => g.minute > a.minute && g.minute <= end && a.minute > 45 === (g.half === 2))
      if (goal)
        Object.assign(a, {
          outcome: 'landed',
          goalMinute: goal.minute,
          goalHalf: goal.half,
        })
      else if ((w.minute >= end && (a.minute > 45 || w.phase === '1H')) || (a.minute <= 45 && w.phase !== '1H'))
        a.outcome = 'missed'
      else if (line.final && line.final[0] + line.final[1] === base) a.outcome = 'missed'
      continue
    }
    const firstAfter = w.goals.filter((g) => (a.target === 'ht' ? g.half === 1 : true)).slice(base)[0]
    if (a.target === 'ht') {
      if (firstAfter)
        Object.assign(a, {
          outcome: 'landed',
          goalMinute: firstAfter.minute,
          goalHalf: 1,
        })
      else if (snap && snap.phase !== '1H') {
        const ht = snap.htHome !== null && snap.htAway !== null ? snap.htHome + snap.htAway : null
        if (ht !== null) a.outcome = ht > base ? 'landed' : 'missed'
      } else if (line.final && !snap) a.outcome = 'missed'
    } else if (total > base && firstAfter) {
      Object.assign(a, {
        outcome: 'landed',
        goalMinute: firstAfter.minute,
        goalHalf: firstAfter.half,
      })
    } else if (line.final) {
      // A goal after the feed stopped (stoppage time) still lands it; its minute is unknown.
      a.outcome = line.final[0] + line.final[1] > base ? 'landed' : 'missed'
    }
  }
}

/** One look: the feed as it is now moves every match of the day on. Returns whether anything a visitor sees changed. */
export function step(model: GoalModel, day: DayWatch, lines: WatchLine[], feed: Feed | null, now: number): boolean {
  let changed = false
  const iso = new Date(now).toISOString()
  for (const line of lines) {
    // A league without a passed watch (the European cups) still gets its live score and clock, never chances or alerts.
    const league: string | undefined = LEAGUE[line.league]
    let w = day.matches[line.id]
    const snap =
      feed && inWindow(line, now)
        ? placeIn(feed, {
            eventId: line.eventId,
            kickoffMs: Date.parse(line.kickoffUtc),
            home: line.home,
            away: line.away,
          })
        : null
    if (!snap) {
      if (w) {
        const before = JSON.stringify(w.alerts)
        settle(w, line, null)
        if (line.final && w.phase !== 'FT') {
          w.phase = 'FT'
          w.score = line.final
          changed = true
        }
        if (JSON.stringify(w.alerts) !== before) changed = true
      }
      continue
    }
    const fresh = !w
    if (!w) {
      // Goals before our first look are taken in below with their minute unknown (-1).
      w = day.matches[line.id] = {
        id: line.id,
        league: line.league,
        phase: snap.phase,
        minute: snap.minute,
        score: [0, 0],
        reds: snap.reds,
        seen: iso,
        goals: [],
        points: [],
        alerts: [],
        checked: [],
      }
      changed = true
    }
    const half: 1 | 2 = snap.phase === '1H' ? 1 : 2
    // Goals: the score went up since the last look. A goal first seen after the break that the half-time score
    // already holds belongs to the first half (its stoppage time).
    for (const side of ['home', 'away'] as const) {
      const was = side === 'home' ? w.score[0] : w.score[1]
      const is = side === 'home' ? snap.home : snap.away
      const atHt = side === 'home' ? snap.htHome : snap.htAway
      for (let g = was; g < is; g++) {
        const sideFirst = w.goals.filter((x) => x.side === side && x.half === 1).length
        const first = snap.phase === '1H' || snap.phase === 'HT' || (atHt !== null && sideFirst < atHt)
        w.goals.push({
          minute: fresh ? -1 : first && snap.phase !== '1H' ? 45 : snap.minute,
          half: first ? 1 : 2,
          side,
        })
      }
    }
    if (snap.home + snap.away < w.score[0] + w.score[1]) w.goals = w.goals.slice(0, snap.home + snap.away) // goal ruled out
    const moved =
      w.phase !== snap.phase ||
      w.minute !== snap.minute ||
      w.score[0] !== snap.home ||
      w.score[1] !== snap.away ||
      w.reds !== snap.reds
    Object.assign(w, {
      phase: snap.phase,
      minute: snap.minute,
      score: [snap.home, snap.away],
      reds: snap.reds,
      seen: iso,
    })
    if (moved) changed = true

    // Chances and alerts, in play only, and only where the watch passed for the league.
    if (league && (snap.phase === '1H' || snap.phase === '2H') && snap.minute >= 10) {
      const state = stateOf(snap.home, snap.away, snap.reds)
      const [lam, mu] = line.goals
      const point: Point = {
        minute: snap.minute,
        half,
        score: [snap.home, snap.away],
      }
      for (const target of ['ht', 'ft'] as const) {
        if (target === 'ht' && (snap.phase !== '1H' || snap.minute > 44)) continue
        if (target === 'ft' && snap.minute >= 90) continue
        const c = chanceAt(model, league, lam, mu, target, snap.minute, state)
        if (!c) continue
        point[target] = [round3(c.said), round3(c.usual)]
        const g = gridDue(model, w, target, snap.minute)
        if (g === null) continue
        w.checked.push(`${target}|${g}`)
        changed = true
        if (w.alerts.some((a) => a.target === target)) continue
        const rule = ruleMet(target, snap.minute, c.ours, c.usual)
        if (rule)
          w.alerts.push({
            target,
            rule,
            at: iso,
            minute: snap.minute,
            score: [snap.home, snap.away],
            said: round3(c.said),
            usual: round3(c.usual),
            outcome: 'open',
          })
      }
      // Who wins from here: the side not ahead (when level, the likelier one), second half.
      const win = snap.minute < 90 ? winAt(model, league, lam, mu, snap.minute, snap.home, snap.away) : null
      if (win) {
        point.win = [...win.ours, ...win.usual].map(round3) as Point['win']
        const g = gridDue(model, w, 'win', snap.minute)
        if (g !== null) {
          w.checked.push(`win|${g}`)
          changed = true
          const side =
            snap.home < snap.away
              ? 'home'
              : snap.home > snap.away
                ? 'away'
                : win.ours[0] >= win.ours[2]
                  ? 'home'
                  : 'away'
          const i = side === 'home' ? 0 : 2
          if (!w.alerts.some((a) => a.target === 'win') && ruleOk(RULES.win, snap.minute, win.ours[i], win.usual[i]))
            w.alerts.push({
              target: 'win',
              rule: 'win',
              side,
              at: iso,
              minute: snap.minute,
              score: [snap.home, snap.away],
              said: round3(win.ours[i]),
              usual: round3(win.usual[i]),
              outcome: 'open',
            })
        }
      }
      // A goal in the next 10 minutes.
      const n10 = next10At(model, league, lam, mu, snap.minute, state)
      if (n10) {
        point.n10 = [round3(n10.ours), round3(n10.usual)]
        const g = gridDue(model, w, 'n10', snap.minute)
        if (g !== null) {
          w.checked.push(`n10|${g}`)
          changed = true
          if (!w.alerts.some((a) => a.target === 'n10') && ruleOk(RULES.n10, snap.minute, n10.ours, n10.usual))
            w.alerts.push({
              target: 'n10',
              rule: 'n10',
              at: iso,
              minute: snap.minute,
              score: [snap.home, snap.away],
              said: round3(n10.ours),
              usual: round3(n10.usual),
              outcome: 'open',
            })
        }
      }
      const last = w.points[w.points.length - 1]
      if (!last || last.minute !== point.minute || last.half !== point.half) {
        w.points.push(point)
        changed = true
      } else w.points[w.points.length - 1] = point
    }
    const before = JSON.stringify(w.alerts)
    settle(w, line, snap)
    if (JSON.stringify(w.alerts) !== before) changed = true
  }
  if (changed) day.updated = iso
  return changed
}

/** Every minute either copy read, once each, in match order (two instances each miss the minutes the other read). */
function unionPoints<P extends { half: number; minute: number }>(a: P[], b: P[]): P[] {
  const byMinute = new Map<string, P>()
  for (const p of [...a, ...b]) byMinute.set(`${p.half}|${p.minute}`, p)
  return [...byMinute.values()].sort((p, q) => p.half - q.half || p.minute - q.minute)
}

/**
 * Two copies of a day, merged (two looks at once, or a stale read): every alert keeps its first firing and the most
 * settled outcome, goals are the longer run, points every minute either read, the live state is the most recent look.
 */
export function merge(a: DayWatch, b: DayWatch): DayWatch {
  const out: DayWatch = {
    day: a.day,
    updated: a.updated > b.updated ? a.updated : b.updated,
    matches: { ...a.matches },
  }
  for (const [id, y] of Object.entries(b.matches)) {
    const x = out.matches[id]
    if (!x) {
      out.matches[id] = y
      continue
    }
    const newer = y.seen > x.seen ? y : x
    const alerts: Alert[] = []
    for (const target of ['ht', 'ft', 'win', 'n10'] as const) {
      const both = [x.alerts.find((t) => t.target === target), y.alerts.find((t) => t.target === target)].filter(
        (t): t is Alert => Boolean(t),
      )
      if (!both.length) continue
      both.sort((p, q) => (p.at < q.at ? -1 : p.at > q.at ? 1 : 0))
      const first = { ...both[0] }
      const done = both.find((t) => t.outcome !== 'open')
      if (done)
        Object.assign(first, {
          outcome: done.outcome,
          goalMinute: done.goalMinute,
          goalHalf: done.goalHalf,
        })
      alerts.push(first)
    }
    out.matches[id] = {
      ...newer,
      goals: x.goals.length >= y.goals.length ? x.goals : y.goals,
      points: unionPoints(x.points, y.points),
      alerts,
      checked: [...new Set([...x.checked, ...y.checked])],
    }
  }
  return out
}

export function emptyDay(day: string, now: number): DayWatch {
  return { day, updated: new Date(now).toISOString(), matches: {} }
}

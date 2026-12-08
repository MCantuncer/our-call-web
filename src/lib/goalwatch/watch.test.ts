import { describe, expect, it } from 'vitest'
import model from '../../data/goal-watch-model.json'
import { alike, phaseOf, placeIn, type Feed } from './feed'
import { chanceAt, next10At, ruleMet, stateOf, usualChance, winAt, type GoalModel } from './model'
import { emptyDay, merge, step, type DayWatch, type WatchLine } from './watch'

const M = model as unknown as GoalModel

// Rennes v Brest, Sun 6 Dec 2026: the real line and the live pilot's looks (minute, score) that day.
const rennes: WatchLine = {
  id: 'rennes-brest',
  eventId: 3356818,
  league: 'Ligue 1',
  kickoffUtc: '2026-12-06T16:15:00+00:00',
  home: ['Stade Rennais', 'Rennes'],
  away: ['Stade Brestois', 'Brest'],
  goals: [2.2, 1.37],
  final: null,
}

/** A feed with one live match: iddaa status, minute, score, half-time score. */
function feedOf(id: number, s: number, min: number, h: number, a: number, ht?: [number, number], live = id): Feed {
  return {
    data: {
      events: [{ i: live, hn: 'Rennes', an: 'Brest', d: Date.parse(rennes.kickoffUtc) / 1000, sid: 1 }],
      sc: { [String(live)]: { s, min, ht: { c: h, ht: ht?.[0] ?? h, rc: 0 }, at: { c: a, ht: ht?.[1] ?? a, rc: 0 } } },
    },
  }
}

const at = (hhmm: string) => Date.parse(`2026-12-06T${hhmm}:00Z`)

function replay(looks: [string, Feed | null][], line = rennes): DayWatch {
  const day = emptyDay('live', at('16:00'))
  for (const [t, feed] of looks) step(M, day, [line], feed, at(t))
  return day
}

describe('goal watch model', () => {
  it('gives the pilot numbers (Rennes v Brest 16\', 0-0)', () => {
    const c = chanceAt(M, 'fra-1', 2.2, 1.37, 'ht', 16, stateOf(0, 0, 0))!
    expect(c.ours).toBeCloseTo(0.6798, 3)
    expect(c.usual).toBeCloseTo(0.5688, 3)
    expect(ruleMet('ht', 16, c.ours, c.usual)).toBe('ht')
  })

  it('says who wins from here (Rennes v Brest 60\', 1-1)', () => {
    const w = winAt(M, 'fra-1', 2.2, 1.37, 60, 1, 1)!
    expect(w.ours[0]).toBeCloseTo(0.4017, 3)
    expect(w.ours[1]).toBeCloseTo(0.3782, 3)
    expect(w.ours[2]).toBeCloseTo(0.2201, 3)
    expect(w.usual[0]).toBeCloseTo(0.3216, 3)
    expect(w.ours[0] + w.ours[1] + w.ours[2]).toBeCloseTo(1, 6)
  })

  it('gives a goal in the next 10 minutes, never across the break', () => {
    const n = next10At(M, 'fra-1', 2.2, 1.37, 55, 'level')!
    expect(n.ours).toBeCloseTo(0.3476, 3)
    expect(n.usual).toBeCloseTo(0.3118, 3)
    expect(next10At(M, 'fra-1', 2.2, 1.37, 40, 'level')).toBeNull()
    expect(next10At(M, 'fra-1', 2.2, 1.37, 85, 'level')).toBeNull()
  })

  it('reads the fixed rules', () => {
    expect(ruleMet('ht', 14, 0.9, 0.5)).toBeNull()
    expect(ruleMet('ft', 79, 0.52, 0.41)).toBe('late')
    expect(ruleMet('ft', 60, 0.7, 0.65)).toBeNull()
  })
})

describe('the live feed', () => {
  it('maps iddaa statuses by minute', () => {
    expect(phaseOf(2, 30)).toBe('1H')
    expect(phaseOf(4, 45)).toBe('HT')
    expect(phaseOf(3, 50)).toBe('2H')
    expect(phaseOf(63, 70)).toBe('2H')
    expect(phaseOf(5, 90)).toBe('FT')
  })

  it('places a match under a new live id by kickoff and names', () => {
    const snap = placeIn(feedOf(1, 2, 20, 0, 0, undefined, 999), { ...rennes, kickoffMs: Date.parse(rennes.kickoffUtc) })
    expect(snap?.liveId).toBe('999')
  })

  it('compares club names loosely', () => {
    expect(alike('Fenerbahçe', 'Fenerbahce SK')).toBe(1)
    expect(alike('Wolves', 'Wolverhampton')).toBeGreaterThanOrEqual(0.7)
    expect(alike('Lazio', 'Atalanta')).toBeLessThan(0.45)
  })
})

describe('a day of goal watch', () => {
  const looks: [string, Feed | null][] = [
    ['16:31', feedOf(3356818, 2, 16, 0, 0)],
    ['16:40', feedOf(3356818, 2, 25, 0, 1)],
    ['16:49', feedOf(3356818, 2, 34, 1, 1)],
    ['16:58', feedOf(3356818, 2, 43, 2, 1)],
    ['17:05', feedOf(3356818, 4, 45, 2, 1, [2, 1])],
    ['17:26', feedOf(3356818, 3, 49, 2, 1, [2, 1])],
    ['17:35', feedOf(3356818, 3, 58, 2, 1, [2, 1])],
    ['17:52', feedOf(3356818, 3, 76, 3, 1, [2, 1])],
  ]

  it('fires the half-time alert at 16\' and lands it with the goal at 25\'', () => {
    const w = replay(looks.slice(0, 2)).matches['rennes-brest']
    expect(w.alerts).toHaveLength(1)
    expect(w.alerts[0]).toMatchObject({ target: 'ht', rule: 'ht', minute: 16, score: [0, 0], outcome: 'landed', goalMinute: 25 })
    expect(w.alerts[0].said).toBeCloseTo(0.68, 2)
  })

  it('fires the full-time alert at 49\' and lands it at 76\'', () => {
    const w = replay(looks).matches['rennes-brest']
    const ft = w.alerts.find((a) => a.target === 'ft')!
    expect(ft).toMatchObject({ rule: 'ft', minute: 49, score: [2, 1], outcome: 'landed', goalMinute: 76 })
    expect(ft.said).toBeCloseTo(0.842, 2)
    expect(w.goals.map((g) => [g.minute, g.half, g.side])).toEqual([
      [25, 1, 'away'],
      [34, 1, 'home'],
      [43, 1, 'home'],
      [76, 2, 'home'],
    ])
  })

  it('keeps an open full-time alert open when the feed stops, until the final result', () => {
    const day = replay(looks.slice(0, 6))
    step(M, day, [rennes], { data: { events: [], sc: {} } }, at('18:20'))
    expect(day.matches['rennes-brest'].alerts.find((a) => a.target === 'ft')?.outcome).toBe('open')
    step(M, day, [{ ...rennes, final: [2, 1] }], null, at('19:30'))
    expect(day.matches['rennes-brest'].alerts.find((a) => a.target === 'ft')?.outcome).toBe('missed')
  })

  it('takes goals before its first look in with their minute unknown', () => {
    const w = replay([['16:49', feedOf(3356818, 2, 34, 1, 1)]]).matches['rennes-brest']
    expect(w.goals.map((g) => g.minute)).toEqual([-1, -1])
  })

  it('merges two copies: first firing, settled outcome, longest run', () => {
    const a = replay(looks.slice(0, 1))
    const b = replay(looks.slice(0, 2))
    const m = merge(a, b).matches['rennes-brest']
    expect(m.alerts[0]).toMatchObject({ minute: 16, outcome: 'landed' })
    expect(m.points.length).toBe(2)
  })

  it('keeps every minute either copy read when two looks ran apart', () => {
    const a = replay([looks[0], looks[2]])
    const b = replay([looks[0], looks[1], looks[3]])
    const m = merge(a, b).matches['rennes-brest']
    expect(m.points.map((p) => p.minute)).toEqual([16, 25, 34, 43])
  })

  it('watches a European cup for full time and who wins only', () => {
    const cup = { ...rennes, league: 'Champions League' }
    const w = replay(looks, cup).matches['rennes-brest']
    expect(w.points.length).toBeGreaterThan(0)
    expect(w.points.every((p) => p.ht === undefined && p.n10 === undefined)).toBe(true)
    expect(w.points.some((p) => p.ft && p.win)).toBe(true)
    expect(w.alerts.some((a) => a.target === 'ht' || a.target === 'n10')).toBe(false)
    // The cups' usual sits a little above the top flights' (one log-odds shift).
    const p = w.points.find((x) => x.minute === 49)!
    expect(p.ft![1]).toBeGreaterThan(usualChance(M, 'pooled', 'ft', 49, stateOf(2, 1, 0))!)
  })
})

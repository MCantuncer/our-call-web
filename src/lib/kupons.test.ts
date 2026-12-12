import { describe, expect, it } from 'vitest'
import live from '../../e2e/fixtures/whynot-matchday.json'
import type { MatchdayData } from './football'
import {
  KUPON_AGREE,
  KUPON_TARGETS,
  KUPON_MAX_LEGS,
  bestKupon,
  canLandTogether,
  droppedSince,
  kickoffOf,
  kuponBet,
  kuponOf,
  kuponRecord,
  kuponState,
  kuponView,
  legState,
  railOf,
  routeOf,
  MATCH_RUN_MS,
  standing,
  kuponsFor,
  stampKupons,
  isStrong,
  targetId,
  targetsOf,
  type Kupon,
  type KuponLeg,
  type KuponView,
  type LegState,
} from './kupons'
import { viewsOf } from './views'

const fresh = () => structuredClone(live) as unknown as MatchdayData
const club = (name: string) => ({ name, short: name, crest: '' })

let n = 0
const leg = (ours: number, odds: number, extra: Partial<KuponLeg> = {}): KuponLeg => ({
  match: `m${++n}`,
  date: '2026-12-06',
  kickoff_istanbul: '18:00',
  kickoff_utc: '2026-12-06T15:00:00Z',
  league: 'Premier League',
  home: club('A'),
  away: club('B'),
  key: 'result-0',
  kind: { group: 'result', side: 0 },
  ours,
  odds,
  ...extra,
})

const product = (legs: KuponLeg[], f: (l: KuponLeg) => number) => legs.reduce((p, l) => p * f(l), 1)

describe('the likeliest slip at a target', () => {
  it('reaches the target with the likeliest legs, one a match', () => {
    const a = leg(0.6, 1.5)
    const b = leg(0.55, 1.7)
    const c = leg(0.45, 2.1)
    const d = leg(0.3, 3.0)
    const slip = bestKupon([[a], [b], [c], [d]], 5)!
    expect(product(slip, (l) => l.odds)).toBeGreaterThanOrEqual(5)
    // the likeliest of every set of 2+ legs that reaches 5, by brute force
    const all = [a, b, c, d]
    let best = 0
    for (let mask = 1; mask < 16; mask++) {
      const set = all.filter((_, i) => mask & (1 << i))
      if (set.length < 2 || product(set, (l) => l.odds) < 5) continue
      best = Math.max(best, product(set, (l) => l.ours))
    }
    expect(product(slip, (l) => l.ours)).toBeCloseTo(best, 10)
  })

  it('takes one bet from a match, never two', () => {
    const one = [leg(0.5, 2.2), leg(0.48, 2.3)]
    one[1].match = one[0].match
    const slip = bestKupon([one, [leg(0.4, 2.6)]], 5)!
    expect(new Set(slip.map((l) => l.match)).size).toBe(slip.length)
  })

  it('needs at least two legs, even when one price alone reaches the target', () => {
    const slip = bestKupon([[leg(0.2, 5.5)], [leg(0.7, 1.4)]], 5)!
    expect(slip).toHaveLength(2)
    expect(bestKupon([[leg(0.2, 5.5)]], 5)).toBeNull()
  })

  it('stays under the next target up, the likeliest set between the two', () => {
    const a = leg(0.6, 1.5)
    const b = leg(0.55, 1.7)
    const c = leg(0.45, 2.1)
    const d = leg(0.3, 3.0)
    const all = [a, b, c, d]
    const slip = bestKupon([[a], [b], [c], [d]], 3.6, 5)!
    const odds = product(slip, (l) => l.odds)
    expect(odds).toBeGreaterThanOrEqual(3.6)
    expect(odds).toBeLessThan(5)
    let best = 0
    for (let mask = 1; mask < 16; mask++) {
      const set = all.filter((_, i) => mask & (1 << i))
      const o = product(set, (l) => l.odds)
      if (set.length < 2 || o < 3.6 || o >= 5) continue
      best = Math.max(best, product(set, (l) => l.ours))
    }
    expect(product(slip, (l) => l.ours)).toBeCloseTo(best, 10)
    // Only a slip at 5 or more within reach: no 3.6+ slip that day.
    expect(bestKupon([[leg(0.4, 2.5)], [leg(0.4, 2.5)]], 3.6, 5)).toBeNull()
  })

  it('says none when the day cannot reach the target', () => {
    const day = Array.from({ length: KUPON_MAX_LEGS + 2 }, () => [leg(0.8, 1.2)])
    expect(bestKupon(day, 12)).toBeNull()
  })
})

describe('legs both of us believe', () => {
  it('offers a match’s boldest held belief that iddaa prices at most a little under ours, in line with the answer', () => {
    const views = [...viewsOf(fresh()).values()]
    let some = 0
    for (const v of views) {
      const b = kuponBet(v)
      if (!b) continue
      some++
      expect(b.held).toBe(true)
      expect(['resultGoals', 'resultBtts']).not.toContain(b.kind.group) // mix bets are never legs
      expect(b.iddaa!).toBeGreaterThanOrEqual(b.ours - KUPON_AGREE - 1e-9)
      for (const s of [v.answer.call, v.answer.whyNot]) if (s) expect(s.key === b.key || canLandTogether(s, b)).toBe(true)
      for (const other of v.bets) {
        const mix = other.kind.group === 'resultGoals' || other.kind.group === 'resultBtts'
        const fits = !mix && other.held && other.iddaa !== null && other.iddaa >= other.ours - KUPON_AGREE - 1e-9
        if (fits && other.times! > b.times! + 1e-9) {
          // a bolder one was left out only because it goes against the match's own answer
          expect([v.answer.call, v.answer.whyNot].some((s) => s && s.key !== other.key && !canLandTogether(s, other))).toBe(true)
        }
      }
    }
    expect(some).toBeGreaterThan(0)
  })
})

describe('Kupons frozen at their first kickoff', () => {
  it('makes a 3.6+, a 5+ and a 10+ slip a day from the matches still to come', () => {
    const data = fresh()
    const at = data.generated_at ?? data.lines_as_of
    const kupons = kuponsFor(viewsOf(data).values(), Date.parse(at), at)
    expect(kupons.length).toBeGreaterThan(0)
    expect(new Set(kupons.map((k) => k.target))).toEqual(new Set(KUPON_TARGETS))
    for (const k of kupons) {
      expect(k.odds).toBeGreaterThanOrEqual(k.target)
      const up = KUPON_TARGETS.find((t) => t > k.target)
      if (up) expect(k.odds).toBeLessThan(up)
      expect(k.legs.length).toBeGreaterThanOrEqual(2)
      for (const l of k.legs) expect(kickoffOf(l)).toBeGreaterThan(Date.parse(at))
    }
  })

  it('keeps a Kupon whose first leg kicked off and makes the others again', () => {
    const data = fresh()
    const at = Date.parse(data.generated_at ?? data.lines_as_of)
    const started = kuponOf('2026-12-06', 5, [leg(0.5, 2.5, { kickoff_utc: new Date(at - 60_000).toISOString() }), leg(0.5, 2.1)], 'x')
    const stale = kuponOf('2026-12-06', 12, [leg(0.3, 4, { kickoff_utc: new Date(at + 3_600_000).toISOString() }), leg(0.3, 4)], 'x')
    data.kupons = [started, stale]
    stampKupons(data)
    expect(data.kupons).toContainEqual(started)
    expect(data.kupons).not.toContainEqual(stale)
    expect(data.kupons.filter((k) => k.day === '2026-12-06' && k.target === 5)).toHaveLength(1)
  })

  it('puts each match on one Kupon a day, the lowest target picking first', () => {
    const data = fresh()
    const at = data.generated_at ?? data.lines_as_of
    const kupons = kuponsFor(viewsOf(data).values(), Date.parse(at), at)
    for (const day of new Set(kupons.map((k) => k.day))) {
      const matches = kupons.filter((k) => k.day === day).flatMap((k) => k.legs.map((l) => l.match))
      expect(new Set(matches).size).toBe(matches.length)
    }
  })

  it("keeps a frozen Kupon's matches off the slips made again that day", () => {
    const data = fresh()
    const at = data.generated_at ?? data.lines_as_of
    const first = kuponsFor(viewsOf(data).values(), Date.parse(at), at)
    const low = first.find((k) => k.target === 3.6)!
    const again = kuponsFor(viewsOf(data).values(), Date.parse(at), at, [low])
    expect(again.some((k) => k.day === low.day && k.target === 3.6)).toBe(false)
    const taken = new Set(low.legs.map((l) => l.match))
    for (const k of again.filter((x) => x.day === low.day)) for (const l of k.legs) expect(taken.has(l.match)).toBe(false)
  })

  it('leaves a day that began under the old 5+ / 12+ as it was', () => {
    const data = fresh()
    const at = Date.parse(data.generated_at ?? data.lines_as_of)
    const started = kuponOf('2026-12-06', 12, [leg(0.3, 4, { kickoff_utc: new Date(at - 60_000).toISOString() }), leg(0.3, 4)], 'x')
    const waiting = kuponOf('2026-12-06', 5, [leg(0.5, 2.5, { kickoff_utc: new Date(at + 3_600_000).toISOString() }), leg(0.5, 2.1)], 'x')
    data.kupons = [started, waiting]
    stampKupons(data)
    expect(data.kupons.filter((k) => k.day === '2026-12-06')).toEqual([waiting, started])
  })
})

describe('the targets a day stands for', () => {
  it("is the era's own: today's three, or the old 5+ / 12+", () => {
    expect(targetsOf([])).toEqual([3.6, 5, 10])
    expect(targetsOf([{ target: 5 }])).toEqual([3.6, 5, 10])
    expect(targetsOf([{ target: 10 }, { target: 3.6 }])).toEqual([3.6, 5, 10])
    expect(targetsOf([{ target: 12 }])).toEqual([5, 12])
    expect(targetsOf([{ target: 5 }, { target: 12 }])).toEqual([5, 12])
  })

  it('writes a target safe for an id', () => {
    expect(targetId(3.6)).toBe('3-6')
    expect(targetId(10)).toBe('10')
  })
})

describe('legs a later run swapped out', () => {
  const a = leg(0.5, 2.5, { kickoff_istanbul: '20:00', kickoff_utc: '2026-12-06T17:00:00Z' })
  const b = leg(0.5, 2.1)
  const c = leg(0.5, 2.2)

  it('keeps what the last slip had and the new one does not, in kickoff order, with its run', () => {
    const last = kuponOf('2026-12-06', 5, [b, a], '09:30')
    const next = kuponOf('2026-12-06', 5, [b, c], '12:30')
    expect(droppedSince(last, next)).toEqual([{ leg: a, at: '09:30' }])
  })

  it('forgets a dropped leg the new slip takes back, and keeps the latest run of one dropped twice', () => {
    const first = { ...kuponOf('2026-12-06', 5, [b, c], '12:30'), dropped: [{ leg: a, at: '09:30' }] }
    expect(droppedSince(first, kuponOf('2026-12-06', 5, [a, b], '15:00'))).toEqual([{ leg: c, at: '12:30' }])
    const again = { ...kuponOf('2026-12-06', 5, [a, c], '12:30'), dropped: [{ leg: a, at: '09:30' }] }
    expect(droppedSince(again, kuponOf('2026-12-06', 5, [b, c], '15:00'))).toEqual([{ leg: a, at: '12:30' }])
  })

  it('stamps them on the remade slip', () => {
    const data = fresh()
    stampKupons(data)
    const made = data.kupons!.find((k) => k.target === 5)!
    const gone = leg(0.4, 2.6, { date: made.day, kickoff_utc: new Date(Date.parse(made.at) + 7_200_000).toISOString() })
    const last = { ...made, legs: [...made.legs.slice(1), gone], at: 'earlier' }
    data.kupons = data.kupons!.map((k) => (k === made ? last : k))
    stampKupons(data)
    const again = data.kupons!.find((k) => k.day === made.day && k.target === 5)!
    expect(again.dropped).toEqual([{ leg: gone, at: 'earlier' }])
  })
})

describe('where a Kupon stands', () => {
  const now = Date.parse('2026-12-06T20:00:00Z')
  const home = { ft: [2, 0] as [number, number], ht: [1, 0] as [number, number] }
  const away = { ft: [0, 1] as [number, number], ht: [0, 0] as [number, number] }
  const k = (legs: KuponLeg[]): Kupon => kuponOf('2026-12-06', 5, legs, 'x')

  it('lands when every leg lands, is lost on the first leg out, live in between', () => {
    expect(kuponState(k([leg(0.5, 2.5, { result: home }), leg(0.5, 2.1, { result: home })]), now)).toBe('landed')
    expect(kuponState(k([leg(0.5, 2.5, { result: away }), leg(0.5, 2.1)]), now)).toBe('lost')
    expect(kuponState(k([leg(0.5, 2.5, { result: home }), leg(0.5, 2.1)]), now)).toBe('live')
    expect(kuponState(k([leg(0.5, 2.5, { kickoff_utc: '2026-12-07T15:00:00Z' }), leg(0.5, 2.1, { kickoff_utc: '2026-12-07T18:00:00Z' })]), now)).toBe('waiting')
  })

  it('keeps a running record per target: said vs happened over settled slips', () => {
    const won = k([leg(0.5, 2.5, { result: home }), leg(0.4, 2.1, { result: home })])
    const lost = k([leg(0.5, 2.5, { result: away }), leg(0.4, 2.1)])
    const [three, five, ten] = kuponRecord([won, lost], now)
    expect(five).toMatchObject({ target: 5, settled: 2, landed: 1, happened: 50 })
    expect(five.said).toBeCloseTo(20, 6)
    expect(three).toMatchObject({ target: 3.6, settled: 0 })
    expect(ten).toMatchObject({ target: 10, settled: 0 })
  })
})

describe('the slip as drawn', () => {
  const ko = Date.parse('2026-12-06T15:00:00Z')
  const a = leg(0.6, 1.8)
  const b = leg(0.5, 2.1, { kickoff_istanbul: '20:00', kickoff_utc: '2026-12-06T17:00:00Z' })
  const k = kuponOf('2026-12-06', 5, [a, b], '2026-12-06T09:00:00Z')

  it('waits, goes live at the first kickoff, and locks then', () => {
    expect(kuponView(k, ko - 1).state).toBe('waiting')
    expect(kuponView(k, ko - 1).locks).toBe(ko)
    const v = kuponView(k, ko + 1)
    expect(v.state).toBe('live')
    expect(v.legs.map((l) => l.state)).toEqual(['live', 'wait'])
  })

  it("reads a leg's result from its match when the leg has none yet", () => {
    expect(legState(a, ko + 1, { ft: [2, 0], ht: [1, 0] })).toBe('in')
    expect(legState(a, ko + 1, { ft: [0, 0], ht: [0, 0] })).toBe('out')
    expect(legState({ ...a, result: { ft: [0, 1], ht: [0, 0] } }, ko + 1, { ft: [2, 0], ht: [1, 0] })).toBe('out')
  })

  it('tears at the first leg out, and lands only when every leg is in', () => {
    const lost = kuponView(k, ko + 3 * 3600e3, (m) => (m === b.match ? { ft: [0, 1], ht: [0, 0] } : undefined))
    expect(lost.state).toBe('lost')
    expect(lost.lostAt).toBe(1)
    const won = kuponView(k, ko + 4 * 3600e3, () => ({ ft: [1, 0], ht: [0, 0] }))
    expect(won.state).toBe('landed')
    expect(won.lostAt).toBe(-1)
  })
})

describe('the sum written out', () => {
  const leg = (ours: number) => ({ ours }) as KuponLeg
  const view = (...states: LegState[]) => ({ legs: states.map((state, i) => ({ leg: leg([0.5, 0.4, 0.3][i]), state })) }) as KuponView
  it('keeps the chance still standing: landed counts 1, lost 0, the rest their own', () => {
    expect(standing(view('wait', 'wait', 'wait'))).toBeCloseTo(0.06)
    expect(standing(view('in', 'live', 'wait'))).toBeCloseTo(0.12)
    expect(standing(view('in', 'out', 'wait'))).toBe(0)
    expect(standing(view('in', 'in', 'in'))).toBe(1)
  })
  it('draws the rail solid where it held, ghost to come, and nothing after the break', () => {
    expect(railOf(view('in', 'live', 'wait'))).toEqual({
      legs: [
        { above: 'none', below: 'solid', dead: false },
        { above: 'solid', below: 'ghost', dead: false },
        { above: 'ghost', below: 'ghost', dead: false },
      ],
      end: 'ghost',
    })
    expect(railOf(view('in', 'out', 'in'))).toEqual({
      legs: [
        { above: 'none', below: 'solid', dead: false },
        { above: 'solid', below: 'none', dead: false },
        { above: 'none', below: 'none', dead: true },
      ],
      end: 'none',
    })
  })
})

describe('a Kupon on the day clock', () => {
  const T0 = Date.parse('2026-12-06T12:00:00Z')
  const leg = (h: number, odds: number) => ({ kickoff_utc: new Date(T0 + h * 3_600_000).toISOString(), odds }) as KuponLeg
  const view = (state: KuponView['state'], ...legs: [KuponLeg, LegState][]) => ({ state, legs: legs.map(([l, s]) => ({ leg: l, state: s })) }) as KuponView
  const at = (h: number) => T0 + h * 3_600_000
  const ft = (h: number) => at(h) + MATCH_RUN_MS
  it('steps up only at a landed leg’s full time and ends there with every price in', () => {
    const r = routeOf(view('landed', [leg(0, 2), 'in'], [leg(3, 2.5), 'in']), at(9))!
    expect(r.points).toEqual([
      { at: at(0), odds: 1 },
      { at: ft(0), odds: 1 },
      { at: ft(0), odds: 2 },
      { at: ft(3), odds: 2 },
      { at: ft(3), odds: 5 },
    ])
    expect(r.end).toEqual({ at: ft(3), odds: 5, state: 'landed' })
  })
  it('stays flat to the full time of the leg that broke it, and goes no further', () => {
    const r = routeOf(view('lost', [leg(0, 2), 'in'], [leg(3, 2.5), 'out'], [leg(5, 1.5), 'in']), at(9))!
    expect(r.end).toEqual({ at: ft(3), odds: 2, state: 'lost' })
    expect(r.points.at(-1)).toEqual({ at: ft(3), odds: 2 })
    expect(Math.max(...r.points.map((p) => p.odds))).toBe(2)
  })
  it('runs up to now while a leg is on, and draws nothing before the first kickoff', () => {
    expect(routeOf(view('live', [leg(0, 2), 'in'], [leg(3, 2.5), 'live']), at(4))!.end).toEqual({ at: at(4), odds: 2, state: 'live' })
    expect(routeOf(view('waiting', [leg(0, 2), 'wait']), at(-1))).toBeNull()
  })
})

describe('strong days', () => {
  it('marks a 3.6+ slip at 18.5% or more, and no other target', () => {
    expect(isStrong({ target: 3.6, chance: 0.185 })).toBe(true)
    expect(isStrong({ target: 3.6, chance: 0.184 })).toBe(false)
    expect(isStrong({ target: 5, chance: 0.4 })).toBe(false)
    expect(isStrong({ target: 10, chance: 0.4 })).toBe(false)
  })
})

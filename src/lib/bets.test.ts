import { describe, expect, it } from 'vitest'
import sample from '../data/sample-matchday.json'
import {
  BET_GROUPS,
  CALL_MARGIN,
  betsOf,
  callOf,
  NEAREST_MIN_CHANCE,
  landed,
  recordLookup,
  shownGap,
  sideOfCode,
  type Bet,
  type BetKind,
} from './bets'
import { GOAL_LINES, GOAL_RANGES, HT_FT, type Match, type MatchdayData, type RecordRow } from './football'

const data = sample as unknown as MatchdayData

/** A match where nothing is a call: chances of 10% priced at 5.00 (needs 20%), goal lines priced at 1.05 (needs 95%). */
function quietMatch(): Match {
  const each = <K extends string>(keys: readonly K[], v: number) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, number>
  const grid = (v: number) => Array.from({ length: 5 }, () => Array(5).fill(v) as number[])
  return {
    id: 'home-away',
    league: 'Test',
    date: '2026-11-28',
    kickoff_istanbul: '20:00',
    home: { name: 'Home FC', short: 'Home', crest: '' },
    away: { name: 'Away FC', short: 'Away', crest: '' },
    goals_expected: [1.4, 1.1],
    ours: {
      ft: [0.1, 0.1, 0.1],
      ht: [0.1, 0.1, 0.1],
      '2h': [0.1, 0.1, 0.1],
      htft: each(HT_FT, 0.1),
      over: each(GOAL_LINES, 0.9),
      range: each(GOAL_RANGES, 0.1),
      score_grid_home_rows_away_cols_0to4: grid(0.1),
    },
    odds: {
      ft: [5, 5, 5],
      ht: [5, 5, 5],
      '2h': [5, 5, 5],
      htft: each(HT_FT, 5),
      over: each(GOAL_LINES, 1.05),
      under: each(GOAL_LINES, 1.05),
      range: each(GOAL_RANGES, 5),
      score: grid(5),
    },
  }
}

const noRecord = recordLookup([])
const byKey = (bets: Bet[], key: string) => {
  const bet = bets.find((b) => b.key === key)
  if (!bet) throw new Error(`no bet ${key}`)
  return bet
}

describe('betsOf', () => {
  it('lists every bet once: 3 + 10 goal lines + 4 ranges + 3 + 3 + 9 HT/FT + 25 scores', () => {
    const bets = betsOf(quietMatch(), noRecord)
    expect(bets).toHaveLength(57)
    expect(new Set(bets.map((b) => b.key)).size).toBe(57)
    expect(new Set(bets.map((b) => b.kind.group))).toEqual(new Set(BET_GROUPS))
  })

  it('reads what the odds need as 1 / odds, and the gap in points', () => {
    const m = quietMatch()
    m.ours.ft = [0.62, 0.2, 0.18]
    m.odds.ft = [2.0, 4.0, 6.0]
    const home = byKey(betsOf(m, noRecord), 'result-0')
    expect(home.need).toBeCloseTo(0.5)
    expect(home.gap).toBeCloseTo(12)
    expect(home.isCall).toBe(true)
  })

  it(`calls a bet at exactly +${CALL_MARGIN} points, not a hair under`, () => {
    const m = quietMatch()
    m.odds.ft = [2.0, 2.0, 5]
    m.ours.ft = [0.53, 0.5299, 0.1]
    const bets = betsOf(m, noRecord)
    expect(byKey(bets, 'result-0').isCall).toBe(true)
    expect(byKey(bets, 'result-1').isCall).toBe(false)
  })

  it('reads Under as one minus Over', () => {
    const m = quietMatch()
    m.ours.over['2.5'] = 0.45
    expect(byKey(betsOf(m, noRecord), 'goals-u2.5').ours).toBeCloseTo(0.55)
  })

  it('skips a bet that is not offered (odds 1.00) or has no price', () => {
    const m = quietMatch()
    m.odds.ft = [1.0, 5, 5]
    m.odds.score[4][4] = Number.NaN
    const keys = betsOf(m, noRecord).map((b) => b.key)
    expect(keys).not.toContain('result-0')
    expect(keys).not.toContain('score-4-4')
    expect(keys).toHaveLength(55)
  })
})

describe('the record', () => {
  const rows: RecordRow[] = [
    { bet: 'Match result', outcome: 'home win (1)', band: '55-60%', matches: 900, said: 57.4, happened: 51.0, gap: -6.4 },
    { bet: 'Match result', outcome: 'home win (1)', band: '60-65%', matches: 120, said: 62.0, happened: 40.0, gap: -22 },
    { bet: 'Match result', outcome: 'home win (1)', band: '90-100%', matches: 300, said: 93.0, happened: 94.0, gap: 1 },
    { bet: 'Over 2.5 goals', outcome: 'over 2.5', band: '25-30%', matches: 700, said: 27.5, happened: 35.0, gap: 7.5 },
  ]
  const lookup = recordLookup(rows)

  it('finds the band our chance falls in, low end in, high end out', () => {
    expect(lookup({ group: 'result', side: 0 }, 0.55)?.band).toBe('55-60%')
    expect(lookup({ group: 'result', side: 0 }, 0.6)?.band).toBe('60-65%')
    expect(lookup({ group: 'result', side: 0 }, 1)?.band).toBe('90-100%')
    expect(lookup({ group: 'result', side: 2 }, 0.57)).toBeNull()
  })

  it('reads Under 2.5 from the Over 2.5 record, turned around', () => {
    const under = lookup({ group: 'goals', over: false, line: '2.5' }, 0.72)
    expect(under).toEqual({ band: '70-75%', matches: 700, said: 72.5, happened: 65 })
    expect(lookup({ group: 'goals', over: false, line: '1.5' }, 0.72)).toBeNull()
  })

  it('vetoes a call when bets like it happened less often than the odds need', () => {
    const m = quietMatch()
    m.ours.ft = [0.58, 0.22, 0.2]
    m.odds.ft = [1.85, 4.5, 5] // needs 54%, ours 58%: +4, but the band happened 51%
    const home = byKey(betsOf(m, lookup), 'result-0')
    expect(home.gap).toBeGreaterThan(CALL_MARGIN)
    expect(home.vetoed).toBe(true)
    expect(home.isCall).toBe(false)
    expect(home.recordHappened).toBeCloseTo(0.51)
    expect(shownGap(home)).toBeCloseTo((0.51 - 1 / 1.85) * 100)
  })

  it('does not let a band under 200 matches veto (too early to judge)', () => {
    const m = quietMatch()
    m.ours.ft = [0.63, 0.2, 0.17]
    m.odds.ft = [1.75, 5, 6] // needs 57%, ours 63%; the 60-65% band happened 40% in only 120 matches
    const home = byKey(betsOf(m, lookup), 'result-0')
    expect(home.record?.matches).toBe(120)
    expect(home.recordHappened).toBeNull()
    expect(home.isCall).toBe(true)
    expect(shownGap(home)).toBe(home.gap)
  })
})

describe('callOf', () => {
  it('says "No bet" when nothing clears the need, with the nearest bet', () => {
    const { call, nearest } = callOf(betsOf(quietMatch(), noRecord))
    expect(call).toBeNull()
    expect(nearest).not.toBeNull()
  })

  it('picks the call with the widest gap', () => {
    const m = quietMatch()
    m.ours.ft = [0.6, 0.2, 0.2]
    m.odds.ft = [2.0, 5, 5] // needs 50%, ours 60%: +10
    m.ours.range['2-3'] = 0.55
    m.odds.range['2-3'] = 2.5 // needs 40%, ours 55%: +15
    expect(callOf(betsOf(m, noRecord)).call?.key).toBe('range-2-3')
  })

  it('never names a long shot as the nearest: real prices put tiny exact scores a fraction of a point under', () => {
    const m = quietMatch()
    m.ours.score_grid_home_rows_away_cols_0to4[0][3] = 0.004
    m.odds.score[0][3] = 130 // needs 0.8%, ours 0.4%: only -0.4 points, but nobody is near backing it
    m.ours.ft = [0.71, 0.17, 0.12]
    m.odds.ft = [1.15, 5.83, 7.48] // home needs 87%, ours 71%: -16
    const { call, nearest } = callOf(betsOf(m, noRecord))
    expect(call).toBeNull()
    expect(nearest?.ours).toBeGreaterThanOrEqual(NEAREST_MIN_CHANCE)
  })

  it('returns nothing for a match with no offered bets', () => {
    expect(callOf([])).toEqual({ call: null, nearest: null })
  })
})

describe('landed', () => {
  // 2-1 at full time, 0-1 at half time: second half 2-0.
  const result = { ft: [2, 1] as [number, number], ht: [0, 1] as [number, number] }
  const cases: [BetKind, boolean][] = [
    [{ group: 'result', side: 0 }, true],
    [{ group: 'result', side: 1 }, false],
    [{ group: 'firstHalf', side: 2 }, true],
    [{ group: 'secondHalf', side: 0 }, true],
    [{ group: 'secondHalf', side: 1 }, false],
    [{ group: 'htft', htft: '2/1' }, true],
    [{ group: 'htft', htft: '1/1' }, false],
    [{ group: 'goals', over: true, line: '2.5' }, true],
    [{ group: 'goals', over: false, line: '3.5' }, true],
    [{ group: 'goals', over: true, line: '3.5' }, false],
    [{ group: 'range', range: '2-3' }, true],
    [{ group: 'range', range: '4-5' }, false],
    [{ group: 'score', home: 2, away: 1 }, true],
    [{ group: 'score', home: 1, away: 2 }, false],
  ]
  it.each(cases)('%o → %s', (kind, expected) => {
    expect(landed(kind, result)).toBe(expected)
  })

  it('counts 6 or more goals in the 6+ range', () => {
    expect(landed({ group: 'range', range: '6+' }, { ft: [4, 3], ht: [2, 2] })).toBe(true)
    expect(landed({ group: 'range', range: '6+' }, { ft: [3, 2], ht: [2, 2] })).toBe(false)
  })
})

describe('sideOfCode', () => {
  it('reads iddaa notation: 1 home, 0 draw, 2 visitor', () => {
    expect(['1', '0', '2'].map(sideOfCode)).toEqual([0, 1, 2])
    expect(() => sideOfCode('X')).toThrow()
  })
})

describe('the sample matchday (28-30 Nov 2026)', () => {
  const lookup = recordLookup(data.record_said_vs_happened_2021_26)
  const calls = data.matches.map((m) => ({ m, ...callOf(betsOf(m, lookup)) }))

  it('makes 16 calls in 34 matches, the same as the approved design', () => {
    expect(data.matches).toHaveLength(34)
    expect(calls.filter((c) => c.call).length).toBe(16)
  })

  it('strikes Espanyol–Getafe Under 2.5: ours 73%, bets like it happened 60%, the odds need 65%', () => {
    const espanyol = calls.find((c) => c.m.id === 'espanol-getafe')
    expect(espanyol?.call).toBeNull()
    const under = espanyol?.nearest
    expect(under?.key).toBe('goals-u2.5')
    expect(under?.vetoed).toBe(true)
    expect(Math.round((under?.ours ?? 0) * 100)).toBe(73)
    expect(Math.round((under?.recordHappened ?? 0) * 100)).toBe(60)
    expect(Math.round((under?.need ?? 0) * 100)).toBe(65)
  })

  it('never calls a bet below the margin', () => {
    for (const { call } of calls) if (call) expect(call.gap).toBeGreaterThanOrEqual(CALL_MARGIN - 1e-9)
  })
})

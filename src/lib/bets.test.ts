import { describe, expect, it } from 'vitest'
import sample from '../data/sample-matchday.json'
import {
  BET_GROUPS,
  BOLD_FLOOR,
  BOLD_TIMES,
  RECORD_MIN_MATCHES,
  backs,
  backsUp,
  betsOf,
  boldBandOf,
  boldLookup,
  callOf,
  isPlotTwist,
  landed,
  lineAt,
  plotTwistsHeld,
  plotTwistsIn,
  recordLookup,
  sideOfCode,
  whyNotLookup,
  type Bet,
  type BetKind,
} from './bets'
import {
  GOAL_LINES,
  GOAL_RANGES,
  HT_FT,
  type BoldRow,
  type Match,
  type MatchdayData,
  type PlotTwistRecord,
  type RecordRow,
  type WhyNotRow,
} from './football'

const data = sample as unknown as MatchdayData

/** A match where nothing is a call: every chance of ours is exactly the league's usual rate. */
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
    usual: {
      seasons: '2023–24 to 2025–26',
      matches: 1140,
      ft: [0.1, 0.1, 0.1],
      ht: [0.1, 0.1, 0.1],
      '2h': [0.1, 0.1, 0.1],
      htft: each(HT_FT, 0.1),
      over: each(GOAL_LINES, 0.9),
      range: each(GOAL_RANGES, 0.1),
    },
  }
}

/** A quiet match with the side bets the newer files carry. */
function sideMatch(): Match {
  const m = quietMatch()
  const lines = (a: number, b: number, c: number) => ({ '0.5': a, '1.5': b, '2.5': c })
  m.ours.btts = 0.58
  m.ours.home_goals = lines(0.8, 0.45, 0.2)
  m.ours.away_goals = lines(0.65, 0.3, 0.1)
  m.ours.handicap = { '-2': [0.1, 0.15, 0.75], '-1': [0.3, 0.2, 0.5], '+1': [0.7, 0.15, 0.15], '+2': [0.85, 0.1, 0.05] }
  m.odds.btts = [1.7, 2.1]
  m.odds.home_goals = { over: lines(1.2, 2.1, 4.5), under: lines(4.2, 1.7, 1.2) }
  m.odds.away_goals = { over: lines(1.5, 3.1, 8), under: lines(2.5, 1.35, 1.05) }
  m.odds.handicap = { '-2': [8, 5, 1.3], '-1': [3.3, 4, 1.9], '+1': [1.4, 5, 6], '+2': [1.1, 8, 15] }
  m.usual!.btts = 0.5
  m.usual!.home_goals = lines(0.75, 0.4, 0.17)
  m.usual!.away_goals = lines(0.65, 0.3, 0.1)
  m.usual!.handicap = { '-2': [0.12, 0.13, 0.75], '-1': [0.26, 0.2, 0.54], '+1': [0.7, 0.16, 0.14], '+2': [0.86, 0.08, 0.06] }
  return m
}

/** Bold beliefs that held up (happened at least what we said), except Under 2.5 and the thin draw band. */
const boldRows: BoldRow[] = [
  { bet: 'result-0', times: '1.3-1.6', matches: 2447, usual: 43.3, said: 62.2, happened: 64.9 },
  { bet: 'result-0', times: '1.6-2', matches: 1478, usual: 43.3, said: 76.1, happened: 79.1 },
  { bet: 'result-2', times: '1.6-2', matches: 1510, usual: 31.6, said: 56.1, happened: 60.7 },
  { bet: 'result-1', times: '1.3-1.6', matches: 120, usual: 36.3, said: 48.8, happened: 52.5 },
  { bet: 'goals-u2.5', times: '1.3-1.6', matches: 1400, usual: 44.6, said: 61.6, happened: 56.2 },
  { bet: 'htft-1/1', times: '1.6-2', matches: 1492, usual: 26.2, said: 46.6, happened: 49.8 },
]
const bolds = boldLookup(boldRows)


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
    expect(new Set(bets.map((b) => b.kind.group))).toEqual(
      new Set(BET_GROUPS.filter((g) => !['btts', 'teamGoals', 'handicap', 'resultGoals', 'resultBtts'].includes(g))),
    )
  })

  it('adds both teams score, each side\'s goals and the handicaps when the file has them: 2 + 12 + 12 more', () => {
    const bets = betsOf(sideMatch(), noRecord)
    expect(bets).toHaveLength(83)
    expect(new Set(bets.map((b) => b.kind.group))).toEqual(new Set(BET_GROUPS.filter((g) => !['resultGoals', 'resultBtts'].includes(g))))
    expect(byKey(bets, 'btts-no').ours).toBeCloseTo(0.42)
    expect(byKey(bets, 'awayGoals-u1.5').ours).toBeCloseTo(0.7)
    expect(byKey(bets, 'handicap-1-2').ours).toBe(0.5) // the home side starts a goal down: visitor's side of it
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

})

describe('a call is a bold belief', () => {
  /** Home ours 62%, usually 43% in the league: 1.44 times, 19 points more. */
  function homeBelief(): Match {
    const m = quietMatch()
    m.ours.ft = [0.62, 0.22, 0.16]
    m.usual!.ft = [0.43, 0.26, 0.31]
    return m
  }

  it("measures ours against the league's usual rate: how many times, and how many points more", () => {
    const home = byKey(betsOf(homeBelief(), noRecord, bolds), 'result-0')
    expect(home.usual).toBeCloseTo(0.43)
    expect(home.times).toBeCloseTo(0.62 / 0.43)
    expect(home.lift).toBeCloseTo(19)
    expect(home.isBold).toBe(true)
    expect(home.bold?.times).toBe('1.3-1.6')
    expect(home.isCall).toBe(true)
  })

  it('calls a held belief at any price: iddaa believing it more is shown, never a reason', () => {
    const m = homeBelief()
    m.odds.ft = [1.5, 4, 6] // 1/1.5 over a book of 1.083: iddaa 61.5%, ours 62%
    const kept = byKey(betsOf(m, noRecord, bolds), 'result-0')
    expect(kept.iddaa).toBeCloseTo(0.615, 3)
    expect(kept.isCall).toBe(true)
    m.odds.ft = [1.2, 4, 6] // iddaa 66.7%: a short price for what we believe
    const short = byKey(betsOf(m, noRecord, bolds), 'result-0')
    expect(short.outBelieved).toBe(true)
    expect(short.isCall).toBe(true)
    m.odds.ft = [1.25, 4, 6] // iddaa believes it more, still 1.22+: the Solid
    expect(callOf(betsOf(m, noRecord, bolds))).toMatchObject({ call: { key: 'result-0' }, short: false })
    m.odds.ft = [9, 4, 6] // a long price never makes a call on its own
    expect(byKey(betsOf(m, noRecord, bolds), 'result-0').isCall).toBe(true)
  })

  it(`starts at ${BOLD_TIMES} times usual, and needs at least ${BOLD_FLOOR * 100}%`, () => {
    const m = homeBelief()
    m.ours.ft = [0.43 * BOLD_TIMES, 0.2, 0.2]
    expect(byKey(betsOf(m, noRecord, bolds), 'result-0').isBold).toBe(true)
    m.ours.ft = [0.43 * BOLD_TIMES - 0.001, 0.2, 0.2]
    expect(byKey(betsOf(m, noRecord, bolds), 'result-0').isBold).toBe(false)
    const draw = homeBelief()
    draw.usual!.ft = [0.43, 0.15, 0.42]
    draw.ours.ft = [0.4, 0.24, 0.36] // 1.6 times usual, but only 24%
    expect(byKey(betsOf(draw, noRecord, bolds), 'result-1').isBold).toBe(false)
  })

  it('calls only kinds of bold belief that held up in the record, over enough matches', () => {
    const under = quietMatch()
    under.ours.over['2.5'] = 0.3 // Under 2.5: ours 70%, usually 50%
    under.usual!.over['2.5'] = 0.5
    const u = byKey(betsOf(under, noRecord, bolds), 'goals-u2.5')
    expect(u.isBold).toBe(true)
    expect(u.bold?.happened).toBeLessThan(u.bold?.said ?? 0) // low-scoring beliefs run hot
    expect(u.isCall).toBe(false)
    const draw = quietMatch()
    draw.ours.ft = [0.3, 0.45, 0.25]
    draw.usual!.ft = [0.4, 0.3, 0.3]
    const d = byKey(betsOf(draw, noRecord, bolds), 'result-1')
    expect(d.bold?.matches).toBeLessThan(RECORD_MIN_MATCHES)
    expect(d.isCall).toBe(false)
  })

  it('makes no call without usual rates or a bold record', () => {
    const m = homeBelief()
    expect(byKey(betsOf(m, noRecord), 'result-0').isCall).toBe(false)
    delete m.usual
    const home = byKey(betsOf(m, noRecord, bolds), 'result-0')
    expect(home.usual).toBeNull()
    expect(home.isCall).toBe(false)
    expect(lineAt(home)).toBe(-2.2)
  })

  it('puts usual at 0 on the line and 1.3 times usual at 3', () => {
    const home = byKey(betsOf(homeBelief(), noRecord, bolds), 'result-0')
    expect(lineAt(home)).toBeCloseTo((0.62 / 0.43 - 1) * 10)
    expect(boldBandOf(1.29)).toBeNull()
    expect([1.3, 1.59, 1.6, 1.99, 2, 3].map(boldBandOf)).toEqual(['1.3-1.6', '1.3-1.6', '1.6-2', '1.6-2', '2+', '2+'])
  })
})

describe('callOf', () => {
  it('says "No call" when nothing is a bold belief, with our likeliest result', () => {
    const m = quietMatch()
    m.ours.ft = [0.1, 0.12, 0.1]
    const { call, nearest } = callOf(betsOf(m, noRecord, bolds))
    expect(call).toBeNull()
    expect(nearest?.key).toBe('result-1')
  })

  it('picks our surest held bold belief from 60% up to 75%, not the boldest one', () => {
    const m = quietMatch()
    m.ours.ft = [0.62, 0.2, 0.18]
    m.usual!.ft = [0.43, 0.26, 0.31] // 62%, 1.44 times
    m.ours.htft['1/1'] = 0.5
    m.usual!.htft['1/1'] = 0.26 // 1.92 times: bolder, but only 50%
    expect(callOf(betsOf(m, noRecord, bolds)).call?.key).toBe('result-0')
    m.ours.htft['1/1'] = 0.65
    m.usual!.htft['1/1'] = 0.36 // 1.8 times, and now surer than the home win
    expect(callOf(betsOf(m, noRecord, bolds)).call?.key).toBe('htft-1/1')
  })

  it('makes no Solid call under 50%, at 75% and above, or priced under 1.22', () => {
    const m = quietMatch()
    m.usual!.ft = [0.36, 0.3, 0.34]
    m.ours.ft = [0.49, 0.26, 0.25] // held bold, 1.36 times, but under 50%
    expect(callOf(betsOf(m, noRecord, bolds)).call).toBeNull()
    m.usual!.ft = [0.43, 0.26, 0.31]
    m.ours.ft = [0.75, 0.13, 0.12] // held bold, 1.74 times, but 75%
    expect(callOf(betsOf(m, noRecord, bolds)).call).toBeNull()
    m.ours.ft = [0.74, 0.13, 0.13]
    m.odds.ft = [1.22, 7, 12]
    expect(callOf(betsOf(m, noRecord, bolds)).call?.key).toBe('result-0')
    m.odds.ft = [1.21, 7, 12] // a 10-year-old's pick: never shown as a Solid
    const answer = callOf(betsOf(m, noRecord, bolds))
    expect(answer.call).toBeNull()
    expect(answer.short).toBe(false)
  })

  it('returns nothing for a match with no offered bets', () => {
    expect(callOf([])).toEqual({ call: null, nearest: null, short: false, whyNot: null, plotTwist: null })
  })
})

describe('why not', () => {
  const rows: WhyNotRow[] = [
    { bet: 'htft-0/2', times: '1.6-2', matches: 1419, usual: 10.7, said: 18.6, happened: 19.4, older_matches: 2419, older_said: 18, older_happened: 19.1 },
    { bet: 'htft-0/0', times: '1.6-2', matches: 2250, usual: 12, said: 21.6, happened: 19.8, older_matches: 2937, older_said: 22.6, older_happened: 20.2 },
    { bet: 'score-2-0', times: '2+', matches: 804, usual: 7.4, said: 13.3, happened: 14.3, older_matches: 1260, older_said: 13.7, older_happened: 13.2 },
  ]
  const whyNots = whyNotLookup(rows)
  const awayLate = () => {
    const m = quietMatch()
    m.usual!.htft['0/2'] = 0.11
    m.ours.htft['0/2'] = 0.2 // 1.8 times usual
    m.odds.htft = { ...m.odds.htft, '0/2': 7 } // iddaa: 1/7 over a book of 1.8 = 7.9%
    return m
  }

  it('picks a usually-rare bet we give 19-25% and 1.6 times usual, when its kind held up blind and older', () => {
    const answer = callOf(betsOf(awayLate(), noRecord, bolds, whyNots))
    expect(answer.whyNot?.key).toBe('htft-0/2')
    expect(answer.whyNot?.whyNot).toMatchObject({ said: 18.6, happened: 19.4, olderSaid: 18, olderHappened: 19.1 })
  })

  it('needs the kind to hold up in both records', () => {
    const m = quietMatch()
    m.usual!.htft['0/0'] = 0.12
    m.ours.htft['0/0'] = 0.2 // 1.7 times usual, but blind and older both said more than happened
    expect(callOf(betsOf(m, noRecord, bolds, whyNots)).whyNot).toBeNull()
    const score = quietMatch()
    score.usual!.score = [[0.08, 0.06, 0.04, 0.02, 0.01], [0.1, 0.1, 0.05, 0.02, 0.01], [0.07, 0.06, 0.03, 0.01, 0], [0.04, 0.03, 0.01, 0, 0], [0.02, 0.01, 0, 0, 0]]
    score.ours.score_grid_home_rows_away_cols_0to4[2][0] = 0.19 // 2.7 times usual, but older seasons said more than happened
    expect(callOf(betsOf(score, noRecord, bolds, whyNots)).whyNot).toBeNull()
  })

  it('keeps only the ones we are surest of: 19% or more, 1.6 times usual or more', () => {
    const low = awayLate()
    low.ours.htft['0/2'] = 0.18 // 1.6 times usual, under 19%
    expect(callOf(betsOf(low, noRecord, bolds, whyNots)).whyNot).toBeNull()
    const near = awayLate()
    near.usual!.htft['0/2'] = 0.14
    near.ours.htft['0/2'] = 0.21 // 21%, but only 1.5 times usual
    expect(callOf(betsOf(near, noRecord, bolds, whyNots)).whyNot).toBeNull()
  })

  it('stays out of the solid range and out of usually-common bets', () => {
    const m = awayLate()
    m.ours.htft['0/2'] = 0.26 // a solid-sized belief is not a "why not"
    expect(callOf(betsOf(m, noRecord, bolds, whyNots)).whyNot).toBeNull()
    const common = awayLate()
    common.usual!.htft['0/2'] = 0.31
    common.ours.htft['0/2'] = 0.2
    expect(callOf(betsOf(common, noRecord, bolds, whyNots)).whyNot).toBeNull()
  })

  it('comes first, and the call is the surest Solid it backs, so the two never contradict', () => {
    const m = awayLate()
    m.usual!.ft[2] = 0.32
    m.ours.ft[2] = 0.62 // the visitor to win, 1.9 times usual
    m.odds.ft = [3, 3.5, 2.6]
    m.ours.htft['2/2'] = 0.7 // visitor ahead at half time and at the end: surer still
    m.odds.htft = { ...m.odds.htft, '2/2': 3.5 }
    const withTwoTwo = boldLookup([...boldRows, { bet: 'htft-2/2', times: '2+', matches: 900, usual: 12, said: 30, happened: 31 }])
    const answer = callOf(betsOf(m, noRecord, withTwoTwo, whyNots))
    expect(answer.whyNot?.key).toBe('htft-0/2')
    expect(answer.call?.key).toBe('result-2') // 2/2 can't land with 0/2; the visitor's win always does
    expect(callOf(betsOf(m, noRecord, withTwoTwo)).call?.key).toBe('htft-2/2') // no "why not": the surest as before
  })

  it('backs up a wider bet only when every way it lands lands the wider one too', () => {
    const bets = betsOf(awayLate(), noRecord)
    const zeroTwo = byKey(bets, 'htft-0/2')
    expect(backsUp(zeroTwo, byKey(bets, 'result-2'))).toBe(true)
    expect(backsUp(zeroTwo, byKey(bets, 'firstHalf-1'))).toBe(true)
    expect(backsUp(zeroTwo, byKey(bets, 'htft-2/2'))).toBe(false)
    expect(backsUp(zeroTwo, byKey(bets, 'goals-o1.5'))).toBe(false) // 0-0 at the break, 0-1 at the end
    expect(backsUp(byKey(bets, 'score-2-0'), byKey(bets, 'goals-o1.5'))).toBe(true)
  })

  it('never minds iddaa\'s price, like any call', () => {
    const m = awayLate()
    m.odds.htft = { ...m.odds.htft, '0/2': 2 } // iddaa: 1/2 over 1.8 = 28%, above our 20%
    const answer = callOf(betsOf(m, noRecord, bolds, whyNots))
    expect(answer.whyNot?.key).toBe('htft-0/2')
    expect(answer.whyNot?.outBelieved).toBe(true)
  })
})

describe('both teams score, team goals and handicaps', () => {
  it('reads the usual rate and iddaa\'s chance from each family', () => {
    const bets = betsOf(sideMatch(), noRecord)
    const no = byKey(bets, 'btts-no')
    expect(no.usual).toBeCloseTo(0.5)
    expect(no.iddaa).toBeCloseTo(1 / 2.1 / (1 / 1.7 + 1 / 2.1))
    expect(byKey(bets, 'homeGoals-u1.5').usual).toBeCloseTo(0.6)
    const hcp = byKey(bets, 'handicap+1-0') // the home side starts a goal up: level means the visitor won by one
    expect(hcp.usual).toBeCloseTo(0.16)
    expect(hcp.iddaa).toBeCloseTo(1 / 5 / (1 / 1.4 + 1 / 5 + 1 / 6))
  })

  it('team goals and both teams score can be a Solid call but never a "why not"', () => {
    const m = sideMatch()
    m.ours.home_goals!['2.5'] = 0.62 // 3.6 times usual
    m.ours.away_goals!['2.5'] = 0.22 // 2.2 times usual: rare, but team goals never make a why not
    const bolds = boldLookup([{ bet: 'homeGoals-o2.5', times: '2+', matches: 1200, usual: 17, said: 36, happened: 38 }])
    const whyNots = whyNotLookup([
      { bet: 'awayGoals-o2.5', times: '2+', matches: 900, usual: 10, said: 22, happened: 23, older_matches: 1500, older_said: 22, older_happened: 23 },
    ])
    const answer = callOf(betsOf(m, noRecord, bolds, whyNots))
    expect(answer.call?.key).toBe('homeGoals-o2.5')
    expect(answer.whyNot).toBeNull()
  })

  it('takes a winning margin as a "why not": the visitor by exactly two', () => {
    const m = sideMatch()
    m.ours.handicap!['+2'] = [0.75, 0.2, 0.05] // the home side starts two up and draws: the visitor wins by exactly 2
    const whyNots = whyNotLookup([
      { bet: 'handicap+2-0', times: '2+', matches: 746, usual: 8.7, said: 20.4, happened: 21.8, older_matches: 815, older_said: 20.5, older_happened: 23.1 },
    ])
    expect(callOf(betsOf(m, noRecord, bolds, whyNots)).whyNot?.key).toBe('handicap+2-0')
  })

  it('picks the "why not" we give the higher chance, not the one most times its usual rate', () => {
    const m = sideMatch()
    m.ours.handicap!['+2'] = [0.75, 0.2, 0.05] // visitor by exactly 2: 20%, 2.5 times usual
    m.ours.handicap!['+1'] = [0.5, 0.26, 0.24] // visitor by 2 or more: 24%, 1.7 times usual
    const whyNots = whyNotLookup([
      { bet: 'handicap+2-0', times: '2+', matches: 746, usual: 8.7, said: 20.4, happened: 21.8, older_matches: 815, older_said: 20.5, older_happened: 23.1 },
      { bet: 'handicap+1-2', times: '1.6-2', matches: 1716, usual: 12.9, said: 22.4, happened: 22.4, older_matches: 2291, older_said: 21.9, older_happened: 22.1 },
    ])
    const bets = betsOf(m, noRecord, bolds, whyNots)
    const [wide, narrow] = [byKey(bets, 'handicap+1-2'), byKey(bets, 'handicap+2-0')]
    expect(wide.isWhyNot && narrow.isWhyNot).toBe(true)
    expect(narrow.times!).toBeGreaterThan(wide.times!)
    expect(callOf(bets).whyNot?.key).toBe('handicap+1-2')
  })

  it('settles on the full-time score', () => {
    const ft = { ft: [2, 1] as [number, number], ht: [0, 0] as [number, number] }
    expect(landed({ group: 'btts', yes: true }, ft)).toBe(true)
    expect(landed({ group: 'teamGoals', team: 'home', over: true, line: '1.5' }, ft)).toBe(true)
    expect(landed({ group: 'teamGoals', team: 'away', over: false, line: '0.5' }, ft)).toBe(false)
    expect(landed({ group: 'handicap', line: '-1', side: 1 }, ft)).toBe(true) // 2-1 with the home side a goal down
    expect(landed({ group: 'handicap', line: '+1', side: 0 }, ft)).toBe(true)
    expect(landed({ group: 'handicap', line: '-2', side: 2 }, ft)).toBe(true)
  })
})

/** Trabzonspor v Çorum, 2026-12-06: our mix chances and iddaa's prices for the 2.5 line and both teams score. */
function mixMatch(): Match {
  const m = sideMatch()
  const t = (h: number, d: number, a: number): [number, number, number] => [h, d, a]
  const line = (over: [number, number, number], under: [number, number, number]) => ({ over, under })
  m.ours.result_goals = {
    '1.5': line(t(0.6, 0.12, 0.1), t(0.08, 0.06, 0.04)),
    '2.5': line(t(0.541, 0.08, 0.06), t(0.136, 0.1, 0.084)),
    '3.5': line(t(0.35, 0.02, 0.03), t(0.33, 0.16, 0.11)),
    '4.5': line(t(0.2, 0.01, 0.01), t(0.48, 0.17, 0.13)),
  }
  m.ours.result_btts = { yes: t(0.33, 0.12, 0.09), no: t(0.35, 0.06, 0.05) }
  m.odds.result_goals = {
    '1.5': line(t(1.21, 7.15, 11.8), t(10.5, 27, 34)),
    '2.5': line(t(1.45, 16.45, 13.4), t(4.39, 8.3, 22.45)),
    '3.5': line(t(1.99, 16.85, 30.5), t(2.31, 8.93, 13)),
    '4.5': line(t(3.01, 35, 35), t(1.66, 6.36, 11.45)),
  }
  m.odds.result_btts = { yes: t(2.27, 7.15, 14.5), no: t(2.09, 25.5, 20.35) }
  m.usual!.result_goals = {
    '1.5': line(t(0.38, 0.17, 0.25), t(0.06, 0.08, 0.06)),
    '2.5': line(t(0.3, 0.1, 0.2), t(0.14, 0.15, 0.11)),
    '3.5': line(t(0.17, 0.02, 0.1), t(0.27, 0.23, 0.21)),
    '4.5': line(t(0.08, 0.01, 0.04), t(0.36, 0.24, 0.27)),
  }
  m.usual!.result_btts = { yes: t(0.22, 0.17, 0.16), no: t(0.22, 0.08, 0.15) }
  return m
}

describe('mix bets: the result and the goals, both', () => {
  it('lists 24 result & goals bets and 6 result & both score bets when the file has them', () => {
    const bets = betsOf(mixMatch(), noRecord)
    expect(bets).toHaveLength(83 + 30)
    expect(new Set(bets.map((b) => b.kind.group))).toEqual(new Set(BET_GROUPS))
    const ts = byKey(bets, 'resultGoals-1-o2.5')
    expect(ts.kind).toEqual({ group: 'resultGoals', side: 0, over: true, line: '2.5' })
    expect(ts.ours).toBeCloseTo(0.541)
    expect(ts.usual).toBeCloseTo(0.3)
    const book = [1.45, 16.45, 13.4, 4.39, 8.3, 22.45].reduce((s, p) => s + 1 / p, 0) // all six sides of the market
    expect(ts.iddaa).toBeCloseTo(1 / 1.45 / book)
    expect(byKey(bets, 'resultBtts-2-no').ours).toBeCloseTo(0.05)
  })

  it('a mix bet is never a call: no Solid, no "why not", even with a record that held', () => {
    const m = mixMatch()
    const bolds = boldLookup([{ bet: 'resultGoals-1-o2.5', times: '1.6-2', matches: 1817, usual: 26.9, said: 46.7, happened: 48.5 }])
    const whyNots = whyNotLookup([
      { bet: 'resultGoals-2-o2.5', times: '2+', matches: 1304, usual: 8, said: 22, happened: 24, older_matches: 1500, older_said: 22, older_happened: 24 },
    ])
    m.ours.result_goals!['2.5'].over[2] = 0.22 // 1.1 times usual
    const bets = betsOf(m, noRecord, bolds, whyNots)
    const ts = bets.find((b) => b.key === 'resultGoals-1-o2.5')!
    expect(ts.held).toBe(false)
    expect(ts.isCall).toBe(false)
    const answer = callOf(bets)
    expect(answer.call?.kind.group).not.toBe('resultGoals')
    expect(answer.whyNot).toBeNull()
  })

  it('settles on the full-time score, backs the side it names', () => {
    const ft = { ft: [2, 1] as [number, number], ht: [0, 0] as [number, number] }
    expect(landed({ group: 'resultGoals', side: 0, over: true, line: '2.5' }, ft)).toBe(true)
    expect(landed({ group: 'resultGoals', side: 0, over: false, line: '2.5' }, ft)).toBe(false)
    expect(landed({ group: 'resultGoals', side: 0, over: true, line: '2.5' }, { ft: [2, 0], ht: [0, 0] })).toBe(false)
    expect(landed({ group: 'resultBtts', side: 0, yes: true }, ft)).toBe(true)
    expect(landed({ group: 'resultBtts', side: 1, yes: true }, { ft: [0, 0], ht: [0, 0] })).toBe(false)
    expect(backs({ group: 'resultBtts', side: 2, yes: false })).toBe('away')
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
  const sampleBolds = boldLookup(data.bold_record_2021_26)
  const calls = data.matches.map((m) => ({ m, ...callOf(betsOf(m, lookup, sampleBolds)) }))

  it('calls only bold beliefs whose kind held up in the record', () => {
    expect(calls.some((c) => c.call)).toBe(true)
    for (const { call } of calls) {
      if (!call) continue
      expect(call.times).toBeGreaterThanOrEqual(BOLD_TIMES - 1e-9)
      expect(call.ours).toBeGreaterThanOrEqual(BOLD_FLOOR)
      expect(call.bold!.happened).toBeGreaterThanOrEqual(call.bold!.said)
      expect(call.bold!.matches).toBeGreaterThanOrEqual(RECORD_MIN_MATCHES)
    }
  })

  it('shows our likeliest result on every match without a call', () => {
    for (const { call, nearest } of calls) if (!call) expect(nearest?.kind.group).toBe('result')
  })
})

describe('plot twist', () => {
  const record: PlotTwistRecord = {
    seasons: '2021–22 to 2025–26',
    older_seasons: '2014–15 to 2020–21',
    bets: ['htft-1/2', 'htft-2/1'],
    floor: 0.044,
    times: 1.7,
    blind: { matches: 215, landed: 13, usual: 2.4, said: 4.9, happened: 6, low: 3.3, high: 8.8, scrambled: 2.8, by_bet: {} },
    older: { matches: 446, landed: 21, usual: 2.2, said: 4.7, happened: 4.7, low: 3.1, high: 6.3, scrambled: 2.9, by_bet: {} },
  }
  /** Marseille v Nice style: Nice ahead at half time, Marseille win, at 1.9 times usual, priced 21.50. */
  const turned = () => {
    const m = quietMatch()
    m.usual!.htft = { ...m.usual!.htft, '1/2': 0.024, '2/1': 0.024 }
    m.ours.htft = { ...m.ours.htft, '1/2': 0.045, '2/1': 0.046 }
    m.odds.htft = { ...m.odds.htft, '1/2': 19.4, '2/1': 21.5 }
    return m
  }

  it('picks the reversal we give the most times its usual rate, at any price', () => {
    const answer = callOf(betsOf(turned(), noRecord, bolds), plotTwistsHeld(record))
    expect(answer.plotTwist).toMatchObject({ key: 'htft-2/1', odds: 21.5 })
    expect(answer.call).toBeNull() // a plot twist can come on a match with no Solid
  })

  it('needs 4.4% and 1.7 times usual', () => {
    const low = turned()
    low.ours.htft = { ...low.ours.htft, '1/2': 0.043, '2/1': 0.043 } // 1.8 times usual, under 4.4%
    expect(callOf(betsOf(low, noRecord, bolds), true).plotTwist).toBeNull()
    const common = turned()
    common.usual!.htft = { ...common.usual!.htft, '1/2': 0.03, '2/1': 0.03 } // 4.6% is only 1.5 times usual
    expect(callOf(betsOf(common, noRecord, bolds), true).plotTwist).toBeNull()
  })

  it('is only ever a 1/2 or 2/1 reversal', () => {
    const bets = betsOf(turned(), noRecord, bolds)
    expect(bets.filter(isPlotTwist).map((b) => b.key).sort()).toEqual(['htft-1/2', 'htft-2/1'])
    const m = quietMatch()
    m.usual!.htft = { ...m.usual!.htft, '1/0': 0.02 }
    m.ours.htft = { ...m.ours.htft, '1/0': 0.05 }
    expect(betsOf(m, noRecord, bolds).filter(isPlotTwist)).toEqual([])
  })

  it('shows only with a record that lands at what we say, blind and older', () => {
    expect(plotTwistsHeld(record)).toBe(true)
    expect(plotTwistsHeld(undefined)).toBe(false)
    expect(plotTwistsHeld({ ...record, older: { ...record.older, happened: 4.6 } })).toBe(false)
    expect(plotTwistsHeld({ ...record, blind: { ...record.blind, matches: 120 } })).toBe(false)
    expect(plotTwistsHeld({ ...record, floor: 0.035 })).toBe(false) // a record of a looser rule says nothing about this one
    expect(callOf(betsOf(turned(), noRecord, bolds), plotTwistsHeld(undefined)).plotTwist).toBeNull()
  })

  it('shows only in the leagues its record is about', () => {
    const tops = { ...record, leagues: ['fra-1'], league_names: ['Ligue 1'] }
    expect(plotTwistsIn(tops, 'Ligue 1')).toBe(true)
    expect(plotTwistsIn(tops, 'Eliteserien')).toBe(false) // a league the rule failed in shows none
    expect(plotTwistsIn(record, 'Ligue 1')).toBe(false) // a record that names no leagues shows none
    expect(plotTwistsIn({ ...tops, older: { ...record.older, happened: 4.6 } }, 'Ligue 1')).toBe(false)
  })
})

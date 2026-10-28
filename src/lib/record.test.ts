import { describe, expect, it } from 'vitest'
import { SAMPLE } from './sample'
import { RECORD_TABS, axisMaxOf, chanceOf, linesOf, optionsOf, recordPlaceOf, summaryOf, windowOf } from './record'

const rows = SAMPLE.record_said_vs_happened_2021_26

describe('the record', () => {
  it('gives every tab its options, with ids for the address', () => {
    expect(RECORD_TABS.map((t) => optionsOf(t.tab).length)).toEqual([3, 3, 3, 9, 6, 25])
    expect(optionsOf('htft').map((o) => o.id)).toContain('1-2')
    expect(optionsOf('goals').map((o) => o.id)).toEqual(['over2.5', 'under2.5', '0-1', '2-3', '4-5', '6plus'])
  })

  it('finds where a bet’s record lives, and nothing for lines the record does not hold', () => {
    expect(recordPlaceOf({ group: 'goals', over: false, line: '2.5' })).toEqual({ tab: 'goals', option: 'under2.5' })
    expect(recordPlaceOf({ group: 'range', range: '6+' })).toEqual({ tab: 'goals', option: '6plus' })
    expect(recordPlaceOf({ group: 'result', side: 2 })).toEqual({ tab: 'result', option: 'away' })
    expect(recordPlaceOf({ group: 'htft', htft: '0/1' })).toEqual({ tab: 'htft', option: '0-1' })
    expect(recordPlaceOf({ group: 'goals', over: true, line: '3.5' })).toBeNull()
  })

  it('reads the home win bands lowest first, too-early ones marked', () => {
    const lines = linesOf(rows, { group: 'result', side: 0 })
    expect(lines[0]).toMatchObject({ band: '2.5-5%', said: 4, happened: 12.5, matches: 8, tooEarly: true })
    const ten = lines.find((l) => l.band === '10-15%')
    expect(ten).toMatchObject({ said: 12.7, happened: 11, matches: 545, gap: -1.7, tooEarly: false })
    expect(lines.map((l) => l.said)).toEqual([...lines.map((l) => l.said)].sort((a, b) => a - b))
  })

  it('reads Under 2.5 from the Over 2.5 bands, turned around', () => {
    const under = linesOf(rows, { group: 'goals', over: false, line: '2.5' })
    const seventy = under.find((l) => l.band === '70-75%')
    expect(seventy).toMatchObject({ said: 71.8, happened: 59.8, matches: 219, gap: -12 })
  })

  it('counts judged ranges on the mark', () => {
    expect(summaryOf(linesOf(rows, { group: 'result', side: 0 }))).toEqual({ judged: 15, within: 11 })
  })

  it('narrows the window for small chances: 3 points, or a quarter of what we said, never under 1', () => {
    expect([40, 12, 8, 4, 2].map(windowOf)).toEqual([3, 3, 2, 1, 1])
    const twoTwo = linesOf(rows, { group: 'score', home: 2, away: 2 }).find((l) => l.band === '2.5-5%')
    expect(twoTwo).toMatchObject({ said: 4, happened: 5.1, within: false }) // 27% more than we said is a miss
  })

  it("fits the picture's axis to the data, on a round number", () => {
    expect(axisMaxOf(linesOf(rows, { group: 'result', side: 0 }))).toBe(100)
    expect(axisMaxOf(linesOf(rows, { group: 'score', home: 0, away: 0 }))).toBe(25)
  })

  it("reads a match's chance on any bet the record holds", () => {
    const m = SAMPLE.matches[0]
    expect(chanceOf({ group: 'result', side: 0 }, m)).toBe(m.ours.ft[0])
    expect(chanceOf({ group: 'goals', over: false, line: '2.5' }, m)).toBeCloseTo(1 - m.ours.over['2.5'])
    expect(chanceOf({ group: 'score', home: 1, away: 0 }, m)).toBe(m.ours.score_grid_home_rows_away_cols_0to4[1][0])
  })
})

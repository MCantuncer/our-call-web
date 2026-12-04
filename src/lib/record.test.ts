import { describe, expect, it } from 'vitest'
import { SAMPLE } from './sample'
import { RECORD_TABS, linesOf, optionsOf, recordPlaceOf, summaryOf } from './record'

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

  it('counts bands within 3 points and names the one furthest off, judged bands only', () => {
    const summary = summaryOf(linesOf(rows, { group: 'result', side: 0 }))
    expect(summary).toMatchObject({ judged: 15, within: 11 })
    expect(summary.furthest).toMatchObject({ band: '65-70%', said: 67.3, happened: 72 })
  })
})

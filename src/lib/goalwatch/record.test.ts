import { describe, expect, it } from 'vitest'
import fixture from '../../../e2e/fixtures/goalwatch-record.json'
import { liveByRule, matchName, newestFirst, type RecordEntry } from './record'

const entries = fixture.alerts as RecordEntry[]

describe('the goal watch record', () => {
  it('sums each rule as said, happened and usual', () => {
    const live = liveByRule(entries)
    expect(live.ht).toMatchObject({ alerts: 2, happened: 100 })
    expect(live.late).toMatchObject({ alerts: 1, happened: 0 })
    expect(live.n10).toBeUndefined()
    expect(live.ht!.said).toBeCloseTo((100 * (entries[3].said + entries[4].said)) / 2, 6)
  })

  it('leaves open alerts out', () => {
    const open = { ...entries[0], outcome: 'open' as const }
    expect(liveByRule([open]).ft).toBeUndefined()
    expect(newestFirst([open])).toEqual([])
  })

  it('lists the newest kickoff first', () => {
    expect(newestFirst(entries).map((e) => e.id)).toEqual([
      'rennes-brest',
      'trabzonspor-corum',
      'lazio-atalanta',
      'kalamata-levadiakos',
      'besiktas-samsunspor',
    ])
  })

  it('names a match from its clubs, or from its id', () => {
    expect(matchName(entries[4])).toBe('Rennes v Brest')
    expect(matchName({ ...entries[4], names: undefined, id: 'aston-villa-man-utd' })).toBe('Aston Villa v Man Utd')
  })
})

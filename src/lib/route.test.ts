import { describe, expect, it } from 'vitest'
import { hrefOf, matchHref, parseRoute, recordHref } from './route'

describe('parseRoute', () => {
  it('opens the matchday when there is no hash', () => {
    expect(parseRoute('')).toEqual({ section: 'matchday' })
    expect(parseRoute('#')).toEqual({ section: 'matchday' })
  })

  it('reads each section, with or without a slash', () => {
    expect(parseRoute('#record')).toEqual({ section: 'record' })
    expect(parseRoute('#/results')).toEqual({ section: 'results' })
  })

  it('falls back to the matchday for anything it does not know', () => {
    expect(parseRoute('#nowhere')).toEqual({ section: 'matchday' })
    expect(parseRoute('#match=arsenal-man-city')).toEqual({ section: 'matchday' })
  })

  it('round-trips a section through its link', () => {
    expect(parseRoute(hrefOf('record')).section).toBe('record')
  })

  it('keeps the matchday on a day', () => {
    expect(parseRoute('#matchday/2026-11-29')).toEqual({ section: 'matchday', day: '2026-11-29' })
    expect(parseRoute(hrefOf('matchday', '2026-11-30'))).toEqual({ section: 'matchday', day: '2026-11-30' })
    expect(parseRoute('#matchday/tomorrow')).toEqual({ section: 'matchday' })
    expect(parseRoute(hrefOf('results', '2026-11-28'))).toEqual({ section: 'results', day: '2026-11-28' })
  })

  it('opens the record on one bet, with a band lit', () => {
    expect(parseRoute('#record/goals/under2.5/70-75')).toEqual({
      section: 'record',
      record: { tab: 'goals', option: 'under2.5', band: '70-75' },
    })
    expect(parseRoute(recordHref('htft', '1-2'))).toEqual({ section: 'record', record: { tab: 'htft', option: '1-2' } })
    expect(parseRoute('#record')).toEqual({ section: 'record' })
  })

  it('carries the match that sent you to the record', () => {
    const href = recordHref('result', 'home', '45-50', 'arsenal-man-city')
    expect(href).toBe('#record/result/home/45-50/arsenal-man-city')
    expect(parseRoute(href)).toEqual({ section: 'record', record: { tab: 'result', option: 'home', band: '45-50', match: 'arsenal-man-city' } })
    expect(recordHref('result', 'home', undefined, 'arsenal-man-city')).toBe('#record/result/home')
  })

  it('opens a match card', () => {
    expect(parseRoute(matchHref('arsenal-man-city'))).toEqual({ section: 'matchday', match: 'arsenal-man-city' })
    expect(parseRoute('#match/')).toEqual({ section: 'matchday' })
    expect(parseRoute('#match/%E0%A4%A')).toEqual({ section: 'matchday' })
  })
})

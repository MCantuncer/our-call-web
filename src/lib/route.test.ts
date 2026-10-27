import { describe, expect, it } from 'vitest'
import { hrefOf, matchHref, parseRoute } from './route'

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
    expect(parseRoute('#record/2026-11-29')).toEqual({ section: 'record' })
  })

  it('opens a match card', () => {
    expect(parseRoute(matchHref('arsenal-man-city'))).toEqual({ section: 'matchday', match: 'arsenal-man-city' })
    expect(parseRoute('#match/')).toEqual({ section: 'matchday' })
    expect(parseRoute('#match/%E0%A4%A')).toEqual({ section: 'matchday' })
  })
})

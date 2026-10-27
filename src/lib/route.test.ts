import { describe, expect, it } from 'vitest'
import { hrefOf, parseRoute } from './route'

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
})

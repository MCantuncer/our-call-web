import { afterEach, describe, expect, it, vi } from 'vitest'
import { DATA_URL, isMatchday, loadMatchday } from './data'
import { SAMPLE, SAMPLE_NOW } from './sample'

const live = { ...SAMPLE, odds_are_illustrative: false, generated_at: '2026-12-04T14:41:00+00:00' }

function answer(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

afterEach(() => vi.unstubAllGlobals())

describe('loading the lines', () => {
  it('reads the live file from our own function', async () => {
    const fetch = answer(live)
    vi.stubGlobal('fetch', fetch)
    const got = await loadMatchday(undefined, false)
    expect(fetch).toHaveBeenCalledWith(DATA_URL, expect.anything())
    expect(got.fixedNow).toBeNull() // live data runs on the real clock
    expect(got.data.matches).toHaveLength(SAMPLE.matches.length)
  })

  it('fails on an error answer or a file of the wrong shape, so the page says the lines are unavailable', async () => {
    vi.stubGlobal('fetch', answer({ error: 'data token not configured' }, 503))
    await expect(loadMatchday(undefined, false)).rejects.toThrow('503')
    vi.stubGlobal('fetch', answer({ matches: 'nope' }))
    await expect(loadMatchday(undefined, false)).rejects.toThrow('shape')
  })

  it('runs the sample on its own clock', async () => {
    const got = await loadMatchday(undefined, true)
    expect(got.data).toBe(SAMPLE)
    expect(got.fixedNow).toBe(SAMPLE_NOW)
  })

  it('checks the shape it relies on', () => {
    expect(isMatchday(SAMPLE)).toBe(true)
    expect(isMatchday(null)).toBe(false)
    expect(isMatchday({ ...SAMPLE, lines_as_of: 'later' })).toBe(false)
    expect(isMatchday({ ...SAMPLE, matches: [{ id: 'x' }] })).toBe(false)
  })
})

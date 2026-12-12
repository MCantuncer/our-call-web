import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE, SAMPLE_NOW } from '../../lib/sample'
import { useRoute } from '../../lib/useRoute'
import { viewsOf } from '../../lib/views'
import { Matchday } from './Matchday'

const views = viewsOf(SAMPLE)
const show = (day?: string) =>
  render(<Matchday data={SAMPLE} views={views} now={SAMPLE_NOW} day={day} timeZone="Europe/Istanbul" />)

describe('Matchday', () => {
  it('opens on Saturday with its count of calls, Now before the first kickoff', () => {
    show()
    const sat = screen.getByRole('tab', { name: /Sat 28/ })
    expect(sat).toHaveAttribute('aria-selected', 'true')
    expect(sat).toHaveAccessibleName('Sat 28 November, today: 10 Solid, 12 matches')
    expect(screen.getByText(/^Now/)).toHaveTextContent('Now 11:40')
    expect(screen.getByText('lines as of').parentElement).toHaveTextContent('lines as of 11:32')
  })

  it('shows a call with our chance, the usual rate and the price, and "No call" plainly', () => {
    show()
    expect(screen.getByLabelText(/^Solid: .*, ours 41%, usually 26%, 2\.43, happened$/)).toBeInTheDocument()
    expect(screen.getAllByText('No call').length).toBe(2)
  })

  it('shows a played match with its score, the half-time score and whether the call happened', () => {
    show()
    expect(screen.getByRole('link', { name: /^Betis 0, Rayo 1, half time \d-\d$/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Solid: .*, ours 51%, usually 26%, 1\.68, did not happen$/)).toBeInTheDocument()
  })

  it('ends each played call with what happened: a dot if it did, a cross if it did not', () => {
    show()
    const missed = screen.getByLabelText(/^Solid: .*, ours 51%, usually 26%, 1\.68, did not happen$/)
    expect(missed).toHaveClass('md-call-missed')
    expect(missed.querySelector('.md-out-missed')).not.toBeNull()
    const landed = screen.getByLabelText(/^Solid: .*, ours 41%, usually 26%, 2\.43, happened$/)
    expect(landed).toHaveClass('md-call-landed')
    expect(landed.querySelector('.md-out-landed')).not.toBeNull()
  })

  it('keeps a frozen "price too short" from before calls stopped minding the price', () => {
    const data = structuredClone(SAMPLE)
    const m = data.matches.find((x) => x.id === 'everton-liverpool')!
    m.call = { call: null, why_not: null, nearest: 'result-2', short: true, at: '2026-12-04T16:50:00+00:00' }
    render(<Matchday data={data} views={viewsOf(data)} now={SAMPLE_NOW} day="2026-11-29" timeZone="Europe/Istanbul" />)
    expect(screen.getAllByText('price too short')).toHaveLength(1)
  })

  it('no longer stops a call for a short price', () => {
    show('2026-11-29')
    expect(screen.queryByText('price too short')).toBeNull()
  })

  it('puts the chosen day in the address, so Back from a match returns to it', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /Sun 29/ }))
    expect(window.location.hash).toBe('#matchday/2026-11-29')
  })

  it('shows today onward: a played day leaves the strip once its last match has ended', () => {
    // Sunday noon in Istanbul: Saturday is the Results' now.
    render(<Matchday data={SAMPLE} views={views} now={Date.parse('2026-11-29T09:00:00Z')} timeZone="Europe/Istanbul" />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.getAttribute('aria-label')?.split(':')[0])).toEqual(['Sun 29 November, today', 'Mon 30 November'])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
  })

  it('walks the days with the arrow keys, Home and End, the day in the address each time', async () => {
    window.location.hash = ''
    // The page follows the address, as in the app.
    const Routed = () => <Matchday data={SAMPLE} views={views} now={SAMPLE_NOW} day={useRoute().day} timeZone="Europe/Istanbul" />
    render(<Routed />)
    const strip = screen.getByRole('tablist', { name: 'Match days' })
    expect(screen.getByRole('tab', { name: /^Sat 28/ })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tab', { name: /^Sun 29/ })).toHaveAttribute('tabindex', '-1')
    const selected = (name: RegExp) => waitFor(() => expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true'))
    fireEvent.keyDown(strip, { key: 'ArrowRight' })
    expect(window.location.hash).toBe('#matchday/2026-11-29')
    await selected(/^Sun 29/)
    fireEvent.keyDown(strip, { key: 'End' })
    expect(window.location.hash).toBe('#matchday/2026-11-30')
    await selected(/^Mon 30/)
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Mon 30/ })).toHaveFocus())
    fireEvent.keyDown(strip, { key: 'Home' })
    expect(window.location.hash).toBe('#matchday/2026-11-28')
    await selected(/^Sat 28/)
    window.location.hash = ''
  })

  it('opens a match from its row', () => {
    show()
    expect(screen.getByRole('link', { name: /^Betis 0, Rayo 1/ })).toHaveAttribute('href', '#match/betis-vallecano')
  })

  it('filters by league', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /Süper Lig/ }))
    const rows = screen.getAllByRole('listitem').filter((li) => li.classList.contains('md-row'))
    expect(rows).toHaveLength(2)
  })

  it('shows only matches with a Solid call when the Solid plate is on, and remembers it', () => {
    window.localStorage.clear()
    const { unmount } = show()
    const rows = () => screen.getAllByRole('listitem').filter((li) => li.classList.contains('md-row'))
    expect(rows()).toHaveLength(12)
    fireEvent.click(screen.getByRole('button', { name: /^Solid/ }))
    expect(screen.getByRole('button', { name: /^Solid/ })).toHaveAttribute('aria-pressed', 'true')
    expect(rows()).toHaveLength(10)
    expect(screen.queryByText('No call')).toBeNull()
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('All 10')
    unmount()
    show()
    expect(screen.getByRole('button', { name: /^Solid/ })).toHaveAttribute('aria-pressed', 'true')
    window.localStorage.clear()
  })

  it('reads the old "Calls only" setting as the Solid plate', () => {
    window.localStorage.clear()
    window.localStorage.setItem('oc-calls-only', '1')
    show()
    expect(screen.getByRole('button', { name: /^Solid/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Why not/ })).toHaveAttribute('aria-pressed', 'false')
    window.localStorage.clear()
  })

  describe('with a "why not"', () => {
    // The sample predates "why not" calls: lend one match a why not from its own bets.
    const withWhyNot = () => {
      const lent = new Map(views)
      const [id, view] = [...views].find(([, v]) => v.answer.call && v.match.date === '2026-11-28')!
      const why = view.bets.find((b) => b.kind.group === 'htft' && b !== view.answer.call)!
      lent.set(id, { ...view, answer: { ...view.answer, whyNot: why } })
      return { lent }
    }

    it('names both kinds for the row, each once, and counts them on the day', () => {
      window.localStorage.clear()
      const { lent } = withWhyNot()
      const { container } = render(<Matchday data={SAMPLE} views={lent} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
      expect(screen.getByRole('tab', { name: /Sat 28/ })).toHaveAccessibleName('Sat 28 November, today: 10 Solid, 1 Why not, 12 matches')
      // The column head says "Solid" once for the board; the row says it to screen readers, and "Why not" on phones.
      const row = container.querySelector<HTMLElement>('.md-row-both')!
      expect(within(row).getByLabelText(/^Solid: /)).toBeInTheDocument()
      expect(row).toHaveTextContent('Why not')
      expect(row.querySelector('.usual-line-arc')).not.toBeNull()
      expect(screen.getByLabelText(/^Why not, the sharper version: /)).toBeInTheDocument()
    })

    it('shows only matches with a why not when that plate is on, the Solid stepping back', () => {
      window.localStorage.clear()
      const { lent } = withWhyNot()
      const { container } = render(<Matchday data={SAMPLE} views={lent} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
      fireEvent.click(screen.getByRole('button', { name: /^Why not/ }))
      const rows = container.querySelectorAll('.md-row')
      expect(rows).toHaveLength(1)
      expect(rows[0]).not.toHaveTextContent('Solid')
      expect(rows[0].querySelector('.usual-line-ghost')).not.toBeNull()
      window.localStorage.clear()
    })
  })

  describe('with a plot twist', () => {
    // The sample predates plot twists: lend one Saturday match without a Solid a twist from its own bets.
    const withTwist = () => {
      const lent = new Map(views)
      const [id, view] = [...views].find(([, v]) => !v.answer.call && v.match.date === '2026-11-28')!
      const twist = view.bets.find((b) => b.key === 'htft-2/1')!
      lent.set(id, { ...view, answer: { ...view.answer, plotTwist: twist } })
      return { lent, id }
    }

    it('shows no Plot twist plate or day mark on a day without one', () => {
      window.localStorage.clear()
      show()
      expect(screen.queryByRole('button', { name: /^Plot twist/ })).toBeNull()
      expect(document.querySelector('.md-day-tw')).toBeNull()
    })

    it('gives the twist its own line, named once, with a tenth on our chance, and counts it on the day', () => {
      window.localStorage.clear()
      const { lent } = withTwist()
      const { container } = render(<Matchday data={SAMPLE} views={lent} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
      expect(screen.getByRole('tab', { name: /Sat 28/ })).toHaveAccessibleName(
        'Sat 28 November, today: 10 Solid, 1 Plot twist, 12 matches',
      )
      const row = container.querySelector<HTMLElement>('.md-row-tw')!
      expect(row).toHaveClass('md-row-tw-alone')
      const line = within(row).getByLabelText(/^Plot twist: Half-time\/full-time \S+, if \S+ lead at half time, \S+ come back to win, /)
      expect(line).toHaveClass('md-call-tw')
      expect(line).toHaveTextContent(/Plot twist/)
      expect(line.querySelector('.md-ours')?.textContent).toMatch(/^\d+(\.\d)?%$/)
      expect(row).not.toHaveTextContent('No call') // the twist is the row's call
      expect(row.querySelector('.usual-line-twist')).not.toBeNull()
    })

    it('shows only matches with a twist when its plate is on, and remembers it', () => {
      window.localStorage.clear()
      const { lent, id } = withTwist()
      const { container, unmount } = render(<Matchday data={SAMPLE} views={lent} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
      fireEvent.click(screen.getByRole('button', { name: /^Plot twist/ }))
      const rows = container.querySelectorAll('.md-row')
      expect(rows).toHaveLength(1)
      expect(rows[0].querySelector('.md-open')).toHaveAttribute('href', `#match/${id}`)
      expect(window.localStorage.getItem('oc-kinds')).toBe('twist')
      unmount()
      render(<Matchday data={SAMPLE} views={lent} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
      expect(screen.getByRole('button', { name: /^Plot twist/ })).toHaveAttribute('aria-pressed', 'true')
      window.localStorage.clear()
    })

    it('reads the plates saved before plot twists', () => {
      window.localStorage.clear()
      window.localStorage.setItem('oc-kinds', 'both')
      show()
      expect(screen.getByRole('button', { name: /^Solid/ })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('button', { name: /^Why not/ })).toHaveAttribute('aria-pressed', 'true')
      window.localStorage.clear()
    })
  })

  it('heads the line with the usual rate and where a bold belief starts', () => {
    const { container } = show('2026-11-30')
    expect(screen.getByRole('tab', { name: /Mon 30/ })).toHaveAttribute('aria-selected', 'true')
    expect(container.querySelector('.md-colhead')).toHaveTextContent('usual×1.3')
    expect(container.querySelectorAll('.pen-ring')).toHaveLength(0) // the pen waits for results
  })
})

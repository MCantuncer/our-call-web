import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE, SAMPLE_NOW } from '../../lib/sample'
import { viewsOf } from '../../lib/views'
import { Matchday } from './Matchday'

const views = viewsOf(SAMPLE)
const show = (day?: string) =>
  render(<Matchday data={SAMPLE} views={views} now={SAMPLE_NOW} day={day} timeZone="Europe/Istanbul" mode="results" />)

describe('Results', () => {
  it('heads with every settled call: what happened, what we said, what came back', () => {
    show()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Results')
    expect(screen.getByText(/^Sat 28 – Mon 30 Nov/)).toHaveTextContent('Sat 28 – Mon 30 Nov · all 34 played')
    const head = within(screen.getByRole('banner'))
    expect(head.getByText('happened').previousSibling).toHaveTextContent('11 / 21')
    expect(head.getByText('we said').previousSibling).toHaveTextContent('8.1')
    expect(head.getByText(/back from/).previousSibling).toHaveTextContent('26.28')
  })

  it('scores the day under its tab: Solids lit to what happened, the box score and the leagues', () => {
    show('2026-11-28')
    const card = within(screen.getByRole('region', { name: 'Sat 28 Nov scorecard' }))
    const solid = card.getByRole('img', { name: /^Solid: \d+ of \d+ happened, we said \d+\.\d\d, [+\u2212]\d+\.\d\d$/ })
    expect(solid).toBeInTheDocument()
    expect(card.getByRole('row', { name: /^Why not/ })).toBeInTheDocument()
    expect(card.getByRole('row', { name: /^No call/ })).toBeInTheDocument()
    expect(card.getByRole('row', { name: /^Goals/ })).toBeInTheDocument()
    expect(card.getByText('Leagues')).toBeInTheDocument()
  })

  it('opens on the latest day, without Now', () => {
    show()
    expect(screen.getByRole('tab', { name: /Mon 30/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText(/^Now/)).toBeNull()
    expect(screen.getByText(/^Final · all/)).toHaveTextContent('Final · all 5 played')
  })

  it('opens on the last day with a settled call, and names a day without one plainly', () => {
    // Monday's calls taken away: it has played matches, but nothing was called on it.
    const quiet = new Map(
      [...views].map(([id, v]) =>
        v.match.date === '2026-11-30' ? [id, { ...v, answer: { ...v.answer, call: null, whyNot: null, plotTwist: null } }] : [id, v],
      ),
    )
    render(<Matchday data={SAMPLE} views={quiet} now={SAMPLE_NOW} timeZone="Europe/Istanbul" mode="results" />)
    expect(screen.getByRole('tab', { name: /^Sun 29/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: /^Mon 30/ })).toHaveAccessibleName('Mon 30 November: No calls, 5 played')
  })

  it('tells each day what we said and what happened, with its month', () => {
    show()
    expect(screen.getByRole('tab', { name: /^Sat 28/ })).toHaveAccessibleName('Sat 28 November, today: Solid 5 of 10 happened, 12 played')
  })

  it('shows each score and whether each call happened', () => {
    show('2026-11-28')
    expect(screen.getByRole('link', { name: /^Betis 0, Rayo 1, half time \d-\d$/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Solid: .*, ours 41%, usually 26%, 2\.43, happened$/)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Solid: .*, ours 51%, usually 26%, 1\.68, did not happen$/)).toBeInTheDocument()
  })

  it('rings one call with the pen: the best-priced one that happened', () => {
    const { container } = show('2026-11-28')
    const rings = container.querySelectorAll('.pen-ring')
    expect(rings).toHaveLength(1)
    expect(rings[0].closest('li')).toHaveTextContent('Málaga')
  })

  it('opens a played row’s strip in place on a tap, and closes it on the next', async () => {
    show('2026-11-28')
    const row = screen.getByRole('link', { name: /^Betis 0, Rayo 1, half time \d-\d$/ })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    const strip = document.getElementById(row.getAttribute('aria-controls')!)!
    expect(within(strip).getByRole('img', { name: /^Betis 0, Rayo 1, half time \d-\d/ })).toBeInTheDocument()
    expect(within(strip).getByRole('link', { name: 'Open match' })).toHaveAttribute('href', row.getAttribute('href'))
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(row).not.toHaveAttribute('aria-controls')
  })
})

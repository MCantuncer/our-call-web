import { render, screen } from '@testing-library/react'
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
    expect(screen.getByText('happened').previousSibling).toHaveTextContent('10 / 19')
    expect(screen.getByText('we said').previousSibling).toHaveTextContent('7.3')
    expect(screen.getByText(/back from/).previousSibling).toHaveTextContent('24.23')
  })

  it('opens on the latest day, without Now', () => {
    show()
    expect(screen.getByRole('tab', { name: /Mon 30/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText(/^Now/)).toBeNull()
    expect(screen.getByText(/^Final · all/)).toHaveTextContent('Final · all 5 played')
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
})

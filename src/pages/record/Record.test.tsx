import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE } from '../../lib/sample'
import { Record } from './Record'

describe('Record', () => {
  it('opens on the home win, said and happened for every band', () => {
    render(<Record data={SAMPLE} />)
    expect(screen.getByText(/Every match/)).toHaveTextContent('Every match, 2021–22 to 2025–26 · 17,557 matches')
    expect(screen.getByRole('link', { name: 'Match result' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '1 home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('bands within 3 points').previousSibling).toHaveTextContent('11 / 15')
    expect(screen.getAllByText('too early')).toHaveLength(4)
  })

  it('lights the band a match card sent you to', () => {
    render(<Record data={SAMPLE} place={{ tab: 'goals', option: 'under2.5', band: '70-75' }} />)
    expect(screen.getByRole('link', { name: 'Under 2.5' })).toHaveAttribute('aria-current', 'page')
    const lit = screen.getByRole('listitem', { current: true })
    expect(lit).toHaveTextContent('70–75%said 71.8% happened 59.8%−12.0')
  })

  it('falls back to the first tab and option for an address it does not know', () => {
    render(<Record data={SAMPLE} place={{ tab: 'corners', option: 'x' }} />)
    expect(screen.getByRole('link', { name: '1 home' })).toHaveAttribute('aria-current', 'page')
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE, SAMPLE_NOW } from '../../lib/sample'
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
    expect(sat).toHaveTextContent('10 calls in 12')
    expect(screen.getByText(/^Now/)).toHaveTextContent('Now 11:40')
    expect(screen.getByText('lines as of').parentElement).toHaveTextContent('lines as of 11:32')
  })

  it('shows a call with our chance, the usual rate and the price, and "No call" plainly', () => {
    show()
    expect(screen.getByLabelText(/: ours 41%, usually 26%, 2\.43$/)).toBeInTheDocument()
    expect(screen.getAllByText('No call').length).toBe(2)
  })

  it('marks a No call that only a short price stopped', () => {
    show('2026-11-29')
    expect(screen.getAllByText('price too short')).toHaveLength(1)
  })

  it('puts the chosen day in the address, so Back from a match returns to it', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /Sun 29/ }))
    expect(window.location.hash).toBe('#matchday/2026-11-29')
  })

  it('opens a match from its row', () => {
    show()
    expect(screen.getByRole('link', { name: 'Betis v Rayo' })).toHaveAttribute('href', '#match/betis-vallecano')
  })

  it('filters by league', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /Süper Lig/ }))
    const rows = screen.getAllByRole('listitem').filter((li) => li.classList.contains('md-row'))
    expect(rows).toHaveLength(2)
  })

  it('shows only matches with a call when "Calls only" is on, and remembers it', () => {
    window.localStorage.clear()
    const { unmount } = show()
    const rows = () => screen.getAllByRole('listitem').filter((li) => li.classList.contains('md-row'))
    expect(rows()).toHaveLength(12)
    fireEvent.click(screen.getByRole('button', { name: 'Calls only' }))
    expect(screen.getByRole('button', { name: 'Calls only' })).toHaveAttribute('aria-pressed', 'true')
    expect(rows()).toHaveLength(10)
    expect(screen.queryByText('No call')).toBeNull()
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('All 10')
    unmount()
    show()
    expect(screen.getByRole('button', { name: 'Calls only' })).toHaveAttribute('aria-pressed', 'true')
    window.localStorage.clear()
  })

  it('heads the line with the usual rate and where a bold belief starts', () => {
    const { container } = show('2026-11-30')
    expect(screen.getByRole('tab', { name: /Mon 30/ })).toHaveAttribute('aria-selected', 'true')
    expect(container.querySelector('.md-colhead')).toHaveTextContent('usual×1.3')
    expect(container.querySelectorAll('.pen-ring')).toHaveLength(0) // the pen waits for results
  })
})

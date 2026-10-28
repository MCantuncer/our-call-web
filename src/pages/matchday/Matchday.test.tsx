import { fireEvent, render, screen, within } from '@testing-library/react'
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
    expect(sat).toHaveTextContent('7 bets in 12')
    expect(screen.getByText(/^Now/)).toHaveTextContent('Now 11:40')
    expect(screen.getByText('lines as of').parentElement).toHaveTextContent('lines as of 11:32')
  })

  it('shows a call with its odds and our chance, and "No bet" plainly', () => {
    show()
    expect(screen.getByLabelText('Under 2.5 at 2.47, ours 53%')).toBeInTheDocument()
    expect(screen.getAllByText('No bet').length).toBe(5)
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

  it('strikes the call the record corrects: Espanyol–Getafe on Monday', () => {
    show('2026-11-30')
    expect(screen.getByRole('tab', { name: /Mon 30/ })).toHaveAttribute('aria-selected', 'true')
    const corrected = screen.getByLabelText(/No bet\. Under 2\.5: ours 73%, but bets like it happened 60%, under the 65%/)
    expect(within(corrected).getByText('60%')).toBeInTheDocument()
  })
})

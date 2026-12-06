import { render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MatchdayData } from '../../lib/football'
import { SAMPLE } from '../../lib/sample'
import { viewsOf } from '../../lib/views'
import { TwistRecord } from './TwistRecord'

const data = JSON.parse(readFileSync('e2e/fixtures/twist-matchday.json', 'utf8')) as MatchdayData

describe('TwistRecord', () => {
  it('shows each era as said and happened, then the site’s own settled twists as too early', () => {
    render(<TwistRecord data={data} views={viewsOf(data)} />)
    const list = screen.getByRole('list', { name: 'Plot twists' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Live: said 5.0%, happened 50.0%, 2 plot twists, too early',
      '2021–26: said 4.9%, happened 6.0%, 215 plot twists, on the mark',
      '2014–21: said 4.7%, happened 4.7%, 446 plot twists, on the mark',
    ])
  })

  it('is left out of files from before plot twists', () => {
    const { container } = render(<TwistRecord data={SAMPLE} views={viewsOf(SAMPLE)} />)
    expect(container).toBeEmptyDOMElement()
  })
})

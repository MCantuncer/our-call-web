import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LinesState } from './LinesState'

describe('LinesState', () => {
  it('says plainly when the lines cannot load, and tries again on a tap', () => {
    const retry = vi.fn()
    render(<LinesState kind="unavailable" onRetry={retry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Lines unavailable')
    act(() => screen.getByRole('button', { name: 'Try again' }).click())
    expect(retry).toHaveBeenCalledOnce()
  })

  it('shows the loading line while they load', () => {
    render(<LinesState kind="loading" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading the lines')
  })
})

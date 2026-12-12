import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(() => {
  window.location.hash = ''
})

describe('App', () => {
  it('loads the lines, then opens on the matchday, with the section marked in both navs', async () => {
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading the lines')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Matchday')
    const current = screen.getAllByRole('link', { current: 'page' })
    expect(current).toHaveLength(2)
    current.forEach((a) => expect(a).toHaveTextContent('Matchday'))
  })

  it('follows the address to another section', async () => {
    render(<App />)
    await screen.findByRole('heading', { level: 1 })
    act(() => {
      window.location.hash = '#record'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Record')
  })

  it('sends a played day on the Matchday to its Results, with no new history step', async () => {
    window.location.hash = '#matchday/2026-11-27'
    const steps = window.history.length
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Results')
    expect(window.location.hash).toBe('#results/2026-11-27')
    expect(window.history.length).toBe(steps)
    screen.getAllByRole('link', { current: 'page' }).forEach((a) => expect(a).toHaveTextContent('Results'))
  })

  it('keeps a day still ahead on the Matchday', async () => {
    window.location.hash = '#matchday/2026-11-29'
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Matchday')
    expect(window.location.hash).toBe('#matchday/2026-11-29')
    expect(screen.getByRole('tab', { name: /^Sun 29/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('switches the theme from the top bar', () => {
    render(<App />)
    act(() => screen.getByRole('button', { name: 'Switch to the light theme' }).click())
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to the dark theme' })).toBeInTheDocument()
  })
})

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so scrolling is a no-op here.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
Element.prototype.scrollIntoView = vi.fn()

// Vitest runs without globals, so Testing Library's automatic cleanup never registers. Unmount every
// render after each test, or a polling query can update React after jsdom is gone and fail the run
// with an unhandled "window is not defined".
afterEach(() => {
  cleanup()
})

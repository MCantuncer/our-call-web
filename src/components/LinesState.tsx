import { ArrowClockwise } from '@phosphor-icons/react'
import './LinesState.css'

/** The screen while the lines load, and when they can't: never a blank page, never old numbers dressed as live. */
export function LinesState({ kind, onRetry }: { kind: 'loading' | 'unavailable'; onRetry?: () => void }) {
  if (kind === 'loading') {
    return (
      <div className="ls" role="status">
        <span className="ls-line" aria-hidden="true">
          <i />
        </span>
        <p className="ls-quiet">Loading the lines</p>
      </div>
    )
  }
  return (
    <div className="ls" role="alert">
      <span className="ls-line ls-line-still" aria-hidden="true">
        <i />
      </span>
      <h1>Lines unavailable</h1>
      <p className="ls-quiet">We couldn't load today's matches. Try again in a minute.</p>
      {onRetry ? (
        <button type="button" className="ls-retry" onClick={onRetry}>
          <ArrowClockwise size={18} aria-hidden="true" />
          Try again
        </button>
      ) : null}
    </div>
  )
}

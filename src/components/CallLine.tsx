import type { CSSProperties } from 'react'
import { CALL_MARGIN, type Bet } from '../lib/bets'

const pct = (x: number) => Math.round(x * 100)

/**
 * The call's line, drawn to scale: what the odds need (the upright tick), +3, and ours (the dot, or a ring for
 * "No bet"). Under it on the same scale, the record for bets like this: the ring is what we said, the dot what
 * happened, so a band that ran short of the need shows it plainly.
 */
export function CallLine({ bet }: { bet: Bet }) {
  const plus = bet.need + CALL_MARGIN / 100
  const points = [bet.need, plus, bet.ours]
  const said = bet.record ? bet.record.said / 100 : null
  const happened = bet.record ? bet.record.happened / 100 : null
  if (said !== null && happened !== null) points.push(said, happened)
  const lo = Math.min(...points) - 0.035
  const hi = Math.max(...points) + 0.035
  const x = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`
  const at = (v: number, top: number): CSSProperties => ({ left: x(v), top })
  const span = (a: number, b: number, top: number): CSSProperties => ({
    left: x(Math.min(a, b)),
    width: `calc(${x(Math.max(a, b))} - ${x(Math.min(a, b))})`,
    top,
  })

  const y1 = 30
  const y2 = 66
  return (
    <div className="call-line" style={{ height: said !== null ? 82 : 56 }} aria-hidden="true">
      <i className="call-line-track" style={{ top: y1 }} />
      <i className="call-line-need" style={{ left: x(bet.need), top: y1 - 12, height: said !== null ? y2 - y1 + 24 : 24 }} />
      <i className="call-line-plus" style={{ left: x(plus), top: y1 - 8 }} />
      <span className="call-line-label call-line-label-need" style={at(bet.need, 0)}>
        needs <b className="num">{pct(bet.need)}%</b>
      </span>
      <span className="call-line-label call-line-label-plus num" style={at(plus, 0)}>
        +{CALL_MARGIN}
      </span>
      {bet.isCall ? (
        <>
          <i className="call-line-thread" style={span(bet.need, plus, y1)} />
          <i className="call-line-beam" style={span(plus, bet.ours, y1 - 6.5)} />
          <i className="call-line-dot" style={at(bet.ours, y1)} />
        </>
      ) : (
        <i className="call-line-ring" style={at(bet.ours, y1)} />
      )}
      <span className="call-line-label call-line-label-ours" style={at(bet.ours, y1 + 9)}>
        ours <b className="num">{pct(bet.ours)}%</b>
      </span>
      {said !== null && happened !== null ? (
        <>
          <i className="call-line-track call-line-track-record" style={{ top: y2 }} />
          <i className="call-line-thread call-line-thread-record" style={span(said, happened, y2)} />
          <i className="call-line-ring" style={at(said, y2)} />
          <i className={happened < bet.need ? 'call-line-happened call-line-happened-short' : 'call-line-happened'} style={at(happened, y2)} />
        </>
      ) : null}
    </div>
  )
}

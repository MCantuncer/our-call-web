import type { CSSProperties } from 'react'
import { BOLD_TIMES, type Bet } from '../lib/bets'

const pct = (x: number) => Math.round(x * 100)

/**
 * The call's line, drawn to scale: how often this happens in the league (the upright tick), 1.3 times that, where a
 * bold belief starts, and ours (the dot, or a ring for "No call"). Under it on the same scale, how our bold beliefs
 * like this one did: the ring is what we said, the dot what happened.
 */
export function CallLine({ bet }: { bet: Bet }) {
  if (bet.usual === null) return null
  const usual = bet.usual
  const bold = Math.min(usual * BOLD_TIMES, 1)
  const points = [usual, bold, bet.ours]
  const said = bet.bold ? bet.bold.said / 100 : null
  const happened = bet.bold ? bet.bold.happened / 100 : null
  if (said !== null && happened !== null) points.push(said, happened)
  const lo = Math.max(0, Math.min(...points) - 0.035)
  const hi = Math.min(1, Math.max(...points) + 0.035)
  const x = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`
  const at = (v: number, top: number): CSSProperties => ({ left: x(v), top })
  const span = (a: number, b: number, top: number): CSSProperties => ({
    left: x(Math.min(a, b)),
    width: `calc(${x(Math.max(a, b))} - ${x(Math.min(a, b))})`,
    top,
  })

  const y1 = 30
  const y2 = 66
  const lower = said !== null && happened !== null
  return (
    <div className="call-line" style={{ height: lower ? 102 : 56 }} aria-hidden="true">
      <i className="call-line-track" style={{ top: y1 }} />
      <i className="call-line-need" style={{ left: x(usual), top: y1 - 12, height: lower ? y2 - y1 + 24 : 24 }} />
      <i className="call-line-plus" style={{ left: x(bold), top: y1 - 8 }} />
      <span className="call-line-label call-line-label-need" style={at(usual, 0)}>
        usual <b className="num">{pct(usual)}%</b>
      </span>
      <span className="call-line-label call-line-label-plus num" style={at(bold, 0)}>
        ×{BOLD_TIMES}
      </span>
      {bet.isCall ? (
        <>
          <i className="call-line-thread" style={span(usual, bold, y1)} />
          <i className="call-line-beam" style={span(bold, bet.ours, y1 - 6.5)} />
          <i className="call-line-dot" style={at(bet.ours, y1)} />
        </>
      ) : (
        <i className="call-line-ring" style={at(bet.ours, y1)} />
      )}
      <span className="call-line-label call-line-label-ours" style={at(bet.ours, y1 + 9)}>
        ours <b className="num">{pct(bet.ours)}%</b>
      </span>
      {lower ? (
        <>
          <i className="call-line-track call-line-track-record" style={{ top: y2 }} />
          <i className="call-line-thread call-line-thread-record" style={span(said, happened, y2)} />
          <i className="call-line-ring" style={at(said, y2)} />
          <i className={happened < said ? 'call-line-happened call-line-happened-short' : 'call-line-happened'} style={at(happened, y2)} />
          <span className="call-line-legend" style={{ top: y2 + 14 }}>
            <i className="call-line-ring" />
            said
            <i className="call-line-happened" />
            happened
          </span>
        </>
      ) : null}
    </div>
  )
}

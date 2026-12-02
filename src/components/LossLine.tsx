import type { Match, Team } from '../lib/football'
import { fmtXg, type LossEvent, type LossGoals, type LossLine as Line, type LossPair } from '../lib/lossLine'
import './LossLine.css'

const ink = (i: 0 | 1, ours: 0 | 1 | null) => (ours === null ? 'n' : ours === i ? 'o' : 't')

function CrestMark({ match, side, className = '' }: { match: Match; side: Team; className?: string }) {
  return <img className={`lx-cr ${className}`.trim()} src={match[side].crest} alt="" width={13} height={13} />
}

/**
 * A home-visitor pair drawn as a mirrored bar out from a halfway tick: each side's bar is as long as its share of the
 * larger figure, so every pair is the same width. A hollow ball at the tip is expected goals, a solid one shots on
 * target. Our side is drawn heavier.
 */
function PairMark({ pair }: { pair: LossPair }) {
  const max = Math.max(pair.values[0], pair.values[1])
  const reach = (v: number) => (max > 0 && v > 0 ? 3 + 8 * (v / max) : 0)
  const r = pair.kind === 'xg' ? 2.2 : 2
  const side = (i: 0 | 1) => {
    const d = reach(pair.values[i])
    if (!d) return null
    const cls = ink(i, pair.ours)
    const heavy = cls === 'o'
    const cx = i === 0 ? 15 - d : 18 + d
    const [x0, x1] = i === 0 ? [cx + r + 0.7, 15] : [18, cx - r - 0.7]
    return (
      <g className={`lx-side lx-${cls}`}>
        {x1 > x0 ? <rect className="lx-bar" x={x0} y={heavy ? 5 : 5.5} width={x1 - x0} height={heavy ? 2 : 1} /> : null}
        <circle className={pair.kind === 'xg' ? 'lx-tip lx-tip-r' : 'lx-tip lx-tip-d'} cx={cx} cy={6} r={r} />
      </g>
    )
  }
  return (
    <svg className="lx-mk" width={33} height={12} viewBox="0 0 33 12" aria-hidden="true">
      <title>{pair.kind === 'xg' ? 'expected goals' : 'shots on target'}</title>
      <rect className="lx-half" x={16} y={1} width={1} height={10} />
      {side(0)}
      {side(1)}
    </svg>
  )
}

function Pair({ pair }: { pair: LossPair }) {
  const fmt = (v: number) => (pair.kind === 'xg' ? fmtXg(v) : String(v))
  return (
    <span className="lx-pair">
      <span className={`num lx-${ink(0, pair.ours)}`}>{fmt(pair.values[0])}</span>
      <PairMark pair={pair} />
      <span className={`num lx-${ink(1, pair.ours)}`}>{fmt(pair.values[1])}</span>
    </span>
  )
}

function Event({ event, match }: { event: LossEvent; match: Match }) {
  return (
    <span className="lx-f lx-ev">
      {event.type === 'red' ? (
        <span className="lx-booked">
          <CrestMark match={match} side={event.side} />
          <svg className="lx-card" width={8} height={10} viewBox="0 0 8 10" aria-hidden="true">
            <title>red card</title>
            <rect x={1.3} y={0.9} width={5.4} height={7.6} rx={1} transform="rotate(14 4 4.7)" />
          </svg>
        </span>
      ) : (
        <>
          <CrestMark match={match} side={event.side} />
          <svg className="lx-pen" width={16} height={14} viewBox="0 0 16 14" aria-hidden="true">
            <title>penalty scored</title>
            <path className="lx-pen-net" d="M4.5 1.5h9.5v7.5M2 3.5l2.5-2M12 3.5l2-2" />
            <path className="lx-pen-line" d="M0 10.5h16" />
            <path className="lx-pen-frame" d="M2 10.5V3.5h10v7" />
            <circle className="lx-pen-ball" cx={9.4} cy={8.6} r={1.75} />
            <circle className="lx-pen-spot" cx={7} cy={13} r={1} />
          </svg>
        </>
      )}
      <span className="num lx-min">{event.min}′</span>
    </span>
  )
}

function Goals({ goals, match }: { goals: LossGoals; match: Match }) {
  const under = goals.xg < Number(goals.line)
  return (
    <span className="lx-f lx-goal">
      <span className="lx-k">xG</span>
      {goals.team ? (
        <CrestMark match={match} side={goals.team} />
      ) : (
        <span className="lx-both">
          <CrestMark match={match} side="home" />
          <CrestMark match={match} side="away" />
        </span>
      )}
      <span className="num lx-o">{fmtXg(goals.xg)}</span>
      {goals.range ? (
        <span className="lx-range">
          <svg className="lx-brk" width={4} height={13} viewBox="0 0 4 13" aria-hidden="true">
            <path d="M3.4 1.2C2.2 1.1 1.5 1.3 1.4 2.2c-.1 3-.1 5.8 0 8.6.1.9.8 1.1 2 1" />
          </svg>
          <span className="num">{goals.line}</span>
          <svg className="lx-brk" width={4} height={13} viewBox="0 0 4 13" aria-hidden="true">
            <path d="M.6 1.2c1.2-.1 1.9.1 2 1 .1 3 .1 5.8 0 8.6-.1.9-.8 1.1-2 1" />
          </svg>
        </span>
      ) : (
        <>
          <svg className="lx-than" width={8} height={10} viewBox="0 0 8 10" aria-hidden="true">
            <path d={under ? 'M6.4 1.6C4.6 2.9 3.2 4 1.7 5.1c1.6 1 3 2.1 4.8 3.4' : 'M1.6 1.6C3.4 2.9 4.8 4 6.3 5.1c-1.6 1-3 2.1-4.8 3.4'} />
          </svg>
          <span className="num lx-n">{goals.line}</span>
        </>
      )}
    </span>
  )
}

/**
 * How a lost call was lost, read like the score above it: the home crest, each pair as a mirrored bar, the visitor
 * crest. An event (our red card, their penalty) leads; a goal bet reads its expected goals against its line.
 */
export function LossLine({ line, match, className = '' }: { line: Line; match: Match; className?: string }) {
  return (
    <span className={`lx-line ${className}`.trim()} role="note" aria-label={`How it was lost: ${line.words}`}>
      <span className="lx-in" aria-hidden="true">
        {line.event ? <Event event={line.event} match={match} /> : null}
        {line.pairs.length ? (
          <span className="lx-f lx-duel">
            {line.pairs[0].kind === 'xg' ? <span className="lx-k">xG</span> : null}
            <CrestMark match={match} side="home" className="lx-cr-h" />
            {line.pairs.map((p) => (
              <Pair key={p.kind} pair={p} />
            ))}
            <CrestMark match={match} side="away" className="lx-cr-a" />
          </span>
        ) : null}
        {line.goals ? <Goals goals={line.goals} match={match} /> : null}
      </span>
    </span>
  )
}

import { ArrowRight } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Match, Team } from '../lib/football'
import { fmtXg, type Minutes } from '../lib/lossLine'
import { matchHref } from '../lib/route'
import './HowItWent.css'

/** "45+7" -> 45, placed on a 0-90 line (stoppage time stays at its half's end). */
const minuteOf = (min: string) => parseInt(min, 10)
const at = (min: string) => (Math.min(90, Math.max(0, minuteOf(min))) / 90) * 100

/**
 * Plays the strip once, the first time most of it is in view above the bottom dock: held at the start until then. Under reduced motion, or
 * without IntersectionObserver, it simply shows at rest.
 */
function usePlayOnce(on: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<'rest' | 'wait' | 'play'>('rest')
  useLayoutEffect(() => {
    if (!on || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    setPhase('wait')
  }, [on])
  useEffect(() => {
    const el = ref.current
    if (phase !== 'wait' || !el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPhase('play')
          io.disconnect()
        }
      },
      // The bottom 110px are the dock on phones: a strip under it is not yet seen.
      { threshold: 0.75, rootMargin: '0px 0px -110px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [phase])
  return { ref, cls: phase === 'rest' ? '' : ` hw-${phase}` }
}

const WINDOW: Record<Minutes, [number, number]> = { firstHalf: [0, 45], secondHalf: [45, 90], match: [0, 90] }

interface Placed {
  type: 'red' | 'pen'
  side: Team
  min: string
  scored?: boolean
  p: number
  flip: boolean
  lane: number
}

/**
 * Event labels sit right of their tick unless they would run off the end; one that would overlap a label on its side
 * takes the next lane out. Widths are estimated for the narrowest phone track (190px).
 */
function place(match: Match): { events: Placed[]; lanes: Record<Team, number> } {
  const f = match.facts
  const all = [
    ...(f?.reds ?? []).map((r) => ({ type: 'red' as const, side: r.side, min: r.min })),
    ...(f?.pens ?? []).map((p) => ({ type: 'pen' as const, side: p.side, min: p.min, scored: p.scored })),
  ]
    .map((e) => ({ ...e, p: at(e.min) }))
    .sort((a, b) => a.p - b.p)
  const TRACK = 190
  const width = (e: (typeof all)[number]) =>
    e.type === 'red' ? 11 + 7 * (e.min.length + 1) : 7 * (4 + e.min.length + 1) + (e.scored ? 0 : 46)
  const taken: Record<Team, { lane: number; iv: [number, number] }[]> = { home: [], away: [] }
  const lanes: Record<Team, number> = { home: 0, away: 0 }
  const events = all.map((e) => {
    const w = (width(e) / TRACK) * 100
    const flip = e.p + w > 100
    const iv: [number, number] = flip ? [e.p - w, e.p] : [e.p, e.p + w]
    let lane = 0
    while (taken[e.side].some((x) => x.lane === lane && x.iv[0] < iv[1] + 2 && iv[0] < x.iv[1] + 2)) lane++
    taken[e.side].push({ lane, iv })
    lanes[e.side] = Math.max(lanes[e.side], lane)
    return { ...e, flip, lane }
  })
  return { events, lanes }
}

function Split({ label, values, ours, xg }: { label: string; values: [number, number]; ours: Team | null; xg: boolean }) {
  const ink = (i: 0 | 1) => (ours === null ? 'hw-n' : (ours === 'home' ? 0 : 1) === i ? 'hw-o' : 'hw-t')
  const sum = values[0] + values[1] || 1
  const fmt = (v: number) => (xg ? fmtXg(v) : String(v))
  return (
    <div className="hw-bar">
      <span className="hw-k">{label}</span>
      <span className={`num hw-v ${ink(0)}`}>{fmt(values[0])}</span>
      <span className="hw-split">
        <i className={ink(0)} style={{ flexGrow: values[0] / sum }} />
        <i className={ink(1)} style={{ flexGrow: values[1] / sum }} />
      </span>
      <span className={`num hw-v ${ink(1)}`}>{fmt(values[1])}</span>
    </div>
  )
}

/**
 * How a played match went, in one strip: 0-90′ with the call's minutes drawn thick, the half-time score at 45′, red
 * cards and penalties at their minute on their club's side (home above, visitor below), the full-time score at the end,
 * then expected goals and shots on target as split bars, our side's in full ink. Ends in the way to the match.
 */
export function HowItWent({
  match,
  id,
  ours,
  minutes,
  outcome,
  onOpen,
  inset = false,
}: {
  match: Match
  /**
   * Drawn inside the match card: no panel of its own, no xG bar (the card's said → happened rows carry it), no way to
   * the match, and it plays 0-90′ once when it first scrolls into view.
   */
  inset?: boolean
  /** Called as the way to the match is taken (the page keeps the row for Back). */
  onOpen?: () => void
  id?: string
  /** The side the row's call backs, if any. */
  ours: Team | null
  /** The call's minutes, drawn thick; none on a match with no call. */
  minutes?: Minutes
  outcome?: 'landed' | 'missed'
}) {
  const play = usePlayOnce(inset)
  const r = match.result
  if (!r) return null
  const f = match.facts
  const { events, lanes } = place(match)
  const win = minutes ? WINDOW[minutes] : null
  const club = (side: Team) => match[side].short
  const words = [
    `${club('home')} ${r.ft[0]}, ${club('away')} ${r.ft[1]}, half time ${r.ht[0]}-${r.ht[1]}`,
    ...events.map(
      (e) => `${e.type === 'red' ? 'red card' : e.scored ? 'penalty scored' : 'penalty missed'} ${club(e.side)} ${e.min} minutes`,
    ),
    f?.xg ? `expected goals ${club('home')} ${fmtXg(f.xg[0])}, ${club('away')} ${fmtXg(f.xg[1])}` : '',
    f?.shots_on ? `shots on target ${club('home')} ${f.shots_on[0]}, ${club('away')} ${f.shots_on[1]}` : '',
  ].filter(Boolean)
  const state = inset ? ' hw-inset' : outcome === 'missed' ? ' hw-lost' : outcome === 'landed' ? ' hw-won' : ''

  return (
    <div className={`hw${state}${play.cls}`} id={id} ref={play.ref}>
      <div className="hw-fig" role="img" aria-label={words.join('. ')}>
        <div className="hw-tl" style={{ '--la': lanes.home, '--lb': lanes.away } as CSSProperties}>
          <img className="hw-cr hw-cr-h" src={match.home.crest} alt="" width={16} height={16} />
          <img className="hw-cr hw-cr-a" src={match.away.crest} alt="" width={16} height={16} />
          <div className="hw-track">
            <i className="hw-base" />
            {win ? (
              <i
                className="hw-win"
                style={
                  {
                    left: `${(win[0] / 90) * 100}%`,
                    width: `${((win[1] - win[0]) / 90) * 100}%`,
                    '--from': win[0] / 90,
                    '--span': (win[1] - win[0]) / 90,
                  } as CSSProperties
                }
              />
            ) : null}
            {[15, 30, 60, 75].map((m) => (
              <i key={m} className="hw-tk" style={{ left: `${(m / 90) * 100}%` }} />
            ))}
            <span className="hw-ht num">
              {r.ht[0]}–{r.ht[1]}
            </span>
            {events.map((e, i) => (
              <span
                key={i}
                className={`hw-ev hw-ev-${e.side === 'home' ? 'h' : 'a'}${e.flip ? ' hw-flip' : ''}${e.type === 'pen' && !e.scored ? ' hw-miss' : ''}`}
                style={{ left: `${e.p}%`, '--lane': e.lane, '--at': e.p / 100 } as CSSProperties}
              >
                {e.type === 'red' ? (
                  <>
                    <i className="hw-card" />
                    <span className="num">{e.min}′</span>
                  </>
                ) : (
                  <>
                    <b>Pen</b> <span className="num">{e.min}′</span>
                    {e.scored ? null : <span className="hw-q"> missed</span>}
                  </>
                )}
              </span>
            ))}
          </div>
          <b className="hw-ft num">
            {r.ft[0]}–{r.ft[1]}
          </b>
        </div>
        {f?.xg && !inset ? <Split label="xG" values={f.xg} ours={ours} xg /> : null}
        {f?.shots_on ? <Split label="on target" values={f.shots_on} ours={ours} xg={false} /> : null}
      </div>
      {inset ? null : (
        <a className="hw-go" href={matchHref(match.id)} onClick={onOpen}>
          Open match
          <ArrowRight size={16} weight="bold" aria-hidden="true" />
        </a>
      )}
    </div>
  )
}

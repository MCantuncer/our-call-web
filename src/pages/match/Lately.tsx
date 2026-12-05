import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Crest } from '../../components/Crest'
import type { Club, FormResult, Match } from '../../lib/football'
import { MONTHS, WORD, dayOf, meetingsOf, runOf, type Res } from '../../lib/lately'
import './Lately.css'

/* ---------- the thread ----------
   One piece per cell; each runs 2px past both edges and its SVG clips it, so the dye changes hard at the edge.
   The wobble follows the row's absolute x, so the pieces join without a step, and stays under 0.75px: a material,
   not a scribble. The hand shows only in the loop, the frayed ends and the knot. */
const TY = 32
const f1 = (v: number) => +v.toFixed(2)
const wob = (X: number, seed: number) => TY + 0.5 * Math.sin(X * 0.19 + seed) + 0.25 * Math.sin(X * 0.053 + 2 * seed)
const line = (a: number, b: number, off: number, seed: number) => {
  let d = `M${f1(a)} ${f1(wob(a + off, seed))}`
  for (let x = a + 3; x < b; x += 3) d += `L${f1(x)} ${f1(wob(x + off, seed))}`
  return `${d}L${f1(b)} ${f1(wob(b + off, seed))}`
}

/** The SVG marks of one cell's piece of thread. `neutral` is the meetings thread: undyed, no bar, never a snap. */
function threadPiece(res: Res, j: number, n: number, c: number, seed: number, neutral: boolean) {
  const off = j * c
  const x = c / 2
  const last = j === n - 1
  const a = j === 0 ? 3 : -2
  const end = last ? c - 9 : c + 2
  const y = (lx: number) => wob(lx + off, seed)
  const marks: ReactNode[] = []
  if (res === 'L' && !neutral) {
    // the snap: a gap under the score, three loose fibres at each broken end splaying into it
    marks.push(<path key="l1" className="lt-ln" d={line(a, x - 9, off, seed)} />, <path key="l2" className="lt-ln" d={line(x + 9, end, off, seed)} />)
    for (const s of [-1, 1]) {
      const e = x + 9 * s
      const p = `M${f1(e)} ${f1(y(e))}`
      marks.push(<path key={`f${s}`} className="lt-fr" d={`${p}l${-3.6 * s} -2.7${p}l${-4.1 * s} .5${p}l${-3.1 * s} 2.9`} />)
    }
  } else {
    marks.push(<path key="ln" className="lt-ln" d={line(a, end, off, seed)} />)
  }
  // the win: the thread pulls taut, a straight 5px bar under the score
  if (res === 'W' && !neutral) marks.push(<path key="tt" className="lt-tt" d={`M${f1(c * 0.2)} ${TY}H${f1(c * 0.8)}`} />)
  // the draw: the thread turns once on itself and carries on (runs and meetings alike)
  if (res === 'D') {
    const yy = y(x)
    marks.push(
      <path
        key="lp"
        className="lt-lp"
        d={`M${f1(x - 7)} ${f1(yy)}C${f1(x + 3)} ${f1(yy + 0.2)} ${f1(x + 6.2)} ${f1(yy + 7.6)} ${f1(x + 0.3)} ${f1(yy + 7.8)}C${f1(x - 5.8)} ${f1(yy + 7.9)} ${f1(x - 4.4)} ${f1(yy + 0.6)} ${f1(x + 7)} ${f1(yy - 0.1)}`}
      />,
    )
  }
  // the newest: knotted off, with a short loose tail
  if (last) {
    const ey = y(end)
    marks.push(
      <circle key="kn" className="lt-kn" cx={f1(end)} cy={f1(ey)} r={neutral ? 2.3 : 2.9} />,
      <path key="tl" className="lt-tl" d={`M${f1(end)} ${f1(ey)}c2.4 1.4 3.4 4.6 1.6 8`} />,
    )
  }
  return (
    <svg className="lt-th" width={f1(c)} height={56} viewBox={`0 0 ${f1(c)} 56`} aria-hidden="true">
      {marks}
    </svg>
  )
}

/** The house hand ring (a biro circling a score), stretched to what it circles; the stroke stays 1.25px. */
const RING = 'M35.5 4.2C27.6 .9 12.4 1.6 5.6 7.4 .2 12 2.2 22.6 11.4 26.9 19.6 30.7 34.4 30 40.6 24.3 46.2 19.1 43.4 9.6 35.8 5.9 31.8 4 26.4 3.4 22.2 3.6'
const ring = (
  <svg className="lt-ring" viewBox="0 0 46 32" preserveAspectRatio="none" aria-hidden="true">
    <path d={RING} pathLength={1} vectorEffect="non-scaling-stroke" />
  </svg>
)
const V = (
  <svg className="lt-v" viewBox="0 0 9 10" aria-hidden="true">
    <path d="M.9 2.2C2 4.3 3.1 7 4.1 8.9 5.1 6.1 6.6 3.3 8.3 1" />
  </svg>
)

interface Item {
  key: string
  cls: string
  sr: string
  read: ReactNode
  body: ReactNode
}

function Row({ label, items, listLabel, reader, meetings, open, onOpen, empty }: {
  label: ReactNode
  items: Item[]
  listLabel: string
  reader: number
  meetings?: boolean
  open: number | null
  onOpen: (i: number | null) => void
  empty?: string
}) {
  const list = useRef<HTMLOListElement>(null)
  const drag = useRef<{ id: number; was: number | null; x: number; moved: boolean } | null>(null)
  const [stop, setStop] = useState(items.length - 1) // one tab stop per row, starting on the newest
  const lis = () => Array.from(list.current?.querySelectorAll<HTMLLIElement>('.lt-m') ?? [])
  // the whole row (label and band) is the hit area: any x picks the nearest match; drag along it to scrub
  const nearest = (x: number) => {
    let best = 0
    let gap = Infinity
    lis().forEach((li, i) => {
      const r = li.getBoundingClientRect()
      const d = Math.abs(r.left + r.width / 2 - x)
      if (d < gap) {
        gap = d
        best = i
      }
    })
    return best
  }
  const down = (e: PointerEvent) => {
    if (e.button > 0 || !items.length) return
    drag.current = { id: e.pointerId, was: open, x: e.clientX, moved: false }
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* not every browser captures */
    }
    onOpen(nearest(e.clientX))
    e.preventDefault()
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    if (Math.abs(e.clientX - d.x) > 4) d.moved = true
    onOpen(nearest(e.clientX))
  }
  const up = () => {
    const d = drag.current
    if (!d) return
    if (!d.moved && d.was !== null && d.was === nearest(d.x)) onOpen(null) // tap the open match again: back to rest
    drag.current = null
  }
  const cancel = () => {
    if (drag.current) onOpen(drag.current.was) // the touch became a scroll
    drag.current = null
  }
  const key = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Escape') return onOpen(null)
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      return onOpen(open === i ? null : i)
    }
    const j = ({ ArrowRight: Math.min(items.length - 1, i + 1), ArrowLeft: Math.max(0, i - 1), Home: 0, End: items.length - 1 } as Record<string, number>)[e.key]
    if (j === undefined) return
    e.preventDefault()
    lis()[j]?.focus()
  }
  const shown = open === null ? null : items[open]

  return (
    <div
      className={`lt-row${meetings ? ' lt-mt' : ''}${shown ? ' reading' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
    >
      <div className="lt-lab" aria-hidden="true">
        {label}
        <p className="lt-read" style={{ left: reader }}>
          {shown?.read}
        </p>
      </div>
      {items.length ? (
        <ol className="lt-g" aria-label={listLabel} ref={list}>
          {items.map((it, i) => (
            <li
              key={it.key}
              className={`lt-m ${it.cls}${open === i ? ' on' : ''}`}
              tabIndex={i === stop ? 0 : -1}
              onFocus={() => {
                setStop(i)
                if (!drag.current) onOpen(i)
              }}
              onKeyDown={(e) => key(e, i)}
            >
              <span className="sr-only">{it.sr}</span>
              <span className="lt-d" aria-hidden="true">
                {it.body}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sr-only">{empty}</p>
      )}
    </div>
  )
}

const SEED = { home: 0.4, meetings: 5.3, away: 3.8 }

/**
 * Lately: each side's last 5 league games as one thread, and their meetings as an undyed one. A win pulls the thread
 * taut, a draw loops it, a defeat snaps it; the newest is knotted off. Scores stay in ink, ours first.
 * Context only, never a reason: a blind test found recent form, head-to-head and runs add nothing to our chances, so
 * it sits outside the call's card and borrows none of its light or motion. Meetings belong to nobody: the winner's
 * crest stands with a winner-first score, and no result colour appears there.
 */
export function Lately({ match }: { match: Match }) {
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<{ row: number; i: number } | null>(null)
  const [cw, setCw] = useState(72) // a cell's width: the thread is drawn to it
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const away = (e: Event) => {
      if (!el.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    const offs: (() => void)[] = [() => document.removeEventListener('pointerdown', away)]
    const band = el.querySelector('.lt-rows')
    if (band && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => setCw(band.getBoundingClientRect().width / 5))
      ro.observe(band)
      offs.push(() => ro.disconnect())
    }
    if (typeof IntersectionObserver !== 'undefined') {
      // one 150ms fade, the first time the section is half in view
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            el.classList.add('lt-play')
            io.disconnect()
          }
        },
        { threshold: 0.5 },
      )
      io.observe(el)
      offs.push(() => io.disconnect())
    }
    return () => offs.forEach((f) => f())
  }, [])

  const form = match.form
  if (!form || (!form.home.length && !form.away.length)) return null
  const H = match.home
  const A = match.away
  const year = form.upTo.slice(0, 4)
  const day = (d: string) => dayOf(d, year)

  const run = (rows: FormResult[], seed: number): Item[] =>
    rows.map(runOf).map((c, j, all) => {
      const vw = c.venue === 'H' ? 'v' : 'at'
      const [hg, ag] = c.venue === 'H' ? [c.for, c.against] : [c.against, c.for]
      // the host's result, so the heavy figure lands on the winner's side of the score
      const home = c.venue === 'H' ? c.res : c.res === 'W' ? 'L' : c.res === 'L' ? 'W' : 'D'
      const code = <span className="lt-code">{c.code}</span>
      return {
        key: c.date,
        cls: c.res,
        sr: `${WORD[c.res]} ${c.for}–${c.against} ${c.venue === 'H' ? 'at home to' : 'away at'} ${c.opponent}, ${dayOf(c.date, year, { long: true })}${j === all.length - 1 ? ', the latest' : ''}.`,
        read: (
          <>
            <span className="lt-wr">{WORD[c.res]}</span>
            <span className="num">
              {c.for}–{c.against}
            </span>
            <span>
              {vw} <b>{c.opponent}</b> · {day(c.date)}
            </span>
          </>
        ),
        body: (
          <>
            {threadPiece(c.res, j, all.length, cw, seed, false)}
            {/* as it was played: home goals left, away goals right; the opponent's code on the side it played */}
            <i className="lt-sc num">
              <span className="lt-f">
                {c.venue === 'A' ? code : null}
                <span>
                  {home === 'W' ? <span className="lt-hv">{hg}</span> : hg}
                  <span className="lt-ds">–</span>
                  {home === 'L' ? <span className="lt-hv">{ag}</span> : ag}
                </span>
                {c.venue === 'H' ? code : null}
                {ring}
              </span>
            </i>
            <i className="lt-op lt-dt">{dayOf(c.date, c.date.slice(0, 4))}</i>
          </>
        ),
      }
    })

  const met = meetingsOf(match)
  const meetings: Item[] = met.map((m, j) => {
    const w = m.winner
    const latest = j === met.length - 1 ? ', the latest meeting' : ''
    const when = dayOf(m.date, year, { long: true, year: true })
    const where = w ? (m.host === w ? 'at home' : `at ${m.host.short}`) : `at ${m.host.short}`
    const crest = w ? <Crest club={w} size={cw < 68.6 ? 14 : 16} /> : null
    return {
      key: m.date,
      cls: w ? 'W' : 'D',
      sr: w
        ? `${w.short} won ${m.hi}–${m.lo} ${m.host === w ? 'at home' : `away at ${m.host.short}`}, ${when}${latest}.`
        : `Drew ${m.homeGoals}–${m.awayGoals} at ${m.host.short}, ${when}${latest}.`,
      read: w ? (
        <>
          <b>{w.short}</b>
          <span>won</span>
          <span className="num">
            {m.hi}–{m.lo}
          </span>
          <span>
            {where} · {day(m.date)}
          </span>
        </>
      ) : (
        <>
          <span>Drew</span>
          <span className="num">
            {m.homeGoals}–{m.awayGoals}
          </span>
          <span>
            {where} · {day(m.date)}
          </span>
        </>
      ),
      body: (
        <>
          {threadPiece(w ? 'W' : 'D', j, met.length, cw, SEED.meetings, true)}
          <i className="lt-sc num">
            {/* as it was played: the host's goals on the left, the visitor's on the right; the winner's crest on the side it played */}
            <span className="lt-f">
              {w && w === m.host ? crest : null}
              <span>
                {w === m.host ? <span className="lt-hv">{m.homeGoals}</span> : m.homeGoals}
                <span className="lt-ds">–</span>
                {w && w !== m.host ? <span className="lt-hv">{m.awayGoals}</span> : m.awayGoals}
              </span>
              {w && w !== m.host ? crest : null}
              {ring}
            </span>
          </i>
          <i className="lt-op lt-yr">
            {MONTHS[+m.date.slice(5, 7) - 1]}
            <span className="lt-y num">{m.date.slice(0, 4)}</span>
          </i>
        </>
      ),
    }
  })
  const n = met.length
  const meetingsWord = `meeting${n === 1 ? '' : 's'}`

  const runLabel = (c: Club) => (
    <>
      <Crest club={c} size={18} />
      <span className="lt-name">{c.short}</span>
    </>
  )
  const rows = [
    {
      label: runLabel(H),
      items: run(form.home, SEED.home),
      listLabel: `${H.short}, last ${form.home.length} league games, oldest first`,
      reader: 25,
    },
    {
      label: (
        <>
          <span className="lt-name">
            {H.short}
            {V}
            {A.short}
          </span>
          <span className="lt-as">{n ? `last ${n} ${meetingsWord}` : 'no meetings in five years'}</span>
        </>
      ),
      items: meetings,
      listLabel: `${H.short} and ${A.short}, last ${n} ${meetingsWord}, oldest first`,
      reader: 0,
      meetings: true,
      empty: `${H.short} and ${A.short}: no meetings in five years.`,
    },
    {
      label: runLabel(A),
      items: run(form.away, SEED.away),
      listLabel: `${A.short}, last ${form.away.length} league games, oldest first`,
      reader: 25,
    },
  ]

  return (
    <section
      className="lt"
      ref={ref}
      aria-labelledby="lt-title"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(null)
      }}
    >
      <div className="lt-top">
        <h2 id="lt-title">Lately</h2>
        <span>
          league games to <b>{dayOf(form.upTo, year)}</b>
        </span>
      </div>
      <div className="lt-rows">
        {rows.map((r, k) => (
          <Row key={k} {...r} open={open?.row === k ? open.i : null} onOpen={(i) => setOpen(i === null ? null : { row: k, i })} />
        ))}
      </div>
    </section>
  )
}

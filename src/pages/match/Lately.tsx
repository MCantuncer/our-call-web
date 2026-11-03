import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Crest } from '../../components/Crest'
import type { Club, FormResult, Match } from '../../lib/football'
import { MONTHS, WORD, dayOf, meetingsOf, runOf, type Res } from '../../lib/lately'
import './Lately.css'

/* ---------- the thread ----------
   Down the left of the list, newest at the top: one piece per row, each running 2px past both ends and clipped, so
   the dye changes hard between matches. The wobble follows the list's absolute position, so the pieces join without a
   step, and stays under 0.75px: a material, not a scribble. The hand shows only in the loop, the frays and the knot.
   Each piece is drawn along x (oldest to newest) and turned upright, so the newest end, knotted off, is at the top. */
const ROW = 40
const AXIS = 7 // where the thread runs, across its 16px column
const TY = 8
const f1 = (v: number) => +v.toFixed(2)
const wob = (X: number, seed: number) => TY + 0.5 * Math.sin(X * 0.19 + seed) + 0.25 * Math.sin(X * 0.053 + 2 * seed)
const line = (a: number, b: number, off: number, seed: number) => {
  let d = `M${f1(a)} ${f1(wob(a + off, seed))}`
  for (let x = a + 3; x < b; x += 3) d += `L${f1(x)} ${f1(wob(x + off, seed))}`
  return `${d}L${f1(b)} ${f1(wob(b + off, seed))}`
}

/** One row's piece. j counts from the oldest; `neutral` is the meetings thread: undyed, no bar, never a snap. */
function threadPiece(res: Res, j: number, n: number, seed: number, neutral: boolean) {
  const c = ROW
  const off = j * c
  const x = c / 2
  const last = j === n - 1
  const a = j === 0 ? 6 : -2
  const end = last ? c - 9 : c + 2
  const y = (lx: number) => wob(lx + off, seed)
  const marks: ReactNode[] = []
  if (res === 'L' && !neutral) {
    // the snap: a gap beside the score, three loose fibres at each broken end splaying into it
    marks.push(<path key="l1" className="lt-ln" d={line(a, x - 8, off, seed)} />, <path key="l2" className="lt-ln" d={line(x + 8, end, off, seed)} />)
    for (const s of [-1, 1]) {
      const e = x + 8 * s
      const p = `M${f1(e)} ${f1(y(e))}`
      marks.push(<path key={`f${s}`} className="lt-fr" d={`${p}l${-3.6 * s} -2.7${p}l${-4.1 * s} .5${p}l${-3.1 * s} 2.9`} />)
    }
  } else {
    marks.push(<path key="ln" className="lt-ln" d={line(a, end, off, seed)} />)
  }
  // the win: the thread pulls taut, a straight 5px bar
  if (res === 'W' && !neutral) marks.push(<path key="tt" className="lt-tt" d={`M${f1(c * 0.22)} ${TY}H${f1(c * 0.78)}`} />)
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
  // turn it upright: along-x becomes up the list, so the newest end sits at the top
  return (
    <svg className="lt-th" width={16} height={ROW} viewBox={`0 0 16 ${ROW}`} aria-hidden="true">
      <g transform={`matrix(0 -1 1 0 ${AXIS - TY} ${ROW})`}>{marks}</g>
    </svg>
  )
}

/** One line of a list: the date, then the match as it was played, home on the left, the winner in ink. */
interface Line {
  key: string
  res: Res
  sr: string
  date: ReactNode
  home: string
  away: string
  hg: number
  ag: number
}

function List({ lines, label, neutral, seed }: { lines: Line[]; label: string; neutral?: boolean; seed: number }) {
  const n = lines.length
  return (
    <ol className={`lt-list${neutral ? ' lt-mt' : ''}`} aria-label={label}>
      {/* newest first; the thread is counted from the oldest */}
      {[...lines].reverse().map((l, r) => {
        const win = l.hg > l.ag ? 'h' : l.hg < l.ag ? 'a' : ''
        return (
          <li key={l.key} className={`lt-r ${l.res}`}>
            <span className="sr-only">{l.sr}</span>
            <span className="lt-vis" aria-hidden="true">
              {threadPiece(l.res, n - 1 - r, n, seed, !!neutral)}
              <span className="lt-dt">{l.date}</span>
              <span className={`lt-h${win === 'h' ? ' lt-win' : ''}`}>{l.home}</span>
              <span className="lt-sc num">
                {win === 'h' ? <b>{l.hg}</b> : l.hg}
                <span className="lt-ds">–</span>
                {win === 'a' ? <b>{l.ag}</b> : l.ag}
              </span>
              <span className={`lt-a${win === 'a' ? ' lt-win' : ''}`}>{l.away}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The pen "v" between two crests: head to head as a fixture in miniature. */
const V = (
  <svg className="lt-v" viewBox="0 0 9 10" aria-hidden="true">
    <path d="M.9 2.2C2 4.3 3.1 7 4.1 8.9 5.1 6.1 6.6 3.3 8.3 1" />
  </svg>
)

/** A hand underline under the open tab: the house pen, never the call's lamp. */
const UNDERLINE = (
  <svg className="lt-ul" viewBox="0 0 34 4" preserveAspectRatio="none" aria-hidden="true">
    <path d="M.6 2.6C6 2.1 15 1.7 24 1.9 28 2 31 1.6 33.4 1" vectorEffect="non-scaling-stroke" />
  </svg>
)

type Tab = 'home' | 'meetings' | 'away'
const TABS: Tab[] = ['home', 'meetings', 'away']

/**
 * Lately: the home side's last 5, their meetings, or the visitor's last 5, one list at a time, newest at the top.
 * Each match is written as it was played (home on the left, the winner in ink) beside a thread dyed by the side's
 * result: taut for a win, a loop for a draw, a snap for a defeat, knotted off at the newest. Meetings belong to
 * nobody, so their thread is undyed. Context only, never a reason: a blind test found recent form, head-to-head and
 * runs add nothing to our chances, so it sits outside the call's card and borrows none of its light or motion.
 */
export function Lately({ match }: { match: Match }) {
  const [tab, setTab] = useState<Tab>('home')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const form = match.form
  if (!form || (!form.home.length && !form.away.length)) return null
  const H = match.home
  const A = match.away
  const year = form.upTo.slice(0, 4)

  const run = (side: Club, rows: FormResult[]): Line[] =>
    rows.map(runOf).map((c, j, all) => ({
      key: c.date,
      res: c.res,
      sr: `${WORD[c.res]} ${c.for}–${c.against} ${c.venue === 'H' ? 'at home to' : 'away at'} ${c.opponent}, ${dayOf(c.date, year, { long: true })}${j === all.length - 1 ? ', the latest' : ''}.`,
      date: dayOf(c.date, c.date.slice(0, 4)),
      home: c.venue === 'H' ? side.short : c.opponent,
      away: c.venue === 'H' ? c.opponent : side.short,
      hg: c.venue === 'H' ? c.for : c.against,
      ag: c.venue === 'H' ? c.against : c.for,
    }))
  const met = meetingsOf(match)
  const meetings: Line[] = met.map((m, j) => {
    const w = m.winner
    const guest = m.host === H ? A : H
    const when = dayOf(m.date, year, { long: true, year: true })
    const latest = j === met.length - 1 ? ', the latest meeting' : ''
    return {
      key: m.date,
      res: w ? 'W' : 'D',
      sr: w
        ? `${w.short} won ${m.hi}–${m.lo} ${m.host === w ? 'at home' : `away at ${m.host.short}`}, ${when}${latest}.`
        : `Drew ${m.homeGoals}–${m.awayGoals} at ${m.host.short}, ${when}${latest}.`,
      date: (
        <>
          {MONTHS[+m.date.slice(5, 7) - 1]}
          <span className="lt-y num">{m.date.slice(0, 4)}</span>
        </>
      ),
      home: m.host.short,
      away: guest.short,
      hg: m.homeGoals,
      ag: m.awayGoals,
    }
  })
  const n = met.length
  const many = `meeting${n === 1 ? '' : 's'}`

  const panels: Record<Tab, { tab: ReactNode; aria: string; body: ReactNode }> = {
    home: {
      tab: (
        <>
          <Crest club={H} size={18} />
          {H.short}
        </>
      ),
      aria: `${H.short}, last ${form.home.length}`,
      body: <List lines={run(H, form.home)} label={`${H.short}, last ${form.home.length} league games, newest first`} seed={0.4} />,
    },
    meetings: {
      tab: (
        <>
          <span className="lt-pair">
            <Crest club={H} size={16} />
            {V}
            <Crest club={A} size={16} />
          </span>
          H2H
        </>
      ),
      aria: `${H.short} and ${A.short}, head to head`,
      body: n ? (
        <List lines={meetings} label={`${H.short} and ${A.short}, last ${n} ${many}, newest first`} neutral seed={5.3} />
      ) : (
        <p className="lt-none">No meetings in five years</p>
      ),
    },
    away: {
      tab: (
        <>
          <Crest club={A} size={18} />
          {A.short}
        </>
      ),
      aria: `${A.short}, last ${form.away.length}`,
      body: <List lines={run(A, form.away)} label={`${A.short}, last ${form.away.length} league games, newest first`} seed={3.8} />,
    },
  }
  const key = (e: KeyboardEvent, i: number) => {
    const j = ({ ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 } as Record<string, number>)[e.key]
    if (j === undefined) return
    e.preventDefault()
    setTab(TABS[j])
    tabs.current[j]?.focus()
  }
  const foot = tab === 'meetings' ? (n ? `last ${n} ${many} in five years` : '') : `league games to ${dayOf(form.upTo, year)}`

  return (
    <section className="lt" aria-labelledby="lt-title">
      <h2 id="lt-title" className="lt-title">
        Lately
      </h2>
      <div className="lt-tabs" role="tablist" aria-label="Lately">
        {TABS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`lt-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="lt-panel"
            aria-label={panels[t].aria}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            onKeyDown={(e) => key(e, i)}
          >
            {panels[t].tab}
            {tab === t ? UNDERLINE : null}
          </button>
        ))}
      </div>
      <div className="lt-panel" id="lt-panel" role="tabpanel" aria-labelledby={`lt-tab-${tab}`} key={tab}>
        {panels[tab].body}
        {foot ? <p className="lt-foot">{foot}</p> : null}
      </div>
    </section>
  )
}

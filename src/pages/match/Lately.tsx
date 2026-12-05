import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Crest } from '../../components/Crest'
import type { Club, FormResult, Match } from '../../lib/football'
import { MONTHS, WORD, dayOf, halfWords, meetingsOf, runOf, type Res } from '../../lib/lately'
import './Lately.css'

/* ---------- the thread ----------
   A fine inked line down the left of the list, oldest at the top and the latest at the bottom, dyed by the side's result one match at a time
   (hard changes between matches). On it, one drawn mark per match, set like a typographer's sign rather than a
   doodle:
     win    a tapered brush stroke along the line, the thread pulled taut
     draw   an open ring the line passes behind
     defeat the line is cut: a gap with one clean slash across it
   The latest end, at the bottom, carries a small solid dot. The meetings use the same line in the faint ink, undyed, with only the
   draw's ring: they belong to nobody. */
const ROW = 44
const X = 8 // the line, across its 16px column
const MID = ROW / 2

/** One row's piece of thread. `oldest` is the top row, `newest` the bottom one. */
function threadPiece(res: Res, oldest: boolean, newest: boolean, neutral: boolean) {
  const top = oldest ? 6 : 0
  const bottom = newest ? ROW - 7 : ROW
  const marks: ReactNode[] = []
  if (res === 'L' && !neutral) {
    // the cut: the line stops short either side of the match and one clean slash crosses the gap
    marks.push(
      <path key="ln" className="lt-ln" d={`M${X} ${top}V${MID - 5}M${X} ${MID + 5}V${bottom}`} />,
      <path key="cut" className="lt-cut" d={`M${X - 3.2} ${MID + 3.2}L${X + 3.2} ${MID - 3.2}`} />,
    )
  } else if (res === 'D') {
    // the ring: the line runs up to it and on from it
    marks.push(
      <path key="ln" className="lt-ln" d={`M${X} ${top}V${MID - 4.5}M${X} ${MID + 4.5}V${bottom}`} />,
      <circle key="ring" className="lt-o" cx={X} cy={MID} r={4.5} />,
    )
  } else {
    marks.push(<path key="ln" className="lt-ln" d={`M${X} ${top}V${bottom}`} />)
    // the win: a brush stroke, full in the middle and tapering to the hairline at both ends
    if (res === 'W' && !neutral)
      marks.push(
        <path
          key="br"
          className="lt-br"
          d={`M${X} ${MID - 12}C${X + 1.1} ${MID - 7} ${X + 2.6} ${MID - 1} ${X + 2.2} ${MID + 4}C${X + 1.9} ${MID + 8} ${X + 0.6} ${MID + 11} ${X} ${MID + 12}C${X - 0.6} ${MID + 11} ${X - 1.9} ${MID + 8} ${X - 2.2} ${MID + 4}C${X - 2.6} ${MID - 1} ${X - 1.1} ${MID - 7} ${X} ${MID - 12}Z`}
        />,
      )
  }
  if (newest) marks.push(<circle key="dot" className="lt-dot" cx={X} cy={bottom} r={2.6} />)
  return (
    <svg className="lt-th" width={16} height={ROW} viewBox={`0 0 16 ${ROW}`} aria-hidden="true">
      {marks}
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
  /** half-time, as played; null when unknown */
  hh: number | null
  ha: number | null
}

function List({ lines, label, neutral }: { lines: Line[]; label: string; neutral?: boolean }) {
  const n = lines.length
  return (
    <ol className={`lt-list${neutral ? ' lt-mt' : ''}`} aria-label={label}>
      {/* oldest at the top, the latest at the bottom: read down like a season */}
      {lines.map((l, r) => {
        const win = l.hg > l.ag ? 'h' : l.hg < l.ag ? 'a' : ''
        return (
          <li key={l.key} className={`lt-r ${l.res}`}>
            <span className="sr-only">{l.sr}</span>
            <span className="lt-vis" aria-hidden="true">
              {threadPiece(l.res, r === 0, r === n - 1, !!neutral)}
              <span className="lt-dt">{l.date}</span>
              <span className={`lt-h${win === 'h' ? ' lt-win' : ''}`}>{l.home}</span>
              <span className="lt-sc">
                <span className="lt-ft num">
                  {win === 'h' ? <b>{l.hg}</b> : l.hg}
                  <span className="lt-ds">–</span>
                  {win === 'a' ? <b>{l.ag}</b> : l.ag}
                </span>
                {l.hh !== null && l.ha !== null ? (
                  <span className="lt-ht num">
                    {l.hh}
                    <span className="lt-ds">–</span>
                    {l.ha}
                  </span>
                ) : null}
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
 * Lately: the home side's last 5, their meetings, or the visitor's last 5, one list at a time, oldest at the top and the latest at the bottom.
 * Each match is written as it was played (home on the left, the winner in ink) beside a fine line dyed by the side's
 * result: a brush stroke for a win, a ring for a draw, a cut for a defeat, a dot at the latest. Meetings belong to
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
      sr: `${WORD[c.res]} ${c.for}–${c.against} ${c.venue === 'H' ? 'at home to' : 'away at'} ${c.opponent}${halfWords(c.htFor, c.htAgainst)}, ${dayOf(c.date, year, { long: true })}${j === all.length - 1 ? ', the latest' : ''}.`,
      date: dayOf(c.date, c.date.slice(0, 4)),
      home: c.venue === 'H' ? side.short : c.opponent,
      away: c.venue === 'H' ? c.opponent : side.short,
      hg: c.venue === 'H' ? c.for : c.against,
      ag: c.venue === 'H' ? c.against : c.for,
      hh: c.venue === 'H' ? c.htFor : c.htAgainst,
      ha: c.venue === 'H' ? c.htAgainst : c.htFor,
    }))
  const met = meetingsOf(match)
  const meetings: Line[] = met.map((m, j) => {
    const w = m.winner
    const guest = m.host === H ? A : H
    const when = dayOf(m.date, year, { long: true, year: true })
    const latest = j === met.length - 1 ? ', the latest meeting' : ''
    // the half from the winner's side, like the score in the sentence (as played for a draw)
    const half = w && w !== m.host ? halfWords(m.awayHt, m.homeHt) : halfWords(m.homeHt, m.awayHt)
    return {
      key: m.date,
      res: w ? 'W' : 'D',
      sr: w
        ? `${w.short} won ${m.hi}–${m.lo} ${m.host === w ? 'at home' : `away at ${m.host.short}`}${half}, ${when}${latest}.`
        : `Drew ${m.homeGoals}–${m.awayGoals} at ${m.host.short}${half}, ${when}${latest}.`,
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
      hh: m.homeHt,
      ha: m.awayHt,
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
      body: <List lines={run(H, form.home)} label={`${H.short}, last ${form.home.length} league games, latest last`} />,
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
        <List lines={meetings} label={`${H.short} and ${A.short}, last ${n} ${many}, latest last`} neutral />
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
      body: <List lines={run(A, form.away)} label={`${A.short}, last ${form.away.length} league games, latest last`} />,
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

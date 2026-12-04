import { useEffect, useRef, type CSSProperties } from 'react'
import { BetName } from '../../components/BetName'
import type { BetKind } from '../../lib/bets'
import type { Match, MatchdayData } from '../../lib/football'
import { useNotation } from '../../lib/notation'
import { ON_THE_MARK, RECORD_TABS, linesOf, optionsOf, summaryOf, type RecordLine, type RecordTab } from '../../lib/record'
import { recordHref, type Route } from '../../lib/route'
import './Record.css'

/** Option names on the record have no teams: "1 home", "0 draw", "2 visitor", "Under 2.5", "1/2", "2–1". */
function OptionName({ kind }: { kind: BetKind }) {
  const { codes } = useNotation()
  switch (kind.group) {
    case 'result':
    case 'firstHalf':
    case 'secondHalf': {
      const words = kind.group === 'result' ? ['home', 'draw', 'visitor'] : ['home', 'level', 'visitor']
      return (
        <>
          <b className="num">{codes[kind.side]}</b> {words[kind.side]}
        </>
      )
    }
    case 'range':
      return <b className="num">{kind.range.replace('-', '–')}</b>
    default:
      return <BetName kind={kind} match={NO_MATCH} short />
  }
}

// Goal lines, HT/FT and scores never name a team.
const NO_MATCH = { home: { short: '' }, away: { short: '' } } as unknown as Match

/** How far either side of what we said a row's mark shows, in points. */
const REACH = 12

const signed = (gap: number) => (gap > 0 ? `+${gap.toFixed(1)}` : gap < 0 ? `−${Math.abs(gap).toFixed(1)}` : '0.0')
const bandLabel = (band: string) => band.replace('-', '–')
const bandId = (band: string) => band.replace('%', '')

function Row({ line, lit }: { line: RecordLine; lit: boolean }) {
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!lit) return
    // After the screen's scroll to the top has run.
    const frame = requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [lit])
  const x = (v: number) => Math.max(1, Math.min(99, 50 + ((v - line.said) / REACH) * 50))
  const from = Math.min(x(line.said), x(line.happened))
  const to = Math.max(x(line.said), x(line.happened))
  return (
    <li
      ref={ref}
      className={['rc-row', line.tooEarly ? 'rc-early' : '', lit ? 'rc-lit' : ''].filter(Boolean).join(' ')}
      aria-current={lit ? 'true' : undefined}
    >
      <span className="rc-band num">{bandLabel(line.band)}</span>
      <span className="rc-said">
        said <b className="num">{line.said.toFixed(1)}%</b> happened <b className="num">{line.happened.toFixed(1)}%</b>
      </span>
      <span className="rc-gap num">{line.tooEarly ? 'too early' : signed(line.gap)}</span>
      <span className="rc-mark" aria-hidden="true">
        <i className="rc-track" />
        {line.tooEarly ? null : (
          <i
            className="rc-window"
            style={{ left: `${x(line.said - ON_THE_MARK)}%`, width: `${((2 * ON_THE_MARK) / (2 * REACH)) * 100}%` }}
          />
        )}
        <i className="rc-thread" style={{ left: `${from}%`, width: `${to - from}%` } as CSSProperties} />
        <i className="rc-said-ring" style={{ left: `${x(line.said)}%` }} />
        <i className="rc-happened" style={{ left: `${x(line.happened)}%` }} />
      </span>
      <span className="rc-count">
        <span className="num">{line.matches.toLocaleString('en-US')}</span> matches
      </span>
    </li>
  )
}

/** Slides a strip so its current item is in view, without moving the page. */
function useCurrentInView(key: string) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const strip = ref.current
    const current = strip?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!strip || !current) return
    const box = strip.getBoundingClientRect()
    const item = current.getBoundingClientRect()
    if (item.left < box.left || item.right > box.right) strip.scrollLeft += item.left - box.left - 16
  }, [key])
  return ref
}

/**
 * The record, always as "said X%, happened Y%": for every bet and every band of what we said, how often it happened.
 * The bands where we are off show as plainly as the rest; bands under 200 matches say they are too early.
 */
export function Record({ data, place }: { data: MatchdayData; place?: Route['record'] }) {
  const tab: RecordTab = RECORD_TABS.find((t) => t.tab === place?.tab)?.tab ?? 'result'
  const options = optionsOf(tab)
  const option = options.find((o) => o.id === place?.option) ?? options[0]
  const lines = linesOf(data.record_said_vs_happened_2021_26, option.kind)
  const summary = summaryOf(lines)
  const tabsRef = useCurrentInView(tab)
  const optionsRef = useCurrentInView(`${tab}/${option.id}`)

  return (
    <div className="rc">
      <header className="rc-head">
        <h1>Record</h1>
        <p>
          Every match, {data.record_seasons} · <b className="num">{data.record_matches.toLocaleString('en-US')}</b> matches
        </p>
      </header>

      <nav className="rc-tabs" aria-label="Bets" ref={tabsRef}>
        {RECORD_TABS.map((t) => (
          <a key={t.tab} href={recordHref(t.tab)} aria-current={t.tab === tab ? 'page' : undefined}>
            {t.title}
          </a>
        ))}
      </nav>

      <nav className="rc-options" aria-label="Outcomes" ref={optionsRef}>
        {options.map((o) => (
          <a key={o.id} href={recordHref(tab, o.id)} aria-current={o.id === option.id ? 'page' : undefined}>
            <OptionName kind={o.kind} />
          </a>
        ))}
      </nav>

      <div className="rc-summary">
        <div>
          <b className="num">
            {summary.within}
            <small> / {summary.judged}</small>
          </b>
          <span>bands within {ON_THE_MARK} points</span>
        </div>
        {summary.furthest ? (
          <div>
            <b className="num rc-furthest">
              {summary.furthest.said.toFixed(1)} → {summary.furthest.happened.toFixed(1)}%
            </b>
            <span>furthest off, at {bandLabel(summary.furthest.band)}</span>
          </div>
        ) : null}
      </div>

      {lines.length ? (
        <ol className="rc-rows">
          {lines.map((l) => (
            <Row key={l.band} line={l} lit={place?.band === bandId(l.band)} />
          ))}
        </ol>
      ) : (
        <p className="rc-empty">No record for this bet yet.</p>
      )}
    </div>
  )
}

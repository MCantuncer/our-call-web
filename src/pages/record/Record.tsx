import { CaretLeft } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { backs, type BetKind } from '../../lib/bets'
import type { Match, MatchdayData } from '../../lib/football'
import { useNotation } from '../../lib/notation'
import { RECORD_TABS, chanceOf, linesOf, optionsOf, type RecordLine, type RecordTab } from '../../lib/record'
import { matchHref, recordHref, type Route } from '../../lib/route'
import type { MatchView } from '../../lib/views'
import { useGoalWatchRecord } from '../../lib/goalwatch/record'
import { GoalWatchRecord } from './GoalWatchRecord'
import { KuponRecord } from './KuponRecord'
import { TwistRecord } from './TwistRecord'
import { RecordChart, type FromMatch } from './RecordChart'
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

const fmt = (v: number) => v.toFixed(1)
const bandLabel = (band: string) => band.replace('-', '–')
const bandId = (band: string) => band.replace('%', '')
const signed = (gap: number) => `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}`

/** The ledger's dot: its size follows the range's matches, on the same scale as the picture; hollow while too early. */
function Glyph({ line }: { line: RecordLine }) {
  const r = Math.min(7, 1.5 + Math.sqrt(line.matches) * 0.1)
  return (
    <svg className="rc-glyph" viewBox="-8 -8 16 16" aria-hidden="true">
      {line.tooEarly ? <circle r={Math.max(2.4, r)} className="rc-glyph-early" /> : <circle r={r} />}
    </svg>
  )
}

/** "Arsenal 48%" for a bet that backs a side; both clubs for one that doesn't. */
function FromLabel({ match, kind }: { match: Match; kind: BetKind }) {
  const side = backs(kind)
  if (side) {
    const club = side === 'home' ? match.home : match.away
    return (
      <>
        <Crest club={club} size={18} />
        {club.short}
      </>
    )
  }
  return (
    <>
      {match.home.short} v {match.away.short}
    </>
  )
}

function Ledger({
  lines,
  selected,
  onSelect,
  from,
}: {
  lines: RecordLine[]
  selected: number
  onSelect: (i: number) => void
  from?: FromMatch
}) {
  return (
    <div className="rc-ledger">
      <div className="rc-lhead rc-lgrid" aria-hidden="true">
        <span />
        <span />
        <span>said</span>
        <span>happened</span>
        <span>off</span>
        <span>matches</span>
      </div>
      <ol>
        {lines.map((l, i) => {
          const you = from?.band === l.band
          const off = !l.tooEarly && !l.within
          const label =
            `${bandLabel(l.band)}: said ${fmt(l.said)}%, happened ${fmt(l.happened)}%, ${l.matches.toLocaleString('en-US')} matches` +
            (l.tooEarly ? ', too early' : off ? `, off by ${Math.abs(l.gap).toFixed(1)} points` : ', on the mark')
          return (
            <li key={l.band}>
              <button
                type="button"
                className={['rc-lrow', 'rc-lgrid', l.tooEarly ? 'rc-early' : '', you ? 'rc-you' : ''].filter(Boolean).join(' ')}
                aria-current={i === selected ? 'true' : undefined}
                aria-label={label}
                onClick={() => onSelect(i)}
              >
                <span className="rc-g">
                  <Glyph line={l} />
                </span>
                <span className="rc-b num">{bandLabel(l.band)}</span>
                <span className="rc-s num">
                  {fmt(l.said)}
                  <small>%</small>
                </span>
                <span className="rc-h num">
                  {fmt(l.happened)}
                  <small>%</small>
                </span>
                <span className="rc-o num">{off ? signed(l.gap) : ''}</span>
                <span className="rc-m num">
                  {l.matches.toLocaleString('en-US')}
                  {l.tooEarly ? <em>too early</em> : null}
                </span>
                {you && from ? (
                  <span className="rc-you-line">
                    {from.label}
                    <span className="num">
                      {from.chance}
                      <small>%</small>
                    </span>
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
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

/** How each tab picks its outcome: a row of three, or a square grid (goals 3 x 2, HT/FT 3 x 3, scores 5 x 5). */
const PICKER: Record<RecordTab, string> = {
  result: 'rc-pick',
  firstHalf: 'rc-pick',
  secondHalf: 'rc-pick',
  goals: 'rc-pick rc-pick-grid',
  htft: 'rc-pick rc-pick-grid',
  score: 'rc-pick rc-pick-grid rc-pick-5',
}

/** One bet's picture and ledger; it starts on the range in the address, else the one a match sent you to, else the biggest. */
function Board({ lines, band, from }: { lines: RecordLine[]; band?: string; from?: FromMatch }) {
  const start = () => {
    const lit = band ? lines.findIndex((l) => bandId(l.band) === band) : -1
    if (lit >= 0) return lit
    const sent = from ? lines.findIndex((l) => l.band === from.band) : -1
    if (sent >= 0) return sent
    return lines.reduce((top, l, i) => (l.matches > lines[top].matches ? i : top), 0)
  }
  const [selected, setSelected] = useState(start)
  return (
    <div className="rc-body">
      <RecordChart lines={lines} selected={selected} onSelect={setSelected} from={from} />
      <Ledger lines={lines} selected={selected} onSelect={setSelected} from={from} />
    </div>
  )
}

/**
 * The record, always as "said X%, happened Y%": one picture of what we said against what happened, and every range
 * below it. Misses show as plainly as the rest; ranges under 200 matches say they are too early.
 */
export function Record({ data, views, place }: { data: MatchdayData; views?: Map<string, MatchView>; place?: Route['record'] }) {
  const tab: RecordTab = RECORD_TABS.find((t) => t.tab === place?.tab)?.tab ?? 'result'
  const options = optionsOf(tab)
  const option = options.find((o) => o.id === place?.option) ?? options[0]
  const lines = linesOf(data.record_said_vs_happened_2021_26, option.kind)
  const tabsRef = useCurrentInView(tab)
  const goalWatch = useGoalWatchRecord()

  const match = place?.match ? data.matches.find((m) => m.id === place.match) : undefined
  const chance = match ? chanceOf(option.kind, match) : null
  const sentBand = match && place?.band && option.id === place.option ? lines.find((l) => bandId(l.band) === place.band) : undefined
  const from: FromMatch | undefined =
    match && chance !== null && sentBand
      ? { band: sentBand.band, chance: Math.round(chance * 100), label: <FromLabel match={match} kind={option.kind} /> }
      : undefined

  return (
    <div className="rc">
      <header className="rc-head">
        {match ? (
          <a className="rc-back" href={matchHref(match.id)}>
            <CaretLeft size={16} aria-hidden="true" />
            {match.home.short} v {match.away.short}
            <i aria-hidden="true" />
          </a>
        ) : null}
        <h1>Record</h1>
        <p className="rc-sub">
          <span className="rc-every">Every match, </span>
          {data.record_seasons} ·{' '}
          <span className="rc-nowrap">
            <b className="num">{data.record_matches.toLocaleString('en-US')}</b> matches
          </span>
        </p>
        <nav className="rc-tabs" aria-label="Bets" ref={tabsRef}>
          {RECORD_TABS.map((t) => (
            <a key={t.tab} href={recordHref(t.tab)} aria-current={t.tab === tab ? 'page' : undefined}>
              {t.title}
            </a>
          ))}
        </nav>
        <nav className={PICKER[tab]} aria-label="Outcomes">
          {options.map((o) => (
            <a key={o.id} href={recordHref(tab, o.id)} aria-current={o.id === option.id ? 'page' : undefined}>
              <OptionName kind={o.kind} />
            </a>
          ))}
        </nav>
      </header>

      {lines.length ? (
        <Board key={`${tab}/${option.id}`} lines={lines} band={place?.band} from={from} />
      ) : (
        <p className="rc-empty">No record for this bet yet.</p>
      )}

      <KuponRecord data={data} now={Date.now()} />
      <TwistRecord data={data} views={views} />
      <GoalWatchRecord entries={goalWatch} matchIds={new Set(data.matches.map((m) => m.id))} />
    </div>
  )
}

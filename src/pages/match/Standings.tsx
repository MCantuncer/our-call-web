import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Crest } from '../../components/Crest'
import type { Club, LeagueTable, Match } from '../../lib/football'
import { MONTHS } from '../../lib/lately'
import { initialsOf, linesOf, ordinal, sentence, signed, storyOf, type ClubLine, type Line, type Story } from '../../lib/standings'
import './Standings.css'

/* ---------- the road ----------
   One road per club, home first, on one points scale shared by the whole league, so the gap between the two clubs
   reads as road. The club's crest stands on its points. Title, Europe and Drop are ruled once at the split, at the same
   spot on both roads, told apart by the cut of the rule (double, hairline, heavy), never by colour. The span from the
   crest to the nearest open line each way is inked, with its gap signed on it: +9 clear, −3 short. In the run-in the
   inked road shrinks to how far the club can still move (3 points a game left), between two small end caps. */
const Y = 32
const INSET = 14
const CR = 10 // crest radius
const DISC = 11.5 // the page-coloured disc the crest stands on
const NUM_W = 8.2 // one character of a 16px Court Numbers figure, condensed

interface Label {
  l: ClubLine
  text: string
  w: number
  c: number
  tight: boolean
  from: number
  to: number
}

function Road({ s, W, lo, hi }: { s: Story; W: number; lo: number; hi: number }) {
  const flat = !s.lines.length
  const x = (p: number) => (hi === lo ? W / 2 : INSET + ((p - lo) / (hi - lo)) * (W - 2 * INSET))
  const r = s.row
  const cx = x(r.points)
  const a = r.points - 3 * r.left
  const b = r.points + 3 * r.left
  const xa = Math.max(INSET - 6, x(a))
  const xb = Math.min(W - INSET + 6, x(b))

  // the numbers first: where they stand decides where a rule is cut
  const labels: Label[] = s.lines
    .filter((l) => l.measured)
    .map((l) => {
      const lx = x(l.at)
      const dir = lx > cx ? 1 : -1
      const from = cx + dir * DISC
      const to = lx - dir * 3
      const text = signed(l)
      const w = text.length * NUM_W
      const tight = (to - from) * dir < w + 10
      let c = (from + to) / 2
      if (tight) {
        // too tight for a measure: the number stands beside the top of the rule, on the club's side
        const off = (l.key === 'title' ? 6.5 : 5) + w / 2
        c = lx - dir * off
        if (c - w / 2 < 0 || c + w / 2 > W) c = lx + dir * off
      }
      return { l, text, w, c, tight, from, to }
    })
    .sort((p, q) => p.c - q.c)
  for (let it = 0; it < 20; it++) {
    for (let j = 1; j < labels.length; j++) {
      const A = labels[j - 1]
      const B = labels[j]
      const need = (A.w + B.w) / 2 + 8 - (B.c - A.c)
      if (need > 0) {
        A.c -= need / 2
        B.c += need / 2
      }
    }
    for (const o of labels) o.c = Math.max(o.w / 2 + 1, Math.min(W - o.w / 2 - 1, o.c))
  }

  const rules: ReactNode[] = s.lines.map((l) => {
    const lx = x(l.at)
    const ink = !l.live ? 'off' : l.fight ? 'fight' : 'live'
    const top = labels.some((o) => Math.abs(o.c - lx) < o.w / 2 + 3) ? 22 : 4
    const seg = (dx: number, sw: number, k: string) => <line key={k} x1={lx + dx} x2={lx + dx} y1={top} y2={50} strokeWidth={sw} />
    return (
      <g key={l.key} className={`tb-rule tb-${l.key} ${ink}`} style={{ transformOrigin: `${lx}px ${Y}px` }}>
        {l.key === 'title' ? [seg(-1.5, 1, 'a'), seg(1.5, 1, 'b')] : l.key === 'europe' ? seg(0, 1, 'a') : seg(0, l.fight ? 2.5 : 2, 'a')}
      </g>
    )
  })

  return (
    <svg
      className={`tb-road${flat ? ' flat' : ''}`}
      width={W}
      height={flat ? 36 : 50}
      viewBox={flat ? `0 14 ${W} 36` : `0 0 ${W} 50`}
      aria-hidden="true"
    >
      <g className="tb-way" style={{ transformOrigin: `${cx}px ${Y}px` }}>
        {a > lo || b < hi ? <line className="tb-base" x1={INSET - 6} x2={W - INSET + 6} y1={Y} y2={Y} /> : null}
        <line className="tb-reach" x1={xa} x2={xb} y1={Y} y2={Y} />
        {a > lo ? <line className="tb-cap" x1={x(a)} x2={x(a)} y1={Y - 4} y2={Y + 4} /> : null}
        {b < hi ? <line className="tb-cap" x1={x(b)} x2={x(b)} y1={Y - 4} y2={Y + 4} /> : null}
      </g>
      {rules}
      {labels.map((o) => (
        <g key={o.l.key}>
          {o.tight ? null : (
            <line className={`tb-meas${o.l.fight ? ' fight' : ''}`} x1={o.from} x2={o.to} y1={Y} y2={Y} />
          )}
          <text className={`tb-num${o.l.fight ? ' fight' : ''}`} x={o.c} y={17} textAnchor="middle">
            {o.text}
          </text>
        </g>
      ))}
      <circle className="tb-disc" cx={cx} cy={Y} r={DISC} />
      {r.club.crest ? (
        <image className="tb-crest" href={r.club.crest} x={cx - CR} y={Y - CR} width={CR * 2} height={CR * 2} preserveAspectRatio="xMidYMid meet" />
      ) : (
        <g className="tb-ini">
          <circle cx={cx} cy={Y} r={CR - 0.5} />
          <text x={cx} y={Y + 2.7} textAnchor="middle">
            {initialsOf(r.club)}
          </text>
        </g>
      )}
    </svg>
  )
}

/** The line names, set once above both roads, at their rule; nudged apart, kept inside. */
function Names({ lines, live, W, lo, hi }: { lines: Line[]; live: Set<string>; W: number; lo: number; hi: number }) {
  const x = (p: number) => (hi === lo ? W / 2 : INSET + ((p - lo) / (hi - lo)) * (W - 2 * INSET))
  const est = (s: string) => s.length * 6.6
  const items = lines.map((l) => ({ l, w: est(l.name), c: x(l.at) })).sort((a, b) => a.c - b.c)
  for (let it = 0; it < 20; it++) {
    for (let j = 1; j < items.length; j++) {
      const need = (items[j - 1].w + items[j].w) / 2 + 10 - (items[j].c - items[j - 1].c)
      if (need > 0) {
        items[j - 1].c -= need / 2
        items[j].c += need / 2
      }
    }
    for (const o of items) o.c = Math.max(o.w / 2, Math.min(W - o.w / 2, o.c))
  }
  return (
    <div className="tb-names" aria-hidden="true">
      {items.map((o) => (
        <span key={o.l.key} className={live.has(o.l.key) ? '' : 'off'} style={{ left: o.c, transform: 'translateX(-50%)' }}>
          {o.l.name}
        </span>
      ))}
    </div>
  )
}

function Head({ s }: { s: Story }) {
  const r = s.row
  const o = ordinal(r.pos)
  return (
    <div className="tb-head" aria-hidden="true">
      <span className="tb-name">{r.club.short}</span>
      <span className="tb-facts">
        {s.state === 'champions' ? <b className="tb-state">Champions</b> : null}
        {s.state === 'relegated' ? <b className="tb-state">Relegated</b> : null}
        <span className="tb-pos num">
          {o.n}
          <small>{o.s}</small>
        </span>
        <span className="tb-dot">·</span>
        <span>
          <span className="tb-pts num">{r.points}</span> pts
        </span>
        {r.left ? (
          <>
            <span className="tb-dot">·</span>
            <span>
              <span className="tb-left num">{r.left}</span> left
            </span>
          </>
        ) : null}
      </span>
    </div>
  )
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(358)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const v = Math.round(el.getBoundingClientRect().width)
      if (v > 0) setW(v)
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

const dayOf = (iso: string) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`
const signedGd = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

function MiniCrest({ club, size }: { club: Club; size: number }) {
  return club.crest ? (
    <Crest club={club} size={size} />
  ) : (
    <i className="tb-i" style={{ width: size, height: size }}>
      {initialsOf(club)}
    </i>
  )
}

/** The whole league, opened in place: a real table, its splits ruled with the same three cuts. */
function Full({ t, lines, us, league }: { t: LeagueTable; lines: Line[]; us: Set<string>; league: string }) {
  const split = new Map(lines.map((l) => [l.k, l]))
  const z = t.zones
  const caption = [
    `${league} ${t.season.replace('-', '–')} table to ${dayOf(t.upTo)}.`,
    z.title ? 'Title: 1st.' : '',
    z.europe ? `Europe: top ${z.europe}.` : '',
    z.drop ? `Drop: bottom ${z.drop}.` : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="tb-full">
      <table className="tb-t">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          <col className="ps" />
          <col />
          <col className="w" />
          <col className="w" />
          <col className="w" />
          <col className="w" />
          <col className="gd" />
          <col className="pt" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Position</span>
            </th>
            <th scope="col" className="c">
              Club
            </th>
            <th scope="col">
              <abbr title="Played">P</abbr>
            </th>
            <th scope="col">
              <abbr title="Won">W</abbr>
            </th>
            <th scope="col">
              <abbr title="Drawn">D</abbr>
            </th>
            <th scope="col">
              <abbr title="Lost">L</abbr>
            </th>
            <th scope="col">
              <abbr title="Goal difference">GD</abbr>
            </th>
            <th scope="col">
              <abbr title="Points">Pts</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r) => {
            const l = split.get(r.pos)
            return (
              <tr key={r.club.short} className={`${us.has(r.club.short) ? 'us' : ''}${l ? ` s-${l.key}` : ''}`.trim() || undefined}>
                <td className="p num">
                  {r.pos}
                  {l ? (
                    <span className="tb-split" aria-hidden="true">
                      {l.name}
                    </span>
                  ) : null}
                </td>
                <th scope="row" className="c">
                  <span className="tb-cl">
                    <MiniCrest club={r.club} size={18} />
                    <span className="nm">{r.club.short}</span>
                  </span>
                </th>
                <td className="num">{r.played}</td>
                <td className="num">{r.won}</td>
                <td className="num">{r.drawn}</td>
                <td className="num">{r.lost}</td>
                <td className="gd num">{signedGd(r.for - r.against)}</td>
                <td className="pt num">{r.points}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Table: where the two clubs stand in their league and what each can still play for, one road per club. Context only,
 * never a reason: our chances read the table only through one late-season lift (a settled side, more goals), and this
 * section borrows none of the call's light or motion.
 */
export function Standings({ match, table }: { match: Match; table: LeagueTable }) {
  const [open, setOpen] = useState(false)
  const [ref, W] = useWidth()
  const home = table.rows.find((r) => r.club.short === match.home.short)
  const away = table.rows.find((r) => r.club.short === match.away.short)
  if (!home || !away) return null
  const lines = linesOf(table)
  const stories = [storyOf(table, home, lines), storyOf(table, away, lines)]
  const pts = table.rows.map((r) => r.points)
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  const live = new Set(lines.filter((l) => stories.some((s) => s.lines.find((c) => c.key === l.key)?.live)).map((l) => l.key))
  const us = new Set([home.club.short, away.club.short])
  return (
    <section className="tb" aria-labelledby="tb-title">
      <h2 id="tb-title" className="tb-title">
        Table
      </h2>
      <div ref={ref} className="tb-w">
        {lines.length ? <Names lines={lines} live={live} W={W} lo={lo} hi={hi} /> : null}
        <ul className="tb-clubs" aria-label={`${home.club.short} and ${away.club.short} in the ${match.league}, table to ${dayOf(table.upTo)}`}>
          {stories.map((s) => (
            <li key={s.row.club.short} className={`tb-club ${s.state}`}>
              <span className="sr-only">{sentence(s)}</span>
              <Head s={s} />
              <Road s={s} W={W} lo={lo} hi={hi} />
            </li>
          ))}
        </ul>
      </div>
      <p className="tb-foot" aria-hidden="true">
        table to <b>{dayOf(table.upTo)}</b>
      </p>
      <button type="button" className="tb-more" aria-expanded={open} aria-controls="tb-full" onClick={() => setOpen((v) => !v)}>
        {match.league} table
        <svg width="11" height="7" viewBox="0 0 11 7" aria-hidden="true">
          <path d="M1 1l4.5 4.5L10 1" />
        </svg>
      </button>
      <div id="tb-full" hidden={!open}>
        {open ? <Full t={table} lines={lines} us={us} league={match.league} /> : null}
      </div>
    </section>
  )
}

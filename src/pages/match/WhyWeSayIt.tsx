import { useEffect, useRef, type CSSProperties } from 'react'
import { BetName } from '../../components/BetName'
import { KindGlyph } from '../../components/KindGlyph'
import { betWords } from '../../lib/betWords'
import { lineAt, type Bet, type MatchCall } from '../../lib/bets'
import type { Match } from '../../lib/football'
import { useNotation } from '../../lib/notation'
import type { Story } from '../../lib/why'

/** The card's ruler: usual at 14%, then 5% for each tenth of the usual rate (1.3 times at 29%, twice at 64%). */
const MIN_AT = -2.2
const MAX_AT = 14.6
const clamp = (t: number) => Math.max(MIN_AT, Math.min(MAX_AT, t))
const placeOf = (chance: number, usual: number) => clamp((chance / usual - 1) * 10)
const at = (t: number) => ({ '--t': t }) as CSSProperties

const pct = (x: number) => Math.round(x * 100)
const ord = (n: number) => {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
/** Under this a step barely moves the chance: it stays (so the steps still add up) and says so to a screen reader. */
const SMALL = 0.02

/** The start: a ring sketched in pen, because two average clubs is a "what if". */
function Ring() {
  return (
    <svg className="why-ring-pen" width="16" height="16" viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="5" />
      <path d="M12.6 5.4C11.3 2.6 6.7 2.1 4.3 4.6 2.1 7.1 3 11.8 6.8 12.9 10.3 13.9 13.5 11.6 13.3 7.9 13.2 6.2 12.2 4.6 10.4 3.4" />
    </svg>
  )
}

/** Labels beside the ball sit on whichever side has more room, so the pen arc is never covered. */
const sideOf = (lo: number, hi: number) => (14 + lo * 5 > 100 - (14 + hi * 5) ? 'left' : 'right')

/**
 * Why we say it: the chance two average clubs of this league would get, then each side's attack against the other's
 * defence moving the ball along the card's ruler, the goals that come out of it, and our chance. The steps are the
 * model's own and add up exactly. A "why not" lofts off the Solid's ball (or the price-too-short ring) at the end.
 */
export function WhyWeSayIt({ story, answer, match }: { story: Story; answer: MatchCall; match: Match }) {
  const { codes } = useNotation()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    // Plays once, the first time the block is half in view; never again on scroll.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add('why-play')
          io.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const { bet, steps } = story
  const usual = bet.usual as number
  const team = { home: match.home.short, away: match.away.short }
  const words = (b: Bet) => betWords(b.kind, match, codes)
  const t0 = placeOf(story.start, usual)
  let from = t0
  let total = story.start
  const rows = steps.map((s, i) => {
    const a = from
    total += s.by
    const b = placeOf(total, usual)
    from = b
    const back = s.by < 0
    const attack = team[s.attack]
    const defence = team[s.attack === 'home' ? 'away' : 'home']
    const points = Math.max(1, Math.round(Math.abs(s.by) * 100))
    const sentence = `${back ? 'Holds back' : 'Pushes up'} ${points} point${points > 1 ? 's' : ''}${Math.abs(s.by) < SMALL ? ', barely matters' : ''}: ${attack} attack, ${ord(s.attackRank)} of ${story.clubs}, against ${defence} defence, ${ord(s.defenceRank)} of ${story.clubs}.`
    return (
      <li key={s.attack} className={i === 0 ? 'why-st why-step why-first' : 'why-st why-step'} style={{ '--n': i } as CSSProperties}>
        <span className="sr-only">{sentence}</span>
        <span aria-hidden="true">
          <i className="why-riser" style={at(a)} />
          <span className="why-say">
            {back ? <span className="why-but">But </span> : null}
            <em>{attack}</em> attack <b className="num">{ord(s.attackRank)}</b>
            <span className="why-v">v</span>
            <em>{defence}</em> defence <b className="num">{ord(s.defenceRank)}</b>
          </span>
          <span className="why-beam-row">
            <i className={back ? 'why-beam why-beam-back' : 'why-beam'} style={{ '--a': Math.min(a, b), '--w': Math.abs(b - a) } as CSSProperties} />
          </span>
        </span>
      </li>
    )
  })
  const tEnd = from

  const whyNot = answer.whyNot
  const solid = answer.call ?? (answer.short ? answer.nearest : null)
  // With a "why not", the end lofts: off the Solid's ball, or, when the Solid is dead, from its hollow ring.
  const lofts = whyNot !== null
  const forWhyNot = lofts && bet === whyNot
  const ground = forWhyNot ? (solid ? clamp(lineAt(solid)) : null) : tEnd
  const air = lofts ? (forWhyNot ? tEnd : clamp(lineAt(whyNot))) : null
  const marks = [ground, air].filter((x): x is number => x !== null)
  const side = sideOf(Math.min(...marks), Math.max(...marks))
  const labelAt = side === 'left' ? Math.min(...marks) : Math.max(...marks)
  const n = steps.length

  let end: string
  if (!lofts) end = `We say ${pct(bet.ours)}%. Usually ${pct(usual)}%.`
  else if (!forWhyNot)
    end = `We say ${pct(bet.ours)}% for ${words(bet)}. Usually ${pct(usual)}%. Why not, played off it: ${words(whyNot)}, ${pct(whyNot.ours)}%${whyNot.usual !== null ? `, usually ${pct(whyNot.usual)}%` : ''}.`
  else
    end = `We say ${pct(bet.ours)}% for ${words(bet)}. Usually ${pct(usual)}%.${solid ? ` Played off ${words(solid)}, ours ${pct(solid.ours)}%, no call: price too short.` : ''}`

  return (
    <section className="why" ref={ref} aria-labelledby="why-title">
      <div className="why-top">
        <h3 id="why-title">Why we say it</h3>
        <span>
          ranks of <b className="num">{story.clubs}</b>
        </span>
      </div>
      <div className="why-scale">
        <div className="why-ticks" aria-hidden="true">
          <span className="why-tick-usual">usual</span>
          <span className="why-tick-bold num">×1.3</span>
          <span className="why-tick-x2 num">×2</span>
        </div>
        <div className="why-guides" aria-hidden="true">
          <i className="why-g1" />
          <i className="why-g13" />
          <i className="why-g2" />
        </div>
        <ol className="why-steps">
          <li className="why-st why-start">
            <span className="sr-only">
              If both were average {match.league} sides: {pct(story.start)}% for {words(bet)}.
            </span>
            <span aria-hidden="true">
              <i className="why-ring" style={at(t0)}>
                <Ring />
              </i>
              <span className={t0 > 6 ? 'why-lab why-lab-left' : 'why-lab'} style={at(t0)}>
                if both sides were average <b className="num">{pct(story.start)}%</b>
              </span>
            </span>
          </li>
          {rows}
          <li className="why-st why-goals" style={{ '--n': n } as CSSProperties}>
            <span className="sr-only">
              So we expect {team.home} {story.goals[0].toFixed(2)} goals, {team.away} {story.goals[1].toFixed(2)}. If both were average: {story.average[0].toFixed(2)} and{' '}
              {story.average[1].toFixed(2)}.
            </span>
            <span aria-hidden="true">
              <i className="why-riser" style={at(tEnd)} />
              <span className="why-say">
                So we expect{' '}
                <b className="num">
                  {story.goals[0].toFixed(2)} – {story.goals[1].toFixed(2)}
                </b>{' '}
                goals
                <span className="why-avg">
                  if average{' '}
                  <span className="num">
                    {story.average[0].toFixed(2)} – {story.average[1].toFixed(2)}
                  </span>
                </span>
              </span>
            </span>
          </li>
          <li className={lofts ? 'why-st why-end why-lofts' : 'why-st why-end'} style={{ '--n': n } as CSSProperties}>
            <span className="sr-only">{end}</span>
            <span aria-hidden="true">
              <i className={forWhyNot ? 'why-riser why-riser-air' : 'why-riser why-riser-ground'} style={at(tEnd)} />
              <i className="why-ground" />
              {ground !== null ? <i className={forWhyNot ? 'why-dead' : 'why-ball'} style={at(ground)} /> : null}
              {air !== null ? (
                <>
                  {ground !== null ? (
                    <svg
                      className={air < ground ? 'why-arc why-arc-back' : 'why-arc'}
                      style={{ '--a': Math.min(ground, air), '--w': Math.abs(air - ground) } as CSSProperties}
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      <path d="M0 100C18 -8 52 0 96 0" pathLength={1} vectorEffect="non-scaling-stroke" />
                    </svg>
                  ) : null}
                  <i className="why-air" style={at(air)} />
                </>
              ) : null}
              {!lofts ? (
                <span className={side === 'left' ? 'why-lab why-lab-end why-lab-left' : 'why-lab why-lab-end'} style={at(tEnd)}>
                  we say <b className="num">{pct(bet.ours)}%</b>
                </span>
              ) : (
                <>
                  <span className={`why-lab why-lab-air why-lab-${side}`} style={at(labelAt)}>
                    {forWhyNot ? 'we say' : 'why not'} <b className="num">{pct(whyNot.ours)}%</b>
                  </span>
                  {forWhyNot ? (
                    solid ? (
                      <span className={`why-lab why-lab-ground why-lab-dead why-lab-${side}`} style={at(labelAt)}>
                        <BetName kind={solid.kind} match={match} /> <span className="num">{pct(solid.ours)}%</span>
                      </span>
                    ) : null
                  ) : (
                    <span className={`why-lab why-lab-ground why-lab-${side}`} style={at(labelAt)}>
                      we say <b className="num">{pct(bet.ours)}%</b>
                    </span>
                  )}
                </>
              )}
            </span>
          </li>
        </ol>
      </div>
      {whyNot && solid ? (
        <p className="why-sharp">
          <KindGlyph kind="why" />
          <span>
            <em>Sharper.</em> If <BetName kind={whyNot.kind} match={match} /> lands, <BetName kind={solid.kind} match={match} /> lands too.
          </span>
        </p>
      ) : null}
    </section>
  )
}

import { boldestFirst, landed, type Bet, type BetGroup, type BetKind } from './bets'
import type { Club, Match, MatchdayData, Score } from './football'
import { viewsOf, type MatchView } from './views'

/**
 * Three Kupons a day, built by the engine from its own trusted beliefs: at total odds of at least 3.6, 5 and 10 (Can,
 * 2026-12-12; before that 5 and 12). The engine picks how many legs each takes.
 *
 * A leg is a bold belief of ours that held up in the blind record and that iddaa believes about as much: its chance
 * without its cut is at most KUPON_AGREE under ours (see kuponBet). Replayed on every matchday of 2014-26
 * (our-call-api football/kupons.py), slips built from the calls iddaa prices far under ours landed about 6 points
 * under what we said: where we believe much more than the price, the price had it right. Slips from legs both of us
 * believe land at about what we said at every target from 3 to 12, at the closing line and at the earlier opening
 * one; the hit rate slides with the target (3.6+ said 16.1% happened 17.9% blind, 18.1% older; 5+ 11.2 / 14.0 / 11.5;
 * 10+ 4.7 / 7.0 / 5.2). Each slip stays under the next target up (3.6 to 5, 5 to 10, 10 and over): on about 1 day
 * in 12 the likeliest low slip was the 5+ slip itself, and kept under 5 it held as well. "Why not" legs on the old
 * 12+ slip failed the older seasons.
 */
export const KUPON_TARGETS = [3.6, 5, 10] as const
/** A Kupon's target: one of KUPON_TARGETS, or a retired one (12) on the Kupons saved before 2026-12-12. */
export type KuponTarget = number
/** The targets of each era, newest first: a day shows the slots of the era its Kupons belong to. */
const TARGET_ERAS: readonly (readonly number[])[] = [KUPON_TARGETS, [5, 12]]

/** The targets a day's slips stand for: its era's, so a day with no slip at one target says so in its place. */
export function targetsOf(kupons: readonly Pick<Kupon, 'target'>[]): number[] {
  const have = [...new Set(kupons.map((k) => k.target))]
  const era = TARGET_ERAS.find((ts) => have.every((t) => ts.includes(t)))
  return [...(era ?? have)].sort((a, b) => a - b)
}

const isTarget = (t: number) => (KUPON_TARGETS as readonly number[]).includes(t)

/**
 * A strong day: the slip's own chance (product of ours) is in the top quarter of days. Cut set on the blind seasons
 * (2021-26, rebuilt replay of 12 Dec 2026): 3.6+ slips said 18.5%+ landed 24.6% blind (5 of 5 seasons at or above
 * what we said) and 22.4% in 2014-21, about 35 days a season, against 17.9% on every day. Only 3.6+ (Can, 2026-12-12);
 * the same cut on 5+ and 10+ did not hold in the older seasons.
 */
export const KUPON_STRONG: Readonly<Record<number, number>> = { 3.6: 0.185 }
export const isStrong = (k: Pick<Kupon, 'target' | 'chance'>) => {
  const cut = KUPON_STRONG[k.target]
  return cut !== undefined && k.chance >= cut - EPS
}

/** A target as an id part: "3.6" would read as a class in a CSS selector. */
export const targetId = (t: number) => String(t).replace('.', '-')

export const KUPON_AGREE = 0.02
/** Mix bets ("1 ve Üst 2.5") are never Kupon legs: they are shown, not called. Mirrors the api's kupons.NOT_LEGS. */
const NOT_LEGS: ReadonlySet<BetGroup> = new Set<BetGroup>(['resultGoals', 'resultBtts'])
export const KUPON_MIN_LEGS = 2
export const KUPON_MAX_LEGS = 6
/** The search rounds each price's log down to this step, so a slip never comes out under its target. */
const STEP = 0.005

/** One leg, kept whole so a Kupon still reads right after its match has left the file. */
export interface KuponLeg {
  match: string
  event_id?: number
  date: string
  kickoff_istanbul: string
  kickoff_utc?: string
  league: string
  home: Club
  away: Club
  /** The bet's key on its match (see `betsOf`) and the bet itself. */
  key: string
  kind: BetKind
  /** Our chance, 0 to 1, and iddaa's price, as they stood when the Kupon was made. */
  ours: number
  odds: number
  /** Filled in by the odds job once the match is over. */
  result?: { ft: Score; ht: Score }
}

/** A Kupon as the odds job saved it. Once its first leg kicks off it never changes. */
export interface Kupon {
  /** The matchday (Istanbul date) it is for. */
  day: string
  target: KuponTarget
  legs: KuponLeg[]
  /** Every leg's price multiplied, to 2 decimals as iddaa shows it. */
  odds: number
  /** Our chance that every leg lands, 0 to 1. */
  chance: number
  /** The run that made it. */
  at: string
  /** Legs an earlier run had on this slip that a later run swapped out before the first kickoff, with that run. */
  dropped?: DroppedLeg[]
}

export interface DroppedLeg {
  leg: KuponLeg
  /** The run whose slip still had it. */
  at: string
}

export type KuponState = 'waiting' | 'live' | 'landed' | 'lost'

const EPS = 1e-9

/** When a match kicks off, in ms. Sample files have no UTC kickoff: Istanbul is UTC+3 all year. */
export function kickoffOf(m: Pick<Match, 'kickoff_utc' | 'date' | 'kickoff_istanbul'>): number {
  return Date.parse(m.kickoff_utc ?? `${m.date}T${m.kickoff_istanbul}:00+03:00`)
}

/** Every half-time and full-time score up to five goals a side in each half. */
const STATES: { ht: Score; ft: Score }[] = []
for (let a = 0; a <= 5; a++)
  for (let b = 0; b <= 5; b++)
    for (let c = 0; c <= 5; c++) for (let d = 0; d <= 5; d++) STATES.push({ ht: [a, b], ft: [a + c, b + d] })

const together = new Map<string, boolean>()
/** Both bets can land in the same match (a Kupon leg never goes against its match's own answer). */
export function canLandTogether(a: Bet, b: Bet): boolean {
  const key = a.key < b.key ? `${a.key}&${b.key}` : `${b.key}&${a.key}`
  let ok = together.get(key)
  if (ok === undefined) {
    ok = STATES.some((s) => landed(a.kind, s) && landed(b.kind, s))
    together.set(key, ok)
  }
  return ok
}

/**
 * The bet a match offers a Kupon: its boldest held bold belief that iddaa believes about as much (its chance without
 * the cut at most KUPON_AGREE under ours) and that can land together with the match's own answer. One a match: offering
 * every such bet let the search shop for the longest prices, and those slips held up only against the sharpest price.
 */
export function kuponBet(view: MatchView): Bet | null {
  const shown = [view.answer.call, view.answer.whyNot].filter((b): b is Bet => b !== null)
  let best: Bet | null = null
  for (const b of view.bets) {
    const fits =
      b.held &&
      !NOT_LEGS.has(b.kind.group) &&
      b.iddaa !== null &&
      b.iddaa >= b.ours - KUPON_AGREE - EPS &&
      b.odds > 1 &&
      shown.every((s) => s.key === b.key || canLandTogether(s, b))
    if (fits && (!best || boldestFirst(b, best) < 0)) best = b
  }
  return best
}

interface Option {
  leg: KuponLeg
  w: number
  lc: number
}

/**
 * The likeliest slip (product of our chances) whose total odds reach the target, one leg a match, KUPON_MIN_LEGS to
 * KUPON_MAX_LEGS legs, and stay under `below` when given (the next target up, so no two Kupons are the same slip).
 * Each match is one choice among its bets (or none); a state is (legs, total log-price, capped at the target when
 * there is no ceiling), so the search is exact on the rounded prices.
 */
export function bestKupon(matches: readonly KuponLeg[][], target: number, below?: number): KuponLeg[] | null {
  const need = Math.ceil(Math.log(target) / STEP - EPS)
  // Rounded down, a leg's step can sit a little under its price: the ceiling is checked again on the real prices.
  const top = below === undefined ? need : Math.ceil(Math.log(below) / STEP) + KUPON_MAX_LEGS
  type State = { lc: number; picks: KuponLeg[] }
  let dp = new Map<string, State>([['0|0', { lc: 0, picks: [] }]])
  for (const legs of matches) {
    const options: Option[] = legs.map((leg) => ({
      leg,
      w: Math.floor(Math.log(leg.odds) / STEP + EPS),
      lc: Math.log(leg.ours),
    }))
    const next = new Map(dp)
    for (const [at, state] of dp) {
      const [n, x] = at.split('|').map(Number)
      if (n >= KUPON_MAX_LEGS) continue
      for (const o of options) {
        const nx = below === undefined ? Math.min(need, x + o.w) : x + o.w
        if (nx > top) continue
        const key = `${n + 1}|${nx}`
        const lc = state.lc + o.lc
        const was = next.get(key)
        if (!was || lc > was.lc + 1e-12) next.set(key, { lc, picks: [...state.picks, o.leg] })
      }
    }
    dp = next
  }
  let best: State | null = null
  for (const [at, s] of dp) {
    const [n, x] = at.split('|').map(Number)
    if (n < KUPON_MIN_LEGS || x < need) continue
    // The total as iddaa shows it (2 decimals) stays under the ceiling.
    if (below !== undefined && Math.round(s.picks.reduce((p, l) => p * l.odds, 1) * 100) / 100 >= below - EPS) continue
    if (!best || s.lc > best.lc + 1e-12) best = s
  }
  return best ? [...best.picks].sort((a, b) => a.kickoff_istanbul.localeCompare(b.kickoff_istanbul) || a.match.localeCompare(b.match)) : null
}

export function legOf(match: Match, bet: Bet): KuponLeg {
  const leg: KuponLeg = {
    match: match.id,
    date: match.date,
    kickoff_istanbul: match.kickoff_istanbul,
    league: match.league,
    home: match.home,
    away: match.away,
    key: bet.key,
    kind: bet.kind,
    ours: Math.round(bet.ours * 1e4) / 1e4,
    odds: bet.odds,
  }
  if (match.event_id !== undefined) leg.event_id = match.event_id
  if (match.kickoff_utc !== undefined) leg.kickoff_utc = match.kickoff_utc
  return leg
}

const round2 = (x: number) => Math.round(x * 100) / 100

export function kuponOf(day: string, target: KuponTarget, legs: KuponLeg[], at: string): Kupon {
  return {
    day,
    target,
    legs,
    odds: round2(legs.reduce((p, l) => p * l.odds, 1)),
    chance: legs.reduce((p, l) => p * l.ours, 1),
    at,
  }
}

/** Has any leg kicked off by `now`? Then the Kupon is frozen as it is. */
export const kuponStarted = (k: Kupon, now: number) => k.legs.some((l) => kickoffOf(l) <= now)

/**
 * The day's Kupons from the matches not yet kicked off at `now`: the likeliest slip at each target, or none when no
 * set of trusted legs reaches it. One match, one Kupon (Can, 2026-12-12): the 3.6+ picks first, the 5+ from the
 * matches left, then the 10+, so one lost leg never takes every slip with it. `kept` are the day's Kupons already
 * frozen: their targets are not made again and their matches are taken.
 */
export function kuponsFor(views: Iterable<MatchView>, now: number, at: string, kept: readonly Kupon[] = []): Kupon[] {
  const byDay = new Map<string, KuponLeg[][]>()
  for (const v of views) {
    if (v.match.result || kickoffOf(v.match) <= now) continue
    const bet = kuponBet(v)
    if (!bet) continue
    const list = byDay.get(v.match.date) ?? []
    list.push([legOf(v.match, bet)])
    byDay.set(v.match.date, list)
  }
  const out: Kupon[] = []
  for (const [day, matches] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const frozen = kept.filter((k) => k.day === day)
    const taken = new Set(frozen.flatMap((k) => k.legs.map((l) => l.match)))
    for (const [i, target] of KUPON_TARGETS.entries()) {
      if (frozen.some((k) => k.target === target)) continue
      // Each Kupon stays under the next target up: the 3.6+ is never the 5+ slip again (2026-12-12).
      const legs = bestKupon(
        matches.filter((m) => !taken.has(m[0].match)),
        target,
        KUPON_TARGETS[i + 1],
      )
      if (!legs) continue
      for (const l of legs) taken.add(l.match)
      out.push(kuponOf(day, target, legs, at))
    }
  }
  return out
}

/**
 * Freezes the Kupons the way calls are frozen. The odds job carries over every Kupon whose first leg has kicked off
 * (with its legs' results); the rest are made again from this run's lines. Returns how many were made.
 */
export function stampKupons(data: MatchdayData): number {
  const at = data.generated_at ?? data.lines_as_of
  const now = Date.parse(at)
  const before = data.kupons ?? []
  // A day whose play began under the old targets keeps its Kupons as they are: no slips of two eras on one day.
  const oldDays = new Set(before.filter((k) => kuponStarted(k, now) && !isTarget(k.target)).map((k) => k.day))
  const kept = before.filter((k) => kuponStarted(k, now) || oldDays.has(k.day))
  const made = kuponsFor(viewsOf(data).values(), now, at, kept)
    .filter((k) => !oldDays.has(k.day) && !kept.some((x) => x.day === k.day && x.target === k.target))
    .map((k) => {
      const last = before.find((x) => x.day === k.day && x.target === k.target && !kuponStarted(x, now))
      const dropped = last ? droppedSince(last, k) : []
      return dropped.length ? { ...k, dropped } : k
    })
  data.kupons = [...kept, ...made].sort((a, b) => a.day.localeCompare(b.day) || a.target - b.target)
  return made.length
}

const sameLeg = (a: KuponLeg, b: KuponLeg) => a.match === b.match && a.key === b.key

/**
 * The legs the last run's slip had (and any it had already dropped) that the new slip no longer holds, in kickoff
 * order. A leg the new slip takes back is no longer dropped; a leg dropped twice keeps its latest run.
 */
export function droppedSince(last: Kupon, next: Kupon): DroppedLeg[] {
  const all = [...(last.dropped ?? []), ...last.legs.map((leg) => ({ leg, at: last.at }))]
  const out: DroppedLeg[] = []
  for (const d of all) {
    if (next.legs.some((l) => sameLeg(l, d.leg))) continue
    const i = out.findIndex((x) => sameLeg(x.leg, d.leg))
    if (i >= 0) out[i] = d
    else out.push(d)
  }
  return out.sort((a, b) => kickoffOf(a.leg) - kickoffOf(b.leg))
}

/** Where a Kupon stands: every leg in = landed, one leg out = lost (no need to wait for the rest). */
export function kuponState(k: Kupon, now: number): KuponState {
  let open = false
  for (const leg of k.legs) {
    if (!leg.result) {
      open = true
      continue
    }
    if (!landed(leg.kind, leg.result)) return 'lost'
  }
  if (!open) return 'landed'
  return kuponStarted(k, now) ? 'live' : 'waiting'
}

/** The running record of settled Kupons at one target: how many, what we said on average, how many landed. */
export interface KuponRecord {
  target: KuponTarget
  settled: number
  landed: number
  /** Percent, 0 to 100. */
  said: number
  happened: number
}

export function kuponRecord(kupons: readonly Kupon[], now: number): KuponRecord[] {
  // Today's targets, and any retired one the file still holds Kupons for.
  const targets = [...new Set([...KUPON_TARGETS, ...kupons.map((k) => k.target)])].sort((a, b) => a - b)
  return targets.map((target) => {
    const done = kupons
      .filter((k) => k.target === target)
      .map((k) => ({ k, s: kuponState(k, now) }))
      .filter(({ s }) => s === 'landed' || s === 'lost')
    const won = done.filter(({ s }) => s === 'landed').length
    return {
      target,
      settled: done.length,
      landed: won,
      said: done.length ? (100 * done.reduce((p, { k }) => p + k.chance, 0)) / done.length : 0,
      happened: done.length ? (100 * won) / done.length : 0,
    }
  })
}

/** Where one leg stands: to come, kicked off with no result yet, landed or lost. */
export type LegState = 'wait' | 'live' | 'in' | 'out'

/** A leg's state. `result` is its match's result when the leg itself has none yet (the file's newer copy). */
export function legState(leg: KuponLeg, now: number, result?: { ft: Score; ht: Score }): LegState {
  const r = leg.result ?? result
  if (r) return landed(leg.kind, r) ? 'in' : 'out'
  return kickoffOf(leg) <= now ? 'live' : 'wait'
}

/** A Kupon as the slip draws it: each leg's state, the slip's, and where a lost slip tears (the first leg out). */
export interface KuponView {
  kupon: Kupon
  legs: { leg: KuponLeg; state: LegState }[]
  state: KuponState
  /** Index of the leg that lost it, in kickoff order; -1 unless lost. */
  lostAt: number
  /** The first kickoff, when the slip locks. */
  locks: number
}

export function kuponView(k: Kupon, now: number, resultOf: (match: string) => { ft: Score; ht: Score } | undefined = () => undefined): KuponView {
  const legs = k.legs.map((leg) => ({ leg, state: legState(leg, now, resultOf(leg.match)) }))
  const lostAt = legs.findIndex((l) => l.state === 'out')
  const state: KuponState =
    lostAt >= 0 ? 'lost' : legs.every((l) => l.state === 'in') ? 'landed' : kuponStarted(k, now) ? 'live' : 'waiting'
  return { kupon: k, legs, state, lostAt, locks: Math.min(...k.legs.map(kickoffOf)) }
}

/** Our chance still standing: a landed leg counts 1, a lost one 0, the rest their own chance. */
export const standing = (view: KuponView) =>
  view.legs.reduce((c, { leg, state }) => c * (state === 'in' ? 1 : state === 'out' ? 0 : leg.ours), 1)

export type Rail = 'solid' | 'ghost' | 'none'
/** The rail between legs: solid where the chain held, ghost where it is still to come, none after the break. */
export function railOf(view: KuponView): { legs: { above: Rail; below: Rail; dead: boolean }[]; end: Rail } {
  let dead = false
  let prev: Rail = 'none'
  const legs = view.legs.map(({ state }, i) => {
    const above: Rail = i === 0 ? 'none' : prev
    const below: Rail = dead || state === 'out' ? 'none' : state === 'in' ? 'solid' : 'ghost'
    const leg = { above, below, dead }
    if (state === 'out') dead = true
    prev = below
    return leg
  })
  return { legs, end: prev }
}

/** About how long a match runs, kickoff to full time, for drawing a Kupon on the day's clock. */
export const MATCH_RUN_MS = 115 * 60_000

export interface KuponRoute {
  /** The route's corners in order: when (ms) and the odds made by then. It starts at 1 at the first kickoff. */
  points: { at: number; odds: number }[]
  /** Where it ends and how: landed (all in), lost (flat from the break), live (still running, up to now). */
  end: { at: number; odds: number; state: 'landed' | 'lost' | 'live' }
}

/**
 * A Kupon as a route on the day's clock: flat while a leg plays, a step up at a landed leg's full time (by its price),
 * flat to the full time of the leg that broke it and no further. A Kupon still to start has no route.
 */
export function routeOf(view: KuponView, now: number): KuponRoute | null {
  if (view.state === 'waiting') return null
  const legs = [...view.legs].sort((a, b) => kickoffOf(a.leg) - kickoffOf(b.leg))
  let at = kickoffOf(legs[0].leg)
  let odds = 1
  const points = [{ at, odds }]
  for (const { leg, state } of legs) {
    const ft = Math.max(at, kickoffOf(leg) + MATCH_RUN_MS)
    if (state === 'out') {
      points.push({ at: ft, odds })
      return { points, end: { at: ft, odds, state: 'lost' } }
    }
    if (state !== 'in') {
      const until = Math.max(at, Math.min(now, ft))
      points.push({ at: until, odds })
      return { points, end: { at: until, odds, state: 'live' } }
    }
    points.push({ at: ft, odds })
    odds *= leg.odds
    points.push({ at: ft, odds })
    at = ft
  }
  return { points, end: { at, odds, state: 'landed' } }
}

/**
 * iddaa's public live feed (sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0): every football match in
 * play with its minute, score, half-time score and red cards. It has no goal list, so goal minutes are caught by
 * watching the score change from one look to the next (one minute apart at most).
 *
 * A live match often carries a new id, not the one its pre-match line had, so our matches are placed among the live
 * ones by kickoff time and both club names.
 */

export type Phase = '1H' | 'HT' | '2H' | 'FT'

export interface LiveSnap {
  /** The live event's own id. */
  liveId: string
  minute: number
  phase: Phase
  home: number
  away: number
  reds: number
  /** Half-time score once the first half is over (iddaa fills it during the first half too, as the score so far). */
  htHome: number | null
  htAway: number | null
}

interface FeedSide {
  c?: number | null
  ht?: number | null
  rc?: number | null
}
interface FeedScore {
  s?: number
  min?: number
  ht?: FeedSide
  at?: FeedSide
}
interface FeedEvent {
  i: number
  hn: string
  an: string
  d?: number
  sid?: number
}
export interface Feed {
  data?: { events?: FeedEvent[]; sc?: Record<string, FeedScore> }
}

/** iddaa's status code with the minute: 2 first half, 4 the break, 3 second half, 5-10 and 100 over; others by minute. */
export function phaseOf(status: number | undefined, minute: number): Phase {
  if (status === 4) return 'HT'
  if (status !== undefined && ((status >= 5 && status <= 10) || status === 100)) return 'FT'
  if (status === 3 || (minute > 45 && status !== 2)) return '2H'
  return '1H'
}

export function snapOf(liveId: string, s: FeedScore): LiveSnap {
  const raw = Math.max(0, Math.round(s.min ?? 0))
  const phase = phaseOf(s.s, raw)
  return {
    liveId,
    minute: phase === '1H' ? Math.min(raw, 45) : phase === 'HT' ? 45 : raw,
    phase,
    home: s.ht?.c ?? 0,
    away: s.at?.c ?? 0,
    reds: (s.ht?.rc ?? 0) + (s.at?.rc ?? 0),
    htHome: s.ht?.ht ?? null,
    htAway: s.at?.ht ?? null,
  }
}

const plain = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/\b(fc|fk|cf|sc|ac|afc|sk|jk|as|ss|cd|ud|rc|bc|us|club|de|calcio)\b/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Ratcliff-Obershelp similarity, as Python's difflib ratio: 2 x matched / total length. */
function ratio(a: string, b: string): number {
  const matched = (x: string, y: string): number => {
    if (!x || !y) return 0
    let best = 0
    let bi = 0
    let bj = 0
    for (let i = 0; i < x.length; i++)
      for (let j = 0; j < y.length; j++) {
        let k = 0
        while (i + k < x.length && j + k < y.length && x[i + k] === y[j + k]) k++
        if (k > best) [best, bi, bj] = [k, i, j]
      }
    if (!best) return 0
    return best + matched(x.slice(0, bi), y.slice(0, bj)) + matched(x.slice(bi + best), y.slice(bj + best))
  }
  return a.length + b.length ? (2 * matched(a, b)) / (a.length + b.length) : 0
}

/** How alike two club names are, 0 to 1 (the same rule the data job uses to place matches). */
export function alike(x: string, y: string): number {
  const a = plain(x)
  const b = plain(y)
  if (!a || !b) return 0
  if (a === b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a)))) return 1
  let r = ratio(a, b)
  const fa = a.split(' ')[0]
  const fb = b.split(' ')[0]
  if (Math.min(fa.length, fb.length) >= 4 && fa.slice(0, 4) === fb.slice(0, 4)) r = Math.max(r, 0.7)
  return r
}

export interface Placeable {
  eventId: number
  kickoffMs: number
  home: string[]
  away: string[]
}

/** The live snapshot of one of our matches, or null when it is not in play in the feed. */
export function placeIn(feed: Feed, m: Placeable): LiveSnap | null {
  const sc = feed.data?.sc ?? {}
  const own = sc[String(m.eventId)]
  if (own) return snapOf(String(m.eventId), own)
  let best: { score: number; id: string } | null = null
  for (const e of feed.data?.events ?? []) {
    const s = sc[String(e.i)]
    if (!s || (e.sid !== undefined && e.sid !== 1)) continue
    if (e.d !== undefined && Math.abs(e.d * 1000 - m.kickoffMs) > 20 * 60_000) continue
    const h = Math.max(...m.home.map((n) => alike(e.hn, n)))
    const a = Math.max(...m.away.map((n) => alike(e.an, n)))
    const score = (h + a) / 2
    if (Math.min(h, a) >= 0.45 && score >= 0.6 && (!best || score > best.score)) best = { score, id: String(e.i) }
  }
  return best ? snapOf(best.id, sc[best.id]) : null
}

/**
 * GET /api/live: goal watch, live. Each call takes one look at iddaa's live feed, moves the watch of every match on
 * today's board on (chances, goals, alerts, outcomes) and answers with it. Vercel's cron calls it every minute
 * (vercel.json), so alerts fire and settle whether or not anyone has the page open; visitors read the answer through
 * Vercel's cache (30 s), so iddaa sees about one look a minute however many people watch.
 *
 * The watch is kept in a private Vercel Blob file (BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID, set when a Blob store is
 * connected to the project), so every visitor sees the same alerts and they survive restarts. Settled alerts are also added to the
 * record file. Without the token it still answers, from this instance's memory only.
 *
 * Nothing is fetched from iddaa when no match on the board is within its live window.
 */
import { BlobPreconditionFailedError, get, put } from '@vercel/blob'
import model from '../src/data/goal-watch-model.json' with { type: 'json' }
import type { GoalModel } from '../src/lib/goalwatch/model.js'
import type { Feed } from '../src/lib/goalwatch/feed.js'
import type { RecordEntry } from '../src/lib/goalwatch/record.js'
import {
  emptyDay,
  inWindow,
  merge,
  step,
  type Alert,
  type DayWatch,
  type WatchLine,
} from '../src/lib/goalwatch/watch.js'

const MATCHDAY = 'https://api.github.com/repos/MCantuncer/our-call-api/contents/site/matchday.json?ref=odds-log'
const FEED = 'https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0'
const STATE = 'goal-watch/live.json'
const RECORD = 'goal-watch/record.json'
/** Without a new alert, goal or outcome, the file is written at most this often (Blob writes are counted). */
const WRITE_EVERY = 5 * 60_000
/** Matches older than this leave the live file (their alerts stay in the record). */
const KEEP = 3 * 24 * 3600_000

interface RawMatch {
  id: string
  event_id: number
  league: string
  kickoff_utc: string
  home: { name: string; short: string }
  away: { name: string; short: string }
  goals_expected?: [number, number]
  result?: { ft?: [number, number] } | null
}


// This instance's memory: the last good copies, so most calls need no Blob read.
let lines: { at: number; list: WatchLine[] } | null = null
let mem: { day: DayWatch; etag: string | null; read: number; written: number; shown: string } | null = null

async function loadLines(now: number): Promise<WatchLine[]> {
  if (lines && now - lines.at < 2 * 60_000) return lines.list
  const token = process.env.OUR_CALL_DATA_TOKEN
  if (!token) throw new Error('data token not configured')
  const res = await fetch(MATCHDAY, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'our-call-web',
    },
    signal: AbortSignal.timeout(8_000),
  })
  if (!res.ok) throw new Error(`data source answered ${res.status}`)
  const data = (await res.json()) as { matches?: RawMatch[] }
  const list: WatchLine[] = (data.matches ?? [])
    .filter((m) => m.goals_expected && m.goals_expected.length === 2)
    .map((m) => ({
      id: m.id,
      eventId: m.event_id,
      league: m.league,
      kickoffUtc: m.kickoff_utc,
      home: [m.home.name, m.home.short],
      away: [m.away.name, m.away.short],
      goals: m.goals_expected as [number, number],
      final: m.result?.ft ?? null,
    }))
  lines = { at: now, list }
  return list
}

async function readBlob<T>(path: string): Promise<{ value: T; etag: string } | null> {
  const r = await get(path, { access: 'private', useCache: false })
  if (!r || r.statusCode !== 200) return null
  return { value: (await new Response(r.stream).json()) as T, etag: r.blob.etag }
}

async function writeBlob(path: string, value: unknown, etag: string | null): Promise<string> {
  const r = await put(path, JSON.stringify(value), {
    access: 'private',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    ...(etag ? { ifMatch: etag } : {}),
  })
  return r.etag
}

/** Another look wrote the file since we read it. (The SDK's error keeps the plain name "Error", so check both.) */
const conflict = (e: unknown) =>
  e instanceof BlobPreconditionFailedError || (e instanceof Error && /precondition failed/i.test(e.message))

/** What a visitor sees changing: alerts, goals, phases and scores (not every minute's reading). */
const shownOf = (d: DayWatch) =>
  JSON.stringify(Object.values(d.matches).map((m) => [m.id, m.phase, m.score, m.reds, m.goals.length, m.alerts]))

async function addToRecord(entries: RecordEntry[]) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const cur = await readBlob<{ alerts: RecordEntry[] }>(RECORD)
    const alerts = cur?.value.alerts ?? []
    for (const e of entries) {
      const i = alerts.findIndex((a) => a.id === e.id && a.target === e.target)
      if (i >= 0) alerts[i] = e
      else alerts.push(e)
    }
    try {
      // Last try without the version check: an entry is replaced by id and target, so nothing is lost twice.
      await writeBlob(RECORD, { alerts }, attempt < 2 ? (cur?.etag ?? null) : null)
      return
    } catch (e) {
      if (!conflict(e)) throw e
    }
  }
}

function prune(d: DayWatch, list: WatchLine[], now: number) {
  const ko = new Map(list.map((l) => [l.id, Date.parse(l.kickoffUtc)]))
  for (const id of Object.keys(d.matches)) {
    const k = ko.get(id)
    if (k === undefined || now - k > KEEP) delete d.matches[id]
  }
}

const errorOf = (e: unknown) => `${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`.slice(0, 300)

const json = (body: unknown, cache: string, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': cache } })

export async function GET(): Promise<Response> {
  try {
    return await look()
  } catch (e) {
    // Never a bare 500: say what broke, uncached, so the next look tries again.
    console.error('goal watch: look failed', e)
    return json({ error: errorOf(e) }, 'no-store', 500)
  }
}

async function look(): Promise<Response> {
  const now = Date.now()
  // A read-write token, or the store id with Vercel's own sign-in (OIDC): either lets the SDK read and write.
  const stored = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
  let list: WatchLine[]
  try {
    list = await loadLines(now)
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 'no-store', 502)
  }

  // The day as it stands: this instance's copy, refreshed from the file every few minutes.
  if (!mem || (stored && now - mem.read > WRITE_EVERY)) {
    const cur = stored ? await readBlob<DayWatch>(STATE).catch(() => null) : null
    const day = cur ? (mem ? merge(cur.value, mem.day) : cur.value) : (mem?.day ?? emptyDay('live', now))
    mem = { day, etag: cur?.etag ?? mem?.etag ?? null, read: now, written: mem?.written ?? 0, shown: mem?.shown ?? shownOf(day) }
  }

  const live = list.some((l) => inWindow(l, now))
  const open = Object.values(mem.day.matches).some((m) => m.alerts.some((a) => a.outcome === 'open'))
  let feed: Feed | null = null
  if (live) {
    try {
      const res = await fetch(FEED, { signal: AbortSignal.timeout(6_000), headers: { Accept: 'application/json' } })
      if (res.ok) feed = (await res.json()) as Feed
    } catch {
      feed = null // a missed look: the next one catches up (grid minutes are read late, never skipped)
    }
  }
  if (live || open) step(model as unknown as GoalModel, mem.day, list, feed, now)
  prune(mem.day, list, now)

  const shown = shownOf(mem.day)
  const settledNow: RecordEntry[] = []
  if (shown !== mem.shown) {
    const before = JSON.parse(mem.shown) as [string, unknown, unknown, unknown, unknown, Alert[]][]
    const was = new Map(before.map((m) => [m[0], m[5]]))
    for (const m of Object.values(mem.day.matches)) {
      const line = list.find((l) => l.id === m.id)
      for (const a of m.alerts) {
        const old = (was.get(m.id) ?? []).find((x) => x.target === a.target)
        if (a.outcome !== 'open' && old?.outcome !== a.outcome && line)
          settledNow.push({ ...a, id: m.id, league: m.league, kickoffUtc: line.kickoffUtc, names: [line.home[1], line.away[1]] })
      }
    }
  }

  // Saving never takes the answer down: a failed write is said in the answer (and the logs), and tried again next look.
  let storeError: string | undefined
  if (stored && (shown !== mem.shown || (live && now - mem.written > WRITE_EVERY))) {
    try {
      try {
        mem.etag = await writeBlob(STATE, mem.day, mem.etag)
      } catch (e) {
        if (!conflict(e)) throw e
        // Another look wrote first: take its copy in, then write the two together. The merge keeps every alert,
        // goal and point of both, so this write needs no version check (the version a read returns does not
        // always match what a write expects, which made the checked retry fail every time).
        const cur = await readBlob<DayWatch>(STATE)
        if (cur) mem.day = merge(cur.value, mem.day)
        mem.etag = await writeBlob(STATE, mem.day, null)
      }
      mem.written = now
      mem.read = now
      if (settledNow.length) await addToRecord(settledNow)
      mem.shown = shown
    } catch (e) {
      storeError = errorOf(e)
      console.error('goal watch: saving failed', e)
    }
  } else mem.shown = shown

  return json(
    { updated: mem.day.updated, stored: stored && !storeError, ...(storeError ? { storeError } : {}), matches: mem.day.matches },
    'public, max-age=0, s-maxage=30, stale-while-revalidate=30',
  )
}

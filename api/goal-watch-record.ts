/**
 * GET /api/goal-watch-record: every goal watch alert that has settled on the site, as /api/live adds them to the
 * private Blob file goal-watch/record.json. Read for the Record page's Goal watch section; Vercel's cache keeps each
 * answer 5 minutes (alerts settle at most a few times an hour). Without a Blob store it answers an empty record.
 */
import { get } from '@vercel/blob'
import type { RecordEntry } from '../src/lib/goalwatch/record.js'

const RECORD = 'goal-watch/record.json'

const json = (body: unknown, cache: string, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': cache } })

export async function GET(): Promise<Response> {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return json({ alerts: [] }, 'public, max-age=0, s-maxage=300')
  try {
    const r = await get(RECORD, { access: 'private', useCache: false })
    if (!r || r.statusCode !== 200) return json({ alerts: [] }, 'public, max-age=0, s-maxage=300')
    const data = (await new Response(r.stream).json()) as { alerts?: RecordEntry[] }
    return json({ alerts: data.alerts ?? [] }, 'public, max-age=0, s-maxage=300, stale-while-revalidate=600')
  } catch (e) {
    console.error('goal watch record: read failed', e)
    return json({ error: 'record unreadable' }, 'no-store', 502)
  }
}

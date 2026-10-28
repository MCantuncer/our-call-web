/**
 * GET /api/matchday: the odds job's file (site/matchday.json on our-call-api's odds-log branch).
 *
 * The repository is private, so the file is read with a read-only token kept in Vercel's settings
 * (OUR_CALL_DATA_TOKEN: a fine-grained token, our-call-api only, Contents: read). Vercel's cache keeps each answer
 * 5 minutes and serves the last good one for an hour while it refreshes, so GitHub sees a handful of calls an hour
 * however many people visit.
 */
const SOURCE = 'https://api.github.com/repos/MCantuncer/our-call-api/contents/site/matchday.json?ref=odds-log'

const problem = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(): Promise<Response> {
  const token = process.env.OUR_CALL_DATA_TOKEN
  if (!token) return problem(503, 'data token not configured')
  let res: Response
  try {
    res = await fetch(SOURCE, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'our-call-web',
      },
      signal: AbortSignal.timeout(8_000),
    })
  } catch {
    return problem(502, 'data source unreachable')
  }
  if (!res.ok) return problem(502, `data source answered ${res.status}`)
  return new Response(await res.text(), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
    },
  })
}

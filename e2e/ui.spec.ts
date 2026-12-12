// UI checks: opens every page at phone and desktop widths, light and dark, and fails on what a person would call
// broken: text covered by another box, text drawn over text, text cut off, text past the screen's edge, a page
// wider than the phone, a tap target under 44px, and errors in the console. A failure attaches a screenshot with
// each problem boxed in red.
import { test as base, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { auditPage, type Issue } from './audit'

interface PageSpec {
  name: string
  path: string
  /** What /api/matchday answers: the sample day (default), a real snapshot, or an error. */
  data?: 'sample' | 'live' | 'whynot' | 'played' | 'kupon' | 'kuponThree' | 'kuponStrong' | 'kuponPlayed' | 'kuponDropped' | 'kuponNone' | 'twist' | 'facts' | 'goalwatch' | 'goalwatchAlerts' | 'down'
  /** Kept in sessionStorage before the page opens, such as which Kupon a phone has open for a day. */
  session?: Record<string, string>
}

// The checks run the production build, which reads /api/matchday: each page gets its data here, and the clock is
// fixed a few minutes after that file's lines were run, so the Now line always falls in the same place.
const FILES = {
  sample: new URL('../src/data/sample-matchday.json', import.meta.url),
  live: new URL('./fixtures/live-matchday.json', import.meta.url),
  // Lines of 4-7 Dec 2026, the first with "why not" calls beside the Solid ones.
  whynot: new URL('./fixtures/whynot-matchday.json', import.meta.url),
  // Friday 4 Dec 2026 played: each match frozen as it was before kickoff, with its stamped call and both halves.
  played: new URL('./fixtures/played-matchday.json', import.meta.url),
  // The odds run of 5 Dec 2026 12:15 UTC, the first with the day's Kupons, plus the Kupon replay record.
  kupon: new URL('./fixtures/kupon-matchday.json', import.meta.url),
  // The odds run of 11 Dec 2026 06:03 UTC (Saturday's matches), its Kupons made again by the 3.6+ / 5+ / 10+
  // rule, with that rule's replay record.
  kuponThree: new URL('./fixtures/kupon3-matchday.json', import.meta.url),
  // The odds run of 6 Dec 2026 07:26 UTC with the plot twist record, every match stamped by today's rules. Made up, to
  // show each state: Marseille v Nice 2/1 at 4.6% (a twist alone), Go Ahead v Twente 1/2 at 4.5% (beside a Solid), and
  // Leverkusen v Gladbach's usual 2/1 at 2.5% (a twist that landed, 3-1 after 0-1). Frosinone v Inter is real (4-4).
  twist: new URL('./fixtures/twist-matchday.json', import.meta.url),
  // Sunday 6 Dec 2026 played, as the odds job wrote it on 7 Dec: each match with its facts (xG, shots on target, red
  // cards, penalties) and the day's scorecard, so Results shows how each lost call was lost.
  facts: new URL('./fixtures/facts-matchday.json', import.meta.url),
  // Sunday 6 Dec 2026 at 17:26 UTC, mid-afternoon: the matches still running have no result yet. With it,
  // /api/live answers goalwatch-live.json: the live pilot's real looks that day run through the goal watch.
  goalwatch: new URL('./fixtures/goalwatch-matchday.json', import.meta.url),
  // The same afternoon, with goalwatch-alerts-live.json: made-up alerts on three rows (Can, 12 Dec 2026: a box per
  // alert broke the rows). Spurs v Arsenal 37′ with an open half-time alert; Juventus v Udinese 37′, a red card, its
  // half-time alert landed at 36′ beside the chance line; OFI v Iraklis 67′ with four (win, full time, next 10 open,
  // half time missed).
  goalwatchAlerts: new URL('./fixtures/goalwatch-matchday.json', import.meta.url),
}
/** What /api/live answers: nothing live, except on the goal watch pages. */
const LIVE_FILE = new URL('./fixtures/goalwatch-live.json', import.meta.url)
const LIVE_ALERTS_FILE = new URL('./fixtures/goalwatch-alerts-live.json', import.meta.url)
/** What /api/goal-watch-record answers on the goal watch pages: that day's settled alerts, with the clubs' names. */
const GW_RECORD_FILE = new URL('./fixtures/goalwatch-record.json', import.meta.url)
// The same run later that evening. These results are made up, to show each slip state: the 5+ live with two legs in,
// the 12+ lost on Man Utd's handicap and torn across under it.
const KUPON_RESULTS: Record<string, { ft: [number, number]; ht: [number, number] }> = {
  'leeds-ipswich': { ft: [2, 0], ht: [1, 0] },
  'aston-villa-palace': { ft: [2, 1], ht: [1, 1] },
  'man-utd-coventry': { ft: [1, 0], ht: [0, 0] },
  'forest-brighton': { ft: [1, 1], ht: [0, 1] },
  'sparta-nec': { ft: [0, 2], ht: [0, 1] },
}
// The same run, as if the 09:30 run's 5+ had Man Utd's handicap where this run has Leeds: kept on the slip, struck.
function kuponDropped() {
  type Leg = { match: string; key: string; kickoff_istanbul: string }
  type K = { day: string; target: number; legs: Leg[]; dropped?: { leg: Leg; at: string }[] }
  const data = JSON.parse(readFileSync(FILES.kupon, 'utf8')) as { kupons: K[] }
  const today = data.kupons.filter((k) => k.day === '2026-12-05')
  const leg = today.find((k) => k.target === 12)!.legs.find((l) => l.match === 'man-utd-coventry')!
  today.find((k) => k.target === 5)!.dropped = [{ leg, at: '2026-12-05T06:30:00Z' }]
  return data
}
// The same run, as if Sunday had no Kupons: a day ahead with none on the slip.
function kuponNone() {
  const data = JSON.parse(readFileSync(FILES.kupon, 'utf8')) as { kupons: { day: string }[] }
  data.kupons = data.kupons.filter((k) => k.day !== '2026-12-06')
  return data
}
// The same Saturday, as if its 3.6+ slip were sure enough for a strong day (said 19.0%, made up; it was 17.7%).
function kuponStrong() {
  const data = JSON.parse(readFileSync(FILES.kuponThree, 'utf8')) as { kupons: { target: number; chance: number }[] }
  data.kupons.find((k) => k.target === 3.6)!.chance = 0.19
  return data
}
function kuponPlayed() {
  const data = JSON.parse(readFileSync(FILES.kupon, 'utf8')) as { matches: { id: string; result?: unknown }[] }
  for (const m of data.matches) if (KUPON_RESULTS[m.id]) m.result = KUPON_RESULTS[m.id]
  return data
}
const NOW = {
  sample: '2026-11-28T08:40:00Z',
  live: '2026-12-04T13:28:00Z',
  whynot: '2026-12-04T22:56:00Z',
  played: '2026-12-05T06:00:00Z',
  kupon: '2026-12-05T12:20:00Z',
  kuponThree: '2026-12-11T06:08:00Z',
  kuponStrong: '2026-12-11T06:08:00Z',
  kuponPlayed: '2026-12-05T20:10:00Z',
  kuponDropped: '2026-12-05T12:20:00Z',
  kuponNone: '2026-12-05T12:20:00Z',
  twist: '2026-12-06T07:46:00Z',
  facts: '2026-12-07T07:30:00Z',
  goalwatch: '2026-12-06T17:26:30Z',
  goalwatchAlerts: '2026-12-06T17:26:30Z',
}
const pages = JSON.parse(readFileSync(new URL('./pages.json', import.meta.url), 'utf8')) as PageSpec[]
const test = base.extend<{ theme: 'light' | 'dark' }>({ theme: ['dark', { option: true }] })

/** Checks the whole page, scrolling it through one screen at a time. */
async function auditWholePage(page: Page): Promise<Issue[]> {
  const seen = new Map<string, Issue>()
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const step = page.viewportSize()!.height * 0.8
  for (let y = 0; ; y += step) {
    await page.evaluate((top) => window.scrollTo(0, top), y)
    await page.waitForTimeout(120)
    for (const issue of await page.evaluate(auditPage)) {
      const key = `${issue.kind}|${issue.where}|${issue.text}`
      if (!seen.has(key)) seen.set(key, issue)
    }
    if (y + page.viewportSize()!.height >= height) break
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  return [...seen.values()]
}

/** Links and buttons a thumb has to hit: at least 44px each way on touch screens. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('a[href], button')]
      .filter((el) => el.checkVisibility())
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `tap target ${Math.round(r.width)}×${Math.round(r.height)}: ${el.getAttribute('aria-label') ?? el.textContent?.trim()}`),
  )
}

/** Boxes each problem in red on a full-page screenshot. */
async function marked(page: Page, issues: Issue[]) {
  await page.evaluate((list) => {
    const layer = document.createElement('div')
    layer.id = 'e2e-marks'
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none'
    list.forEach((it, i) => {
      const b = document.createElement('div')
      b.style.cssText = `position:absolute;left:${it.box.x - 2}px;top:${it.box.y - 2}px;width:${it.box.w + 4}px;height:${it.box.h + 4}px;outline:2px solid #ff1f3d;background:rgba(255,31,61,.12)`
      const n = document.createElement('span')
      n.textContent = String(i + 1)
      n.style.cssText = 'position:absolute;left:-2px;top:-16px;font:700 11px/14px system-ui;color:#fff;background:#ff1f3d;padding:0 4px'
      b.append(n)
      layer.append(b)
    })
    document.documentElement.append(layer)
  }, issues)
  const shot = await page.screenshot({ fullPage: true })
  await page.evaluate(() => document.getElementById('e2e-marks')?.remove())
  return shot
}

const describe = (it: Issue, i: number) => {
  const what = {
    covered: 'is covered by',
    'text-overlap': 'overlaps text',
    clipped: 'is cut off by',
    'off-screen': 'runs past the screen edge',
    'too-wide': '',
  }[it.kind]
  const by = it.by ? ` ${it.by}${it.byText ? ` ("${it.byText}")` : ''}` : ''
  return `${i + 1}. [${it.kind}] "${it.text}" (${it.where}) ${what}${by}`
}

for (const spec of pages) {
  test(spec.name, async ({ page, theme, isMobile }, info) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`))
    page.on('console', (m) => {
      // The "down" page's failed load is the point of that page, not a fault.
      if (m.type() === 'error' && !(spec.data === 'down' && m.text().includes('503'))) {
        errors.push(`console: ${m.text().slice(0, 160)}`)
      }
    })
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
    if (spec.session)
      await page.addInitScript((kept) => {
        for (const [k, v] of Object.entries(kept)) sessionStorage.setItem(k, v)
      }, spec.session)
    const data = spec.data ?? 'sample'
    await page.route('**/api/matchday', (route) =>
      data === 'down'
        ? route.fulfill({ status: 503, json: { error: 'data token not configured' } })
        : data === 'kuponPlayed'
          ? route.fulfill({ json: kuponPlayed() })
          : data === 'kuponStrong'
            ? route.fulfill({ json: kuponStrong() })
          : data === 'kuponDropped'
            ? route.fulfill({ json: kuponDropped() })
          : data === 'kuponNone'
            ? route.fulfill({ json: kuponNone() })
          : route.fulfill({ path: FILES[data].pathname, contentType: 'application/json' }),
    )
    await page.route('**/api/live', (route) =>
      data === 'goalwatch'
        ? route.fulfill({ path: LIVE_FILE.pathname, contentType: 'application/json' })
        : data === 'goalwatchAlerts'
          ? route.fulfill({ path: LIVE_ALERTS_FILE.pathname, contentType: 'application/json' })
        : route.fulfill({ json: { updated: '2026-12-01T00:00:00Z', stored: true, matches: {} } }),
    )
    await page.route('**/api/goal-watch-record', (route) =>
      data === 'goalwatch'
        ? route.fulfill({ path: GW_RECORD_FILE.pathname, contentType: 'application/json' })
        : route.fulfill({ json: { alerts: [] } }),
    )
    await page.clock.setFixedTime(new Date(NOW[data === 'down' ? 'sample' : data]))
    await page.goto(spec.path)
    await page.getByRole(data === 'down' ? 'alert' : 'heading', { level: data === 'down' ? undefined : 1 }).first().waitFor()
    await page.evaluate(() => document.fonts.ready)

    const project = info.project.name
    const issues = await auditWholePage(page)
    if (issues.length) {
      const path = info.outputPath('marked.png')
      writeFileSync(path, await marked(page, issues))
      await info.attach(`${spec.name}-${project}-marked.png`, { path, contentType: 'image/png' })
    }
    const report = [...issues.map(describe), ...(isMobile ? await smallTargets(page) : []), ...errors]
    expect(report, `${spec.name} at ${project}:\n${report.join('\n')}`).toEqual([])
  })
}

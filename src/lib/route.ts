// Where you are: the page lives in the address's #hash, so Back and a shared link land on the same screen.
//   #matchday              the first screen, on its opening day
//   #matchday/2026-11-29   the matchday on that day
//   #match/<id>            one match's card
//   #results/2026-11-29    the results of that day
//   #record/<tab>/<option>[/<band>[/<match>]]   the record for one bet, a band lit, and the match that sent you
//                          (e.g. #record/goals/under2.5/70-75/arsenal-man-city)
//   #record, #results
export type Section = 'matchday' | 'record' | 'results'

export const SECTIONS: readonly Section[] = ['matchday', 'record', 'results']

export interface Route {
  section: Section
  /** The viewer's date of the matchday shown, "2026-11-29". */
  day?: string
  /** The match whose card is open. */
  match?: string
  /** The record's tab, option and lit band, as they appear in the address. */
  record?: { tab: string; option?: string; band?: string; match?: string }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Reads the hash. Anything unknown is the matchday, the first screen. */
export function parseRoute(hash: string): Route {
  const [head = '', arg = '', ...rest] = hash.replace(/^#\/?/, '').split('/')
  if (head === 'match' && arg) {
    try {
      return { section: 'matchday', match: decodeURIComponent(arg) }
    } catch {
      return { section: 'matchday' }
    }
  }
  const name = head.split(/[?&=]/)[0]
  const section = (SECTIONS as readonly string[]).includes(name) ? (name as Section) : 'matchday'
  if ((section === 'matchday' || section === 'results') && DATE.test(arg)) return { section, day: arg }
  if (section === 'record' && arg) {
    const [option, band, match] = rest
    let from: string | undefined
    try {
      from = match ? decodeURIComponent(match) : undefined
    } catch {
      from = undefined
    }
    return { section, record: { tab: arg, ...(option ? { option } : {}), ...(band ? { band } : {}), ...(from ? { match: from } : {}) } }
  }
  return { section }
}

export function hrefOf(section: Section, day?: string): string {
  return (section === 'matchday' || section === 'results') && day ? `#${section}/${day}` : `#${section}`
}

export function recordHref(tab: string, option?: string, band?: string, match?: string): string {
  return ['#record', tab, option, band, match && band ? encodeURIComponent(match) : undefined].filter(Boolean).join('/')
}

export function matchHref(id: string): string {
  return `#match/${encodeURIComponent(id)}`
}

// Where you are: the page lives in the address's #hash, so Back and a shared link land on the same screen.
//   #matchday              the first screen, on its opening day
//   #matchday/2026-11-29   the matchday on that day
//   #match/<id>            one match's card
//   #record, #results
export type Section = 'matchday' | 'record' | 'results'

export const SECTIONS: readonly Section[] = ['matchday', 'record', 'results']

export interface Route {
  section: Section
  /** The viewer's date of the matchday shown, "2026-11-29". */
  day?: string
  /** The match whose card is open. */
  match?: string
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Reads the hash. Anything unknown is the matchday, the first screen. */
export function parseRoute(hash: string): Route {
  const [head = '', arg = ''] = hash.replace(/^#\/?/, '').split('/')
  if (head === 'match' && arg) {
    try {
      return { section: 'matchday', match: decodeURIComponent(arg) }
    } catch {
      return { section: 'matchday' }
    }
  }
  const name = head.split(/[?&=]/)[0]
  const section = (SECTIONS as readonly string[]).includes(name) ? (name as Section) : 'matchday'
  return section === 'matchday' && DATE.test(arg) ? { section, day: arg } : { section }
}

export function hrefOf(section: Section, day?: string): string {
  return section === 'matchday' && day ? `#matchday/${day}` : `#${section}`
}

export function matchHref(id: string): string {
  return `#match/${encodeURIComponent(id)}`
}

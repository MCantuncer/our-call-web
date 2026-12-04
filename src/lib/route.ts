// Where you are: the page lives in the address's #hash, so Back and a shared link land on the same screen.
export type Section = 'matchday' | 'record' | 'results'

export const SECTIONS: readonly Section[] = ['matchday', 'record', 'results']

export interface Route {
  section: Section
}

/** Reads a hash like "#record". Anything unknown is the matchday, the first screen. */
export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split(/[?&=]/)[0]
  return { section: (SECTIONS as readonly string[]).includes(name) ? (name as Section) : 'matchday' }
}

export function hrefOf(section: Section): string {
  return `#${section}`
}

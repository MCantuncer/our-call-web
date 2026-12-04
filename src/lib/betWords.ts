import type { BetKind } from './bets'
import type { Match } from './football'

/** The bet's name as plain words, for labels read aloud. */
export function betWords(kind: BetKind, match: Match, codes: readonly [string, string, string]): string {
  const team = (side: 0 | 1 | 2) => (side === 0 ? match.home.short : side === 2 ? match.away.short : 'Draw')
  switch (kind.group) {
    case 'result':
      return `${codes[kind.side]} ${team(kind.side)}`
    case 'firstHalf':
      return `First half ${codes[kind.side]} ${kind.side === 1 ? 'level' : team(kind.side)}`
    case 'secondHalf':
      return `Second half ${codes[kind.side]} ${kind.side === 1 ? 'level' : team(kind.side)}`
    case 'goals':
      return `${kind.over ? 'Over' : 'Under'} ${kind.line}`
    case 'range':
      return `${kind.range.replace('-', ' to ')} goals`
    case 'htft': {
      const code = (c: string) => codes[c === '1' ? 0 : c === '0' ? 1 : 2]
      const [first, full] = kind.htft.split('/')
      return `Half-time/full-time ${code(first)}/${code(full)}`
    }
    case 'score':
      return `${kind.home}–${kind.away} score`
  }
}

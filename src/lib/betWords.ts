import type { BetKind } from './bets'
import type { HandicapLine, Match } from './football'

/** A handicap as iddaa writes it, the start each side gets: -1 is (0:1), +2 is (2:0). */
export const handicapScore = (line: HandicapLine) => {
  const n = Math.abs(Number(line))
  return line.startsWith('-') ? `0:${n}` : `${n}:0`
}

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
    case 'btts':
      return `Both teams score: ${kind.yes ? 'yes' : 'no'}`
    case 'teamGoals':
      return `${kind.team === 'home' ? match.home.short : match.away.short} ${kind.over ? 'over' : 'under'} ${kind.line} goals`
    case 'handicap':
      return `Handicap ${handicapScore(kind.line)}, ${codes[kind.side]} ${kind.side === 1 ? 'level' : team(kind.side)}`
    case 'resultGoals':
      return `${codes[kind.side]} ${team(kind.side)} and ${kind.over ? 'over' : 'under'} ${kind.line} goals`
    case 'resultBtts':
      return `${codes[kind.side]} ${team(kind.side)} and both teams score: ${kind.yes ? 'yes' : 'no'}`
  }
}

/**
 * A plot twist (1/2 or 2/1) as a comeback, for labels read aloud. Nearly every twist backs the side we lean to at half
 * time to come back from behind (648 of 654, 2014-26), so it is said as "if they lead, the others come back", never as
 * a half-time call that clashes with ours (Can, 2026-12-11).
 */
export function twistWords(kind: BetKind, match: Match): string {
  if (kind.group !== 'htft') return ''
  const [first, full] = kind.htft.split('/').map((c) => (c === '2' ? match.away.short : match.home.short))
  return `if ${first} lead at half time, ${full} come back to win`
}

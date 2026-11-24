import type { BetKind } from '../lib/bets'
import type { Match } from '../lib/football'
import { handicapScore } from '../lib/betWords'
import { useNotation } from '../lib/notation'

/**
 * A bet's name. A side code (1 / 0 / 2) always comes with a name, so nobody has to know the notation to read it.
 * `short` drops the group's name where the group is already the heading (the match card's folded groups).
 */
export function BetName({ kind, match, short = false }: { kind: BetKind; match: Match; short?: boolean }) {
  const { codes } = useNotation()
  const team = (side: 0 | 1 | 2) => (side === 0 ? match.home.short : side === 2 ? match.away.short : 'Draw')
  switch (kind.group) {
    case 'result':
      return (
        <>
          <b className="num">{codes[kind.side]}</b> {team(kind.side)}
        </>
      )
    case 'firstHalf':
    case 'secondHalf': {
      const label = kind.side === 1 ? (short ? 'Level' : 'level') : team(kind.side)
      return (
        <>
          {short ? null : kind.group === 'firstHalf' ? 'First half ' : 'Second half '}
          <b className="num">{codes[kind.side]}</b> {label}
        </>
      )
    }
    case 'goals':
      return (
        <>
          {kind.over ? 'Over' : 'Under'} <b className="num">{kind.line}</b>
        </>
      )
    case 'range':
      return (
        <>
          <b className="num">{kind.range.replace('-', '–')}</b> goals
        </>
      )
    case 'htft': {
      const [first, full] = kind.htft.split('/')
      const code = (c: string) => codes[c === '1' ? 0 : c === '0' ? 1 : 2]
      return (
        <>
          {short ? null : 'HT/FT '}
          <b className="num">
            {code(first)}/{code(full)}
          </b>
        </>
      )
    }
    case 'score':
      return (
        <>
          <b className="num">
            {kind.home}–{kind.away}
          </b>
          {short ? null : ' score'}
        </>
      )
    case 'btts':
      return (
        <>
          {short ? null : 'Both score '}
          <b>{kind.yes ? 'Yes' : 'No'}</b>
        </>
      )
    case 'teamGoals':
      return (
        <>
          {kind.team === 'home' ? match.home.short : match.away.short} {kind.over ? 'over' : 'under'} <b className="num">{kind.line}</b>
        </>
      )
    case 'resultGoals':
      // On the card the goals lead, so a narrow row cuts the club's name, never the line
      return short ? (
        <>
          {kind.over ? 'Over' : 'Under'} <b className="num">{kind.line}</b> · <b className="num">{codes[kind.side]}</b> {team(kind.side)}
        </>
      ) : (
        <>
          <b className="num">{codes[kind.side]}</b> {team(kind.side)} & {kind.over ? 'over' : 'under'} <b className="num">{kind.line}</b>
        </>
      )
    case 'resultBtts':
      return short ? (
        <>
          <b>{kind.yes ? 'Yes' : 'No'}</b> · <b className="num">{codes[kind.side]}</b> {team(kind.side)}
        </>
      ) : (
        <>
          <b className="num">{codes[kind.side]}</b> {team(kind.side)} & both score <b>{kind.yes ? 'Yes' : 'No'}</b>
        </>
      )
    case 'handicap':
      return (
        <>
          <span className="num">({handicapScore(kind.line)})</span> <b className="num">{codes[kind.side]}</b>{' '}
          {kind.side === 1 ? 'Level' : team(kind.side)}
        </>
      )
  }
}

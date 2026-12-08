import type { CSSProperties } from 'react'
import { clubColour } from '../lib/clubs'
import type { Club } from '../lib/football'

/** The club's real crest. With `lit`, the club's own colour glows behind it: the side a bet backs. A club with no crest
    yet (just promoted, say) shows its three letters instead of an empty frame. */
export function Crest({ club, lit = false, size = 24 }: { club: Club; lit?: boolean; size?: number }) {
  return (
    <span
      className={lit ? 'crest crest-lit' : 'crest'}
      style={{ '--cc': clubColour(club.crest), '--crest': `${size}px` } as CSSProperties}
    >
      {club.crest ? (
        <img src={club.crest} alt="" width={Math.round(size * 0.875)} height={size} loading="lazy" decoding="async" />
      ) : (
        <span className="crest-mono" aria-hidden="true">
          {(club.code || club.short).slice(0, 3).toUpperCase()}
        </span>
      )}
    </span>
  )
}

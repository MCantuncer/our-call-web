import { CalendarDots, Flag, Moon, SealCheck, Sun, type Icon } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveDay } from '../lib/goalwatch/live'
import { openAlerts } from '../lib/goalwatch/notice'
import { hrefOf, type Section } from '../lib/route'
import { applyTheme, savedTheme, type Theme } from '../lib/theme'
import { Mark } from './Mark'
import './Shell.css'

const NAV: { section: Section; label: string; icon: Icon }[] = [
  { section: 'matchday', label: 'Matchday', icon: CalendarDots },
  { section: 'record', label: 'Record', icon: SealCheck },
  { section: 'results', label: 'Results', icon: Flag },
]

function NavLinks({ current, className, alert }: { current: Section; className: string; alert: boolean }) {
  return NAV.map(({ section, label, icon: Glyph }) => (
    <a key={section} className={className} href={hrefOf(section)} aria-current={section === current ? 'page' : undefined}>
      <span className="sh-glyph">
        <Glyph size={20} weight={section === current ? 'fill' : 'regular'} aria-hidden="true" />
        {alert && section === 'matchday' ? <i className="sh-alert-dot" aria-hidden="true" /> : null}
      </span>
      <span>{label}</span>
      {alert && section === 'matchday' ? <span className="sr-only">, a goal alert is open</span> : null}
    </a>
  ))
}

/**
 * Points the room's light at your section: the centre of the lit tab (wide screens) and of the lit dock item (phones),
 * as --lamp-x and --dock-x on the room. Until measured the light falls from the middle.
 */
function useLampOn(current: Section) {
  const room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = room.current
    if (!el) return
    const place = () => {
      const left = el.getBoundingClientRect().left
      const centre = (selector: string) => {
        const r = el.querySelector(selector)?.getBoundingClientRect()
        return r && r.width ? `${Math.round(r.left - left + r.width / 2)}px` : null
      }
      const tab = centre('.sh-tab[aria-current="page"]')
      const dock = centre('.sh-dock-item[aria-current="page"]')
      if (tab) el.style.setProperty('--lamp-x', tab)
      if (dock) el.style.setProperty('--dock-x', dock)
    }
    place()
    // The bar widens without a window resize when a page loads its wide board (`.sh:has(.md-sheet)`), which left the
    // light falling from where the tab was before (Can, 2026-12-11: a cone between Sun 6 and Mon 7). Follow the bar.
    const bar = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    for (const part of el.querySelectorAll('.sh-bar, .sh-dock')) bar?.observe(part)
    window.addEventListener('resize', place)
    return () => {
      bar?.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [current])
  return room
}

/** The room: a top bar (sections on wide screens), the page, and a bottom bar on phones. */
export function Shell({ current, note, children }: { current: Section; note?: string; children: ReactNode }) {
  const room = useLampOn(current)
  // An open goal watch alert lights a dot on Matchday, in the top tabs and the dock.
  const alert = openAlerts(useLiveDay()).length > 0
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const toggle = () => {
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className="sh" ref={room}>
      <div className="sh-lamp" aria-hidden="true" />
      <div className="sh-lamp-dock" aria-hidden="true" />
      <header className="sh-top">
        <div className="sh-in sh-bar">
          <a className="sh-brand" href={hrefOf('matchday')}>
            <Mark />
            <span>Our Call</span>
          </a>
          <nav className="sh-tabs" aria-label="Sections">
            <NavLinks current={current} className="sh-tab" alert={alert} />
          </nav>
          <span className="sh-grow" />
          {note ? <span className="sh-note">{note}</span> : null}
          <button className="sh-icon" type="button" onClick={toggle} aria-label={`Switch to the ${next} theme`}>
            {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>
      <main className="sh-in sh-main">{children}</main>
      <nav className="sh-dock" aria-label="Sections">
        <div className="sh-dock-in">
          <NavLinks current={current} className="sh-dock-item" alert={alert} />
        </div>
      </nav>
    </div>
  )
}

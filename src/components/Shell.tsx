import { CalendarDots, Flag, Moon, SealCheck, Sun, type Icon } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { hrefOf, type Section } from '../lib/route'
import { applyTheme, savedTheme, type Theme } from '../lib/theme'
import { Mark } from './Mark'
import './Shell.css'

const NAV: { section: Section; label: string; icon: Icon }[] = [
  { section: 'matchday', label: 'Matchday', icon: CalendarDots },
  { section: 'record', label: 'Record', icon: SealCheck },
  { section: 'results', label: 'Results', icon: Flag },
]

function NavLinks({ current, className }: { current: Section; className: string }) {
  return NAV.map(({ section, label, icon: Glyph }) => (
    <a key={section} className={className} href={hrefOf(section)} aria-current={section === current ? 'page' : undefined}>
      <Glyph size={20} weight={section === current ? 'fill' : 'regular'} aria-hidden="true" />
      <span>{label}</span>
    </a>
  ))
}

/** The room: a top bar (sections on wide screens), the page, and a bottom bar on phones. */
export function Shell({ current, note, children }: { current: Section; note?: string; children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const toggle = () => {
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className="sh">
      <div className="sh-lamp" aria-hidden="true" />
      <header className="sh-top">
        <div className="sh-in sh-bar">
          <a className="sh-brand" href={hrefOf('matchday')}>
            <Mark />
            <span>Our Call</span>
          </a>
          <nav className="sh-tabs" aria-label="Sections">
            <NavLinks current={current} className="sh-tab" />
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
          <NavLinks current={current} className="sh-dock-item" />
        </div>
      </nav>
    </div>
  )
}

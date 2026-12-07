import { useEffect, useRef, useState } from 'react'
import { useLiveDay } from '../lib/goalwatch/live'
import { alertKeys, newsSince, titleOf, type Names } from '../lib/goalwatch/notice'

/**
 * Says goal watch news wherever you are on the site: the tab's title carries the newest open alert, and a polite
 * announcement reads each alert as it fires and as it settles. Alerts already there when the page opens are not read.
 */
export function GoalNotice({ names }: { names: Names }) {
  const day = useLiveDay()
  const base = useRef(document.title)
  const seen = useRef<Map<string, string> | null>(null)
  const [news, setNews] = useState('')

  useEffect(() => {
    document.title = titleOf(day, names, base.current)
  }, [day, names])

  useEffect(() => {
    const title = base.current
    return () => {
      document.title = title
    }
  }, [])

  useEffect(() => {
    if (!day) return
    if (seen.current) {
      const said = newsSince(seen.current, day, names)
      if (said) setNews(said)
    }
    seen.current = alertKeys(day)
  }, [day, names])

  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {news}
    </div>
  )
}

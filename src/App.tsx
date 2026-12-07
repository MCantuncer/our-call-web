import { useEffect, useMemo } from 'react'
import { GoalNotice } from './components/GoalNotice'
import { LinesState } from './components/LinesState'
import { Shell } from './components/Shell'
import { LiveProvider } from './lib/goalwatch/live'
import { useClock, useMatchday } from './lib/data'
import { useRoute } from './lib/useRoute'
import { viewsOf, type MatchView } from './lib/views'
import { Match } from './pages/match/Match'
import { Matchday } from './pages/matchday/Matchday'
import { Record } from './pages/record/Record'

export default function App() {
  const route = useRoute()
  const [state, retry] = useMatchday()
  const ready = state.status === 'ready' ? state : null
  const data = ready?.data
  const views = useMemo(() => (data ? viewsOf(data) : new Map<string, MatchView>()), [data])
  const names = useMemo(
    () => new Map((data?.matches ?? []).map((m) => [m.id, [m.home.short, m.away.short] as const])),
    [data],
  )
  const clock = useClock(Boolean(ready) && ready?.fixedNow === null)
  const now = ready?.fixedNow ?? clock
  const view = route.match ? views.get(route.match) : undefined

  // A new screen starts at its top; switching days keeps the place.
  const screen = view ? `match/${view.match.id}` : route.section
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  let page
  if (!data) page = <LinesState kind={state.status === 'unavailable' ? 'unavailable' : 'loading'} onRetry={retry} />
  else if (view) page = <Match view={view} linesAsOf={data.lines_as_of} source={data.odds_source} now={now} />
  else if (route.section === 'record') page = <Record data={data} views={views} place={route.record} />
  else {
    const mode = route.section === 'results' ? 'results' : 'upcoming'
    page = <Matchday key={mode} data={data} views={views} now={now} day={route.day} mode={mode} />
  }

  return (
    <LiveProvider matches={data?.matches ?? []} now={now}>
      <GoalNotice names={names} />
      <Shell current={route.section} note={data?.odds_are_illustrative ? 'Odds illustrative' : undefined}>
        {page}
      </Shell>
    </LiveProvider>
  )
}

import { useEffect, useMemo } from 'react'
import { Shell } from './components/Shell'
import { SAMPLE, SAMPLE_NOW, viewsOf } from './lib/sample'
import { useRoute } from './lib/useRoute'
import { Match } from './pages/match/Match'
import { Matchday } from './pages/matchday/Matchday'
import { PageHead } from './pages/PageHead'
import { Record } from './pages/record/Record'

const TITLES = { matchday: 'Matchday', record: 'Record', results: 'Results' } as const

export default function App() {
  const route = useRoute()
  const views = useMemo(() => viewsOf(SAMPLE), [])
  const view = route.match ? views.get(route.match) : undefined

  // A new screen starts at its top; switching days keeps the place.
  const screen = view ? `match/${view.match.id}` : route.section
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  let page
  if (view) page = <Match view={view} linesAsOf={SAMPLE.lines_as_of} source={SAMPLE.odds_source} />
  else if (route.section === 'matchday') page = <Matchday data={SAMPLE} views={views} now={SAMPLE_NOW} day={route.day} />
  else if (route.section === 'record') page = <Record data={SAMPLE} place={route.record} />
  else page = <PageHead title={TITLES[route.section]} />

  return (
    <Shell current={route.section} note={SAMPLE.odds_are_illustrative ? 'Odds illustrative' : undefined}>
      {page}
    </Shell>
  )
}

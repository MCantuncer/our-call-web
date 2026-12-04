import { useMemo } from 'react'
import { Shell } from './components/Shell'
import { SAMPLE, SAMPLE_NOW, viewsOf } from './lib/sample'
import { useRoute } from './lib/useRoute'
import { Matchday } from './pages/matchday/Matchday'
import { PageHead } from './pages/PageHead'

const TITLES = { matchday: 'Matchday', record: 'Record', results: 'Results' } as const

export default function App() {
  const { section } = useRoute()
  const views = useMemo(() => viewsOf(SAMPLE), [])
  return (
    <Shell current={section} note={SAMPLE.odds_are_illustrative ? 'Odds illustrative' : undefined}>
      {section === 'matchday' ? (
        <Matchday data={SAMPLE} views={views} now={SAMPLE_NOW} />
      ) : (
        <PageHead title={TITLES[section]} />
      )}
    </Shell>
  )
}

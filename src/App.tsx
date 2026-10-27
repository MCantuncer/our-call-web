import { Shell } from './components/Shell'
import { useRoute } from './lib/useRoute'
import { PageHead } from './pages/PageHead'

const TITLES = { matchday: 'Matchday', record: 'Record', results: 'Results' } as const

export default function App() {
  const { section } = useRoute()
  return (
    <Shell current={section}>
      <PageHead title={TITLES[section]} />
    </Shell>
  )
}

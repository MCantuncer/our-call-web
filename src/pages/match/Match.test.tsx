import { fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MatchdayData } from '../../lib/football'
import { SAMPLE } from '../../lib/sample'
import { landed } from '../../lib/bets'
import { viewsOf } from '../../lib/views'
import { Match } from './Match'

const views = viewsOf(SAMPLE)
const show = (id: string) => {
  const view = views.get(id)
  if (!view) throw new Error(`no match ${id}`)
  return render(<Match view={view} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
}

describe('Match', () => {
  it('heads the card with the teams, kickoff in the viewer’s time and the league', () => {
    show('arsenal-man-city')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Arsenal FC v Manchester City')
    expect(screen.getByText(/Sun 29 Nov · Premier League/)).toHaveTextContent('19:30 · Sun 29 Nov · Premier League')
    expect(screen.getByRole('link', { name: /Matchday/ })).toHaveAttribute('href', '#matchday/2026-11-29')
  })

  it('names the league’s country when the file carries it', () => {
    const view = views.get('arsenal-man-city')!
    const pt = { ...view, match: { ...view.match, league: 'Primeira Liga', country: 'Portugal' } }
    render(<Match view={pt} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
    expect(screen.getByText(/Sun 29 Nov · Primeira Liga/)).toHaveTextContent('19:30 · Sun 29 Nov · Primeira Liga, Portugal')
  })

  it("shows our call: our chance, the league's usual rate, the price, and how beliefs this bold did", () => {
    show('fenerbahce-erzurumspor')
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('56%ours')
    expect(call).toHaveTextContent('27%usual in the Süper Lig')
    expect(call).toHaveTextContent('1.58iddaa')
    expect(within(call).getByLabelText(/believed this boldly: said 58\.1%, happened 58\.9% in 842 matches/)).toBeInTheDocument()
  })

  it('keeps a frozen "price too short" from before calls stopped minding the price', () => {
    const data = structuredClone(SAMPLE)
    data.matches.find((x) => x.id === 'everton-liverpool')!.call = {
      call: null, why_not: null, nearest: 'result-2', short: true, at: '2026-12-04T16:50:00+00:00',
    }
    render(<Match view={viewsOf(data).get('everton-liverpool')!} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('No call · price too short')
    expect(call).toHaveTextContent('43%ours')
    expect(within(call).getByLabelText('iddaa without its cut: 52%')).toHaveTextContent('iddaa 52%')
  })

  it('says No call with our likeliest result and its record', () => {
    show('arsenal-man-city')
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('No call')
    expect(call).toHaveTextContent('48%ours')
    expect(call).toHaveTextContent('43%usual in the Premier League')
    expect(within(call).getByRole('link', { name: /said .*%, happened .*% in .* matches like this/ })).toHaveAttribute(
      'href',
      '#record/result/home/45-50/arsenal-man-city',
    )
  })

  it('folds every bet by group, match result open', () => {
    show('arsenal-man-city')
    const groups = screen.getAllByRole('button', { expanded: false })
    expect(groups.map((g) => g.querySelector('.mt-group-title')?.textContent)).toEqual([
      'Goals',
      'Goal range',
      'First half',
      'Second half',
      'HT/FT',
      'Exact score',
    ])
    expect(screen.getByRole('button', { name: /Match result/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the six likeliest scores, then all 25', () => {
    show('arsenal-man-city')
    fireEvent.click(screen.getByRole('button', { name: /Exact score/ }))
    const list = () => document.getElementById('mt-group-score')
    expect(list()?.querySelectorAll('.mt-bet')).toHaveLength(6)
    fireEvent.click(screen.getByRole('button', { name: 'All 25 scores' }))
    expect(list()?.querySelectorAll('.mt-bet')).toHaveLength(25)
  })

  it('puts a "why not" beside the Solid it backs, over one ruler, each with its record', () => {
    const view = views.get('fenerbahce-erzurumspor')!
    const why = view.bets.find((b) => b.key === 'htft-1/1')!
    const lent = {
      ...view,
      answer: {
        ...view.answer,
        whyNot: { ...why, whyNot: { times: '1.6-2', matches: 1419, usual: 10.7, said: 18.6, happened: 19.4, olderMatches: 2419, olderSaid: 18, olderHappened: 19.1 } },
      },
    }
    render(<Match view={lent} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(within(call).getByLabelText(/^Solid: .*, ours 56%, iddaa 1\.58, usually 27%, did not happen$/)).toBeInTheDocument()
    expect(within(call).getByLabelText(/^Why not: /)).toBeInTheDocument()
    expect(within(call).getByLabelText(/^Why not calls like this: said 18\.6%, happened 19\.4% in 1,419 matches$/)).toBeInTheDocument()
    expect(call.querySelector('.usual-line-arc')).not.toBeNull()
  })
})

describe('after full time', () => {
  const played = (id: string, wantLanded: boolean, facts = true) => {
    const data = structuredClone(SAMPLE)
    const m = data.matches.find((x) => x.id === id)!
    const kind = viewsOf(data).get(id)!.answer.call!.kind
    const scores: [number, number][] = [[0, 0], [1, 0], [0, 1], [2, 1], [1, 2], [3, 0], [0, 3], [1, 1], [3, 2]]
    const results = scores.flatMap((ft) => scores.filter(([h, a]) => h <= ft[0] && a <= ft[1]).map((ht) => ({ ft, ht })))
    m.result = results.find((r) => landed(kind, r) === wantLanded)!
    const { ft } = m.result
    if (facts) m.facts = { xg: [1.24, 0.81], shots_on: [6, 2], reds: [], pens: [] }
    render(<Match view={viewsOf(data).get(id)!} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
    return ft
  }

  it('puts the score in the meta, a lost state on the card and how it was lost', () => {
    const ft = played('fenerbahce-erzurumspor', false)
    expect(screen.getByText(/Sun 29 Nov|Sat 28 Nov|Mon 30 Nov|Fri 4 Dec|Sat 5 Dec|Sun 6 Dec/)).toHaveTextContent(`FT ${ft[0]}–${ft[1]}`)
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveClass('mt-call-missed')
    expect(call).toHaveTextContent('Full time, did not happen')
    expect(call).not.toHaveTextContent('as of')
    expect(within(call).getByRole('note', { name: /^How it was lost: / })).toBeInTheDocument()
    expect(within(call).getByRole('img', { name: /^Goals expected: .* said .*, happened 1\.24; .* said .*, happened 0\.81$/ })).toBeInTheDocument()
    expect(within(call).getByRole('img', { name: /, half time \d-\d\. expected goals .* shots on target / })).toBeInTheDocument()
    expect(within(call).queryByRole('link', { name: /Open match/ })).toBeNull()
  })

  it('marks a landed call without the edge or a loss line', () => {
    played('fenerbahce-erzurumspor', true)
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveClass('mt-call-landed')
    expect(call).not.toHaveClass('mt-call-missed')
    expect(call).toHaveTextContent('Full time, it happened')
    expect(within(call).queryByRole('note')).toBeNull()
    expect(within(call).getByRole('img', { name: /^Goals expected/ })).toBeInTheDocument()
  })

  it('needs facts for the said → happened rows', () => {
    played('fenerbahce-erzurumspor', false, false)
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('Full time')
    expect(within(call).queryByRole('img', { name: /^Goals expected/ })).toBeNull()
  })
})

describe('Why we say it', () => {
  const data = JSON.parse(readFileSync('e2e/fixtures/whynot-matchday.json', 'utf8')) as MatchdayData
  const live = viewsOf(data)
  const card = (id: string) => {
    render(<Match view={live.get(id)!} linesAsOf={data.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
    return screen.getByRole('region', { name: 'Why we say it' })
  }

  describe('with a plot twist', () => {
    const fixture = JSON.parse(readFileSync('e2e/fixtures/twist-matchday.json', 'utf8')) as MatchdayData
    const twists = viewsOf(fixture)
    const card = (id: string) =>
      render(<Match view={twists.get(id)!} linesAsOf={fixture.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)

    it('tells the twist as two acts, ours with a tenth, and its record blind and older', () => {
      card('marseille-nice')
      const call = screen.getByRole('region', { name: 'Our call' })
      expect(call).toHaveTextContent('No call') // no Solid: the twist is the call's second part
      expect(
        within(call).getByLabelText('Plot twist: half time, full time 2/1: if Nice lead at half time, Marseille come back to win, ours 4.6%, usually 2.4%, iddaa 22.90'),
      ).toBeInTheDocument()
      expect(call).toHaveTextContent('If Nice lead')
      expect(call).toHaveTextContent('Marseille come back')
      expect(call).toHaveTextContent('4.6%ours')
      expect(within(call).getByLabelText(/^Plot twists like this, 2021–22 to 2025–26: said 4\.8%, happened 4\.9% in 266 matches; 2014–15 to 2020–21: said 4\.8%, happened 5\.2% in 388$/)).toBeInTheDocument()
      expect(call).toHaveTextContent('2014–21 said 4.8%')
    })

    it('says whether a played twist happened, and draws what came true', () => {
      const { container, unmount } = card('leverkusen-gladbach')
      expect(screen.getByLabelText(/^Plot twist: .*, happened$/)).toBeInTheDocument()
      expect(container.querySelector('.mt-tw-walk .htft-good')).not.toBeNull()
      unmount()
      const missed = card('frosinone-inter').container
      expect(screen.getByLabelText(/^Plot twist: .*if Frosinone lead at half time, Inter come back to win.*, did not happen$/)).toBeInTheDocument()
      expect(missed.querySelector('.mt-tw-walk .htft-ghost')).not.toBeNull() // Frosinone led at half time; Inter never won
    })
  })

  it('reads as plain steps: two average sides, each matchup, the goals, our chance', () => {
    const why = card('villarreal-real-sociedad')
    const steps = within(why).getAllByRole('listitem')
    expect(steps[0]).toHaveTextContent(/^If both were average La Liga sides: \d+% for /)
    expect(steps[1]).toHaveTextContent(/Pushes up \d+ points: Villarreal attack, 3rd of 20, against Real Sociedad defence, 18th of 20\./)
    expect(steps[3]).toHaveTextContent('So we expect Villarreal 2.33 goals, Real Sociedad 1.18.')
    expect(why).toHaveTextContent('ranks of 20')
  })

  it('lofts the why not off the Solid without a sentence about it', () => {
    const why = card('monza-como')
    expect(why).toHaveTextContent(/Why not, played off it/)
    expect(why).not.toHaveTextContent(/Sharper/)
  })
})

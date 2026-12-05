import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MatchdayData } from './football'
import { viewsOf } from './views'
import { storyOf } from './why'

const data = JSON.parse(readFileSync('e2e/fixtures/whynot-matchday.json', 'utf8')) as MatchdayData
const views = viewsOf(data)

describe('storyOf', () => {
  it('starts from two average clubs and its two steps add up exactly to our chance', () => {
    let told = 0
    for (const { match, answer } of views.values()) {
      const story = storyOf(match, answer)
      if (!story) continue
      told++
      expect(story.start + story.steps[0].by + story.steps[1].by).toBeCloseTo(story.end, 10)
      expect(Math.abs(story.steps[0].by)).toBeGreaterThanOrEqual(Math.abs(story.steps[1].by))
    }
    expect(told).toBeGreaterThan(10)
  })

  it("names each matchup by one side's attack and the other side's defence", () => {
    const { match, answer } = views.get('villarreal-real-sociedad')!
    const story = storyOf(match, answer)!
    const home = story.steps.find((s) => s.attack === 'home')!
    expect([home.attackRank, home.defenceRank]).toEqual([match.why!.attack_rank![0], match.why!.defence_rank![1]])
    expect(home.by).toBeGreaterThan(0.05) // Villarreal's attack against a leaky Sociedad defence carries the call
    expect(story.clubs).toBe(20)
  })

  it('tells no story without the steps in the file', () => {
    const { match, answer } = views.get('villarreal-real-sociedad')!
    expect(storyOf({ ...match, why: undefined }, answer)).toBeNull()
  })
})

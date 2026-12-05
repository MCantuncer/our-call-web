import sample from '../data/sample-matchday.json'
import type { MatchdayData } from './football'

/**
 * The sample match day (Sat 28 to Mon 30 Nov 2026) the app runs on in development and in the UI checks: our real chances
 * and the real results, with illustrative odds. Its clock stands a few minutes after the lines were run, before the
 * first kickoff, so the day reads as it did that morning. Its calls are stamped as the site gave them then, so a newer
 * call rule never rewrites the day.
 */
export const SAMPLE = sample as unknown as MatchdayData
export const SAMPLE_NOW = Date.parse(SAMPLE.lines_as_of) + 8 * 60_000

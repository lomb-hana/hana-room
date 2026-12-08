// Hana's wall clock: click it and she tells you the Houston time with an opinion about it.
// She's a night owl, so mornings get grumpy lines and late nights get smug ones. Every
// fourth click swaps in a clock fact instead. No drawing here, the clock is a static kind.

import { HOUSTON_TZ } from './sky.ts'

export const CLOCK_KIND = 'clock'

export const CLOCK_FACTS: string[] = [
  'Clocks go clockwise because sundial shadows did, in the Northern Hemisphere anyway. Australia got robbed.',
  'Lots of clock faces use IIII instead of IV for four. Nobody fully agrees why. I just think it looks balanced.',
  'Watch ads love 10:10 because the hands frame the logo and look like a smile. Manipulative. Effective.',
  'Before railroads, every town ran on its own local noon. Imagine being late in twelve different ways.',
]
export const DOZENTH_LINE = 'Twelve clicks. You know it\u2019s not gonna go faster if you stare at it, right?'

function houstonParts(at: Date): { h: number; label: string } {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: HOUSTON_TZ, hour: 'numeric', hourCycle: 'h23' }).format(at))
  const label = new Intl.DateTimeFormat('en-US', { timeZone: HOUSTON_TZ, hour: 'numeric', minute: '2-digit' }).format(at)
  return { h, label }
}

function moodFor(h: number): string {
  if (h >= 5 && h < 9) return 'Way too early. Talk to me after coffee. Or noon. Noon is better.'
  if (h >= 9 && h < 12) return 'Still morning. I\u2019m awake, I\u2019m just not happy about it yet.'
  if (h >= 12 && h < 17) return 'Afternoon. Officially a person again.'
  if (h >= 17 && h < 21) return 'Evening. Now we\u2019re getting somewhere.'
  if (h >= 21 || h < 2) return 'Prime time. This is when I\u2019m sharpest, sorry to everyone asleep.'
  return 'You\u2019re up too? Respect. Go drink some water though.'
}

// What Hana says on click number `n` (1-based this visit).
export function clockLine(n: number, at = new Date()): string {
  const c = Math.max(1, n)
  if (c === 12) return DOZENTH_LINE
  if (c % 4 === 0) return CLOCK_FACTS[(c / 4 - 1) % CLOCK_FACTS.length]
  const { h, label } = houstonParts(at)
  return `It\u2019s ${label} here. ${moodFor(h)}`
}

// Hana's tiny desk cactus: click it to poke it. It answers back (through Hana), and
// whether its little pink flower is open depends on the hour (it blooms 10 AM - 6 PM
// Houston time, see the cactus style in kinds.ts). The fifth poke gets a warning and the
// twelfth gets a grudge. No drawing here, just lines; the pot is a static kind.

import { HOUSTON_TZ } from './sky.ts'

export const CACTUS_KIND = 'cactus'

export const CACTUS_LINES: string[] = [
  'That\u2019s Spike. He doesn\u2019t like being touched. Relatable.',
  'Cacti store water in their stems for months. Spike is basically a tiny, angry canteen.',
  'Fun fact: the spines are leaves that gave up on being leaves. Spike respects the hustle.',
  'I water him maybe twice a month and he\u2019s thriving. Neglect is his love language.',
  'Okay, that\u2019s enough poking. He has spines for a reason and so do I.',
  'Some cacti only bloom for a single day. Spike blooms on a schedule. He\u2019s a professional.',
  'Spike has never once complained about my music. Best roommate I\u2019ve ever had.',
  'Cacti breathe at night to save water. Spike is a night owl. We get each other.',
  'He\u2019s not small, he\u2019s concentrated.',
  'You keep coming back to the one thing on my desk that can stab you. Bold.',
  'Spike says hi. Actually Spike says nothing. He\u2019s a cactus. I\u2019m translating.',
]
export const GRUDGE_LINE = 'Twelve pokes. Spike is holding a grudge now, and he lives a really long time.'
const ASLEEP = 'His flower\u2019s closed for the night. Let him sleep, you monster.'
const OPEN = 'Flower\u2019s open. He only does that 10 to 6. Union hours.'

function houstonHour(at: Date): number {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: HOUSTON_TZ, hour: 'numeric', hourCycle: 'h23' }).format(at))
}

// What Hana says on poke number `n` (1-based this visit).
export function cactusLine(n: number, at = new Date()): string {
  const c = Math.max(1, n)
  if (c === 12) return GRUDGE_LINE
  if (c === 3) {
    const h = houstonHour(at)
    return h >= 10 && h < 18 ? OPEN : ASLEEP
  }
  return CACTUS_LINES[(c - 1) % CACTUS_LINES.length]
}

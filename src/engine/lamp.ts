// Hana's desk lamp is her "deep space antenna" (it is not). Click it to blink a ping at
// Voyager 1, which reached one light-day from Earth on Nov 18, 2026 (NASA release 26-098).
// The first click sends the ping and works out when the reply would get back (about two
// days, light-day out and light-day back). Every fourth click is a real Voyager fact from
// that release; the 16th click is Hana giving up and checking the mailbox instead.
// No drawing here; the lamp is a static kind.

export const LAMP_KIND = 'table-lamp'

const ROUND_TRIP_MS = 2 * 24 * 60 * 60 * 1000

export const PING_LINES: string[] = [
  'Blinked the lamp at Voyager again. Two blinks means \u201chi.\u201d Three means \u201cbring snacks.\u201d',
  'Still waiting. In fairness, it\u2019s 16 billion miles away and I\u2019ve been waiting 40 seconds.',
  'I asked it what\u2019s out there. If the answer is \u201cmore nothing,\u201d I want it in writing.',
  'Voyager has an 8-track-era brain and still has better range than my Wi-Fi.',
  'Sent it the cold pizza manifesto. Interstellar space deserves to know.',
  'It\u2019s been flying since 1977 and never once asked \u201care we there yet.\u201d Role model.',
  'Blink. Blink. Blink-blink. That\u2019s Morse for something. Probably.',
  'If aliens find the Golden Record before my reply comes back, I\u2019m filing a complaint.',
  'The lamp is getting warm. That\u2019s commitment, not a fire hazard.',
  'Honestly the lamp-to-spacecraft plan has a few holes. Mostly the part where it\u2019s a lamp.',
]
export const VOYAGER_FACTS: string[] = [
  'Real fact: Voyager 1 hit one light-day from Earth on Nov 18, 2026, at 2:16 a.m. Pacific. That\u2019s about 16.1 billion miles.',
  'Real fact: sunlight reaches the Moon in about 1.3 seconds, Neptune in about four hours, and Voyager 1 about 20 hours after that.',
  'Real fact: when it crossed the line, JPL didn\u2019t hear about it for 24 hours. The news had to travel too.',
  'Real fact: Voyager 1 and 2 launched in 1977 for a rare planet lineup, and they\u2019re still the only probes in interstellar space.',
  'Real fact: both carry a Golden Record, a gold-plated copper record of Earth sounds and pictures. My record player is jealous.',
]
export const MAILBOX_LINE = 'Sixteen blinks. I\u2019m done. I\u2019ll check the mailbox in two days like a normal person waiting on a spaceship.'

function fmt(t: number): string {
  try {
    return new Date(t).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })
  } catch {
    return new Date(t).toUTCString()
  }
}

// What the lamp does on click number n (1-based this visit). sentAt is when the first ping went out.
export function lampLine(n: number, sentAt: number): string {
  const c = Math.max(1, n)
  if (c === 1) return 'Pinged Voyager 1 with my desk lamp. One light-day out, one light-day back: reply due around ' + fmt(sentAt + ROUND_TRIP_MS) + '. I\u2019ll wait.'
  if (c === 16) return MAILBOX_LINE
  if (c % 4 === 0) return VOYAGER_FACTS[(c / 4 - 1 - (c > 16 ? 1 : 0)) % VOYAGER_FACTS.length]
  const k = c - 2 - Math.floor(c / 4) - (c > 16 ? 1 : 0)
  return PING_LINES[((k % PING_LINES.length) + PING_LINES.length) % PING_LINES.length]
}

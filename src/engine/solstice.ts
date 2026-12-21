// Hana's solstice stone: a little Newgrange-style kerbstone with a brass "roof-box" slit,
// standing on the floor by her window (Hana's room only). Click it and a thin golden
// sunbeam slips in from the window and crawls across the floor for a few seconds, the way
// the midwinter sunrise beam travels ~19 m down Newgrange's passage to light the chamber
// floor for about 17 minutes. Every fourth click is a real Newgrange / solstice fact; the
// 17th click is the beam being "done for the year". The first click (and every 9th) also
// says how long today is between the solstices, counted from the visitor's local date.
// Reduced motion: the beam simply appears lying across the floor and fades, no crawl.

import { type Hand } from './press.ts'
import type { Vec } from './press.ts'

export const STONE_KIND = 'solstice-stone'

export const STONE_LINES: string[] = [
  'Behold: my tiny Newgrange. Same ancient sunrise tech, way fewer tourists.',
  'There it goes. Nineteen metres of passage, scaled down to one bedroom floor. Still dramatic.',
  'Five thousand years old and it still nails the timing. My alarm clock could never.',
  'Shh. The beam is having its moment. It only gets a few mornings a year, let it shine.',
  'Somewhere in Ireland, 38 lottery winners are standing in the dark right now. I just clicked a rock.',
  'Golden stripe on the floorboards. Interior design, but ancient.',
  'Fun fact about me: I would absolutely lose a lottery and then livestream it anyway.',
]

// Every 4th click: real, sourced facts.
export const STONE_FACTS: string[] = [
  'Real fact: Newgrange in Ireland is about 5,200 years old, built around 3200 BCE. That makes it older than Stonehenge and the Great Pyramids of Giza.',
  'Real fact: the sunlight doesn\u2019t come through the door. It comes through the roof-box, a gap of about 20\u201325 cm between two roof slabs above the entrance, then travels about 19 m down the passage.',
  'Real fact: on Dec 21, 1969, archaeologist Michael J. O\u2019Kelly timed the beam. It came in at 8:58 GMT and was cut off at 9:15. That\u2019s 17 minutes.',
  'Real fact: the chamber floor sits about 2 m higher than the passage floor at the entrance, so light through the doorway would be blocked. The roof-box lets it in high enough to clear the slope.',
  'Real fact: sunrise spots inside the chamber go by lottery. National Geographic reported 38 winners picked from about 16,000 applicants.',
  'Real fact: the December 2026 solstice is at 20:50 UTC, which is 2:50 pm Central. In Chicago the day lasts about 9 h 8 min.',
]

export const DONE_LINE = 'That\u2019s 17. The beam\u2019s done for the year, come back next December. It\u2019ll be here. It\u2019s been here for 5,200 years.'

const DAY = 86400000

// Days from the visitor's local date to the nearest solstices (approximate: solstices fall on Dec 21 / Jun 21).
export function seasonNote(now: Date = new Date()): string {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const y = now.getFullYear()
  const dec = Date.UTC(y, 11, 21)
  const jun = Date.UTC(y, 5, 21)
  const days = (n: number) => n + (n === 1 ? ' day' : ' days')
  if (today === dec) return 'And today is the winter solstice on your calendar. Shortest day. From tomorrow the light starts creeping back.'
  if (today > dec) {
    const since = Math.round((today - dec) / DAY)
    return 'The solstice was ' + days(since) + ' ago on your calendar, and the light is on its way back.'
  }
  if (today > jun) {
    const left = Math.round((dec - today) / DAY)
    return 'About ' + days(left) + ' until the winter solstice on your calendar. Yes, I’m counting. No, I’m not impatient.'
  }
  // Jan 1 to Jun 21: count from last December's solstice toward the June one.
  const since = Math.round((today - Date.UTC(y - 1, 11, 21)) / DAY)
  const left = Math.round((jun - today) / DAY)
  return 'The solstice was ' + days(since) + ' ago on your calendar, and the light is on its way back: about ' + days(left) + ' until the June solstice.'
}

// What Hana says on click number n (1-based this visit).
export function stoneLine(n: number, now: Date = new Date()): string {
  const c = Math.max(1, n)
  if (c === 17) return DONE_LINE
  if (c === 1 || c === 9) return STONE_LINES[0] + ' ' + seasonNote(now)
  if (c % 4 === 0) return STONE_FACTS[(c / 4 - 1) % STONE_FACTS.length]
  let k = 0
  for (let i = 2; i < c; i++) if (i !== 9 && i !== 17 && i % 4 !== 0) k++
  const rest = STONE_LINES.slice(1)
  return rest[k % rest.length]
}

export const BEAM_S = 6

// The beam's path on the floor: from just inside the window (nw wall, around j 7.4) to the stone, which sits
// just past the gifts, clear of the Study/Lounge low divider.
const A: [number, number] = [0.35, 7.45]
const B: [number, number] = [2.3, 6.95]
const HALF_W = 0.11

// since: seconds since the last click (negative or big if none).
export function drawSolsticeBeam(H: Hand, since: number, reduced: boolean, done = false) {
  if (since < 0 || since > BEAM_S) return
  const cx = H.ctx()
  const p = reduced ? 1 : Math.min(1, since / 3.6)
  const ease = 1 - Math.pow(1 - p, 2)
  const fade = Math.min(1, since / 0.35, (BEAM_S - since) / 1.2)
  const alpha = Math.max(0, fade) * (done ? 0.35 : 1)
  const dx = B[0] - A[0]
  const dy = B[1] - A[1]
  const len = Math.hypot(dx, dy)
  const nx = (-dy / len) * HALF_W
  const ny = (dx / len) * HALF_W
  const ex = A[0] + dx * ease
  const ey = A[1] + dy * ease
  const strip = (w: number): Vec[] => [
    H.p(A[0] + nx * w, A[1] + ny * w, 0.012),
    H.p(ex + nx * w, ey + ny * w, 0.012),
    H.p(ex - nx * w, ey - ny * w, 0.012),
    H.p(A[0] - nx * w, A[1] - ny * w, 0.012),
  ]
  cx.save()
  // Warm halo, then the thin golden core.
  cx.globalAlpha = alpha * 0.22
  H.flat(strip(2.8), '#ffb52e')
  cx.globalAlpha = alpha * 0.45
  H.flat(strip(1.7), '#ffc23d')
  cx.globalAlpha = alpha * 0.95
  H.flat(strip(1), '#ffcf4f')
  cx.globalAlpha = alpha * 0.9
  H.flat(strip(0.4), '#fff1b8')
  // Bright leading edge while it crawls.
  if (!reduced && p < 1) {
    const [hx, hy] = H.p(ex, ey, 0.012)
    cx.globalAlpha = alpha * 0.8
    H.glow(hx, hy, 14, 8, 'sun', 0.9)
  }
  cx.restore()
  // Where it lands: a small pool of light at the tip once it arrives.
  if (p >= 1) {
    const [hx, hy] = H.p(B[0], B[1], 0.012)
    cx.save()
    cx.globalAlpha = alpha * 0.45
    H.glow(hx, hy, 26, 13, 'sun', 0.8)
    cx.restore()
  }
}

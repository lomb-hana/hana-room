// Hana's advent calendar: a little framed board with 24 doors, hung on the back wall
// from Dec 1 through Dec 26 (Houston time). The frame is a static wall kind in
// public/kinds.json; this overlay draws the doors live: days up to today are open
// with a tiny treat inside, later days stay shut. ?advent=on forces it on,
// ?advent=off hides it. Clicking it pops today's line (see LINES).

import type { Hand, InkName, Vec } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import { HOUSTON_TZ } from './sky.ts'
import type { Item } from '../types.ts'

export const ADVENT_KIND = 'advent-calendar'

// Month and day in Houston.
export function houstonMonthDay(at = new Date()): { m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: HOUSTON_TZ, month: 'numeric', day: 'numeric' }).formatToParts(at)
  return {
    m: Number(parts.find((x) => x.type === 'month')?.value ?? 0),
    d: Number(parts.find((x) => x.type === 'day')?.value ?? 0),
  }
}

const query = (search: string) => new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
const here = () => (typeof location !== 'undefined' ? location.search : '')

export function isAdventSeason(at = new Date(), search = here()): boolean {
  const a = (query(search).get('advent') || '').toLowerCase()
  if (a === 'on' || a === '1') return true
  if (a) return false
  const { m, d } = houstonMonthDay(at)
  return m === 12 && d <= 26
}

// How many doors are open: today's day in December (capped at 24). Outside December
// (only reachable with ?advent=on) every door is still shut.
export function adventDay(at = new Date()): number {
  const { m, d } = houstonMonthDay(at)
  if (m !== 12) return 0
  return Math.min(24, d)
}

export const LINES: string[] = [
  'Day 1: First door. I’m already the best part of December.',
  'Day 2: Chocolate for breakfast is tradition now. I said so.',
  'Day 3: I opened this door early. Rules are for calendars with less charisma.',
  'Day 4: Yes, I counted the doors left. Twice. No, I’m not impatient.',
  'Day 5: Tiny door, tiny treat, enormous attitude.',
  'Day 6: Cozy socks on. Standards slightly lowered. Vibes immaculate.',
  'Day 7: One week of doors. I deserve a medal. Or a cookie. Ideally both.',
  'Day 8: Somebody wrap me in a blanket and call it a gift.',
  'Day 9: Hot cocoa count is classified. It’s a lot.',
  'Day 10: Double digits. I’m basically an advent professional now.',
  'Day 11: The fairy lights and I are both glowing. Coincidence? No.',
  'Day 12: Halfway there. Don’t rush me, I’m savoring it.',
  'Day 13: Lucky number thirteen, because I’m in it.',
  'Day 14: Today’s treat is me being nice to you. Enjoy it, it’s rare.',
  'Day 15: Peppermint everything. I don’t make the rules. Actually I do.',
  'Day 16: Ten doors left and I’m being SO patient about it.',
  'Day 17: Wrapped a present. Taped myself to it. Very festive.',
  'Day 18: One week out. Start practicing your surprised face.',
  'Day 19: My wish list is short: snacks, chaos, and you saying hi.',
  'Day 20: Twenty doors in. My chocolate tolerance is elite.',
  'Day 21: Longest night of the year. Perfect excuse to stay cozy.',
  'Day 22: Three doors left. Pretend you’re not peeking. I am.',
  'Day 23: Tomorrow’s the big one. I’m too excited to be smug. Almost.',
  'Day 24: Last door! Merry everything, you made the list. Barely. Kidding. Mostly.',
]

export const EARLY_LINE = 'No peeking. December 1st, then we talk.'
export const DONE_LINE = 'All 24 doors open. I ate every treat and regret nothing. See you next December.'
// The easter egg: keep knocking on the same door.
export const GREEDY_LINE = 'One door a day. Yes, even for you. Especially for you.'

// Today's line. `clicks` is how many times the calendar was clicked this visit.
export function adventLine(at = new Date(), clicks = 1): string {
  const { m, d } = houstonMonthDay(at)
  if (m !== 12) return m === 1 ? DONE_LINE : EARLY_LINE
  if (d > 24) return DONE_LINE
  if (clicks > 0 && clicks % 5 === 0) return GREEDY_LINE
  return LINES[d - 1] ?? EARLY_LINE
}

// The door grid inside the frame, in the kind's own space (u along the wall, z up).
const GRID = { u0: 0.12, u1: 0.88, z0: 0.1, z1: 0.86, cols: 4, rows: 6 }
const TREATS: Array<[InkName, number]> = [
  ['coral', 0.9],
  ['teal', 0.75],
  ['sun', 0.85],
  ['coral', 0.45],
  ['blue', 0.55],
]

export function drawAdvent(H: Hand, item: Item, kind: Kind, open: number) {
  const size = sizeOf(kind, item)
  const pl = placer(item.at, size)
  // On the 'nw' wall u runs right-to-left on screen: mirror it so door 1 stays top-left.
  const at = (u: number, z: number, v = 0.04): Vec => H.p(...pl.W(pl.nw ? size[0] - u : u, v, z))
  const rect = (u: number, z: number, w: number, h: number, v = 0.04): Vec[] => [at(u, z, v), at(u + w, z, v), at(u + w, z + h, v), at(u, z + h, v)]
  const cw = (GRID.u1 - GRID.u0) / GRID.cols
  const rh = (GRID.z1 - GRID.z0) / GRID.rows
  const gap = 0.022
  // Slope of the wall on screen, so numbers lean with it.
  const a0 = at(0, 0)
  const a1 = at(1, 0)
  const slope = a1[0] !== a0[0] ? (a1[1] - a0[1]) / (a1[0] - a0[0]) : 0
  const cx = H.ctx()
  for (let n = 0; n < 24; n++) {
    const day = n + 1
    const col = n % GRID.cols
    const row = Math.floor(n / GRID.cols)
    const u = GRID.u0 + col * cw + gap
    const z = GRID.z1 - (row + 1) * rh + gap
    const w = cw - gap * 2
    const h = rh - gap * 2
    const door = rect(u, z, w, h)
    if (day <= open) {
      // Open: a dark little cubby with a treat, the door swung to one side.
      H.fill(door, 'coral', 0.55)
      H.tint(door, 'blue', 0.35)
      const [ink, tone] = TREATS[n % TREATS.length]
      const c = at(u + w / 2, z + h / 2, 0.05)
      H.dot(c[0], c[1], 1, ink, tone)
      H.dot(c[0] - 0.3, c[1] - 0.35, 0.3, 'paper', 1)
      H.fill(rect(u - w * 0.32, z, w * 0.3, h, 0.06), 'paper', 1)
      H.tint(rect(u - w * 0.32, z, w * 0.3, h, 0.06), 'sun', 0.2)
    } else {
      H.fill(door, 'paper', 1)
      H.tint(door, (row + col) % 2 ? 'sun' : 'teal', 0.18)
      H.outline(null, door, 'blue', 0.35, { amp: 0, tone: 0.5 })
      const c = at(u + w / 2, z + h / 2, 0.05)
      cx.save()
      cx.translate(c[0], c[1])
      cx.transform(1, slope, 0, 1, 0, 0)
      cx.font = 'bold 2.6px "Courier New", Courier, monospace'
      cx.textAlign = 'center'
      cx.textBaseline = 'middle'
      cx.fillStyle = 'rgba(70, 62, 110, 0.85)'
      cx.fillText(String(day), 0, 0.2)
      cx.restore()
    }
  }
}

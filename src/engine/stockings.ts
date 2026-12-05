// Hana's stockings on the wall: click them for a naughty-or-nice ruling. A treat pops
// up out of one stocking (a candy cane if you're nice, a lump of coal if you're not)
// and fades. On Dec 5 (Krampusnacht) and Dec 6 (St. Nicholas Day) the rulings get
// a little Alpine. The stockings themselves are a static wall kind in public/kinds.json.

import type { Hand, Vec } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import { houstonMonthDay } from './advent.ts'
import type { Item } from '../types.ts'

export const STOCKING_KIND = 'stockings'
// How long the treat hangs around, in seconds.
export const POP_S = 2.4

const NICE = [
  'Nice list. Barely. Don\u2019t make it weird.',
  'Nice. Here\u2019s a candy cane. Mint, because you need it.',
  'Nice list, and I checked twice. I always check twice.',
  'You\u2019re nice. Suspiciously nice. I\u2019m watching you.',
  'Nice! Santa owes me one for doing his paperwork.',
]
const NAUGHTY = [
  'Naughty. Here\u2019s your coal. It\u2019s carbon-neutral guilt.',
  'Naughty list. You know what you did.',
  'Coal. Honestly, it\u2019s a vibe. Rustic.',
]
const KRAMPUS = [
  'Naughty, and it\u2019s Krampusnacht. He brings birch sticks, not coal. Run.',
  'Coal tonight, and Krampus is doing house calls. Lock the door. Kidding. Mostly.',
  'Naughty. In the Alps tonight, guys in goat-horn masks chase people through town for that.',
]
const NICHOLAS = 'St. Nicholas Day: nice kids find treats in their boots. You get a candy cane. Close enough.'
export const NOSY_LINE = 'Seven checks? Obsessing over the list is naughty behavior and you know it.'

// Every third click is naughty; returns the line and which treat pops.
export function stockingVerdict(n: number, at = new Date()): { line: string; coal: boolean } {
  const c = Math.max(1, n)
  if (c === 7) return { line: NOSY_LINE, coal: true }
  const coal = c % 3 === 2
  const { m, d } = houstonMonthDay(at)
  if (coal) return { line: m === 12 && d === 5 ? KRAMPUS[c % KRAMPUS.length] : NAUGHTY[c % NAUGHTY.length], coal }
  if (m === 12 && d === 6 && c === 1) return { line: NICHOLAS, coal }
  return { line: NICE[(c - 1) % NICE.length], coal }
}

// The stocking cuff centres along the wall (u) and the top of the cuff (z).
const CUFFS = [0.2, 0.55, 0.9]
const TOP = 0.6

const smooth = (a: number, b: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return s * s * (3 - 2 * s)
}

// `since`: seconds since the click. `which`: which stocking (0-2). `coal`: coal or candy cane.
export function drawStockingPop(H: Hand, item: Item, kind: Kind, since: number, which: number, coal: boolean, reduced: boolean) {
  if (since < 0 || since > POP_S) return
  const size = sizeOf(kind, item)
  const pl = placer(item.at, size)
  const u0 = CUFFS[((which % 3) + 3) % 3]
  const at = (u: number, z: number): Vec => H.p(...pl.W(pl.nw ? size[0] - u : u, 0.06, z))
  const rise = reduced ? 1 : smooth(0, 0.45, since)
  const alpha = (reduced ? Math.min(1, since / 0.3) : 1) * (1 - smooth(POP_S - 0.6, POP_S, since))
  const z = TOP - 0.12 + rise * 0.26
  const bob = reduced ? 0 : Math.sin(since * 6) * 0.012 * (1 - smooth(0.4, 1.4, since))
  H.opacity(alpha, () => {
    if (coal) {
      const [x, y] = at(u0, z + bob)
      H.dot(x, y, 1.6, 'black', 0.9, { knock: true, fine: true })
      H.dot(x - 0.5, y - 0.6, 0.45, 'paper', 0.6, { knock: true, fine: true })
    } else {
      // A candy cane: straight stick with a hook, white with pink stripes.
      const pts: Vec[] = [at(u0 + 0.03, z - 0.12 + bob), at(u0 + 0.03, z + 0.06 + bob)]
      const hook: Vec[] = []
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI
        hook.push(at(u0 + Math.cos(a) * 0.045 - 0.015, z + 0.06 + Math.sin(a) * 0.05 + bob))
      }
      const cane = [...pts, ...hook.slice(1)]
      H.line(null, cane, 'paper', 1.6, { amp: 0, tone: 1, fine: true })
      for (let k = 0; k < cane.length - 1; k += 2) {
        H.line(null, [cane[k], cane[k + 1]], 'coral', 0.9, { amp: 0, tone: 1, fine: true })
      }
    }
  })
}

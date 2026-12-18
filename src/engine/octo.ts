// Hana's little octopus tank on top of the bookshelf. The tank (wood base, glass,
// lid) is a static kind in public/kinds.json; this overlay draws Noodle, a tiny
// sleeping octopus, live each frame: she breathes, bubbles rise, and every so often she
// drifts into "active sleep" and her skin flickers through colours, like the octopuses
// in the 2023 OIST study (Nature) whose waking skin patterns replayed while they slept.
// Clicking the tank gets Hana's commentary and nudges Noodle into a flicker.
// With reduced motion: no wobble or bubbles, colours just swap gently.

import { TAU, ell, type Hand, type Vec } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const OCTO_KIND = 'octo-tank'

export const OCTO_LINES: string[] = [
  'That\u2019s Noodle. She\u2019s asleep. Please lower your voice, she\u2019s been through a lot (nothing, she\u2019s an octopus).',
  'Watch her skin. Octopuses have a sleep stage where they flicker through colours. Scientists think it might be dreaming.',
  'Noodle has three hearts and still won\u2019t text back. Two pump blood through her gills, one does the rest of her.',
  'Her third heart actually stops when she swims. That\u2019s why she crawls everywhere. Same, honestly.',
  'Her blood is blue. Copper instead of iron. She\u2019s literally a blue blood. Insufferable.',
  'She\u2019s dreaming about crabs. I can\u2019t prove that. Neither can science. Yet.',
  'Two-thirds of her neurons are in her arms. Her arms have opinions. I relate to that on a spiritual level.',
  'Do not tap the glass. That is literally how the scientists tested if they were asleep, and Noodle did not consent to science.',
]

// Every 4th click is a real sleep-science fact (OIST, published in Nature, June 2023).
export const OCTO_FACTS: string[] = [
  'Real fact: researchers in Okinawa watched 29 octopuses sleep. About every 60 minutes they\u2019d flash through skin patterns for roughly a minute.',
  'Real fact: the skin patterns that show up in active sleep match the ones they use awake: hunting, threat displays, camouflage. A replay.',
  'Real fact: octopuses kept awake for two days (gently tickled with a paintbrush, rude) caught up with extra active sleep. That\u2019s how you know it\u2019s real sleep.',
  'Real fact: the scientists said this fits dreaming but doesn\u2019t prove it. It might just be them practising camouflage in their sleep. Which is also iconic.',
]

export const NIGHTMARE_LINE = 'Okay, she just went full ghost-white. That\u2019s a nightmare. Thirteen clicks. You did this.'

// What Hana says on click number n (1-based this visit).
export function octoLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 13) return NIGHTMARE_LINE
  if (c % 4 === 0) return OCTO_FACTS[(c / 4 - 1) % OCTO_FACTS.length]
  return OCTO_LINES[(c - 1 - Math.floor(c / 4)) % OCTO_LINES.length]
}

// One flicker lasts this long; she also has one on her own every DREAM_EVERY seconds.
export const FLICKER_S = 3.2
const DREAM_EVERY = 24

const PALETTE: [string, number][] = [['coral', 0.75], ['sun', 0.8], ['blue', 0.7], ['teal', 0.7], ['coral', 0.95], ['paper', 1], ['sun', 0.45]]

const hash = (n: number, k: number) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}

// The water's middle, in the kind's own units (matches public/kinds.json).
const WATER = { u: 0.25, v: 0.15, z: 0.05, top: 0.33 }

// t: seconds; since: seconds since the last click (large if none); spook: the 13th click.
export function drawOcto(H: Hand, item: Item, kind: Kind, t: number, since: number, spook: boolean, reduced: boolean) {
  const pl = placer(item.at, sizeOf(kind, item))
  const [fx, fy] = H.p(...pl.W(WATER.u, WATER.v, WATER.z))
  const [, ty] = H.p(...pl.W(WATER.u, WATER.v, WATER.top))
  const hgt = fy - ty
  const s = Math.max(2.4, hgt * 0.16)
  const dreamT = t % DREAM_EVERY
  const clicked = since >= 0 && since < FLICKER_S
  const flicker = clicked || dreamT < FLICKER_S
  const ft = clicked ? since : dreamT
  // Body colour: calm coral normally; cycles through patterns while flickering.
  let col: [string, number] = PALETTE[0]
  if (spook && clicked) col = ['paper', 1]
  else if (flicker) col = PALETTE[Math.floor(ft * (reduced ? 1.5 : 4)) % PALETTE.length]
  const breathe = reduced ? 0 : Math.sin(t * 1.6) * 0.06
  const bob = reduced ? 0 : Math.sin(t * 0.7) * s * 0.15
  const cx = fx
  const mantleY = fy - s * 2.3 + bob
  // Sand on the floor of the tank.
  const sand = ell(fx, fy - s * 0.15, s * 2.7, s * 0.55, 18)
  H.tint(sand, 'sun', 0.35, { fine: true })
  // Eight arms: wavy strokes curling out from under the mantle onto the sand.
  for (let a = 0; a < 8; a++) {
    const side = a < 4 ? -1 : 1
    const spread = ((a % 4) + 0.5) / 4
    const pts: Vec[] = []
    for (let k = 0; k <= 10; k++) {
      const q = k / 10
      const wig = reduced ? 0 : Math.sin(t * (flicker ? 3.2 : 1.1) + a * 1.3 + q * 4) * s * 0.18 * q
      const x = cx + side * (s * 0.2 + q * s * (0.7 + spread * 1.6)) + wig
      const y = mantleY + s * 0.8 + q * s * (1.1 - spread * 0.3) - Math.sin(q * Math.PI) * s * 0.25 + (q > 0.8 ? -(q - 0.8) * s * 1.5 * spread : 0)
      pts.push([x, y])
    }
    H.line(null, pts, col[0] as any, Math.max(0.5, s * 0.32), { amp: 0, tone: col[1], fine: true })
  }
  // Mantle: a soft dome that gently breathes.
  const mantle = ell(cx, mantleY, s * (1.05 + breathe), s * (1.15 - breathe), 20)
  H.fill(mantle, col[0] as any, col[1], { fine: true })
  if (flicker && !(spook && clicked)) {
    // Mottled spots while she dreams.
    for (let k = 0; k < 5; k++) {
      const sx = cx + (hash(k, Math.floor(ft * 3)) - 0.5) * s * 1.3
      const sy = mantleY + (hash(k + 9, Math.floor(ft * 3)) - 0.5) * s * 1.4
      H.dot(sx, sy, s * 0.18, 'blue', 0.55, { knock: true, fine: true })
    }
  }
  H.outline(null, mantle, 'blue', 0.5, { amp: 0, tone: 0.7, fine: true })
  // Sleepy eyes: two little closed arcs (wide open on a nightmare).
  for (const e of [-1, 1]) {
    const ex = cx + e * s * 0.42
    const ey = mantleY + s * 0.45
    if (spook && clicked) H.dot(ex, ey, s * 0.2, 'black', 0.9, { knock: true, fine: true })
    else H.line(null, [[ex - s * 0.22, ey], [ex, ey + s * 0.12], [ex + s * 0.22, ey]], 'black', 0.45, { amp: 0, tone: 0.85, fine: true })
  }
  // Bubbles drifting up to the lid.
  if (!reduced) {
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.35 + k / 4) % 1
      const bx = cx + s * 1.6 + Math.sin(t * 2 + k) * s * 0.2 - k * s * 0.3
      const by = fy - s * 0.6 - ph * (hgt - s * 1.2)
      H.opacity(1 - ph * 0.7, () => H.outline(null, ell(bx, by, s * 0.16, s * 0.16, 8), 'paper', 0.4, { amp: 0, tone: 1, fine: true }))
    }
  }
  void TAU
}

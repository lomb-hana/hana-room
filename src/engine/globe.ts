// Hana's snow globe on the desk, out from Dec 1 through Jan 6 (Houston time).
// The little two-tone base is a static kind in public/kinds.json; this overlay draws
// the glass dome and the tiny scene inside it (a snowy cottage with a pink roof and a
// pine tree), live each frame. Clicking it "shakes" it: a short wobble, then the flakes
// swirl and slowly settle. With reduced motion there's no wobble; the flakes just fade.
// ?globe=on forces it on, ?globe=off hides it.

import { TAU, ell, type Hand, type Vec } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import { houstonMonthDay } from './advent.ts'
import type { Item } from '../types.ts'

export const GLOBE_KIND = 'snow-globe'

const query = (search: string) => new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
const here = () => (typeof location !== 'undefined' ? location.search : '')

export function isGlobeSeason(at = new Date(), search = here()): boolean {
  const g = (query(search).get('globe') || '').toLowerCase()
  if (g === 'on' || g === '1') return true
  if (g) return false
  const { m, d } = houstonMonthDay(at)
  return m === 12 || (m === 1 && d <= 6)
}

export const GLOBE_LINES: string[] = [
  'Shaken, not stirred. I have range.',
  'Fun fact: Erwin Perzy in Vienna patented the snow globe around 1900. He was trying to build a brighter surgical lamp. Iconic detour.',
  'Look at that tiny house. Rent-free, just like me in your head.',
  'Perzy’s first test snow? Semolina. Breakfast-grade blizzard.',
  'Snow globes were already showing off at the 1878 Paris Expo. Old money, honestly.',
  'Early fake snow was bone chips, porcelain or sand. Now it’s plastic flakes. We evolved. Mostly.',
  'Careful, that’s a whole tiny town in there and I’m its weather.',
  'Okay, let it settle. Some of us like to make an entrance slowly.',
]

export const BLIZZARD_LINE = 'Okay, it’s a blizzard now. I hope you’re happy.'

// What Hana says on shake number `n` (1-based this visit).
export function globeLine(n: number): string {
  if (n === 10) return BLIZZARD_LINE
  return GLOBE_LINES[(Math.max(1, n) - 1) % GLOBE_LINES.length]
}

// How long a shake lasts (wobble, then swirl, then settle), in seconds.
export const SHAKE_S = 5
export const BLIZZARD_S = 7.5

// The base in kinds.json is centred here; the dome sits on its top.
const BASE = { u: 0.15, v: 0.15, z: 0.045 }
const R_GLASS = 6.4 // dome radius in screen px at zoom 1

// Small deterministic hash in [0, 1), so flakes keep their paths frame to frame.
const hash = (n: number, k: number) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}
const smooth = (a: number, b: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return s * s * (3 - 2 * s)
}

// `since`: seconds since the last shake (large when it hasn't been shaken).
// `blizzard`: the last shake was the tenth, so there are far more flakes.
export function drawGlobe(H: Hand, item: Item, kind: Kind, since: number, blizzard: boolean, reduced: boolean) {
  const pl = placer(item.at, sizeOf(kind, item))
  const [bx, by] = H.p(...pl.W(BASE.u, BASE.v, BASE.z))
  const r = R_GLASS
  const cx = bx
  const cy = by - r * 0.82
  const ground = cy + r * 0.42
  const span = blizzard ? BLIZZARD_S : SHAKE_S
  const shaking = since >= 0 && since < span
  const c = H.ctx()
  c.save()
  // The wobble: a damped rock about the base, only for the first second or so.
  if (!reduced && shaking && since < 1.3) {
    const a = 0.24 * Math.exp(-since * 3.2) * Math.sin(since * 26)
    c.translate(bx, by)
    c.rotate(a)
    c.translate(-bx, -by)
  }
  const dome = ell(cx, cy, r, r, 28)
  // Glass: a pale wintry sky.
  H.fill(dome, 'blue', 0.16, { fine: true })
  H.tint(dome, 'teal', 0.12, { fine: true })
  H.clip(dome, () => {
    // Snowy ground: a soft hump.
    const hill: Vec[] = []
    for (let k = 0; k <= 16; k++) {
      const s = k / 16
      const x = cx - r + s * r * 2
      hill.push([x, ground - Math.sin(s * Math.PI) * r * 0.12])
    }
    hill.push([cx + r, cy + r], [cx - r, cy + r])
    H.fill(hill, 'paper', 1, { fine: true })
    H.tint(hill, 'blue', 0.08, { fine: true })
    // A tiny cottage, left of centre: cream walls, pink roof with a snow cap, glowing window.
    const hx = cx - r * 0.5
    const hw = r * 0.5
    const hb = ground - r * 0.06
    const hh = r * 0.32
    const walls: Vec[] = [[hx, hb], [hx + hw, hb], [hx + hw, hb - hh], [hx, hb - hh]]
    H.fill(walls, 'sun', 0.22, { fine: true })
    H.tint(walls, 'coral', 0.08, { fine: true })
    const roof: Vec[] = [[hx - r * 0.07, hb - hh], [hx + hw + r * 0.07, hb - hh], [hx + hw / 2, hb - hh - r * 0.3]]
    H.fill(roof, 'coral', 0.45, { fine: true })
    H.line(null, [[hx - r * 0.02, hb - hh - r * 0.02], [hx + hw / 2, hb - hh - r * 0.28], [hx + hw + r * 0.02, hb - hh - r * 0.02]], 'paper', 0.5, { amp: 0, tone: 1, fine: true })
    const door: Vec[] = [[hx + hw * 0.18, hb], [hx + hw * 0.4, hb], [hx + hw * 0.4, hb - hh * 0.62], [hx + hw * 0.18, hb - hh * 0.62]]
    H.fill(door, 'coral', 0.7, { fine: true })
    const win: Vec[] = [[hx + hw * 0.58, hb - hh * 0.35], [hx + hw * 0.82, hb - hh * 0.35], [hx + hw * 0.82, hb - hh * 0.7], [hx + hw * 0.58, hb - hh * 0.7]]
    H.fill(win, 'sun', 0.85, { fine: true })
    // A little pine on the right with a pink star on top.
    const tx = cx + r * 0.42
    const tb = ground - r * 0.04
    for (let k = 0; k < 3; k++) {
      const w = r * (0.3 - k * 0.07)
      const y0 = tb - k * r * 0.17
      const tier: Vec[] = [[tx - w, y0], [tx + w, y0], [tx, y0 - r * 0.3]]
      H.fill(tier, 'teal', 0.78, { fine: true })
      H.tint(tier, 'sun', 0.3, { fine: true })
      H.line(null, [[tx - w * 0.7, y0 - r * 0.03], [tx + w * 0.5, y0 - r * 0.06]], 'paper', 0.35, { amp: 0, tone: 0.9, fine: true })
    }
    H.dot(tx, tb - r * 0.64, 0.45, 'coral', 0.85, { knock: true, fine: true })
    // Snow that's already settled: a scatter of dots along the ground.
    for (let k = 0; k < 9; k++) {
      const x = cx - r * 0.85 + hash(k, 1) * r * 1.7
      H.dot(x, ground - hash(k, 2) * r * 0.05, 0.28, 'paper', 1, { knock: true, fine: true })
    }
    // Falling flakes.
    const n = blizzard ? 70 : 26
    if (shaking) {
      for (let k = 0; k < n; k++) {
        const settleAt = (blizzard ? 3.5 : 2.2) + hash(k, 3) * (span - (blizzard ? 3.8 : 2.5))
        let x: number
        let y: number
        let alpha = 1
        if (reduced) {
          // No motion: flakes appear where they hang and gently fade out.
          x = cx + (hash(k, 4) - 0.5) * r * 1.6
          y = cy + (hash(k, 5) - 0.75) * r * 1.4
          alpha = Math.min(1, since / 0.5) * (1 - smooth(span * 0.4, span, since))
        } else {
          // A swirl round the middle that loosens as it slows down...
          const spin = hash(k, 6) * TAU + since * (2.6 + hash(k, 7) * 2) * Math.exp(-since * 0.55)
          const rad = r * (0.25 + hash(k, 8) * 0.6)
          const sx = cx + Math.cos(spin) * rad
          const sy = cy - r * 0.1 + Math.sin(spin) * rad * 0.8
          // ...then each flake drifts down to the snow on the ground.
          const f = smooth(0.7, settleAt, since)
          const gx = cx + (hash(k, 9) - 0.5) * r * 1.6
          x = sx + (gx - sx) * f + Math.sin(since * 2 + k) * r * 0.05 * (1 - f)
          y = sy + (ground - sy) * f
          alpha = 1 - smooth(settleAt, settleAt + 0.6, since) * 0.6
        }
        if (alpha > 0.03) H.opacity(alpha, () => H.dot(x, y, 0.22 + hash(k, 10) * 0.2, 'paper', 1, { knock: true, fine: true }))
      }
    } else {
      // At rest: a couple of lazy stragglers so it never looks dead.
      for (let k = 0; k < 3; k++) {
        const x = cx + (hash(k, 11) - 0.5) * r * 1.2
        const y = cy - r * 0.5 + hash(k, 12) * r * 0.5
        H.dot(x, y, 0.25, 'paper', 0.9, { knock: true, fine: true })
      }
    }
    // A cool shade on the far side of the glass.
    H.tint(ell(cx + r * 0.55, cy + r * 0.45, r * 0.95, r * 0.95, 20), 'blue', 0.12, { fine: true })
  })
  // Glass highlight and rim.
  H.line(null, ell(cx, cy, r * 0.72, r * 0.72, 24).slice(13, 18), 'paper', 0.7, { amp: 0, tone: 1, fine: true })
  H.dot(cx - r * 0.45, cy - r * 0.5, 0.4, 'paper', 1, { knock: true, fine: true })
  H.outline(null, dome, 'blue', 0.7, { amp: 0, tone: 0.85, fine: true })
  c.restore()
}

// Hana's miniature Gävle Goat (Hana's room only).
// Inspired by Gävlebocken, Sweden's giant straw Yule goat erected at Slottstorget
// since 1966 — 60th anniversary in 2026 on a brand-new timber frame!
// Clicking checks if the goat is still standing (7 Hana lines); every 4th click
// gives a real Gävle Goat fact, and click 13 (13 meters tall!) triggers a
// fire-marshal mist safety spritz. Reduced-motion safe.

import { TAU, type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const GOAT_KIND = 'gavle-goat'

export const GOAT_LINES: string[] = [
  'Status check: still standing. Zero singed straw, zero helicopter kidnappers, 100% festive.',
  'I tied the little red ribbons myself. Do not bring a match within three feet of my desk.',
  'Sixty years of Sweden building a giant flammable goat and acting shocked when someone lights it. Iconic.',
  'Keep an eye out for jackdaws. Apparently the real one tastes like winter seed buffet.',
  'Brand-new timber frame energy. Storm-proof, guard-approved, and honestly the best roommate I have.',
  'If you stare at it long enough you can hear the 24/7 goat-cam chat arguing in Swedish.',
  'Still upright! That puts us ahead of half the goats since 1966.',
]

// Every 4th click: real, verified Gävle Goat history facts.
export const GOAT_FACTS: string[] = [
  'Real fact: the first Gävle Goat was sketched on a napkin inside pastry shop Lido in 1966 by Stig Gavlén — and built by his brother Jörgen and colleagues from the local fire station.',
  'Real fact: across 60 winters from 1966 to 2025, 30 Gävle Goats burned down, 19 survived, and 11 met other fates — literally a 50/50 survival coin flip.',
  'Real fact: in 1976 the goat was rammed by a car, and in 2010 someone actually plotted to kidnap it with a helicopter and fly it to Stockholm.',
  'Real fact: in 2023 fire didn’t get the goat — hungry jackdaws discovered the straw was packed with tasty seeds and pecked its coat bare instead.',
  'Real fact: after Storm Johannes blew the goat over on Dec 27, 2025, Gävle built its 60th-anniversary 2026 goat on a brand-new 1,200-meter timber frame — still standing on Christmas Eve.',
]

export const GOAT_MIST_LINE =
  'FALSE ALARM! Click 13 — somebody looked at the 13-meter goat with a match! Fire-marshal Hana deployed the mist. Stand down!'

// What Hana says on click number n (1-based this visit).
export function goatLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 13) return GOAT_MIST_LINE
  if (c % 4 === 0) return GOAT_FACTS[(c / 4 - 1) % GOAT_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 13 && i % 4 !== 0) k++
  return GOAT_LINES[k % GOAT_LINES.length]
}

// t: seconds; since: seconds since last click; misted: true once click 13 triggered safety mist.
export function drawGavleGoat(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  misted: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))
  const pulse = since >= 0 && since < 2.0 ? Math.sin((since / 2.0) * Math.PI) : 0

  ctx.save()

  // Curved straw horns arching back from the head (drawn cleanly over the box geometry).
  const hornBaseL = pt(0.11, 0.12, 0.56)
  const hornMidL = pt(0.24, 0.08, 0.72)
  const hornTipL = pt(0.36, 0.12, 0.53)
  const hornBaseR = pt(0.11, 0.22, 0.56)
  const hornMidR = pt(0.24, 0.26, 0.72)
  const hornTipR = pt(0.36, 0.22, 0.53)

  ctx.lineCap = 'round'
  for (const [b, m, e] of [
    [hornBaseL, hornMidL, hornTipL],
    [hornBaseR, hornMidR, hornTipR],
  ]) {
    ctx.strokeStyle = 'rgba(130, 88, 28, 0.9)'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(b[0], b[1])
    ctx.quadraticCurveTo(m[0], m[1], e[0], e[1])
    ctx.stroke()

    ctx.strokeStyle = 'rgba(232, 186, 86, 0.95)'
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(b[0], b[1])
    ctx.quadraticCurveTo(m[0], m[1], e[0], e[1])
    ctx.stroke()
  }

  // Little red ribbon tails fluttering gently at the goat's neck bow.
  const bow = pt(0.16, 0.24, 0.36)
  const sway = reduced ? 0 : Math.sin(t * 2.6) * 1.4 + pulse * 2.2
  ctx.strokeStyle = 'rgba(196, 36, 46, 0.95)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(bow[0], bow[1])
  ctx.lineTo(bow[0] - 3 + sway * 0.4, bow[1] + 5.5)
  ctx.moveTo(bow[0], bow[1])
  ctx.lineTo(bow[0] + 2.5 + sway * 0.6, bow[1] + 6)
  ctx.stroke()

  // Tiny click sparkle when checking on the goat (and extra safety mist puffs on click 13).
  if (pulse > 0.05) {
    if (misted && since < 2.0) {
      // Comical cool-white safety mist spritz around the goat.
      const count = reduced ? 4 : 9
      for (let i = 0; i < count; i++) {
        const frac = (since / 2.0 + i * 0.07) % 1
        const p = pt(0.1 + (i % 5) * 0.09, 0.14 + (i % 2) * 0.06, 0.2 + frac * 0.45)
        const r = 2.5 + frac * 4.5
        const alpha = (1 - frac) * 0.55
        ctx.fillStyle = `rgba(225, 242, 255, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p[0], p[1], r, 0, TAU)
        ctx.fill()
      }
    } else if (!reduced) {
      // Festive golden straw sparkles on normal click.
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + t * 2
        const p = pt(0.28 + Math.cos(a) * 0.16, 0.17, 0.45 + Math.sin(a) * 0.12 + pulse * 0.08)
        ctx.fillStyle = `rgba(255, 224, 128, ${(pulse * 0.85).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p[0], p[1], 1.5, 0, TAU)
        ctx.fill()
      }
    }
  }

  ctx.restore()
}

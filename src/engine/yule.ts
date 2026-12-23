// Hana's Yule Log hearth (Hana's room only).
// Inspired by WPIX Channel 11's original Christmas Eve 1966 Yule Log broadcast —
// 17 seconds of Gracie Mansion's fireplace looped for 3 hours (and the ember that
// burned Mayor Lindsay's antique Oriental rug).
// Clicking stokes the fire with 7 Hana lines; every 4th click gives a real 1966 WPIX
// fact, and click 11 (Channel 11!) pops an ember onto the mini rug. Reduced-motion safe.

import { TAU, type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const YULE_KIND = 'yule-hearth'

export const YULE_LINES: string[] = [
  'Seventeen seconds of fire on a three-hour loop and somehow it’s still the best thing on television.',
  'Screen stays ON. I am not losing fireplace privileges over an antique rug.',
  'You’re telling me someone canceled roller derby on Christmas Eve for this? Honestly, visionary.',
  'I could stare at glowing logs for four hours straight and call it seasonal self-care.',
  'Warm hearth, zero chimney soot, 100% cozy. Modern technology peaked in 1966.',
  'If you squint you can almost hear vintage radio carols crackling out of a wooden cabinet.',
  'Do not touch the mantel, do not poke the embers, just vibe.',
]

// Every 4th click: real, sourced 1966 WPIX Yule Log facts.
export const YULE_FACTS: string[] = [
  'Real fact: on Christmas Eve 1966 at 9:30 p.m., WPIX Channel 11 general manager Fred Thrower replaced late-night roller derby with the first TV Yule Log so staff could have the night off.',
  'Real fact: the original 1966 broadcast was just 17 seconds of 16mm footage filmed at Gracie Mansion, spliced into a three-hour commercial-free loop with carols from WPIX’s sister radio station.',
  'Real fact: during the 1966 shoot, the crew removed the protective screen and an ember burned a hole in an expensive antique Oriental rug — so Mayor Lindsay’s staff refused to let them back in 1970.',
  'Real fact: after Gracie Mansion banned them, WPIX searched nationwide for a lookalike hearth and filmed a 7-minute replacement at a private home in Palo Alto, California — in August 1970.',
  'Real fact: canceled in 1989, the 1970 reel vanished until it turned up in a New Jersey canister mislabeled as a Honeymooners episode; fan Chip Arcuri helped restore it in 2001 using rare records from his own collection.',
]

export const RUG_EMBER_LINE =
  'WAIT — AN EMBER JUMPED THE SCREEN! Channel 11 curse! Put it out, put it out, NOT THE MAYOR’S RUG!'

// What Hana says on click number n (1-based this visit).
export function yuleLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 11) return RUG_EMBER_LINE
  if (c % 4 === 0) return YULE_FACTS[(c / 4 - 1) % YULE_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 11 && i % 4 !== 0) k++
  return YULE_LINES[k % YULE_LINES.length]
}

// t: seconds; since: seconds since last click; scorched: true once click 11 popped an ember.
export function drawYuleHearth(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  scorched: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))
  const stoke = since >= 0 && since < 2.2 ? Math.sin((since / 2.2) * Math.PI) : 0
  const flicker = reduced ? 0.5 : 0.5 + 0.35 * Math.sin(t * 7.3) + 0.15 * Math.cos(t * 13.1)
  const boost = 1 + stoke * 0.45

  // Soft warm glow spilling out across the hearth and mini rug.
  const glowCenter = pt(0.65, 0.58, 0.12)
  const glowR = (26 + flicker * 7) * boost
  const g = ctx.createRadialGradient(glowCenter[0], glowCenter[1], 2, glowCenter[0], glowCenter[1], glowR)
  g.addColorStop(0, `rgba(255, 168, 56, ${(0.32 + stoke * 0.18).toFixed(3)})`)
  g.addColorStop(0.6, `rgba(235, 96, 28, ${(0.14 + stoke * 0.08).toFixed(3)})`)
  g.addColorStop(1, 'rgba(235, 96, 28, 0)')
  ctx.save()
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(glowCenter[0], glowCenter[1], glowR, 0, TAU)
  ctx.fill()

  // Two crossed logs inside the firebox.
  const logA1 = pt(0.34, 0.32, 0.16)
  const logA2 = pt(0.92, 0.28, 0.24)
  const logB1 = pt(0.38, 0.26, 0.25)
  const logB2 = pt(0.9, 0.34, 0.15)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#4a2a18'
  ctx.lineWidth = 4.2
  ctx.beginPath()
  ctx.moveTo(logA1[0], logA1[1])
  ctx.lineTo(logA2[0], logA2[1])
  ctx.moveTo(logB1[0], logB1[1])
  ctx.lineTo(logB2[0], logB2[1])
  ctx.stroke()

  // Glowing ember bed under the logs.
  const bed = pt(0.64, 0.33, 0.14)
  ctx.fillStyle = 'rgba(255, 92, 24, 0.85)'
  ctx.beginPath()
  ctx.ellipse(bed[0], bed[1], 11, 3.6, -0.32, 0, TAU)
  ctx.fill()

  // Three layered flickering flame tongues.
  const flames = [
    { u: 0.49, h: 0.34, w: 4.5, phase: 0.0 },
    { u: 0.65, h: 0.44, w: 5.8, phase: 1.7 },
    { u: 0.81, h: 0.31, w: 4.2, phase: 3.1 },
  ]
  for (const f of flames) {
    const sway = reduced ? 0 : Math.sin(t * 9.2 + f.phase) * 1.8
    const fh = f.h * (0.85 + 0.28 * (reduced ? 0.5 : Math.sin(t * 11.4 + f.phase))) * boost
    const base = pt(f.u, 0.33, 0.2)
    const tip = pt(f.u, 0.33, 0.2 + fh)
    // Outer orange flame
    ctx.fillStyle = 'rgba(255, 118, 24, 0.88)'
    ctx.beginPath()
    ctx.moveTo(base[0] - f.w, base[1])
    ctx.quadraticCurveTo(base[0] - f.w * 0.7, (base[1] + tip[1]) / 2, tip[0] + sway, tip[1])
    ctx.quadraticCurveTo(base[0] + f.w * 0.7, (base[1] + tip[1]) / 2, base[0] + f.w, base[1])
    ctx.closePath()
    ctx.fill()
    // Inner bright yellow core
    const innerTip = pt(f.u, 0.33, 0.2 + fh * 0.58)
    ctx.fillStyle = 'rgba(255, 224, 102, 0.92)'
    ctx.beginPath()
    ctx.moveTo(base[0] - f.w * 0.5, base[1])
    ctx.quadraticCurveTo(base[0] - f.w * 0.3, (base[1] + innerTip[1]) / 2, innerTip[0] + sway * 0.5, innerTip[1])
    ctx.quadraticCurveTo(base[0] + f.w * 0.3, (base[1] + innerTip[1]) / 2, base[0] + f.w * 0.5, base[1])
    ctx.closePath()
    ctx.fill()
  }

  // Rising tiny sparks (skipped for reduced motion).
  if (!reduced) {
    for (let s = 0; s < 3; s++) {
      const p = (t * 0.55 + s * 0.33) % 1
      const sp = pt(0.5 + s * 0.16 + Math.sin(t * 4 + s) * 0.04, 0.34, 0.28 + p * 0.42)
      ctx.fillStyle = `rgba(255, 215, 110, ${((1 - p) * 0.85).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(sp[0], sp[1], 1.2, 0, TAU)
      ctx.fill()
    }
  }

  // Click 11 easter egg: tiny scorch mark + puff of smoke on the mini Oriental rug!
  if (scorched) {
    const spot = pt(0.76, 0.78, 0.02)
    ctx.fillStyle = 'rgba(38, 22, 16, 0.72)'
    ctx.beginPath()
    ctx.ellipse(spot[0], spot[1], 3.4, 2.0, -0.3, 0, TAU)
    ctx.fill()
    if (since >= 0 && since < 2.5 && !reduced) {
      const rise = since / 2.5
      ctx.fillStyle = `rgba(215, 210, 205, ${((1 - rise) * 0.55).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(spot[0] + Math.sin(since * 5) * 2, spot[1] - rise * 14, 2.2 + rise * 3.5, 0, TAU)
      ctx.fill()
    }
  }

  ctx.restore()
}

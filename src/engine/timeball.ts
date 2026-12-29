// Hana's Miniature Time Ball: an original walnut-and-brass Greenwich / 1907 Times Square
// time ball on the left wing of her Yule Log hearth mantel (Hana's room only). Clicking
// hoists the crimson sphere to the top of the compass-vane mast, pauses for a beat, and
// drops it with a cushioned bounce — serving Hana's takes on 1833 sea captains and New Year's
// Eve lore, real verified Time Ball facts every 4th click, live 1:00 PM drop countdowns on
// clicks 1 and 9, and unlocking 1907 Times Square 100-bulb incandescent mode on click 12.

import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const TIMEBALL_KIND = 'time-ball'

const TIMEBALL_LINES: readonly string[] = [
  'The exact signal is when the ball STARTS falling, not when it lands. Sea captains were stricter than New Year’s Eve.',
  'Blink at 1:00 PM in 1833 and congratulations, your ship is guessing its longitude until tomorrow.',
  'Every New Year’s peach drop, cheese drop, and giant potato drop exists because Victorian sailors needed to set their watches.',
  'Raised halfway at 12:55, full mast at 12:58, dropped at 1:00 sharp. Peak maritime drama.',
  'In 1907, nearby hotel waiters flipped on battery-powered top hats spelling "1908" in tiny bulbs. We peaked as a species.',
  'Six men lowered the first 700-pound Times Square ball by rope. Today’s weighs 12,350 pounds and still borrows the gag.',
]

const TIMEBALL_FACTS: readonly string[] = [
  'Real Time Ball fact: Royal Navy Captain Robert Wauchope erected the first modern time ball at Portsmouth, England in 1829.',
  'Real Time Ball fact: Astronomer Royal John Pond installed Greenwich’s red time ball atop Flamsteed House in 1833 so Thames ships could set marine chronometers.',
  'Real Time Ball fact: The first American time ball went into service at the U.S. Naval Observatory in Washington, D.C. in 1845.',
  'Real Time Ball fact: On Dec 31, 1907, NYT electrician Walter F. Palmer and Artkraft Strauss’s Jacob Starr debuted a 5-foot, 700-lb iron-and-wood ball with 100 bulbs, inspired by the Western Union time ball.',
  'Real Time Ball fact: Times Square’s ball only skipped dropping twice — 1942 and 1943 — for WWII wartime blackouts.',
]

const NYE_1907_LINE =
  'Twelve clicks! 1907 Times Square mode unlocked: 100 warm incandescent bulbs lit, circuit closed, and somebody hand me a battery-powered top hat.'

function chicagoMinutesToNext1pm(nowMs: number): { hrs: number; mins: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(nowMs))
  const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? '12') % 24
  const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  const nowMin = hh * 60 + mm
  const target = 13 * 60
  const diff = nowMin < target ? target - nowMin : 24 * 60 - nowMin + target
  return { hrs: Math.floor(diff / 60), mins: diff % 60 }
}

export function timeBallLine(n: number, nowMs = Date.now()): string {
  const c = Math.max(1, Math.floor(n))
  if (c === 1 || c === 9) {
    const { hrs, mins } = chicagoMinutesToNext1pm(nowMs)
    const span = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`
    return `Time ball dropped! Next official 1:00 PM CT maritime signal is in ${span} — synchronize your chronometers now.`
  }
  if (c === 12) return NYE_1907_LINE
  if (c % 4 === 0) return TIMEBALL_FACTS[(c / 4 - 1) % TIMEBALL_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 1 && i !== 9 && i !== 12 && i % 4 !== 0) k++
  return TIMEBALL_LINES[k % TIMEBALL_LINES.length]
}

// Compute normalized ball height along the mast (0 = bottom collar, 1 = top pinnacle).
function ballProgress(since: number, reduced: boolean): { u: number; flash: number; landed: number } {
  if (reduced || since < 0 || since > 3.0) {
    return { u: 0.52, flash: 0, landed: 0 }
  }
  if (since < 0.72) {
    // Hoist smoothly from half-mast (0.52) to pinnacle (1.0)
    const p = since / 0.72
    const ease = 1 - (1 - p) * (1 - p)
    return { u: 0.52 + 0.48 * ease, flash: 0, landed: 0 }
  }
  if (since < 1.02) {
    // Brief suspenseful hold at top with golden release flash near 1.02
    const p = (since - 0.72) / 0.3
    return { u: 1.0, flash: p > 0.6 ? (p - 0.6) / 0.4 : 0, landed: 0 }
  }
  if (since < 1.4) {
    // Crisp gravity drop from 1.0 to 0.04
    const p = (since - 1.02) / 0.38
    return { u: 1.0 - 0.96 * (p * p), flash: Math.max(0, 1 - p * 3), landed: 0 }
  }
  if (since < 1.85) {
    // Cushioned bounce at bottom collar
    const p = (since - 1.4) / 0.45
    const bounce = Math.abs(Math.sin(p * Math.PI)) * 0.12 * (1 - p)
    return { u: 0.04 + bounce, flash: 0, landed: 1 - p }
  }
  // Smooth reset back up to ready half-mast (0.52)
  const p = (since - 1.85) / 1.15
  const ease = p * p * (3 - 2 * p)
  return { u: 0.04 + 0.48 * ease, flash: 0, landed: 0 }
}

// Draw the slender brass mast, compass-vane finial, sliding crimson (or 1907 illuminated)
// time ball, and drop flash/sparkles.
export function drawTimeBall(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  nyeMode: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))

  const baseC = pt(0.12, 0.12, 0.09)
  const lowC = pt(0.12, 0.12, 0.18)
  const highC = pt(0.12, 0.12, 0.48)
  const topC = pt(0.12, 0.12, 0.6)

  const { u, flash, landed } = ballProgress(since, reduced)
  const bx = lowC[0] + (highC[0] - lowC[0]) * u
  const by = lowC[1] + (highC[1] - lowC[1]) * u
  const r = 4.5

  ctx.save()

  // Slender brass mast from collar up to finial.
  ctx.strokeStyle = '#6c4d1f'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(baseC[0], baseC[1])
  ctx.lineTo(topC[0], topC[1])
  ctx.stroke()

  ctx.strokeStyle = '#e2b85c'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(baseC[0] - 0.3, baseC[1])
  ctx.lineTo(topC[0] - 0.3, topC[1])
  ctx.stroke()

  // Tiny Greenwich compass cross-vane finial near the top of the mast.
  const vaneY = topC[1] + 2.4
  ctx.strokeStyle = '#9b712d'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(topC[0] - 3.6, vaneY)
  ctx.lineTo(topC[0] + 3.6, vaneY)
  ctx.moveTo(topC[0] - 2.4, vaneY - 1.5)
  ctx.lineTo(topC[0] + 2.4, vaneY + 1.5)
  ctx.stroke()

  ctx.fillStyle = '#f0cc74'
  ctx.beginPath()
  ctx.arc(topC[0], topC[1], 1.1, 0, Math.PI * 2)
  ctx.fill()

  // Warm ambient glow in 1907 illuminated bulb mode or on release/landing.
  if (nyeMode || flash > 0.05 || landed > 0.05) {
    const glowR = nyeMode ? 12 + Math.sin(reduced ? 0 : t * 4) * 1.4 : 10
    const alpha = nyeMode ? 0.42 + flash * 0.25 : Math.max(flash, landed) * 0.45
    const g = ctx.createRadialGradient(bx, by, 1, bx, by, glowR)
    g.addColorStop(0, `rgba(255, 232, 145, ${alpha})`)
    g.addColorStop(0.6, `rgba(255, 175, 65, ${alpha * 0.45})`)
    g.addColorStop(1, 'rgba(255, 175, 65, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(bx, by, glowR, 0, Math.PI * 2)
    ctx.fill()
  }

  // The Time Ball sphere itself.
  const sphere = ctx.createRadialGradient(bx - 1.5, by - 1.6, 0.7, bx, by, r)
  if (nyeMode) {
    sphere.addColorStop(0, '#fff4cc')
    sphere.addColorStop(0.45, '#e8a838')
    sphere.addColorStop(1, '#7a3c16')
  } else {
    sphere.addColorStop(0, '#ff7b7b')
    sphere.addColorStop(0.45, '#cf2a30')
    sphere.addColorStop(1, '#6f1119')
  }
  ctx.fillStyle = sphere
  ctx.beginPath()
  ctx.arc(bx, by, r, 0, Math.PI * 2)
  ctx.fill()

  // Equatorial brass ring around the ball.
  ctx.strokeStyle = nyeMode ? '#ffe9a8' : '#e6be68'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.ellipse(bx, by + 0.2, r - 0.3, 1.35, 0, 0, Math.PI * 2)
  ctx.stroke()

  // Crisp ink outline matching the room's hand-drawn style.
  ctx.strokeStyle = 'rgba(34, 24, 38, 0.72)'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.arc(bx, by, r, 0, Math.PI * 2)
  ctx.stroke()

  // 1907 Times Square mode: tiny twinkling warm incandescent bulbs studded on the ball.
  if (nyeMode) {
    const bulbOffsets: [number, number][] = [
      [-2.1, -1.6],
      [0.1, -2.5],
      [2.2, -1.3],
      [-2.6, 0.6],
      [-0.4, 0.2],
      [1.9, 0.9],
      [-1.3, 2.3],
      [1.1, 2.2],
    ]
    for (let i = 0; i < bulbOffsets.length; i++) {
      const [dx, dy] = bulbOffsets[i]
      const twinkle = reduced ? 0.9 : 0.65 + 0.35 * Math.sin(t * 5.2 + i * 1.3)
      ctx.fillStyle = `rgba(255, 250, 215, ${twinkle})`
      ctx.beginPath()
      ctx.arc(bx + dx, by + dy, 0.85, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    // Subtle glossy specular highlight on the crimson ball.
    ctx.fillStyle = 'rgba(255, 244, 240, 0.55)'
    ctx.beginPath()
    ctx.ellipse(bx - 1.5, by - 1.6, 1.25, 0.8, -0.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Brief golden drop-release ring or landing spark.
  if (!reduced && (flash > 0.1 || landed > 0.1)) {
    const pulse = Math.max(flash, landed)
    ctx.strokeStyle = `rgba(255, 232, 138, ${pulse * 0.85})`
    ctx.lineWidth = 1.0
    ctx.beginPath()
    ctx.arc(bx, by, r + (1 - pulse) * 5.5, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

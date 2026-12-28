// Hana's Entropy Lava Lamp: an original miniature brushed-chrome and glass lava lamp on the
// right wing of her Yule Log hearth mantel (Hana's room only). Animated wax blobs drift and
// merge in the glass; clicking snaps a "blob-seeded" entropy hash, serves Hana's takes on
// trusting melted wax with internet security, drops real SGI Lavarand / Cloudflare Wall of
// Entropy facts every 4th click, and triggers psychedelic disco-chaos mode on click 12.

import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const LAVALAMP_KIND = 'lava-lamp'

const LAVALAMP_LINES: readonly string[] = [
  'The modern internet runs on math, fiber optics, and a wall of glowing 1960s wax.',
  'Watch that big blob split in half. Somewhere, a session key just got born.',
  'People spend years studying elliptic curves and then point a webcam at a lava lamp. Honestly, respect.',
  'If anyone walks in front of the lamp, that counts as bonus entropy. Standing in the way is officially cybersecurity.',
  'Warm wax rising at three millimeters a second: slower than my Wi-Fi, way harder to predict.',
  'I told the lamp to pick a number between 1 and 2^256 and it just burped a pink bubble. Flawless.',
]

const LAVALAMP_FACTS: readonly string[] = [
  'Real Lavarand fact: Silicon Graphics patented Lavarand (US 5,732,138) in 1996 after PhD students broke Netscape Navigator’s predictable 1995 SSL seed.',
  'Real Lavarand fact: SGI’s original rig pointed a 512×480 O2cam at six Lava Lite lamps and ran SHA-1 over each 921,600-byte photo to produce a 140-byte seed.',
  'Real Lavarand fact: Cloudflare’s San Francisco lobby Wall of Entropy (2017) films ~100 lava lamps as an independent backup alongside CPU RDRAND hardware.',
  'Real Lavarand fact: Cloudflare’s global entropy network also uses chaotic double pendulums in London and a Geiger counter on a uranium pellet in Singapore.',
  'Real Lavarand fact: SGI co-inventor Landon Curt Noll later built open-source LavaRnd using a lens-capped webcam’s thermal noise, hitting up to 206,000 bits/sec.',
]

const RAVE_LINE =
  'Twelve clicks and the wax just hit peak thermodynamic chaos — full 1997 SGI disco mode. Good luck cracking this seed.'

function sampleHex(seedNum: number): string {
  // Deterministic 8-hex-char readout mixed from click count & live clock milliseconds.
  let h = (seedNum ^ 0x811c9dc5) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  return h.toString(16).padStart(8, '0').toUpperCase()
}

export function lavaLampLine(n: number, nowMs = Date.now()): string {
  const c = Math.max(1, n)
  if (c === 1 || c === 9) {
    const hex = sampleHex((nowMs & 0xffffffff) ^ (c * 2654435761))
    return `Entropy harvested from 4 drifting wax blobs: 0x${hex} — officially too chaotic for anyone to guess.`
  }
  if (c === 12) return RAVE_LINE
  if (c % 4 === 0) return LAVALAMP_FACTS[(c / 4 - 1) % LAVALAMP_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 1 && i !== 9 && i !== 12 && i % 4 !== 0) k++
  return LAVALAMP_LINES[k % LAVALAMP_LINES.length]
}

// Draw the glowing translucent glass vessel, drifting wax blobs, specular highlight,
// and a subtle camera-capture flash ring when clicked.
export function drawLavaLamp(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  rave: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))

  const baseC = pt(0.11, 0.11, 0.11)
  const midC = pt(0.11, 0.11, 0.24)
  const topC = pt(0.11, 0.11, 0.37)

  const bw = 4.2
  const mw = 5.0
  const tw = 2.7

  const phase = reduced ? 0.6 : t
  const burst = !reduced && since >= 0 && since < 0.7 ? 1 - since / 0.7 : 0

  ctx.save()

  // Soft ambient glow behind the glass vessel.
  const glowR = 11 + burst * 4.5
  const glow = ctx.createRadialGradient(midC[0], midC[1], 1, midC[0], midC[1], glowR)
  if (rave) {
    glow.addColorStop(0, `rgba(195, 90, 255, ${0.38 + burst * 0.2})`)
    glow.addColorStop(0.6, 'rgba(65, 220, 255, 0.14)')
    glow.addColorStop(1, 'rgba(65, 220, 255, 0)')
  } else {
    glow.addColorStop(0, `rgba(255, 118, 148, ${0.34 + burst * 0.22})`)
    glow.addColorStop(0.6, 'rgba(255, 168, 88, 0.13)')
    glow.addColorStop(1, 'rgba(255, 168, 88, 0)')
  }
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(midC[0], midC[1], glowR, 0, Math.PI * 2)
  ctx.fill()

  // Glass vessel silhouette path (tapered retro hourglass cone).
  const vesselPath = () => {
    ctx.beginPath()
    ctx.moveTo(baseC[0] - bw, baseC[1])
    ctx.quadraticCurveTo(midC[0] - mw, midC[1] + 2.2, topC[0] - tw, topC[1])
    ctx.lineTo(topC[0] + tw, topC[1])
    ctx.quadraticCurveTo(midC[0] + mw, midC[1] + 2.2, baseC[0] + bw, baseC[1])
    ctx.closePath()
  }

  // Liquid gradient fill inside glass.
  vesselPath()
  const liq = ctx.createLinearGradient(topC[0], topC[1], baseC[0], baseC[1])
  if (rave) {
    liq.addColorStop(0, 'rgba(44, 24, 92, 0.88)')
    liq.addColorStop(0.55, 'rgba(92, 26, 128, 0.86)')
    liq.addColorStop(1, 'rgba(26, 148, 178, 0.9)')
  } else {
    liq.addColorStop(0, 'rgba(62, 26, 74, 0.86)')
    liq.addColorStop(0.55, 'rgba(128, 36, 78, 0.84)')
    liq.addColorStop(1, 'rgba(218, 92, 68, 0.88)')
  }
  ctx.fillStyle = liq
  ctx.fill()

  // Clip animated wax blobs inside the glass vessel.
  ctx.save()
  vesselPath()
  ctx.clip()

  const blobs = [
    { speed: 0.55, offset: 0.2, xOff: -1.3, r: 2.3, color: rave ? '#ff5ef2' : '#ff6b93' },
    { speed: 0.42, offset: 2.1, xOff: 1.4, r: 2.0, color: rave ? '#4ff7ff' : '#ffb84d' },
    { speed: 0.68, offset: 4.0, xOff: 0.2, r: 1.7, color: rave ? '#b8ff4f' : '#ff8c69' },
    { speed: 0.36, offset: 5.3, xOff: -0.5, r: 1.45, color: rave ? '#ffe14f' : '#ffd17a' },
  ]

  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i]
    const wave = 0.5 + 0.5 * Math.sin(phase * (b.speed + burst * 0.9) + b.offset)
    const y = baseC[1] - 1.2 - wave * (baseC[1] - topC[1] - 2.6)
    const sway = Math.sin(phase * 0.8 + i * 1.9) * 1.1
    const x = midC[0] + b.xOff + sway
    const rx = b.r * (1 + 0.14 * Math.sin(phase * 1.3 + i))
    const ry = b.r * (1 - 0.1 * Math.sin(phase * 1.3 + i))

    ctx.fillStyle = b.color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Warm wax pool at the bottom of the glass.
  ctx.fillStyle = rave ? 'rgba(255, 94, 242, 0.82)' : 'rgba(255, 194, 92, 0.85)'
  ctx.beginPath()
  ctx.ellipse(baseC[0], baseC[1] + 0.2, bw * 0.85, 1.8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Crisp glass outline + left specular highlight.
  vesselPath()
  ctx.strokeStyle = 'rgba(255, 242, 234, 0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(baseC[0] - bw * 0.58, baseC[1] - 1.4)
  ctx.quadraticCurveTo(midC[0] - mw * 0.58, midC[1] + 1.2, topC[0] - tw * 0.5, topC[1] + 1.2)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)'
  ctx.lineWidth = 1.0
  ctx.stroke()

  // Subtle camera-shutter flash ring on click (like Cloudflare's lobby camera snapping a frame).
  if (burst > 0.05) {
    ctx.beginPath()
    ctx.arc(midC[0], midC[1], 5 + (1 - burst) * 8, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255, 250, 235, ${burst * 0.75})`
    ctx.lineWidth = 1.1
    ctx.stroke()
  }

  ctx.restore()
}

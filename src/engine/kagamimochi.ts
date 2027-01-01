// Hana's Kagami Mochi: an original New Year decoration on a red-lacquer sanbō.
import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const MOCHI_KIND = 'kagami-mochi'
export const MOCHI_BOUNCE = 1.1
export const MOCHI_BIRAKI = 3.8

const LINES: readonly string[] = [
  'Two rice cakes and an orange, and somehow they dressed better for New Year than I did.',
  'Admire all you want. This is a display, not a self-serve snack counter.',
  'I stacked these myself. Yes, the orange was given a promotion it did absolutely nothing to earn.',
  'New year, same excellent decor. I didn\'t make resolutions; my room is already winning.',
  'That white paper is the only paperwork I\'m willing to deal with in January.',
  'If you poke it enough times, something happens. Not telling you which poke. Where\'s the suspense?',
]

const FACTS: readonly string[] = [
  'Real Kagami Mochi fact: In Japan, kagami mochi is displayed around New Year as an offering to the toshigami, the deities of the new year.',
  'Real Kagami Mochi fact: "Kagami" means mirror. The round rice cakes recall the round bronze mirrors of old Japan.',
  'Real Kagami Mochi fact: The traditional topping is a daidai, a bitter orange. Its name sounds like "generation to generation", a wish for the family\'s prosperity.',
  'Real Kagami Mochi fact: Kagami biraki usually happens on January 11. The mochi is broken with a wooden mallet or by hand, never cut with a knife, because cutting it is considered bad luck.',
  'Real Kagami Mochi fact: After drying out and hardening during the display, the mochi is broken up and eaten in soups like savory ozoni or sweet red-bean oshiruko.',
]

const BIRAKI_LINES: readonly string[] = [
  'Kagami biraki! One tiny mallet, zero knives, and I call dibs on the biggest piece for my oshiruko.',
  'Opening the mirror. The orange has survived another year of completely decorative employment.',
  'Tap. That\'s how you open mochi with style. Now give me a second to put this very serious display back together.',
]

export function mochiLine(n: number): string {
  const idx = Math.max(1, Math.floor(n)) - 1
  const c = (idx % 7) + 1
  const cycle = Math.floor(idx / 7)
  if (c === 7) return BIRAKI_LINES[cycle % BIRAKI_LINES.length]
  if (c === 2 || c === 4 || c === 6) return FACTS[(cycle * 3 + (c / 2 - 1)) % FACTS.length]
  return LINES[(cycle * 3 + (c - 1) / 2) % LINES.length]
}

type P = readonly [number, number] | number[]
const INK = 'rgba(64, 32, 32, 0.78)'
const TAU = Math.PI * 2
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export function drawKagamiMochi(H: Hand, item: Item, kind: Kind, since: number, biraki: boolean, reduced: boolean) {
  const [w, d] = sizeOf(kind, item)
  const pl = placer(item.at, [w, d])
  const ctx = H.ctx()
  const [x, y] = H.p(...pl.W(w / 2, d / 2, 0))
  const duration = biraki ? MOCHI_BIRAKI : MOCHI_BOUNCE
  const active = since >= 0 && since < duration

  const poly = (points: P[], fill: string | CanvasGradient, stroke = true) => {
    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.65
      ctx.stroke()
    }
  }
  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, stroke = true) => {
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.65
      ctx.stroke()
    }
  }
  // Local isometric coordinates, centered on the stand.
  const pt = (u: number, v: number, z: number): P => [32 * (u - v), 16 * (u + v) - 32 * z]

  const frustum = (bottom: number, top: number, z0: number, z1: number, upper: string, left: string, right: string) => {
    const a = bottom / 2, b = top / 2
    poly([pt(a, -a, z0), pt(a, a, z0), pt(b, b, z1), pt(b, -b, z1)], right)
    poly([pt(-a, a, z0), pt(a, a, z0), pt(b, b, z1), pt(-b, b, z1)], left)
    poly([pt(-b, -b, z1), pt(b, -b, z1), pt(b, b, z1), pt(-b, b, z1)], upper)
  }

  const star = (cx: number, cy: number, r: number, fill: string) => {
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4
      const rr = i % 2 === 0 ? r : r * 0.3
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }

  const mochiPath = (rx: number, h: number) => {
    ctx.beginPath()
    ctx.moveTo(-rx, -h * 0.35)
    ctx.bezierCurveTo(-rx * 1.03, -h * 0.95, -rx * 0.52, -h * 1.12, 0, -h * 1.1)
    ctx.bezierCurveTo(rx * 0.52, -h * 1.12, rx * 1.03, -h * 0.95, rx, -h * 0.35)
    ctx.bezierCurveTo(rx * 0.98, h * 0.18, rx * 0.5, h * 0.3, 0, h * 0.3)
    ctx.bezierCurveTo(-rx * 0.5, h * 0.3, -rx * 0.98, h * 0.18, -rx, -h * 0.35)
    ctx.closePath()
  }
  const fillMochi = (rx: number, h: number) => {
    const g = ctx.createLinearGradient(-rx, -h, rx * 0.8, h * 0.3)
    g.addColorStop(0, '#fffdf5')
    g.addColorStop(0.55, '#fff8e9')
    g.addColorStop(1, '#e5d8c5')
    mochiPath(rx, h)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(91, 66, 57, 0.72)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-rx * 0.66, -h * 0.48)
    ctx.quadraticCurveTo(-rx * 0.57, -h * 0.84, -rx * 0.2, -h * 0.88)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }

  const orange = (ox: number, oy: number) => {
    ctx.save()
    ctx.translate(ox, oy)
    const g = ctx.createRadialGradient(-1.3, -1.5, 0.3, 0, 0, 4.6)
    g.addColorStop(0, '#ffc164')
    g.addColorStop(0.45, '#f39832')
    g.addColorStop(1, '#d9681e')
    ellipse(0, 0, 4.1, 3.7, g)
    ctx.beginPath()
    ctx.moveTo(0, -3.3)
    ctx.quadraticCurveTo(1.8, -8.5, 7.1, -6.2)
    ctx.quadraticCurveTo(4.7, -1.8, 0, -3.3)
    ctx.closePath()
    ctx.fillStyle = '#5e8d45'
    ctx.fill()
    ctx.strokeStyle = '#365d32'
    ctx.lineWidth = 0.6
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0.4, -3.5)
    ctx.lineTo(5.5, -5.8)
    ctx.strokeStyle = '#a9c77d'
    ctx.lineWidth = 0.5
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -3.2)
    ctx.lineTo(-0.4, -4.8)
    ctx.strokeStyle = '#496c32'
    ctx.lineWidth = 1
    ctx.stroke()
    ellipse(-1.5, -1.1, 1, 0.65, 'rgba(255, 235, 180, 0.8)', false)
    ctx.restore()
  }

  ctx.save()
  ctx.translate(x, y)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  ellipse(1, 1, 17, 8, 'rgba(40, 25, 35, 0.18)', false)

  // Red-lacquer sanbō with a flared base and pierced side panels.
  frustum(0.58, 0.58, 0, 0.055, '#d95143', '#b93430', '#8f292b')
  frustum(0.50, 0.40, 0.055, 0.40, '#d94d3d', '#c43b32', '#992b2c')
  const hole = (right: boolean) => {
    const points: P[] = []
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU
      const s = Math.cos(a) * 0.055
      const z = 0.21 + Math.sin(a) * 0.075
      const half = (0.50 - (0.10 * (z - 0.055)) / 0.345) / 2
      points.push(right ? pt(half, s, z) : pt(s, half, z))
    }
    poly(points, right ? '#572326' : '#6e2928')
  }
  hole(false)
  hole(true)
  frustum(0.64, 0.64, 0.40, 0.465, '#e3634d', '#cc4336', '#a4302e')
  ctx.beginPath()
  ctx.moveTo(...(pt(-0.31, 0.32, 0.43) as [number, number]))
  ctx.lineTo(...(pt(0.32, 0.32, 0.43) as [number, number]))
  ctx.lineTo(...(pt(0.32, -0.31, 0.43) as [number, number]))
  ctx.strokeStyle = '#f0c477'
  ctx.lineWidth = 0.75
  ctx.stroke()

  // Folded white shihōbeni paper, with red-edged corner folds.
  const pz = 0.475
  poly([pt(-0.27, -0.27, pz), pt(0.27, -0.27, pz), pt(0.27, 0.27, pz), pt(-0.27, 0.27, pz)], '#fffaf0')
  poly([pt(-0.27, 0.27, pz), pt(-0.12, 0.27, pz), pt(-0.27, 0.12, pz)], '#e9dfce')
  poly([pt(0.27, -0.27, pz), pt(0.27, -0.12, pz), pt(0.12, -0.27, pz)], '#eee5d5')
  poly([pt(0.27, 0.27, pz), pt(0.13, 0.27, pz), pt(0.27, 0.13, pz)], '#f0e7d7')
  ctx.beginPath()
  const e0 = pt(-0.27, 0.27, pz), e1 = pt(0.27, 0.27, pz), e2 = pt(0.27, -0.27, pz)
  ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e2[0], e2[1])
  ctx.strokeStyle = '#e79b8c'
  ctx.lineWidth = 0.55
  ctx.stroke()

  const baseY = -pz * 32
  let hop = 0, squash = 0
  if (active && !biraki && !reduced) {
    const p = since / MOCHI_BOUNCE
    hop = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 2.4
    squash = Math.sin(p * Math.PI * 4) * (1 - p) * 0.07
  }

  ctx.save()
  ctx.translate(0, baseY - hop)
  ctx.scale(1 + squash, 1 - squash)
  ellipse(0, 0.2, 10.8, 3.5, 'rgba(100, 60, 45, 0.14)', false)
  fillMochi(11.5, 10)
  const topY = -9.5
  const intact = (alpha = 1) => {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.translate(0, topY)
    fillMochi(7.7, 8)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha *= alpha
    orange(0, topY - 11.3)
    ctx.restore()
  }

  const cracked = biraki && active && (reduced || since >= 0.6)
  const dockOrange = (q: number) => orange(-13.5 * q, (topY - 11.3) * (1 - q) - 3.5 * q - Math.sin(q * Math.PI) * 7)
  if (!cracked) {
    if (biraki && active && !reduced) {
      ctx.save()
      ctx.translate(0, topY)
      fillMochi(7.7, 8)
      ctx.restore()
      dockOrange(smooth(since / 0.5))
    } else intact()
  } else {
    const spread = reduced ? 1 : smooth((since - 0.6) / 0.48)
    const reset = reduced ? 0 : smooth((since - 3.25) / 0.55)
    // Three chunky pieces of the top cake, with jagged broken edges.
    const pieces: P[][] = [
      [[-0.5, -8.6], [-4.2, -7.7], [-6.8, -5.6], [-7.7, -2.8], [-6.8, -1.5], [-3.5, -2.3], [-1.5, -3.8], [-2.1, -5.7], [-0.6, -6.7]],
      [[0.2, -8.6], [4.2, -7.7], [6.8, -5.6], [7.7, -2.8], [6.9, -1.5], [3.6, -2.2], [1.5, -3.8], [1.0, -5.5], [-0.1, -6.0]],
      [[-7.3, -2.0], [-3.5, -1.3], [-1.4, -2.9], [0.1, -2.0], [1.6, -2.9], [3.6, -1.2], [7.3, -2.0], [5.8, 0.7], [2.8, 2.1], [-2.8, 2.1], [-5.8, 0.7]],
    ]
    const moves = [[-3.5, 1.5, -0.28], [3.5, 1.5, 0.28], [0, 2.5, 0.04]]
    ctx.save()
    ctx.globalAlpha *= 1 - reset
    pieces.forEach((piece, i) => {
      const [mx, my, rot] = moves[i]
      const arc = reduced ? 0 : Math.sin(spread * Math.PI) * 2.2
      ctx.save()
      ctx.translate(mx * spread, topY + my * spread - arc)
      ctx.rotate(rot * spread)
      const g = ctx.createLinearGradient(-7, -9, 7, 3)
      g.addColorStop(0, '#fffdf5')
      g.addColorStop(1, '#eadcc7')
      poly(piece, g)
      ctx.restore()
    })
    // The daidai hops safely onto the left-hand corner of the paper.
    dockOrange(1)
    ctx.restore()
    if (reset > 0) intact(reset)
  }

  // A small glint after an ordinary click.
  if (active && !biraki) {
    const a = reduced ? 0.9 : Math.sin(clamp(since / MOCHI_BOUNCE) * Math.PI)
    ctx.save()
    ctx.globalAlpha *= a
    const gx = reduced ? -5 : -7 + 5 * clamp(since / MOCHI_BOUNCE)
    star(gx, -6, 3.2, '#f2c65c')
    star(gx, -6, 1.7, '#fffdf0')
    star(8.5, -17, 2.2, '#e5ae46')
    ctx.restore()
  }
  ctx.restore()

  if (biraki && active) {
    // Tiny wooden mallet swings in from the upper right and taps the top cake.
    const appear = reduced ? 1 : clamp(since / 0.18)
    const leave = reduced ? 1 : 1 - clamp((since - 1.35) / 0.4)
    if (leave > 0) {
      let swing = 1
      if (!reduced) {
        if (since < 0.32) swing = -0.2 * smooth(since / 0.32)
        else if (since < 0.6) swing = -0.2 + 1.2 * ((since - 0.32) / 0.28) ** 2
        else swing = 1 - 0.55 * smooth((since - 0.6) / 0.55)
      }
      ctx.save()
      ctx.globalAlpha *= appear * leave
      // Rotate around the end of the handle so the head comes down onto the cake.
      ctx.translate(15, baseY - 24)
      ctx.rotate(-0.35 + (1 - swing) * 0.85)
      ctx.translate(-10, 0)
      poly([[0, -1], [10, -1], [10.5, 1], [0, 1]], '#c9975b')
      ctx.beginPath()
      ctx.roundRect(-3.2, -4.3, 5.2, 8.6, 1)
      ctx.fillStyle = '#a96e3e'
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.65
      ctx.stroke()
      ellipse(-0.6, -3.5, 2.5, 1.1, '#e5be85')
      ctx.beginPath()
      ctx.moveTo(-2.5, 1.5); ctx.lineTo(1.3, 1.5)
      ctx.strokeStyle = '#744a2d'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.restore()
    }

    const p = reduced ? 0.45 : (since - 0.6) / 1.25
    if (p >= 0 && p <= 1) {
      ctx.save()
      ctx.globalAlpha *= reduced ? 0.9 : Math.sin(p * Math.PI)
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + (i / 6) * Math.PI
        const dist = 7 + p * 7
        const sx = Math.cos(a) * dist
        const sy = baseY - 14 + Math.sin(a) * dist * 0.8
        star(sx, sy, i % 2 ? 1.8 : 2.7, i % 3 === 0 ? '#d96b50' : '#e8b744')
      }
      ctx.restore()
    }
  }
  ctx.restore()
}

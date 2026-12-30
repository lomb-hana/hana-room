// Hana's Twelve Grapes: an original ceramic dish on the back-right corner of her desk.
import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const GRAPES_KIND = 'twelve-grapes'
export const GRAPES_FINALE = 3.8

const LINES: readonly string[] = [
  'Seedless grapes aren\'t cheating. I call it excellent time management.',
  'A whole country turned midnight into a tiny competitive fruit-eating contest. I approve.',
  'If I miss a grape, I\'m filing an appeal for that entire month.',
  'Those warm-up cuartos are a trap. This dish only chimes when it means it.',
  'Spain peeled and canned the grapes for convenience, and honestly, that\'s innovation.',
  'Save me a spot in the Puerta del Sol. I\'ve been training for this all morning.',
]

const FACTS: readonly string[] = [
  'Real twelve-grapes fact: In Spain, each of the twelve grapes eaten at midnight represents one month of good luck in the coming year.',
  'Real twelve-grapes fact: José Rodríguez Losada gave Madrid the Puerta del Sol clock, inaugurated on the Casa de Correos on November 19, 1866.',
  'Real twelve-grapes fact: Televisión Española first broadcast the Puerta del Sol New Year\'s chimes in 1962.',
  'Real twelve-grapes fact: Before midnight, the clock rings four quarter chimes called the cuartos. The grapes start with the twelve hour strokes that follow.',
  'Real twelve-grapes fact: Madrid newspapers were already describing the midnight grape custom in January 1894, calling it an import from France.',
  'Real twelve-grapes fact: According to one account, Alicante growers helped popularize the custom in December 1909 to sell grapes from an abundant harvest.',
]

export function grapeStep(n: number): number {
  return ((Math.max(1, Math.floor(n)) - 1) % 12) + 1
}

export function twelveGrapesLine(n: number): string {
  const c = grapeStep(n)
  const cycle = Math.floor((Math.max(1, Math.floor(n)) - 1) / 12)
  if (c === 1) return 'First grape, on the first real midnight chime. Eleven to go, and I\'m feeling extremely lucky already.'
  if (c === 9) return 'Nine grapes down, three to go. My cheeks are full, but I\'m choosing to call it confidence.'
  if (c === 12) return '¡Feliz Año Nuevo! Twelve for twelve. Refilling the dish before anyone notices how fast I ate those.'
  if (c % 4 === 0) return FACTS[(cycle * 2 + c / 4 - 1) % FACTS.length]
  {
    const free = [2, 3, 5, 6, 7, 10, 11]
    const k = free.indexOf(c)
    return LINES[(k + cycle) % LINES.length]
  }
  return LINES[0]
}

// Front grapes are eaten first; coordinates are relative to the dish center.
const GRAPES: readonly [number, number][] = [
  [-4.5, 0.1], [-1.5, 0.8], [1.5, 0.8], [4.5, 0.1],
  [-6.3, -2.2], [-3.1, -1.9], [0, -1.7], [3.1, -1.9], [6.3, -2.2],
  [-4.2, -4.3], [0, -4.6], [4.2, -4.3],
]
const DRAW_ORDER = GRAPES.map((_, i) => i).sort((a, b) => GRAPES[a][1] - GRAPES[b][1])
const INK = 'rgba(34, 24, 38, 0.75)'
const TAU = Math.PI * 2

export function drawTwelveGrapes(H: Hand, item: Item, kind: Kind, eaten: number, since: number, reduced: boolean) {
  const [w, d] = sizeOf(kind, item)
  const pl = placer(item.at, [w, d])
  const ctx = H.ctx()
  const [x, y0] = H.p(...pl.W(w / 2, d / 2, 0))
  const y = y0 - 2.4
  const finale = eaten === 12
  const active = since >= 0 && since < GRAPES_FINALE
  const refilled = finale && !active
  const count = refilled ? 0 : eaten

  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, stroke = true) => {
    ctx.beginPath()
    ctx.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.65
      ctx.stroke()
    }
  }

  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  ellipse(x + 0.8, y0 + 0.6, 11.5, 4.6, 'rgba(40, 25, 35, 0.2)', false)

  // Little celebration clock rises above the dish only for the midnight finale.
  if (finale && active) {
    const appear = reduced ? 1 : Math.min(1, since / 0.25)
    const fade = Math.min(1, (GRAPES_FINALE - since) / 0.35)
    ctx.save()
    ctx.globalAlpha *= Math.max(0, Math.min(appear, fade))
    const cx = x - 7
    const cy = y - 22 - (reduced ? 0 : (1 - appear) * -4)
    // Red-brick tower, white trim, dark slate cap and tiny bell, after the Casa de Correos.
    ctx.fillStyle = '#b65c43'
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.rect(cx - 5, cy - 5, 10, 13)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff0d2'
    ctx.beginPath()
    ctx.moveTo(cx - 6.2, cy - 5)
    ctx.lineTo(cx, cy - 8)
    ctx.lineTo(cx + 6.2, cy - 5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#3d414d'
    ctx.beginPath()
    ctx.moveTo(cx - 3.2, cy - 6.7)
    ctx.quadraticCurveTo(cx - 2.8, cy - 10.5, cx, cy - 11.5)
    ctx.quadraticCurveTo(cx + 2.8, cy - 10.5, cx + 3.2, cy - 6.7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy - 11.5)
    ctx.lineTo(cx, cy - 13.3)
    ctx.stroke()
    ellipse(cx, cy - 13.5, 0.9, 0.9, '#e9bc52')
    ellipse(cx, cy + 0.3, 4.1, 4.1, '#fff8e6')
    ctx.fillStyle = '#4b342d'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU
      ctx.fillRect(cx + Math.sin(a) * 3.2 - 0.25, cy + 0.3 - Math.cos(a) * 3.2 - 0.25, 0.5, 0.5)
    }
    ctx.strokeStyle = '#322633'
    ctx.lineWidth = 0.75
    ctx.beginPath()
    ctx.moveTo(cx, cy + 0.3)
    ctx.lineTo(cx, cy - 2.7)
    ctx.moveTo(cx + 0.6, cy + 0.3)
    ctx.lineTo(cx + 0.6, cy - 1.5)
    ctx.stroke()
    ctx.fillStyle = '#fff0d2'
    ctx.fillRect(cx - 6, cy + 7.4, 12, 1.3)

    if (!reduced) {
      for (const side of [-1, 1]) {
        const p = (since * 1.8) % 1
        ctx.strokeStyle = `rgba(214, 160, 55, ${0.9 * (1 - p)})`
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.arc(cx, cy - 9, 5 + p * 4, side < 0 ? Math.PI * 0.8 : -Math.PI * 0.2, side < 0 ? Math.PI * 1.2 : Math.PI * 0.2)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  // Cobalt-glazed ceramic dish with a cream interior and gold-painted rim.
  ctx.beginPath()
  ctx.moveTo(x - 11.5, y)
  ctx.bezierCurveTo(x - 10.5, y + 5.4, x - 5.5, y + 6.9, x - 3.5, y + 6.8)
  ctx.lineTo(x + 3.5, y + 6.8)
  ctx.bezierCurveTo(x + 6, y + 6.8, x + 10.5, y + 5, x + 11.5, y)
  ctx.closePath()
  const ceramic = ctx.createLinearGradient(x - 11, y, x + 11, y + 5)
  ceramic.addColorStop(0, '#4f88c8')
  ceramic.addColorStop(0.45, '#285da9')
  ceramic.addColorStop(1, '#1d3d7d')
  ctx.fillStyle = ceramic
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.7
  ctx.stroke()

  ellipse(x, y, 11.5, 5.2, '#fff4dc')
  ctx.strokeStyle = '#e0b34e'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.ellipse(x, y, 10.5, 4.4, 0, 0, TAU)
  ctx.stroke()
  ellipse(x, y + 0.2, 9.2, 3.5, '#e9dfc8', false)

  for (let i = -2; i <= 2; i++) {
    ellipse(x + i * 3.1, y + 5.6 - Math.abs(i) * 0.65, 0.65, 0.65, '#fff4dc', false)
  }

  for (const i of DRAW_ORDER) {
    let scale = 1
    if (i < count) continue
    if (finale && active) {
      const start = 2.9 + i * 0.045
      if (since < start) continue
      scale = reduced ? 1 : Math.min(1, (since - start) / 0.2)
    }
    const gx = x + GRAPES[i][0]
    const gy = y + GRAPES[i][1]
    ctx.save()
    ctx.translate(gx, gy)
    ctx.scale(scale, scale)
    const g = ctx.createRadialGradient(-0.6, -0.7, 0.15, 0, 0, 2.3)
    g.addColorStop(0, '#e1ee91')
    g.addColorStop(0.4, '#a8cf50')
    g.addColorStop(1, '#5e9635')
    ellipse(0, 0, 1.85, 2.15, '#8fbd43')
    ctx.fillStyle = g
    ctx.fill()
    ellipse(-0.55, -0.7, 0.48, 0.65, 'rgba(255,255,235,0.8)', false)
    ctx.restore()
  }

  // Pop where the most recent grape disappeared.
  if (!reduced && eaten > 0 && since >= 0 && since < 0.42) {
    const p = since / 0.42
    const [dx, dy] = GRAPES[eaten - 1]
    ctx.save()
    ctx.globalAlpha *= 1 - p
    ctx.strokeStyle = '#edbd43'
    ctx.lineWidth = 0.85
    ctx.beginPath()
    ctx.arc(x + dx, y + dy - p * 2, 1.5 + p * 4.5, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = '#a8cf50'
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2
      const dist = 1.5 + p * 5.5
      ellipse(x + dx + Math.cos(a) * dist, y + dy - p * 3 + Math.sin(a) * dist, 0.7, 0.7, '#8fbd43', false)
    }
    ctx.restore()
  }

  if (finale && active) {
    const fade = Math.max(0, Math.min(1, (GRAPES_FINALE - since) / 0.4))
    ctx.save()
    if (!reduced && since < 3.1) {
      const colors = ['#e85d5d', '#efbf3c', '#3478c5', '#ffffff', '#d978b5', '#76b653']
      for (let i = 0; i < 26; i++) {
        const p = since
        const a = -Math.PI / 2 + ((i * 0.6180339) % 1 - 0.5) * 2.5
        const speed = 15 + ((i * 7) % 11)
        const cx = x + Math.cos(a) * speed * p * 0.8
        const cy = y - 12 + Math.sin(a) * speed * p * 0.65 + 5.5 * p * p
        ctx.save()
        ctx.globalAlpha *= Math.max(0, Math.min(1, (3.1 - p) / 0.7))
        ctx.translate(cx, cy)
        ctx.rotate(i + p * (i % 2 ? 5 : -4))
        ctx.fillStyle = colors[i % colors.length]
        ctx.fillRect(-0.85, -0.5, 1.7, 1)
        ctx.restore()
      }
    }
    ctx.globalAlpha *= fade
    ctx.font = 'bold 6px sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const label = '¡Feliz Año Nuevo!'
    const tw = ctx.measureText(label).width
    const lx = x - 15
    const ly = y - 43
    ctx.fillStyle = 'rgba(255, 247, 225, 0.96)'
    ctx.strokeStyle = '#c99c3e'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.roundRect(lx, ly - 5, tw + 6, 10, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#8f302d'
    ctx.fillText(label, lx + 3, ly)
    ctx.restore()
  }

  ctx.restore()
}

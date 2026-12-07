// Geminid meteors streaking past Hana's window. The Geminids run about Dec 4-17 and
// peak the night of Dec 13-14, so the window gets an occasional shooting star at night
// in that window and a lot more of them on peak nights. Only when the sky is clear enough
// to see anything (clouds hide them, like real life). Reduced motion skips them.
// Force with ?meteors=on, ?meteors=peak or ?meteors=off. Original canvas strokes.

import type { Hand, Vec } from './press.ts'
import { HOUSTON_TZ, type SkyState } from './sky.ts'

export type MeteorLevel = 0 | 1 | 2

export function meteorLevel(at = new Date(), search = typeof location !== 'undefined' ? location.search : ''): MeteorLevel {
  const q = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const s = (q.get('meteors') || '').toLowerCase()
  if (s === 'peak') return 2
  if (s === 'on' || s === '1') return 1
  if (s) return 0
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: HOUSTON_TZ, month: 'numeric', day: 'numeric' }).formatToParts(at)
  const m = Number(parts.find((p) => p.type === 'month')?.value ?? 0)
  const d = Number(parts.find((p) => p.type === 'day')?.value ?? 0)
  if (m !== 12 || d < 4 || d > 17) return 0
  return d === 13 || d === 14 ? 2 : 1
}

// Cheap deterministic 0..1 hash so every viewer sees the same sky at the same moment.
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export function drawMeteors(H: Hand, pane: Vec[], t: number, sky: SkyState, reduced: boolean, level: MeteorLevel) {
  if (!level || reduced || sky.period !== 'night') return
  if (sky.weather === 'rain' || sky.cloud > 0.6) return
  const ctx = H.ctx()
  const xs = pane.map((p) => p[0])
  const ys = pane.map((p) => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  const y0 = Math.min(...ys), y1 = Math.max(...ys)
  const w = x1 - x0, h = y1 - y0
  const slotLen = level === 2 ? 2.6 : 7
  const life = 0.75
  ctx.save()
  ctx.beginPath()
  pane.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.closePath()
  ctx.clip()
  ctx.lineCap = 'round'
  // Look at this slot and the one before it, so a streak near a slot edge finishes.
  const slot = Math.floor(t / slotLen)
  for (const s of [slot - 1, slot]) {
    if (hash(s) > (level === 2 ? 0.85 : 0.55)) continue
    const start = s * slotLen + hash(s + 0.5) * (slotLen - life)
    const age = (t - start) / life
    if (age < 0 || age > 1) continue
    // Gemini's radiant sits up and to the left of the pane; streaks fly down-right.
    const sx = x0 + w * (0.05 + hash(s + 1.1) * 0.55)
    const sy = y0 + h * (0.05 + hash(s + 2.3) * 0.35)
    const ang = 0.45 + hash(s + 3.7) * 0.35
    const len = Math.min(w, h) * (0.45 + hash(s + 4.9) * 0.3)
    const head = len * Math.min(1, age * 1.6)
    const hx = sx + Math.cos(ang) * head
    const hy = sy + Math.sin(ang) * head
    const tail = len * 0.55
    const tx = hx - Math.cos(ang) * tail
    const ty = hy - Math.sin(ang) * tail
    const fade = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3
    const g = ctx.createLinearGradient(tx, ty, hx, hy)
    g.addColorStop(0, 'rgba(255, 255, 255, 0)')
    g.addColorStop(1, `rgba(255, 250, 225, ${0.95 * fade})`)
    ctx.strokeStyle = g
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(hx, hy)
    ctx.stroke()
    ctx.fillStyle = `rgba(255, 255, 240, ${fade})`
    ctx.beginPath()
    ctx.arc(hx, hy, 0.75, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

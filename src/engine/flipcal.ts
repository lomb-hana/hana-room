// Hana's desktop Perpetual Flip Calendar on her desk (Hana's room only).
// Inspired by Sweden's real February 30, 1712 calendar fiasco (and the general
// post-Christmas "what day even is it?" limbo). Shows the live date in America/Chicago
// on two miniature ivory flip cards, animates a crisp card flip on click, and flips
// to Sweden's impossible "FEB 30" (1712) easter egg on click 12.

import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const FLIPCAL_KIND = 'flip-calendar'

export const FLIPCAL_LINES: string[] = [
  'Between Christmas and New Year’s nobody knows what day it is anyway. Might as well flip it to February 30 and call it a week.',
  'Every time someone says “it’s just a calendar,” remember humanity couldn’t agree on what Tuesday it was for three hundred years.',
  'Flip it again. Maybe we’ll accidentally skip Monday like Pope Gregory skipped ten days in 1582.',
  'A 367-day year sounds like a threat. Sweden looked at 1712 and said “yeah, let’s make February longer.”',
  'Brass rings, walnut stand, zero cloud sync. It cannot send me a calendar invite and that’s why it gets desk space.',
  'Keep flipping it and I’m moving us back to the Julian calendar out of sheer spite.',
]

export const FLIPCAL_FACTS: string[] = [
  'Real fact: in 1700 Sweden tried to ease into the Gregorian calendar by skipping leap days for 40 years, forgot during the Great Northern War, and had to invent February 30, 1712 to resync with the Julian calendar.',
  'Real fact: on February 30, 1712, Sven Hall and Ellna Jeppsdotter got married in Ystad, Sweden — a wedding anniversary date that never existed on the calendar again.',
  'Real fact: when Pope Gregory XIII launched the Gregorian calendar in October 1582, Thursday October 4 was followed immediately by Friday October 15 — ten days just vanished.',
  'Real fact: when Sweden finally adopted the Gregorian calendar in 1753, it jumped straight from February 17 to March 1, deleting eleven days in one go.',
  'Real fact: when the U.S. bought Alaska from Russia in October 1867, Alaska switched from Julian to Gregorian and crossed the International Date Line — jumping from Friday Oct 6 straight to Friday Oct 18.',
]

export const FEB30_LINE =
  'Twelve flips. Congratulations, you broke the calendar all the way back to February 30, 1712. Happy 367-day year, Sweden — hope Sven Hall and Ellna Jeppsdotter enjoyed their once-in-history wedding anniversary.'

export function chicagoDateParts(now = new Date()): { month: string; day: string; weekday: string; monthNum: number; dayNum: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    weekday: 'long',
  }).formatToParts(now)
  const month = (parts.find((p) => p.type === 'month')?.value ?? 'DEC').toUpperCase()
  const day = parts.find((p) => p.type === 'day')?.value ?? '27'
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Sunday'
  const monthNum = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'numeric' }).format(now),
  )
  return { month, day, weekday, monthNum, dayNum: Number(day) }
}

export function flipCalTodayLine(now = new Date()): string {
  const { month, day, weekday, monthNum, dayNum } = chicagoDateParts(now)
  if (monthNum === 12 && dayNum >= 26 && dayNum <= 31) {
    return `Flip calendar says ${weekday}, ${month} ${day} — peak Twixtmas time limbo, when the rules of the Gregorian calendar are mostly decorative.`
  }
  if (monthNum === 2 && dayNum === 29) {
    return `Flip calendar says ${weekday}, FEB 29 — a real leap day. Still one day short of Sweden’s 1712 record, though.`
  }
  return `Flip calendar says ${weekday}, ${month} ${day}. At least one thing on this desk still knows what day it is.`
}

export function flipCalLine(n: number, now = new Date()): string {
  const c = Math.max(1, n)
  if (c === 1 || c === 9) return flipCalTodayLine(now)
  if (c === 12) return FEB30_LINE
  if (c % 4 === 0) return FLIPCAL_FACTS[(c / 4 - 1) % FLIPCAL_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 1 && i !== 9 && i !== 12 && i % 4 !== 0) k++
  return FLIPCAL_LINES[k % FLIPCAL_LINES.length]
}

// Draw the ivory flip cards, brass binding rings, live date (or FEB 30 easter egg), and flip animation.
export function drawFlipCalendar(
  H: Hand,
  item: Item,
  kind: Kind,
  _t: number,
  since: number,
  feb30: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))

  // Front face of the desk flip calendar (facing +v toward the room).
  const tl = pt(0.03, 0.14, 0.24)
  const tr = pt(0.25, 0.14, 0.24)
  const br = pt(0.25, 0.18, 0.05)
  const bl = pt(0.03, 0.18, 0.05)
  const cx = (tl[0] + tr[0] + br[0] + bl[0]) / 4
  const cy = (tl[1] + tr[1] + br[1] + bl[1]) / 4

  const flipping = !reduced && since >= 0 && since < 0.48
  const flipPhase = flipping ? Math.sin((since / 0.48) * Math.PI) : 0

  ctx.save()

  // Subtle ivory card face on the front of the stand.
  ctx.beginPath()
  ctx.moveTo(tl[0], tl[1])
  ctx.lineTo(tr[0], tr[1])
  ctx.lineTo(br[0], br[1])
  ctx.lineTo(bl[0], bl[1])
  ctx.closePath()
  ctx.fillStyle = feb30 ? '#fff3d6' : '#faf6ee'
  ctx.fill()
  ctx.strokeStyle = feb30 ? '#b8761a' : '#7b6652'
  ctx.lineWidth = 0.9
  ctx.stroke()

  // Red top header bar (classic mechanical flip calendar look).
  const hdrL = [tl[0] + (bl[0] - tl[0]) * 0.34, tl[1] + (bl[1] - tl[1]) * 0.34]
  const hdrR = [tr[0] + (br[0] - tr[0]) * 0.34, tr[1] + (br[1] - tr[1]) * 0.34]
  ctx.beginPath()
  ctx.moveTo(tl[0], tl[1])
  ctx.lineTo(tr[0], tr[1])
  ctx.lineTo(hdrR[0], hdrR[1])
  ctx.lineTo(hdrL[0], hdrL[1])
  ctx.closePath()
  ctx.fillStyle = feb30 ? '#c97b18' : '#b83c34'
  ctx.fill()

  // Tiny brass binding rings across the top edge.
  ctx.strokeStyle = '#d4a64a'
  ctx.lineWidth = 1.15
  for (const frac of [0.28, 0.72]) {
    const rx = tl[0] + (tr[0] - tl[0]) * frac
    const ry = tl[1] + (tr[1] - tl[1]) * frac
    ctx.beginPath()
    ctx.arc(rx, ry - 0.8, 1.5, Math.PI, 0)
    ctx.stroke()
  }

  // Flipping card flap when clicked.
  if (flipPhase > 0.05) {
    const flapDrop = flipPhase * 4.5
    ctx.beginPath()
    ctx.moveTo(hdrL[0], hdrL[1])
    ctx.lineTo(hdrR[0], hdrR[1])
    ctx.lineTo(hdrR[0], hdrR[1] + flapDrop)
    ctx.lineTo(hdrL[0], hdrL[1] + flapDrop)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 250, 238, 0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110, 90, 70, 0.5)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }

  // Crisp date number on the lower ivory card.
  const { day } = chicagoDateParts()
  const label = feb30 ? '30' : day
  ctx.fillStyle = feb30 ? '#8c3f08' : '#2b2420'
  ctx.font = 'bold 6.5px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, cx, cy + 2.2)

  ctx.restore()
}

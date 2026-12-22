// Hana's pitch drop experiment on top of her bookshelf (Hana's room only).
// Inspired by the University of Queensland's 1927 Pitch Drop Experiment — the world's
// longest-running laboratory experiment, turning 100 in 2027. Only 9 drops have fallen
// since 1930, and nobody has ever witnessed one fall live.
// Clicking the funnel checks on the hanging 10th drop; every 4th click gives a real,
// sourced UQ fact, and the 10th click finally lets the drop stretch, detach, and plop
// into the beaker below. Reduced motion: skips the wobble and snaps straight to dropped.

import { TAU, type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const PITCH_KIND = 'pitch-drop'

export const PITCH_LINES: string[] = [
  'Still hanging. Still not falling. Twelve years since drop nine and honestly I respect the commitment to doing nothing.',
  'Don\u2019t blink. Actually go ahead and blink, take a nap, move to another city. It\u2019ll still be right there.',
  'Professor Andrew White said Australia\u2019s continental drift is \u201Cthe Red Bull version\u201D of this experiment. Tectonic plates are lapping a drip.',
  'Hit it with a hammer and it shatters like glass. Leave it alone for a decade and it drips. Same energy as me before coffee.',
  'I put a stopwatch next to it out of spite. The stopwatch is aging faster than the drop.',
  'The funnel has been dripping since 1930. Nine drops total. That\u2019s my kind of release schedule.',
  'If you step away to grab a drink, it will immediately fall. That is literally the only law of physics this thing obeys.',
]

// Every 4th click: real, sourced UQ Pitch Drop Experiment facts.
export const PITCH_FACTS: string[] = [
  'Real fact: Professor Thomas Parnell poured heated pitch into a sealed glass funnel at the University of Queensland in 1927, waited three years for it to settle, and cut the stem in 1930. It turns 100 in 2027.',
  'Real fact: only 9 drops have fallen since 1930 (the 9th touched down April 24, 2014), and not a single drop has ever been witnessed falling live.',
  'Real fact: pitch is roughly 100 billion times more viscous than water and flows at about an atom a second \u2014 more than 10 times slower than continental drift.',
  'Real fact: custodian John Mainstone watched all weekend in 1979, went home for a shower, and missed it; in 1988 it fell while people stepped out for a drink; in 2000 a storm blackout killed the webcam.',
  'Real fact: Guinness listed it in 2002 as the world\u2019s longest-running laboratory experiment, and Parnell and Mainstone won the 2005 Ig Nobel Prize in Physics for maintaining it.',
]

export const DROP_LINE =
  'WAIT. IT DROPPED. Click ten! Look away for one second and you would\u2019ve missed it like it\u2019s 1988. You\u2019re the first person in 99 years to actually see one fall.'

// What Hana says on click number n (1-based this visit).
export function pitchLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 10) return DROP_LINE
  if (c % 4 === 0) return PITCH_FACTS[(c / 4 - 1) % PITCH_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 10 && i % 4 !== 0) k++
  return PITCH_LINES[k % PITCH_LINES.length]
}

// Local coordinates inside the pitch-drop kind (matches public/kinds.json).
const CENTER = { u: 0.16, v: 0.14, funnelTop: 0.34, funnelTip: 0.22, beakerBottom: 0.06 }

// t: seconds; since: seconds since last click; dropped: true once click 10 triggered the fall.
export function drawPitchDrop(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  dropped: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const [tx, ty] = H.p(...pl.W(CENTER.u, CENTER.v, CENTER.funnelTop))
  const [fx, fy] = H.p(...pl.W(CENTER.u, CENTER.v, CENTER.funnelTip))
  const [bx, by] = H.p(...pl.W(CENTER.u, CENTER.v, CENTER.beakerBottom))
  const hgt = Math.max(8, by - ty)
  const r = Math.max(2.1, hgt * 0.1)
  const cx = H.ctx()

  cx.save()
  // Dark glossy pitch pool inside the glass funnel cone.
  cx.fillStyle = '#18161a'
  cx.beginPath()
  cx.moveTo(tx - r * 1.9, ty)
  cx.lineTo(tx + r * 1.9, ty)
  cx.lineTo(fx + r * 0.45, fy)
  cx.lineTo(fx - r * 0.45, fy)
  cx.closePath()
  cx.fill()

  // Subtle glossy highlight on the pitch meniscus.
  cx.fillStyle = 'rgba(255, 255, 255, 0.22)'
  cx.beginPath()
  cx.ellipse(tx - r * 0.45, ty + 1, r * 0.85, r * 0.26, 0, 0, TAU)
  cx.fill()

  const nudged = since >= 0 && since < 1.2
  const fallDur = 1.1
  const fallP = !dropped ? 0 : reduced ? 1 : Math.min(1, Math.max(0, since / fallDur))

  if (!dropped || fallP < 1) {
    // Hanging or falling teardrop!
    const stretch = !dropped
      ? (reduced ? 0 : Math.sin(t * 0.9) * 0.12 + (nudged ? Math.sin(since * 14) * Math.exp(-since * 2.5) * 0.35 : 0))
      : Math.min(1, fallP * 2.2) * 0.7
    const dropY = !dropped
      ? fy + r * (1.35 + stretch)
      : fy + r * 1.5 + (by - fy - r * 1.8) * Math.pow(fallP, 2.2)

    // Thin pitch neck connecting tip to drop until it detaches halfway through the fall.
    if (!dropped || fallP < 0.45) {
      cx.strokeStyle = '#18161a'
      cx.lineWidth = Math.max(1.2, r * (dropped ? 0.45 * (1 - fallP * 2) : 0.48))
      cx.beginPath()
      cx.moveTo(fx, fy - 0.5)
      cx.lineTo(fx, dropY)
      cx.stroke()
    }

    // Glossy black teardrop bulb.
    cx.fillStyle = '#141217'
    cx.beginPath()
    cx.ellipse(fx, dropY, r * 0.78, r * (0.95 + stretch * 0.25), 0, 0, TAU)
    cx.fill()

    // Specular glint on the drop.
    cx.fillStyle = 'rgba(255, 255, 255, 0.45)'
    cx.beginPath()
    cx.arc(fx - r * 0.25, dropY - r * 0.22, Math.max(0.7, r * 0.22), 0, TAU)
    cx.fill()
  }

  // Once dropped, show the dark pitch puddle at the bottom of the beaker (+ splash ring right after landing).
  if (dropped && fallP >= 1) {
    cx.fillStyle = '#18161a'
    cx.beginPath()
    cx.ellipse(bx, by, r * 1.65, r * 0.65, 0, 0, TAU)
    cx.fill()
    cx.fillStyle = 'rgba(255, 255, 255, 0.25)'
    cx.beginPath()
    cx.ellipse(bx - r * 0.4, by - r * 0.12, r * 0.45, r * 0.16, 0, 0, TAU)
    cx.fill()

    if (!reduced && since >= fallDur && since < fallDur + 1.4) {
      const rp = (since - fallDur) / 1.4
      cx.strokeStyle = `rgba(255, 240, 210, ${(1 - rp) * 0.55})`
      cx.lineWidth = 1
      cx.beginPath()
      cx.ellipse(bx, by, r * (1.2 + rp * 1.4), r * (0.45 + rp * 0.55), 0, 0, TAU)
      cx.stroke()
    }
  }

  cx.restore()
}

// Hana's miniature Yule Cat (Jólakötturinn) perched on a Jólabókaflóð book-and-chocolate stack.
// Inspired by Iceland's twin Christmas traditions: the 1944 WWII Christmas Book Flood
// (books + hot chocolate on Dec 24) and the house-sized Yule Cat who eats anyone who
// didn't get new clothes (especially socks!) before Christmas Eve.
// Clicking checks your outfit (7 Hana lines); every 4th click gives a real verified fact,
// and click 13 gets the Yule Cat's purring approval of Hana's brand-new Nordic socks.
// Reduced-motion safe.

import { TAU, type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const YULECAT_KIND = 'yule-cat'

export const YULECAT_LINES: string[] = [
  'Outfit check: new socks? Good, you live. Jólakötturinn has zero chill about last year’s knitwear.',
  'Left the paper tag sticking out of my brand-new blue Nordic socks. Call it Yule Cat insurance.',
  'Step one: finish the autumn wool. Step two: survive the house-sized cat. Step three: dark chocolate and a hardcover in bed.',
  'He is sitting on my Christmas books like he owns the reading nook. Honestly? Respect.',
  'Iceland really said “cozy books and hot cocoa, plus a giant fashion-police cat” and called it a holiday.',
  'Touch the chocolate bar without wearing new socks and I am not legally responsible for what happens next.',
  'Amber eyes locked on your ankles. Hope Santa came through with at least one fresh pair.',
]

// Every 4th click: real, verified Jólabókaflóð & Jólakötturinn facts.
export const YULECAT_FACTS: string[] = [
  'Real fact: Iceland’s Jólabókaflóð (“Christmas Book Flood”) began in 1944 during WWII because paper was one of the few commodities not rationed, so everyone gifted books.',
  'Real fact: every November since 1944, Iceland’s book trade mails Bókatíðindi (“Book Bulletin”) to every household in the country so families can order Christmas books.',
  'Real fact: the Yule Cat (Jólakötturinn) first appeared in print in Jón Árnason’s 1862 folklore collection — as a farm-worker threat to get the autumn wool processed before Christmas.',
  'Real fact: poet Jóhannes úr Kötlum cemented the Yule Cat as a Christmas staple in his 1932 collection Jólin koma (“Christmas is Coming”), alongside Grýla and the Yule Lads.',
  'Real fact: on Christmas Eve in Iceland, people open their books and start reading right away with hot chocolate or jólaöl (non-alcoholic Christmas malt-and-orange ale).',
  'Real fact: in 2018, Reykjavík put up a 5-meter (16-foot) iron sculpture of the Yule Cat in the city’s central square — just in case anyone forgot to buy socks.',
]

export const YULECAT_PURR_LINE =
  'Click 13 — Jólakötturinn inspected my brand-new fair-isle socks, gave one slow blink, and curled up purring on the hardcovers. Officially safe until next December.'

// What Hana says on click number n (1-based this visit).
export function yuleCatLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 13) return YULECAT_PURR_LINE
  if (c % 4 === 0) return YULECAT_FACTS[(c / 4 - 1) % YULECAT_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 13 && i % 4 !== 0) k++
  return YULECAT_LINES[k % YULECAT_LINES.length]
}

// t: seconds; since: seconds since last click; purring: true once click 13 earned the cat's approval.
export function drawYuleCat(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  purring: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))
  const pulse = since >= 0 && since < 2.0 ? Math.sin((since / 2.0) * Math.PI) : 0

  ctx.save()

  // Tiny gold ribbon bow on the top hardcover beside the cat.
  const rib = pt(0.39, 0.22, 0.255)
  ctx.strokeStyle = 'rgba(228, 178, 66, 0.95)'
  ctx.lineWidth = 1.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(rib[0] - 3.2, rib[1] - 1.2)
  ctx.lineTo(rib[0] + 3.2, rib[1] + 1.2)
  ctx.moveTo(rib[0] - 2.6, rib[1] + 1.5)
  ctx.lineTo(rib[0] + 2.6, rib[1] - 1.5)
  ctx.stroke()

  // Subtle curved black tail curling off the back of the book stack and gently flicking.
  const tailBase = pt(0.34, 0.14, 0.34)
  const flick = reduced ? 0 : Math.sin(t * 2.1) * 2.2 + pulse * 3.0
  const tailMid = pt(0.44, 0.08, 0.44)
  const tailTip = pt(0.48, 0.13, 0.56)
  ctx.strokeStyle = 'rgba(28, 28, 34, 0.96)'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(tailBase[0], tailBase[1])
  ctx.quadraticCurveTo(tailMid[0] + flick * 0.5, tailMid[1], tailTip[0] + flick, tailTip[1] - Math.abs(flick) * 0.2)
  ctx.stroke()

  // Glowing amber Yule Cat eyes (blink briefly every ~4.6s; slow happy squint when purring).
  const blinkPhase = reduced ? 1 : t % 4.6
  const isBlinking = !reduced && blinkPhase > 4.44
  const eyeL = pt(0.14, 0.18, 0.53)
  const eyeR = pt(0.14, 0.27, 0.53)

  if (purring || isBlinking) {
    ctx.strokeStyle = purring ? 'rgba(255, 206, 84, 0.95)' : 'rgba(245, 182, 56, 0.85)'
    ctx.lineWidth = 1.4
    for (const e of [eyeL, eyeR]) {
      ctx.beginPath()
      ctx.arc(e[0], e[1] + 0.6, 1.8, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
    }
  } else {
    const r = 1.6 + pulse * 0.7
    if (pulse > 0.05) {
      ctx.fillStyle = 'rgba(255, 198, 66, ' + (pulse * 0.35).toFixed(3) + ')'
      for (const e of [eyeL, eyeR]) {
        ctx.beginPath()
        ctx.arc(e[0], e[1], r + 2.4, 0, TAU)
        ctx.fill()
      }
    }
    ctx.fillStyle = 'rgba(255, 196, 54, 0.98)'
    for (const e of [eyeL, eyeR]) {
      ctx.beginPath()
      ctx.arc(e[0], e[1], r, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(24, 18, 16, 0.9)'
      ctx.fillRect(e[0] - 0.35, e[1] - r * 0.7, 0.7, r * 1.4)
      ctx.fillStyle = 'rgba(255, 196, 54, 0.98)'
    }
  }

  // Click feedback: golden approval sparkles (and extra warm purr sparkles after click 13).
  if (pulse > 0.05 && !reduced) {
    const count = purring ? 6 : 3
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + t * 2.2
      const lift = (1 - pulse) * 0.14
      const p = pt(0.24 + Math.cos(a) * 0.16, 0.22 + Math.sin(a) * 0.1, 0.62 + lift)
      ctx.fillStyle = purring
        ? 'rgba(255, 224, 130, ' + (pulse * 0.9).toFixed(3) + ')'
        : 'rgba(255, 196, 72, ' + (pulse * 0.85).toFixed(3) + ')'
      ctx.beginPath()
      ctx.arc(p[0], p[1], purring ? 1.8 : 1.4, 0, TAU)
      ctx.fill()
    }
  }

  ctx.restore()
}

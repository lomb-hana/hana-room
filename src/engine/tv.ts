// Hana's retro TV: click it to flip channels. Every channel is a made-up show she has
// opinions about. Static kind, no drawing here; just a toast with the channel and her take.
// Flipping a lot gets you a remote-hog line.
//
// In Hana's room the TV instead plays a tiny duck-hunt moment on its screen (see
// drawTvHunt below): an original pixel duck flies across a pixel sky, the screen does the
// light-gun routine (a black frame, then a white box where the duck was), and the duck
// either drops or flies off. Every fourth shot is a real NES Zapper / CRT fact; the 12th
// shot is Hana "cheating" by aiming at the lamp, which the black frame catches.

import { type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const TV_KIND = 'retro-tv'

export const TV_CHANNELS: string[] = [
  'Ch 2: A cooking show where every recipe somehow ends as soup. Honestly? Respect.',
  'Ch 3: Weather guy standing in front of a map pointing at nothing. Peak television.',
  'Ch 4: Nature doc about a crab who keeps losing his shell. Relatable, sadly.',
  'Ch 5: Infomercial for a blanket with sleeves. I already own two. No notes.',
  'Ch 7: Late-night jazz over a fish tank. This is the only channel that understands me.',
  'Ch 8: Home makeover show. They painted the brick white. I\u2019m calling the police.',
  'Ch 9: Game show where nobody knows the answers, including the host. Iconic.',
  'Ch 11: Static. Somehow still better than half the stuff on 4.',
  'Ch 12: Soap opera. Somebody just slapped their evil twin. Leave it here, I need to know.',
  'Ch 13: Channel that only plays a holiday jingle. It\u2019s in my head now. Thanks for that.',
]
export const HOG_LINE = 'Fifteen flips. Give me the remote. You\u2019re not allowed to hold it anymore.'

export function tvLine(flips: number): string {
  if (flips === 15) return HOG_LINE
  return TV_CHANNELS[(flips - 1) % TV_CHANNELS.length]
}

// Duck hunt on Hana's TV.
export const HUNT_LINES: string[] = [
  'Pew. One eye closed, tongue out. That\u2019s proper form.',
  'The duck flew off. I\u2019m blaming the wind, the lighting, and you.',
  'This TV is a chunky beige CRT because I have taste. And because the gun is picky.',
  'Hit! The duck is now falling with great dignity.',
  'Miss. Don\u2019t look at me like that. The duck was doing evasive maneuvers.',
  'Somewhere a pixel dog is waiting to laugh at you. I didn\u2019t draw him. He\u2019s shy.',
  'Fun fact about me: I have never once shot the dog. Morally.',
]

// Every 4th shot: real, verified Zapper / CRT facts.
export const HUNT_FACTS: string[] = [
  'Real fact: the Zapper doesn\u2019t shoot anything. It\u2019s a light sensor in the barrel that only reads how bright the spot it\u2019s aimed at is.',
  'Real fact: pull the trigger and the screen goes black for a frame, then a white box appears where the duck was. Dark, then bright, means a hit.',
  'Real fact: that black frame is the anti-cheat. Aim at a lamp and the sensor sees light when the screen is black, so the shot gets thrown out.',
  'Real fact: it only works on a CRT. Flat screens lag behind while they process the picture, so the white box shows up after the gun already checked.',
  'Real fact: Duck Hunt came out for the Famicom in Japan on April 21, 1984, and in North America on October 18, 1985, the day the Zapper launched there.',
  'Real fact: with two ducks up, each one flashes white on its own frame, so the gun can tell which duck you hit by when the flash arrived.',
]

export const LAMP_LINE = 'Twelfth shot. Fine, I aimed at the lamp. The black frame snitched on me. The TV is a narc.'

// Did shot number n hit? Easter egg shots never do.
export function huntHit(n: number): boolean {
  const c = Math.max(1, n)
  if (c === 12) return false
  return c % 3 !== 0
}

export function huntLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 12) return LAMP_LINE
  if (c % 4 === 0) return HUNT_FACTS[(c / 4 - 1) % HUNT_FACTS.length]
  const k = c - 1 - Math.floor(c / 4) - (c > 12 ? 1 : 0)
  return HUNT_LINES[k % HUNT_LINES.length]
}

export const HUNT_S = 3.4

const SW = 64
const SH = 48
let buf: HTMLCanvasElement | null = null

// Original pixel duck, 10x7: b body, h head, e eye, k beak, w wing.
const DUCK = [
  '......hh..',
  '......hehk',
  '......hh..',
  '.b....bb..',
  'bbwwbbbb..',
  '.bwwbbb...',
  '..bbbb....',
]
const DUCK_COL: Record<string, string> = { b: '#3f8f4a', h: '#2f7a3c', e: '#ffffff', k: '#f2c230', w: '#8fd07a' }

function px(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c
  g.fillRect(Math.round(x), Math.round(y), w, h)
}

function duck(g: CanvasRenderingContext2D, x: number, y: number, flap: boolean, falling: boolean) {
  for (let r = 0; r < DUCK.length; r++) {
    for (let c = 0; c < DUCK[r].length; c++) {
      const ch = DUCK[r][c]
      if (ch === '.') continue
      let rr = r
      let cc = c
      if (falling) { rr = DUCK[r].length - 1 - c; cc = r } // tipped over on the way down
      if (flap && ch === 'w') rr -= 2
      px(g, x + cc, y + rr, 1, 1, DUCK_COL[ch])
    }
  }
}

// Draws the hunt picture for shot n at time s (seconds since the click) into the buffer.
function picture(n: number, s: number, reduced: boolean): HTMLCanvasElement {
  if (!buf) {
    buf = document.createElement('canvas')
    buf.width = SW
    buf.height = SH
  }
  const g = buf.getContext('2d')!
  const hit = huntHit(n)
  const lamp = n === 12
  const dir = n % 2 === 0 ? -1 : 1
  // Timeline: 0-1.0 duck flies in; 1.0-1.15 black frame; 1.15-1.35 white target box; 1.35-3.4 result.
  const flyT = Math.min(s, 1.0)
  const baseX = dir > 0 ? 4 + flyT * 26 : 50 - flyT * 26
  const baseY = 12 + (reduced ? 0 : Math.round(Math.sin(flyT * 9) * 2))
  if (s >= 1.0 && s < 1.15 && !reduced) {
    px(g, 0, 0, SW, SH, '#000000')
    return buf
  }
  if (s >= 1.15 && s < 1.35) {
    px(g, 0, 0, SW, SH, '#000000')
    if (!lamp) px(g, baseX - 2, baseY - 2, 14, 11, '#ffffff')
    return buf
  }
  // Sky, bush, grass.
  px(g, 0, 0, SW, SH, '#5aa9e6')
  px(g, 0, 36, SW, 12, '#6cc04a')
  px(g, 0, 36, SW, 1, '#3f8f4a')
  px(g, 44, 31, 14, 5, '#3f8f4a')
  px(g, 47, 29, 8, 3, '#3f8f4a')
  px(g, 6, 6, 9, 2, '#e8f4ff')
  px(g, 8, 5, 5, 1, '#e8f4ff')
  if (s < 1.0) {
    duck(g, baseX, baseY, !reduced && Math.floor(s * 8) % 2 === 0, false)
  } else if (lamp) {
    // The lamp she aimed at instead: it glows smugly.
    px(g, 28, 8, 8, 5, '#f6e27a')
    px(g, 31, 13, 2, 16, '#b8b0a0')
    px(g, 28, 29, 8, 2, '#b8b0a0')
  } else if (hit) {
    const fall = reduced ? 18 : Math.min(22, (s - 1.35) * 22)
    if (fall < 22) duck(g, baseX, baseY + fall, false, true)
    else {
      px(g, baseX + 1, 34, 8, 2, '#3f8f4a')
    }
  } else {
    const away = reduced ? 0 : (s - 1.35) * 30
    const x = baseX + dir * away
    if (x > -10 && x < SW) duck(g, x, baseY - away * 0.5, !reduced && Math.floor(s * 8) % 2 === 0, false)
  }
  // Little score pips at the bottom.
  for (let k = 0; k < 5; k++) px(g, 3 + k * 4, 43, 2, 2, k < Math.min(5, n % 6) ? '#ffffff' : '#2f6b2a')
  return buf
}

// since: seconds since the last shot (negative or big if none). Shows nothing once the moment is over.
// Hana's TV faces away from the camera (its back is what you see), so the hunt plays on a
// little floating picture that pops up just above the set, like the screen turned around to show you.
export function drawTvHunt(H: Hand, item: Item, kind: Kind, n: number, since: number, reduced: boolean) {
  if (n <= 0 || since < 0 || since > HUNT_S) return
  const pl = placer(item.at, sizeOf(kind, item))
  const [w, d] = sizeOf(kind, item)
  const top = kind.height ?? 0.98
  const [cxp, cyp] = H.p(...pl.W(w / 2, d / 2, top))
  const img = picture(n, since, reduced)
  const k = 1.05
  const iw = img.width * k
  const ih = img.height * k
  const x = cxp - iw / 2
  const y = cyp - ih - 26
  const cx = H.ctx()
  const fade = reduced ? 1 : Math.min(1, since / 0.15, (HUNT_S - since) / 0.3)
  cx.save()
  cx.globalAlpha = Math.max(0, fade)
  // Little stand line down to the TV.
  cx.strokeStyle = '#3a332c'
  cx.lineWidth = 1.5
  cx.beginPath()
  cx.moveTo(cxp, y + ih + 4)
  cx.lineTo(cxp, cyp - 2)
  cx.stroke()
  // Beige frame like the TV's own case.
  cx.fillStyle = '#3a332c'
  cx.fillRect(x - 6, y - 6, iw + 12, ih + 12)
  cx.fillStyle = '#d9ccb0'
  cx.fillRect(x - 4, y - 4, iw + 8, ih + 8)
  cx.imageSmoothingEnabled = false
  cx.drawImage(img, x, y, iw, ih)
  cx.restore()
}

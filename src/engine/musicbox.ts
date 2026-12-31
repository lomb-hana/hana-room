// Hana's Auld Lang Syne music box: an original plum-and-brass music box on a small stand.
import type { Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const MUSICBOX_KIND = 'auld-lang-syne-box'
const BEAT = 0.34

// Traditional public-domain tune, transcribed in relative notation in F major.
const SCORE = "c4 f4. f8 f4 a4 g4. f8 g4 a4 f4. f8 a4 c4 d2. d4 c4. a8 a4 f4 g4. f8 g4 a4 f4. d8 d4 c4 f2. d'4 c4. a8 a4 f4 g4. f8 g4 d'4 c4. a8 a4 c4 d2. d4 c4. a8 a4 f4 g4. f8 g4 a4 f4. d8 d4 c4 f2."

function transcribe() {
  const steps = [0, 2, 4, 5, 7, 9, 11]
  let prev = 35 // C5 in diatonic steps: octave 5 * 7
  let beat = 0
  return SCORE.split(' ').map((token) => {
    const m = token.match(/^([a-g])('?)(\d)(\.?)$/)!
    const letter = (m[1].charCodeAt(0) - 97 + 5) % 7 // 0 = C
    let best = Math.floor(prev / 7) * 7 + letter
    for (const candidate of [best - 7, best, best + 7]) {
      if (Math.abs(candidate - prev) < Math.abs(best - prev)) best = candidate
    }
    if (m[2]) best += 7
    prev = best
    const midi = 12 * (Math.floor(best / 7) + 1) + steps[letter]
    const beats = (4 / Number(m[3])) * (m[4] ? 1.5 : 1)
    const note = { midi, start: beat * BEAT, duration: beats * BEAT }
    beat += beats
    return note
  })
}

export const AULD_NOTES = transcribe()
const last = AULD_NOTES[AULD_NOTES.length - 1]
export const MUSICBOX_DURATION = last.start + last.duration + 0.8

const LINES: readonly string[] = [
  'Winding up the music box. You handle the swaying, I know every note.',
  '"For auld lang syne" means "for old times\' sake". See, now you know one whole phrase.',
  'Humming confidently is a perfectly valid way to sing the second verse.',
  'This little box never forgets the lyrics. Mostly because it doesn\'t have any.',
  'Save me a cup of kindness. No drama, just a very good cup.',
  'Grab hands, cross arms, try not to elbow your neighbor. It\'s tradition.',
]

const FACTS: readonly string[] = [
  'Real Auld Lang Syne fact: Robert Burns sent his version to the Scots Musical Museum in 1788, saying he had taken the old song down from an old man.',
  'Real Auld Lang Syne fact: Burns first paired the words with an older tune, which he considered mediocre. Today\'s familiar melody was first documented with them in 1799.',
  'Real Auld Lang Syne fact: Guy Lombardo and his Royal Canadians made this the American New Year\'s song through radio broadcasts beginning in 1929.',
  'Real Auld Lang Syne fact: In Japan this melody is "Hotaru no Hikari", a farewell song also played to tell customers that shops are closing.',
]

export function musicBoxLine(n: number): string {
  const c = ((Math.max(1, Math.floor(n)) - 1) % 6) + 1
  const cycle = Math.floor((Math.max(1, Math.floor(n)) - 1) / 6)
  if (c === 6) return 'Midnight! Happy New Year. Here\'s to old friends, old songs, and remembering at least the chorus.'
  if (c === 3 || c === 5) return FACTS[(cycle * 2 + (c === 3 ? 0 : 1)) % FACTS.length]
  const free = [1, 2, 4]
  return LINES[(free.indexOf(c) + cycle * 3) % LINES.length]
}

type P = readonly [number, number] | number[]

export function drawMusicBox(H: Hand, item: Item, kind: Kind, since: number, midnight: boolean, reduced: boolean) {
  const [w, d] = sizeOf(kind, item)
  const pl = placer(item.at, [w, d])
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number): P => H.p(...pl.W(u, v, z))
  const active = since >= 0 && since < MUSICBOX_DURATION
  const open = active ? (reduced ? 1 : Math.max(0, Math.min(1, since / 0.4, (MUSICBOX_DURATION - since) / 0.5))) : 0
  const showMidnight = midnight && active && since < 4.5

  const poly = (points: P[], fill: string) => {
    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = 'rgba(40, 25, 42, 0.78)'
    ctx.lineWidth = 0.65
    ctx.stroke()
  }
  const line = (points: P[], color: string, width = 0.7) => {
    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])))
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  const box = (u: number, v: number, z: number, bw: number, bd: number, h: number, top: string, left: string, right: string) => {
    poly([pt(u + bw, v, z), pt(u + bw, v + bd, z), pt(u + bw, v + bd, z + h), pt(u + bw, v, z + h)], right)
    poly([pt(u, v + bd, z), pt(u + bw, v + bd, z), pt(u + bw, v + bd, z + h), pt(u, v + bd, z + h)], left)
    poly([pt(u, v, z + h), pt(u + bw, v, z + h), pt(u + bw, v + bd, z + h), pt(u, v + bd, z + h)], top)
  }
  const star = (cx: number, cy: number, r: number, fill: string) => {
    const points: P[] = []
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4
      const rr = i % 2 === 0 ? r : r * 0.35
      points.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr])
    }
    poly(points, fill)
  }

  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const floor = pt(w / 2, d / 2, 0)
  ctx.beginPath()
  ctx.ellipse(floor[0] + 1, floor[1] + 1, 16, 8, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(40, 25, 35, 0.18)'
  ctx.fill()

  // Walnut stand with brass-tipped feet.
  box(0.12, 0.12, 0, 0.46, 0.36, 0.05, '#8d6046', '#6e4938', '#56382f')
  box(0.29, 0.24, 0.05, 0.12, 0.12, 0.40, '#9b6c4d', '#7d543e', '#5d3d32')
  box(0.26, 0.21, 0.12, 0.18, 0.18, 0.04, '#e8c77c', '#cda552', '#a8833c')
  box(0.02, 0.03, 0.45, 0.66, 0.54, 0.06, '#a87955', '#805742', '#604234')

  const u0 = 0.09, u1 = 0.61, v0 = 0.10, v1 = 0.50, z0 = 0.51, z1 = 0.72
  // Hinged lid: closed it covers the box; open it rises behind it.
  const angle = open * 1.82
  const lidV = v0 + Math.cos(angle) * (v1 - v0)
  const lidZ = z1 + Math.sin(angle) * (v1 - v0)
  const drawLid = () => {
    const inner = open > 0.48
    poly([pt(u0, v0, z1), pt(u1, v0, z1), pt(u1, lidV, lidZ), pt(u0, lidV, lidZ)], inner ? '#3f466f' : '#9b5d86')
    const inset = (s: number, q: number): P => pt(u0 + 0.05 + s * (u1 - u0 - 0.1), v0 + (lidV - v0) * q, z1 + (lidZ - z1) * q + 0.005)
    const border = [inset(0, 0.12), inset(1, 0.12), inset(1, 0.88), inset(0, 0.88)]
    line([...border, border[0]], '#e5c27a', 0.75)
    const c = inset(0.5, 0.5)
    // Crescent moon inlay.
    ctx.save()
    ctx.translate(c[0], c[1])
    ctx.fillStyle = '#f0d38e'
    ctx.beginPath()
    ctx.arc(0, 0, inner ? 3.1 : 2.2, 0.5, Math.PI * 1.65)
    ctx.quadraticCurveTo(-0.5, -0.5, Math.cos(0.5) * (inner ? 3.1 : 2.2), Math.sin(0.5) * (inner ? 3.1 : 2.2))
    ctx.fill()
    ctx.restore()
    for (const s of [0.2, 0.8]) {
      const p = inset(s, 0.48)
      star(p[0], p[1], 1.5, '#f0d38e')
    }
  }
  if (open > 0.48) drawLid()

  box(u0, v0, z0, u1 - u0, v1 - v0, z1 - z0, '#a46591', '#875078', '#663b60')
  line([pt(u0, v1, z0 + 0.03), pt(u1, v1, z0 + 0.03), pt(u1, v0, z0 + 0.03)], '#e1bd73', 0.9)
  line([pt(u0, v1, z1 - 0.025), pt(u1, v1, z1 - 0.025), pt(u1, v0, z1 - 0.025)], '#e1bd73', 0.7)
  // Front brass plaque.
  poly([pt(0.29, v1, 0.57), pt(0.41, v1, 0.57), pt(0.41, v1, 0.66), pt(0.29, v1, 0.66)], '#e7c783')

  if (open > 0.48) {
    poly([pt(u0 + 0.035, v0 + 0.035, z1), pt(u1 - 0.035, v0 + 0.035, z1), pt(u1 - 0.035, v1 - 0.035, z1), pt(u0 + 0.035, v1 - 0.035, z1)], '#442c49')
    // Brass pinned cylinder and silver comb.
    box(0.17, 0.19, z1, 0.35, 0.12, 0.055, '#f0cf82', '#c49b4b', '#9e7435')
    for (let i = 0; i < 7; i++) {
      const phase = reduced ? i : i * 1.7 + since * 5
      const q = (Math.sin(phase) + 1) / 2
      const p = pt(0.19 + i * 0.05, 0.20 + q * 0.10, z1 + 0.058)
      ctx.fillStyle = '#fff3ca'
      ctx.fillRect(p[0] - 0.45, p[1] - 0.45, 0.9, 0.9)
    }
    for (let i = 0; i < 9; i++) {
      const u = 0.18 + i * 0.038
      line([pt(u, 0.33, z1 + 0.01), pt(u, 0.44, z1 + 0.01)], '#e5e0d7', 0.65)
    }
  } else {
    drawLid()
  }

  // Winding crank on the right side.
  const spin = active && !reduced ? since * 4 : 0.4
  const axle = pt(u1, 0.30, 0.62)
  const outer: P = [axle[0] + 3.5, axle[1] - 1.5]
  const end: P = [outer[0] + Math.cos(spin) * 2.4, outer[1] + Math.sin(spin) * 2.8]
  line([axle, outer, end], '#7c5928', 1.7)
  line([axle, outer, end], '#ecc875', 0.9)

  if (active && !reduced) {
    ctx.save()
    ctx.font = 'bold 7px sans-serif'
    ctx.textAlign = 'center'
    for (let i = 0; i < 3; i++) {
      const p = (since * 0.55 + i / 3) % 1
      const origin = pt(0.35, 0.30, 0.95)
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9
      ctx.fillStyle = i === 1 ? '#b47b2e' : '#824c79'
      ctx.fillText(i === 1 ? '♫' : '♪', origin[0] + 7 + i * 3 + Math.sin(p * 5 + i) * 2, origin[1] - p * 16)
    }
    ctx.restore()
  }

  if (showMidnight) {
    ctx.save()
    ctx.globalAlpha *= Math.max(0, Math.min(1, (4.5 - since) / 0.5))
    const origin = pt(0.35, 0.30, 1.15)
    const cx = origin[0], cy = origin[1] - 7
    ctx.beginPath()
    ctx.arc(cx, cy, 5.8, 0, Math.PI * 2)
    ctx.fillStyle = '#fff4d8'
    ctx.fill()
    ctx.strokeStyle = '#c59c46'
    ctx.lineWidth = 1.1
    ctx.stroke()
    line([[cx, cy], [cx, cy - 4]], '#3c3154', 0.9)
    line([[cx, cy], [cx + 0.8, cy - 3]], '#3c3154', 1.1)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3
      const r = reduced ? 12 : 10 + Math.min(1, since / 0.7) * 4
      star(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.65, reduced ? 1.6 : 1.3 + 0.5 * Math.sin(since * 6 + i) ** 2, i % 2 ? '#f6d77d' : '#eaa3a0')
    }
    ctx.font = 'bold 6px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const label = 'Happy New Year!'
    const tw = ctx.measureText(label).width
    ctx.beginPath()
    ctx.roundRect(cx - tw / 2 - 3, cy - 23, tw + 6, 10, 3)
    ctx.fillStyle = '#fff7e1'
    ctx.fill()
    ctx.strokeStyle = '#c99c3e'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.fillStyle = '#593b65'
    ctx.fillText(label, cx, cy - 18)
    ctx.restore()
  }
  ctx.restore()
}

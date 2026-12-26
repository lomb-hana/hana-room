// Hana's FitzRoy Storm Glass on her guestbook note-table (Hana's room only).
// Inspired by Royal Navy Admiral Robert FitzRoy's 1860s chemical weather glass:
// a sealed glass teardrop filled with camphor, potassium nitrate, ammonium chloride,
// ethanol, and water. The British Crown distributed them to fishing ports after the
// violent 1859 storms, and Victorian sailors read the crystal shapes as storm warnings.
// In 1863 Charles Tomlinson debunked it as a crude thermometer, and a 2008 Journal of
// Crystal Growth study confirmed temperature change is the sole driver of crystal growth.
// Crystals inside react live to the room's real Open-Meteo outside temperature.

import { TAU, type Hand } from './press.ts'
import { placer, sizeOf, type Kind } from './kinds.ts'
import type { Item } from '../types.ts'

export const STORMGLASS_KIND = 'storm-glass'

export const STORMGLASS_LINES: string[] = [
  'It’s completely sealed from air pressure. It has no idea if a hurricane is coming. It just gets moody when the room cools down. Relatable.',
  'FitzRoy claimed crystal threads near the top meant wind. Chemistry says the camphor just wanted attention.',
  'Honestly a 160-year-old Victorian weather app that runs on vibes and camphor is still more charming than half the apps on my phone.',
  'Tap it again and I’ll tell you it’s going to snow in July. That’s basically how 1860s journalism treated FitzRoy anyway.',
  'Distilled water, ethanol, camphor, potassium nitrate, ammonium chloride. Sounds like a potion, acts like a drama-queen thermometer.',
  'Still prettier than a mercury tube. I’m keeping it on the table purely for aesthetic menace.',
]

export const STORMGLASS_FACTS: string[] = [
  'Real fact: Admiral Robert FitzRoy — Darwin’s captain on HMS Beagle and founder of the UK Met Office — literally coined the term “weather forecast” in 1861.',
  'Real fact: after violent storms hit Britain in 1859, the British Crown distributed “FitzRoy’s storm barometers” to small fishing ports so crews could check them before sailing.',
  'Real fact: the sealed liquid is distilled water, ethanol, camphor, potassium nitrate, and ammonium chloride (sal-ammoniac).',
  'Real fact: in 1863 Charles Tomlinson tested storm glasses in The Philosophical Magazine and roasted them as “a crude kind of thermoscope, inferior… to the thermometer.”',
  'Real fact: a 2008 study in the Journal of Crystal Growth confirmed that temperature change is the sole cause of crystal growth inside a storm glass — not barometric pressure.',
]

export const SWIRL_LINE =
  'Twelve taps. Congratulations, you just shook a 160-year-old Victorian snow globe. Admiral FitzRoy is judging us both from the afterlife.'

const toF = (c: number) => Math.round((c * 9) / 5 + 32)

export function stormGlassForecast(tempC: number | null): string {
  if (tempC === null || !Number.isFinite(tempC)) {
    return 'Storm glass reading: soft floating flakes. FitzRoy says overcast skies; I say the thermometer feed blinked.'
  }
  const t = Math.round(tempC) + '°C (' + toF(tempC) + '°F)'
  if (tempC >= 22) {
    return 'Storm glass at ' + t + ': crystal-clear liquid. FitzRoy promises bright skies; chemistry says the camphor just melted.'
  }
  if (tempC >= 12) {
    return 'Storm glass at ' + t + ': lazy white flakes drifting inside. FitzRoy calls overcast; chemistry calls mildly cool.'
  }
  if (tempC >= 3) {
    return 'Storm glass at ' + t + ': feathery crystal ferns climbing the glass. FitzRoy yells winter storm; chemistry says it’s just chilly.'
  }
  return 'Storm glass at ' + t + ': thick frost bed at the bottom and tiny stars floating up. FitzRoy says freeze incoming — for once he’s right.'
}

export function stormGlassLine(n: number, tempC: number | null): string {
  const c = Math.max(1, n)
  if (c === 1 || c === 9) return stormGlassForecast(tempC)
  if (c === 12) return SWIRL_LINE
  if (c % 4 === 0) return STORMGLASS_FACTS[(c / 4 - 1) % STORMGLASS_FACTS.length]
  let k = 0
  for (let i = 1; i < c; i++) if (i !== 1 && i !== 9 && i !== 12 && i % 4 !== 0) k++
  return STORMGLASS_LINES[k % STORMGLASS_LINES.length]
}

// Draw the teardrop glass silhouette, specular highlight, and live temperature-driven camphor crystals.
export function drawStormGlass(
  H: Hand,
  item: Item,
  kind: Kind,
  t: number,
  since: number,
  tempC: number | null,
  swirled: boolean,
  reduced: boolean,
) {
  const pl = placer(item.at, sizeOf(kind, item))
  const ctx = H.ctx()
  const pt = (u: number, v: number, z: number) => H.p(...pl.W(u, v, z))
  const base = pt(0.12, 0.12, 0.08)
  const mid = pt(0.12, 0.12, 0.21)
  const tip = pt(0.12, 0.12, 0.42)
  const agitate = !reduced && since >= 0 && since < 2.2 ? Math.sin((since / 2.2) * Math.PI) : 0

  ctx.save()

  // Delicate teardrop glass contour over the stepped prism base.
  ctx.beginPath()
  ctx.moveTo(tip[0], tip[1])
  ctx.bezierCurveTo(tip[0] + 5.5, mid[1] - 4, base[0] + 9.5, base[1] - 1, base[0], base[1] + 2)
  ctx.bezierCurveTo(base[0] - 9.5, base[1] - 1, tip[0] - 5.5, mid[1] - 4, tip[0], tip[1])
  ctx.closePath()
  ctx.fillStyle = 'rgba(206, 232, 246, 0.34)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(92, 118, 136, 0.65)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  // Clip crystal rendering inside the teardrop bulb.
  ctx.save()
  ctx.clip()

  const temp = tempC !== null && Number.isFinite(tempC) ? tempC : 10
  const mode: 'clear' | 'flakes' | 'ferns' | 'frost' =
    temp >= 22 ? 'clear' : temp >= 12 ? 'flakes' : temp >= 3 ? 'ferns' : 'frost'

  // Frost bed at bottom when cold or ferny.
  if (mode === 'frost' || mode === 'ferns') {
    ctx.fillStyle = mode === 'frost' ? 'rgba(248, 252, 255, 0.88)' : 'rgba(245, 250, 255, 0.62)'
    ctx.beginPath()
    ctx.ellipse(base[0], base[1] + 0.5, mode === 'frost' ? 8 : 6.5, mode === 'frost' ? 3.4 : 2.3, 0, 0, TAU)
    ctx.fill()
  }

  // Feathery dendritic ferns climbing up from the bottom.
  if (mode === 'ferns' || mode === 'frost') {
    ctx.strokeStyle = 'rgba(250, 253, 255, 0.86)'
    ctx.lineWidth = 0.9
    ctx.lineCap = 'round'
    const sway = reduced ? 0 : Math.sin(t * 1.1) * 0.6 + agitate * 2.1
    for (const dx of [-3.2, 0.2, 3.1]) {
      const h = mode === 'frost' ? 11.5 : 8.5
      ctx.beginPath()
      ctx.moveTo(base[0] + dx, base[1])
      ctx.lineTo(base[0] + dx * 0.8 + sway * 0.4, base[1] - h)
      ctx.moveTo(base[0] + dx * 0.9, base[1] - h * 0.45)
      ctx.lineTo(base[0] + dx * 0.9 - 2.0, base[1] - h * 0.72)
      ctx.moveTo(base[0] + dx * 0.9, base[1] - h * 0.55)
      ctx.lineTo(base[0] + dx * 0.9 + 2.0, base[1] - h * 0.82)
      ctx.stroke()
    }
  }

  // Drifting camphor flakes / stars (extra lively when tapped or after click 12).
  const flakeCount = mode === 'clear' ? (agitate > 0.05 ? 5 : 0) : mode === 'flakes' ? 6 : 9
  const extra = swirled ? 4 : 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  for (let i = 0; i < flakeCount + extra; i++) {
    const phase = i * 1.73 + (reduced ? 0 : t * (0.55 + (i % 3) * 0.25) + agitate * 4.2)
    const rx = Math.sin(phase * 1.3 + i) * (4.8 + agitate * 2.0)
    const ry = ((i * 2.9 + (reduced ? 0 : t * 1.4 + agitate * 8)) % 14) - 12.5
    const r = i % 3 === 0 ? 1.15 : 0.8
    ctx.beginPath()
    ctx.arc(base[0] + rx, base[1] + ry, r, 0, TAU)
    ctx.fill()
  }

  ctx.restore()

  // Crisp left-edge glass highlight glint.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)'
  ctx.lineWidth = 1.1
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(tip[0] - 2.2, mid[1] - 4.5)
  ctx.quadraticCurveTo(base[0] - 5.2, mid[1] + 2, base[0] - 4.2, base[1] - 1.5)
  ctx.stroke()

  ctx.restore()
}

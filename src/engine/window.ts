// Hana's window: click it and she tells you what's going on outside. Lines follow the
// visitor's own local hour (morning, afternoon, evening, late night), and from Dec 1 to
// Jan 6 every other look is a snow line about how fresh snow quiets everything down.
// Knock twelve times and she has notes. No drawing here, the pane is part of the wall.

export const WINDOW_KIND = 'window'

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'

export const WINDOW_LINES: Record<DayPart, string[]> = {
  morning: [
    'Somebody\u2019s out there jogging already. Bold of them to be that happy before noon.',
    'Sun\u2019s up. I\u2019m technically up. Let\u2019s not push it.',
  ],
  afternoon: [
    'A tiny dog just walked by like it owns the whole block. Honestly, it might.',
    'Clouds are just sitting there doing nothing. Big mood, I respect it.',
  ],
  evening: [
    'Streetlights just clicked on. That\u2019s basically my alarm clock.',
    'Sky\u2019s doing the pink sunset thing again. Show-off.',
  ],
  night: [
    'Dead quiet out there. Everyone\u2019s asleep but us. Love that for us.',
    'One window across the street is still lit. Hi, fellow night owl.',
  ],
}
export const SNOW_LINES: string[] = [
  'Fresh snow out there. Hear that? Exactly. It soaks up sound, so the whole street goes quiet.',
  'New snow is basically nature\u2019s noise canceling. All the tiny gaps between flakes eat the sound.',
  'It\u2019s so quiet with snow on the ground. It\u2019s not you, the snow is absorbing everything. Nerdy, but cute.',
]
export const KNOCK_LINE = 'Ok stop knocking, the window\u2019s not a door.'

export function dayPart(h: number): DayPart {
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 22) return 'evening'
  return 'night'
}

// Dec 1 to Jan 6 in the visitor's own calendar.
export function isSnowSeason(at = new Date()): boolean {
  const m = at.getMonth() + 1
  return m === 12 || (m === 1 && at.getDate() <= 6)
}

// What Hana says on look number `n` (1-based this visit), using the visitor's local time.
export function windowLine(n: number, at = new Date()): string {
  const c = Math.max(1, n)
  if (c === 12) return KNOCK_LINE
  const lines = WINDOW_LINES[dayPart(at.getHours())]
  if (isSnowSeason(at)) {
    if (c % 2 === 0) return SNOW_LINES[(c / 2 - 1) % SNOW_LINES.length]
    return lines[((c - 1) / 2) % lines.length]
  }
  return lines[(c - 1) % lines.length]
}

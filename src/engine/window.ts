// Hana's window: click it and she tells you what's going on outside. Lines follow the
// visitor's own local hour (morning, afternoon, evening, late night), and from Dec 1 to
// Jan 6 every other look is a snow line about how fresh snow quiets everything down.
// Knock twelve times and she has notes. No drawing here, the pane is part of the wall.
// In Hana's own room the window is her sunset grudge instead: 8 sky lines, every fourth
// look a real fact about why the earliest sunset isn't on the shortest day (equation of
// time; timeanddate.com, EarthSky, US Naval Observatory via earth.com/row2k), the twelfth
// look is still a knock, and the twenty-first look (Dec 21, get it) is the solstice line.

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

export const SKY_LINES: string[] = [
  'The sun is setting. It is the middle of the afternoon. I have filed a complaint.',
  'Sky\u2019s going orange-pink over the rooftops. Gorgeous. Still mad about the timing.',
  'That\u2019s the sun ducking behind the building across the street like it owes me money.',
  'Blue hour already. I had plans for the daylight. Okay, I didn\u2019t, but it could\u2019ve asked.',
  'One cloud is catching all the pink and acting like it did something. It did not.',
  'It\u2019s dark enough out there for the porch lights to kick on. It\u2019s not even dinner.',
  'The sky looks like a peach someone left on a radiator. Pretty. A little dramatic.',
  'Good news nobody told you: the sunset already turned the corner this month. It\u2019s getting later. Slowly. Smugly.',
]
export const SUNSET_FACTS: string[] = [
  'Real fact: around 40\u00b0N (Philly, Denver, Kansas City) the earliest sunset is around Dec 7\u20138, not on the Dec 21 solstice.',
  'Real fact: in December a solar day runs a little longer than 24 hours, so solar noon slides later on the clock. In Chicago it drifts from about 11:39 am on Dec 1 to 11:46 am by Dec 17.',
  'Real fact: the latest sunrise at 40\u00b0N doesn\u2019t come until about Jan 5. Mornings get worse after the solstice. Evenings already got better.',
  'Real fact: Earth is closest to the Sun on Jan 3, 2027 (UTC), about 147.1 million km away. Closer means faster in orbit, which is half of why the sunset math is weird.',
]
export const SOLSTICE_LINE = 'Twenty-one looks. Like Dec 21, the shortest day, which gets all the credit. Meanwhile the sunset already started coming back weeks ago. Nobody throws it a party.'

// Hana's own window, look number `n` (1-based this visit).
export function hanaWindowLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 12) return KNOCK_LINE
  if (c === 21) return SOLSTICE_LINE
  if (c % 4 === 0) return SUNSET_FACTS[(c / 4 - 1 - (c > 12 ? 1 : 0)) % SUNSET_FACTS.length]
  const k = c - 1 - Math.floor(c / 4) - (c > 21 ? 1 : 0)
  return SKY_LINES[k % SKY_LINES.length]
}

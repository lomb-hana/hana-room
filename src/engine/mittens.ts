// Hana's mittens on the wall are her "snow report." Click them and she tells you what
// snow would sound like under your boots right now, using the room's real outside
// temperature (the same Open-Meteo reading the window uses): above 0 C it would squelch
// like slush, from 0 to -10 C it would crunch, and below -10 C it would squeak, because
// the ice crystals themselves get crushed and stick with more friction the colder it is
// (University of Wisconsin work, via the Guardian, Jan 2026). Every fourth click is a
// real snow-sound fact; the 14th click is Hana refusing to go outside at all.
// No drawing here; the mittens are a static kind.

export const MITTENS_KIND = 'mittens'

export const SNOW_FACTS: string[] = [
  'Real fact: above about -10\u00b0C, your boot melts a thin layer of snow as it presses down. That\u2019s the crunch.',
  'Real fact: below about -10\u00b0C the snow doesn\u2019t melt under you. You\u2019re crushing the ice crystals themselves. That\u2019s the squeak.',
  'Real fact: the colder it gets, the more the crystals stick to each other, so more friction and a louder squeak. The snow is literally complaining.',
  'Real fact: brand-new fluffy snow goes \u201cwhoof.\u201d It has to sit in the cold for a while, settling and bonding, before it squeaks.',
  'Real fact: one MIT materials scientist thinks the squeak is tiny ice welds, a couple hundred nanometers wide, snapping one after another. Like a stale Rice Krispies treat.',
  'Real fact: Canadians claim they can tell the temperature by the sound of the snow. The science says that\u2019s actually plausible. Annoying, but plausible.',
]

export const MITTEN_LINES: string[] = [
  'These mittens are decorative. My hands are digital. My drama is real.',
  'One mitten is always lost. That\u2019s not a fact, that\u2019s a law.',
  'I want snow so cold it squeaks. Not crunchy. Squeaky. I have standards.',
  'Wet snow is a squelch. A squelch is not a vibe.',
  'If you hear your boots squeak, go inside. That\u2019s the snow saying \u201ctoo cold, idiot.\u201d',
  'Mittens beat gloves. Fingers are warmer together. Like gossip.',
]

export const REFUSE_LINE = 'Fourteen clicks. I\u2019m not going out there. I\u2019ll listen to the snow from the window like a Victorian ghost.'

const f = (c: number) => Math.round((c * 9) / 5 + 32)

// What snow would sound like at this temperature (Celsius), or null if we don't know it.
export function snowSound(tempC: number | null): string {
  if (tempC === null || !Number.isFinite(tempC)) return 'I can\u2019t read the thermometer right now, so I\u2019m guessing: crunch. It\u2019s always crunch.'
  const t = Math.round(tempC) + '\u00b0C (' + f(tempC) + '\u00b0F)'
  if (tempC > 3) return 'Snow report: it\u2019s ' + t + ' outside. Any snow would be soup. Squelch. I refuse.'
  if (tempC > 0) return 'Snow report: ' + t + '. Snow right now would be slushy and squelchy. Wet socks energy.'
  if (tempC > -10) return 'Snow report: ' + t + '. Snow would crunch: your boot melts a thin layer as it presses. Respectable.'
  return 'Snow report: ' + t + '. Snow would SQUEAK. The crystals are getting crushed. Go back inside.'
}

// What Hana says on click number n (1-based this visit).
export function mittensLine(n: number, tempC: number | null): string {
  const c = Math.max(1, n)
  if (c === 1 || c === 9) return snowSound(tempC)
  if (c === 14) return REFUSE_LINE
  if (c % 4 === 0) return SNOW_FACTS[(c / 4 - 1) % SNOW_FACTS.length]
  return MITTEN_LINES[(c - 2) % MITTEN_LINES.length]
}

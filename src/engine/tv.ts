// Hana's retro TV: click it to flip channels. Every channel is a made-up show she has
// opinions about. Static kind, no drawing here; just a toast with the channel and her take.
// Flipping a lot gets you a remote-hog line.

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

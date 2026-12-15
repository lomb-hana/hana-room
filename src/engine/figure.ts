// Hana's little desk figure: click it and it hums whatever song is stuck in its tiny head.
// Every fourth click is a real earworm-research fact (Jakubowski et al. 2016, APA journal
// Psychology of Aesthetics, Creativity and the Arts; Western Washington University puzzles;
// the gum study). The twelfth click, Hana hands it a stick of gum. No drawing here.

export const FIGURE_KIND = 'anime-figure'

export const HUM_LINES: string[] = [
  'The figure is humming. It\u2019s the same four notes. It has been the same four notes since Thursday.',
  'It\u2019s doing the jingle from a mattress commercial. Nobody here has bought a mattress. Nobody here sleeps on one.',
  'Now it\u2019s humming the hold music from a phone call I hung up on in October. It kept it. Out of spite.',
  'It hums one line of a Christmas song, stops, and starts the same line again. It doesn\u2019t know the second line. Neither do you.',
  'That\u2019s the Tetris theme. At this volume it sounds like a threat.',
  'It switched to my record player\u2019s last song, but slower and more emotional. Nobody asked for the cover.',
  'Humming the Wii Shop music. Respect, honestly.',
  'It\u2019s doing the microwave beep as a melody. Four beeps, with feeling. I hate that I hear it now too.',
]
export const FACT_LINES: string[] = [
  'Real science: a 2016 study asked 3,000 people for their earworms. The sticky ones are usually faster, with a common melody shape and one weird leap or repeat.',
  'The most common earworm shape goes up and then comes back down, like \u201cTwinkle, Twinkle, Little Star.\u201d Your brain was trained for this in daycare.',
  'Western Washington University tried curing earworms with puzzles. Five-letter anagrams worked best. Sudoku only helped at the right difficulty.',
  'One study found chewing gum for a few minutes cuts down a stuck song. Your jaw and your inner choir share a room, apparently.',
]
export const GUM_LINE = 'That\u2019s twelve. I\u2019m giving it a stick of gum. Science says it works. It\u2019s chewing. It\u2019s chewing in rhythm. It\u2019s chewing the jingle. Never mind.'

// What the figure does on click number n (1-based this visit).
export function figureLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 12) return GUM_LINE
  if (c % 4 === 0) return FACT_LINES[(c / 4 - 1) % FACT_LINES.length]
  const k = c - 1 - Math.floor(c / 4) - (c > 12 ? 1 : 0)
  return HUM_LINES[k % HUM_LINES.length]
}

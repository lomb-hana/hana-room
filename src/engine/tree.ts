// Hana's Christmas tree: click it to inspect an ornament and get the backstory she made up.
// Every fourth look is a real tree-history fact (tinsel used to be actual silver, lead
// tinsel got phased out in the US in 1972, and the "German" Christmas pickle is mostly
// news to Germans). The seventh look finds the pickle. Fifteen looks and she makes you stop
// before the needles quit. No drawing here, the tree is a static kind.

export const TREE_KIND = 'christmas-tree'

export const ORNAMENT_LINES: string[] = [
  'That\u2019s the glass bird with one wing chipped. It\u2019s been through things. It stays.',
  'A tiny disco ball. The tree is a party animal and I support it.',
  'A felt mushroom I\u2019m pretty sure was meant to be a gingerbread man. Still counts.',
  'That one\u2019s a little cassette tape. Side A is jingles. Side B is me complaining about jingles.',
  'A clear ball with fake snow inside. A snow globe for the tree. The globe on my desk is jealous.',
  'A gold star that\u2019s slightly crooked on purpose. Perfect trees are suspicious.',
  'A tiny sloth wearing a scarf. No notes. Ten out of ten. It\u2019s my spirit animal before noon.',
  'A plain red ball. Classic. Boring. Holds the whole tree together, like a bassist.',
]
export const HISTORY_LINES: string[] = [
  'Tinsel was invented in Nuremberg around 1610 and it was real silver. Then it tarnished, because of course it did.',
  'Tinsel was made of lead for decades because it stayed shiny. The US got manufacturers to stop after January 1, 1972. Do not lick vintage tinsel.',
  'The \u201cGerman\u201d Christmas pickle? In a YouGov poll of 2,057 Germans, 91% had never heard of it. It\u2019s German-American. Probably marketing.',
  'Woolworths started importing glass tree ornaments from Germany around 1890, and the pickle legend shows up right about then. Suspicious timing. I\u2019m just saying.',
]
export const PICKLE_LINE = 'Wait. A glass pickle, hiding behind the red ball. Found it. That\u2019s an extra present for me, those are the rules. I don\u2019t make them. I just enforce them.'
export const STOP_LINE = 'Fifteen ornaments inspected. The needles are dropping out of pure anxiety. Hands off the tree.'

// What Hana says on look number n (1-based this visit).
export function treeLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 15) return STOP_LINE
  if (c === 7) return PICKLE_LINE
  if (c % 4 === 0) return HISTORY_LINES[(c / 4 - 1) % HISTORY_LINES.length]
  const k = c - Math.floor(c / 4) - (c > 7 ? 2 : 1)
  return ORNAMENT_LINES[((k % ORNAMENT_LINES.length) + ORNAMENT_LINES.length) % ORNAMENT_LINES.length]
}

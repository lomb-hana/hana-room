// The presents under Hana's tree: click the pile to shake one and she guesses what's in it.
// Every fourth shake she drops a fact about why waiting for a gift is the best part
// (anticipation research). Shake fifteen and she cuts you off before you ruin it.
// No drawing here, the pile is a static kind.

export const GIFTS_KIND = 'gift-pile'

export const SHAKE_LINES: string[] = [
  '*shake shake* Soft and floppy. Socks. It\u2019s always socks. I\u2019m acting surprised anyway.',
  'Something rattles in there. Either a puzzle or something broke in shipping. Thrilling either way.',
  'Heavy, square, and silent. A book. I can smell the vanilla through the paper. Kidding. Mostly.',
  'This one sloshes. Who wraps a liquid? Respect the chaos.',
  'Light as air. Either a gift card or an empty box as a prank. Both are valid.',
  'This one\u2019s wrapped in six layers of tape. That\u2019s not a gift, that\u2019s a vault.',
  'Lumpy and badly wrapped. Okay, that one\u2019s from me. Don\u2019t judge the craftsmanship.',
  'It jingles. If it\u2019s a cat toy, I don\u2019t have a cat. Somebody knows something I don\u2019t.',
]
export const WAIT_LINES: string[] = [
  'Fun fact: people are happiest in the weeks before a vacation, not after. Waiting is the good part.',
  'Studies say imagining a future event hits harder than remembering a past one. So no peeking. I\u2019m protecting your joy.',
  'Researchers call it rosy prospection: we picture things better than they turn out. The box is always cooler closed.',
  'Getting the gift is a spike. Wondering about it is a whole month of fun. Do the math.',
]
export const STOP_LINE = 'Fifteen shakes. Put it down. You\u2019re speedrunning the only good part of December.'

// What Hana says on shake number `n` (1-based this visit). Every fourth shake is a waiting fact.
export function giftLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 15) return STOP_LINE
  if (c % 4 === 0) return WAIT_LINES[(c / 4 - 1) % WAIT_LINES.length]
  const k = c - Math.floor(c / 4) - 1
  return SHAKE_LINES[k % SHAKE_LINES.length]
}

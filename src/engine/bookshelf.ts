// Hana's bookshelf: click it and she pulls a book and gives her take. Some pulls are a
// sniff instead, because old paper smells like vanilla and almond for a nerdy reason:
// it's slowly breaking down. Pull twenty books and she makes you put them back.
// No drawing here, the shelf is a static kind.

export const BOOKSHELF_KIND = 'bookshelf'

export const BOOK_LINES: string[] = [
  'A cookbook I\u2019ve never cooked from. I just read it like a novel. The soup chapter has drama.',
  'A space opera with a map in the front. If a book needs a map, I\u2019m already in.',
  'A mystery where I guessed the killer on page 40. Still finished it. Still smug about it.',
  'A field guide to clouds. Yes, I\u2019m that person. No, I won\u2019t apologize.',
  'A poetry book somebody left notes in. Their notes are better than the poems. Don\u2019t tell anyone.',
  'A dictionary. I open it to random pages for fun. Today\u2019s word is \u201cpetrichor.\u201d Pretentious, love it.',
  'A paperback so old the spine gave up. It\u2019s held together by rubber bands and vibes.',
  'A book about houseplants I bought after the plant already died. Classic me.',
]
export const SNIFF_LINES: string[] = [
  'Old book smell is vanilla and almond, and it\u2019s literally the paper breaking down. Cozy decay. Iconic.',
  'Smell that? Lignin in old paper breaks down into vanillin. Same stuff as vanilla. Books are basically dessert.',
  'Books from about 1850 to 1990 used cheap acidic paper, so they fall apart way faster. Rude, honestly.',
  'Libraries can sniff a book\u2019s air to tell how badly it\u2019s decaying. Nerdiest smell test ever. I want that job.',
]
export const PUT_BACK_LINE = 'Twenty books on the floor. Put them back. Alphabetical. I\u2019ll wait.'

// What Hana says on pull number `n` (1-based this visit). Every third pull is a sniff.
export function bookshelfLine(n: number): string {
  const c = Math.max(1, n)
  if (c === 20) return PUT_BACK_LINE
  if (c % 3 === 0) return SNIFF_LINES[(c / 3 - 1) % SNIFF_LINES.length]
  const k = c - Math.floor(c / 3) - 1
  return BOOK_LINES[k % BOOK_LINES.length]
}

// One room per bot. The room's furniture comes from what the bot is for: a price
// watcher keeps a shop, a QA bot a test lab, a caller a switchboard. Words in its name,
// description, schedules and the apps it used pick the theme; the seed (bot ID) picks
// the colours. Schedules hang a calendar and set the wall clock to the next run; the
// bot's todo list is sticky notes on a corkboard.
//
// Room space: 9×9 tiles, i runs down-right, j down-left. The back walls are j = 0 ('ne')
// and i = 0 ('nw'); the front is open. Every room also gets a bed, where a bot sleeps.

import { pk, streamOf } from './engine/press.ts'
import { footprint, kindOf, type Kind } from './engine/kinds.ts'
import { EDGES, PITCH, ROOM, edgesFor, type Edges } from './engine/world.ts'
import { ADVENT_KIND, isAdventSeason } from './engine/advent.ts'
import { GLOBE_KIND, isGlobeSeason } from './engine/globe.ts'
import { OVERLORD_KIND } from './engine/overlord.ts'
import type { At, Face, Item, Room } from './types.ts'
import type { BotSnapshot } from './protocol.ts'

export type Act =
  | 'type' | 'browse' | 'read' | 'phone' | 'plug' | 'sip' | 'film' | 'think' | 'dance'
  // Idle bits: what Hana does while she hangs around with nothing to work on.
  | 'look'
  | 'bob'
  | 'stretch'
export type Spot = { i: number; j: number; face: Face; act: Act; z?: number }
export type Theme = 'lobby' | 'shop' | 'lab' | 'calls' | 'studio' | 'library' | 'dev' | 'den'

export type RoomPlan = {
  id: string
  botId: string
  theme: Theme
  room: Room
  edges: Edges
  pitch: number
  items: Item[]
  gridW: number
  gridD: number
  bed: Spot
  work: Spot[]
  // Center of the rug: where Hana dances when a record is playing.
  dance: Spot
  // Places she wanders to when idle, each with the little thing she does there.
  idle: Spot[]
  // Tiles nothing stands on: where a bot may walk.
  free: boolean[][]
}

type Put = { kind: string; at: At; colors?: Record<string, string>; options?: Record<string, string | number> }
type ThemeDef = { walls: Room['walls']; floor: Room['floor']; rug: string; things: Put[]; work: Spot[] }

const THEMES: Array<{ theme: Theme; words: RegExp }> = [
  { theme: 'lobby', words: /primary|route|router|main bot|grok bot|assistant|inbox|reception/i },
  { theme: 'shop', words: /price|deal|shop|buy|ebay|subito|swappie|amazon|store|discount|watch|cheap|€|\$/i },
  { theme: 'lab', words: /\bqa\b|test|tester|bug|deploy|smoke|check|iphone|device/i },
  { theme: 'calls', words: /call|caller|phone|voice|sms|inkbox|whatsapp|telegram/i },
  { theme: 'studio', words: /marketing|tweet|twitter|\bx\b|social|content|post|follower|tiktok|instagram|youtube|reddit|ghosthand/i },
  { theme: 'library', words: /backlink|seo|link|research|read|docs|writer|blog|article|directory/i },
  { theme: 'dev', words: /code|opencode|github|\bdev|build|program|repo|engineer|deps|\bci\b/i },
]

export function themeOf(snapshot: BotSnapshot): Theme {
  // The name speaks loudest, then what it was made for, then what it actually did.
  const sources = [
    snapshot.bot.name,
    snapshot.bot.description ?? '',
    snapshot.automations.map((a) => `${a.name} ${a.prompt}`).join(' '),
    snapshot.tools.join(' '),
  ]
  for (const text of sources) for (const { theme, words } of THEMES) if (words.test(text)) return theme
  return 'den'
}

const desk = (at: At, top = 'oak'): Put => ({ kind: 'desk', at, colors: { top, legs: 'oak', drawers: 'cream', knobs: 'pink' } })
const on = (kind: string, at: At, colors?: Record<string, string>): Put => ({ kind, at, colors })

function themeDef(theme: Theme, R: () => number): ThemeDef {
  const accent = pk(R, ['coral', 'teal', 'mustard', 'sage', 'pink', 'sky'])
  if (theme === 'lobby')
    return {
      walls: { ink: 'coral', tone: 0.2, style: 'stripe', ink2: 'sun' },
      floor: { style: 'checker', ink: 'sun', tone: 0.18, ink2: 'coral', tone2: 0.2 },
      rug: 'terracotta',
      things: [
        desk({ i: 1.2, j: 0, face: 'ne' }, 'walnut'),
        on('monitor', { i: 1.4, j: 0.1, z: 0.86, face: 'ne' }),
        on('rotary-phone', { i: 2.6, j: 0.5, z: 0.86, face: 'ne' }),
        { kind: 'switchboard', at: { i: 0, j: 3.4, face: 'nw' } },
        { kind: 'mail-cubbies', at: { i: 4.2, j: 0, z: 1.2, face: 'ne' } },
        { kind: 'big-plant', at: { i: 0.1, j: 0.1, face: 'ne' }, options: { style: 'palm' } },
        { kind: 'armchair', at: { i: 3.4, j: 6.2, face: 'ne' }, colors: { body: accent, legs: 'walnut' } },
        { kind: 'side-table', at: { i: 4.8, j: 6.4, face: 'ne' } },
        on('globe', { i: 4.95, j: 6.55, z: 0.63, face: 'ne' }),
      ],
      work: [
        { i: 2.2, j: 1.6, face: 'ne', act: 'type' },
        { i: 1.3, j: 4.1, face: 'nw', act: 'plug' },
        { i: 5.0, j: 1.0, face: 'ne', act: 'read' },
      ],
    }
  if (theme === 'shop')
    return {
      walls: { ink: 'sun', tone: 0.3, style: 'plank' },
      floor: { style: 'tiles', ink: 'sun', tone: 0.16, ink2: 'coral' },
      rug: 'red',
      things: [
        { kind: 'kitchen-counter', at: { i: 0, j: 3.3, face: 'nw' }, colors: { cabinet: accent, top: 'white', knobs: 'brass' } },
        on('cash-register', { i: 0.2, j: 3.6, z: 0.96, face: 'nw' }),
        on('iced-coffee', { i: 0.4, j: 4.8, z: 0.96, face: 'nw' }),
        { kind: 'shop-shelf', at: { i: 0.7, j: 0, face: 'ne' } },
        { kind: 'shop-shelf', at: { i: 2.7, j: 0, face: 'ne' }, colors: { g1: 'teal', g2: 'pink', g3: 'sky', g4: 'yellow', g5: 'coral' } },
        { kind: 'chalkboard', at: { i: 4.8, j: 0, z: 1.15, face: 'ne' } },
        { kind: 'cardboard-box', at: { i: 3.6, j: 6.6, face: 'ne' } },
        { kind: 'cardboard-box', at: { i: 4.5, j: 6.9, face: 'ne' } },
        { kind: 'snake-plant', at: { i: 0.1, j: 0.1, face: 'ne' } },
      ],
      work: [
        { i: 1.5, j: 4.3, face: 'nw', act: 'type' },
        { i: 1.6, j: 1.3, face: 'ne', act: 'browse' },
        { i: 3.6, j: 1.3, face: 'ne', act: 'browse' },
        { i: 5.6, j: 1.0, face: 'ne', act: 'read' },
      ],
    }
  if (theme === 'lab')
    return {
      walls: { ink: 'teal', tone: 0.16, style: 'tile' },
      floor: { style: 'tiles', ink: 'blue', tone: 0.08 },
      rug: 'sky',
      things: [
        desk({ i: 0.7, j: 0, face: 'ne' }, 'white'),
        on('monitor', { i: 0.9, j: 0.1, z: 0.86, face: 'ne' }),
        on('rubber-duck', { i: 2.2, j: 0.5, z: 0.86, face: 'ne' }),
        desk({ i: 0, j: 3.3, face: 'nw' }, 'white'),
        on('laptop', { i: 0.2, j: 3.6, z: 0.86, face: 'nw' }),
        on('phone', { i: 0.35, j: 4.6, z: 0.86, face: 'nw' }),
        { kind: 'whiteboard', at: { i: 3.0, j: 0, z: 1.0, face: 'ne' } },
        { kind: 'server-tower', at: { i: 5.2, j: 0, face: 'ne' } },
        { kind: 'water-cooler', at: { i: 0, j: 5.8, face: 'nw' } },
      ],
      work: [
        { i: 1.7, j: 1.6, face: 'ne', act: 'type' },
        { i: 1.6, j: 4.3, face: 'nw', act: 'phone' },
        { i: 4.0, j: 1.0, face: 'ne', act: 'read' },
        { i: 5.6, j: 1.4, face: 'ne', act: 'plug' },
      ],
    }
  if (theme === 'calls')
    return {
      walls: { ink: 'coral', tone: 0.28, style: 'dots', ink2: 'sun' },
      floor: { style: 'carpet', ink: 'coral', tone: 0.18, ink2: 'blue' },
      rug: 'mustard',
      things: [
        desk({ i: 0.8, j: 0, face: 'ne' }, 'oak'),
        on('rotary-phone', { i: 1.1, j: 0.45, z: 0.86, face: 'ne' }),
        on('laptop', { i: 1.9, j: 0.3, z: 0.86, face: 'ne' }),
        { kind: 'switchboard', at: { i: 3.4, j: 0, face: 'ne' } },
        { kind: 'filing-cabinet', at: { i: 0, j: 3.3, face: 'nw' } },
        on('table-lamp', { i: 0.1, j: 3.5, z: 1.35, face: 'nw' }),
        { kind: 'water-cooler', at: { i: 0, j: 4.4, face: 'nw' } },
        { kind: 'armchair', at: { i: 3.2, j: 6.3, face: 'ne' }, colors: { body: accent, legs: 'walnut' } },
        { kind: 'big-plant', at: { i: 0.1, j: 0.1, face: 'ne' } },
      ],
      work: [
        { i: 1.8, j: 1.6, face: 'ne', act: 'phone' },
        { i: 4.1, j: 1.3, face: 'ne', act: 'plug' },
        { i: 1.3, j: 3.6, face: 'nw', act: 'browse' },
        { i: 1.2, j: 4.7, face: 'nw', act: 'sip' },
      ],
    }
  if (theme === 'studio')
    return {
      walls: { ink: 'coral', tone: 0.18, style: 'plain' },
      floor: { style: 'planks', ink: 'coral', tone: 0.22 },
      rug: 'yellow',
      things: [
        desk({ i: 0.6, j: 0, face: 'ne' }, 'white'),
        on('laptop', { i: 0.8, j: 0.3, z: 0.86, face: 'ne' }),
        on('microphone', { i: 1.9, j: 0.4, z: 0.86, face: 'ne' }),
        { kind: 'ring-light', at: { i: 3.0, j: 0.2, face: 'ne' } },
        { kind: 'camera-tripod', at: { i: 3.4, j: 3.4, face: 'ne' } },
        { kind: 'sofa', at: { i: 0, j: 3.2, face: 'nw' }, colors: { body: accent, cushion: accent, legs: 'walnut' } },
        { kind: 'poster', at: { i: 4.4, j: 0, z: 1.2, face: 'ne' } },
        { kind: 'poster', at: { i: 0, j: 1.1, z: 1.25, face: 'nw' }, colors: { frame: 'black', paper: 'cream' } },
        { kind: 'snake-plant', at: { i: 5.6, j: 0.1, face: 'ne' } },
      ],
      work: [
        { i: 1.6, j: 1.6, face: 'ne', act: 'type' },
        { i: 3.35, j: 1.2, face: 'sw', act: 'film' },
        { i: 1.9, j: 4.7, face: 'nw', act: 'browse' },
      ],
    }
  if (theme === 'library')
    return {
      walls: { ink: 'teal', tone: 0.24, style: 'plank' },
      floor: { style: 'planks', ink: 'sun', tone: 0.4 },
      rug: 'plum',
      things: [
        { kind: 'bookshelf', at: { i: 0.5, j: 0, face: 'ne' } },
        { kind: 'bookshelf', at: { i: 2.2, j: 0, face: 'ne' }, colors: { wood: 'walnut' } },
        { kind: 'filing-cabinet', at: { i: 4.0, j: 0, face: 'ne' }, colors: { body: 'mustard' } },
        on('globe', { i: 4.12, j: 0.15, z: 1.35, face: 'ne' }),
        desk({ i: 0, j: 3.3, face: 'nw' }, 'walnut'),
        on('laptop', { i: 0.2, j: 3.6, z: 0.86, face: 'nw' }),
        on('table-lamp', { i: 0.25, j: 4.75, z: 0.86, face: 'nw' }),
        { kind: 'armchair', at: { i: 3.0, j: 6.3, face: 'ne' }, colors: { body: accent, legs: 'walnut' } },
        { kind: 'floor-lamp', at: { i: 4.3, j: 6.6, face: 'ne' } },
      ],
      work: [
        { i: 1.3, j: 1.2, face: 'ne', act: 'browse' },
        { i: 3.0, j: 1.2, face: 'ne', act: 'browse' },
        { i: 1.6, j: 4.3, face: 'nw', act: 'type' },
        { i: 4.3, j: 1.4, face: 'ne', act: 'read' },
      ],
    }
  if (theme === 'dev')
    return {
      walls: { ink: 'blue', tone: 0.18, style: 'brick' },
      floor: { style: 'concrete', ink: 'blue', tone: 0.12 },
      rug: 'teal',
      things: [
        desk({ i: 0.6, j: 0, face: 'ne' }, 'walnut'),
        on('monitor', { i: 0.75, j: 0.1, z: 0.86, face: 'ne' }),
        on('desktop-computer', { i: 1.95, j: 0.55, z: 0.86, face: 'ne' }),
        on('rubber-duck', { i: 2.3, j: 0.35, z: 0.86, face: 'ne' }),
        { kind: 'server-tower', at: { i: 3.0, j: 0, face: 'ne' } },
        { kind: 'whiteboard', at: { i: 4.1, j: 0, z: 1.0, face: 'ne' } },
        { kind: 'bean-bag', at: { i: 3.0, j: 6.2, face: 'ne' }, colors: { bag: accent } },
        { kind: 'arcade-cabinet', at: { i: 0, j: 3.3, face: 'nw' } },
        { kind: 'snake-plant', at: { i: 0, j: 4.3, face: 'nw' } },
      ],
      work: [
        { i: 1.6, j: 1.6, face: 'ne', act: 'type' },
        { i: 3.4, j: 1.3, face: 'ne', act: 'plug' },
        { i: 4.9, j: 1.0, face: 'ne', act: 'read' },
        { i: 1.3, j: 3.6, face: 'nw', act: 'think' },
      ],
    }
  return {
    walls: { ink: 'sun', tone: 0.16, style: 'plain', ink2: 'coral', tone2: 0.06 },
    floor: { style: 'planks', ink: 'sun', tone: 0.3 },
    rug: 'blush',
    things: [
      desk({ i: 0.6, j: 0, face: 'ne' }, 'oak'),
      on('crt-pc', { i: 0.72, j: 0.08, z: 0.86, face: 'ne' }),
      on('flip-calendar', { i: 1.22, j: 0.72, z: 0.86, face: 'ne' }),
      on('table-lamp', { i: 2.12, j: 0.32, z: 0.86, face: 'ne' }),
      // Hana's cozy mug, front corner of the desk beside the lamp; click to refill.
            on('cozy-mug', { i: 2.3, j: 0.73, z: 0.86, face: 'ne' }),
                  // A tiny cactus on the desk, because every workspace needs something green and prickly.
                  on('cactus', { i: 1.95, j: 0.65, z: 0.86, face: 'ne' }),
                  // A tiny collectible figure on the desk — a little nod to the studio theme.
                  on('anime-figure', { i: 2.1, j: 0.55, z: 0.86, face: 'ne' }),
                  // A tiny snow globe on the desk (Dec 1-Jan 6, ?globe=on/off). Click to shake it.
                  ...(isGlobeSeason() ? [on(GLOBE_KIND, { i: 1.6, j: 0.72, z: 0.86, face: 'ne' })] : []),
                  // Christmas: tree by the window with presents, wreath, stockings and a garland.
                  { kind: 'christmas-tree', at: { i: 0, j: 6.2, face: 'nw' } },
                  { kind: 'gift-pile', at: { i: 1.3, j: 6.55, face: 'nw' } },
                  { kind: 'wreath', at: { i: 5.2, j: 0, z: 1.45, face: 'ne' } },
                  // Click the stockings for a naughty-or-nice ruling (see engine/stockings.ts).
                  { kind: 'stockings', at: { i: 3.35, j: 0, z: 1.6, face: 'ne' } },
                  { kind: 'garland', at: { i: 0.5, j: 0, z: 2.0, face: 'ne' } },
                  // Hana's snow report: click the mittens (see engine/mittens.ts).
                  { kind: 'mittens', at: { i: 4.0, j: 0, z: 1.55, face: 'ne' } },
                  { kind: 'bookshelf', at: { i: 0, j: 3.3, face: 'nw' } },
                  // Noodle's octopus tank on top of the bookshelf; click it (see engine/octo.ts).
                  on('octo-tank', { i: 0.08, j: 4.25, z: 2.6, face: 'nw' }),
    on('pitch-drop', { i: 0.08, j: 3.48, z: 2.6, face: 'nw' }),
    { kind: 'yule-hearth', at: { i: 5.2, j: 0, face: 'ne' } },
    on('lava-lamp', { i: 6.22, j: 0.16, z: 1.15, face: 'ne' }),
    on('time-ball', { i: 5.34, j: 0.16, z: 1.15, face: 'ne' }),
    { kind: 'gavle-goat', at: { i: 1.55, j: 5.55, face: 'nw' } },
      { kind: 'dresser', at: { i: 3.2, j: 0, face: 'ne' } },
      on('record-player', { i: 3.4, j: 0.05, z: 1, face: 'ne' }),
      // Hana's photo album, lying on the dresser next to the records.
      on('photo-album', { i: 4.08, j: 0.14, z: 1, face: 'ne' }),
      { kind: 'armchair', at: { i: 3.2, j: 6.3, face: 'ne' }, colors: { body: 'pink', legs: 'oak' } },
      { kind: 'yule-cat', at: { i: 4.55, j: 6.5, face: 'ne' } },
      // Comfortable viewing distance in front of the chair, screen facing the sitter, off the rug.
      { kind: 'retro-tv', at: { i: 3.34, j: 8.40, face: 'sw' } },
      { kind: 'bench-plant', at: { i: 0, j: 5.2, face: 'nw' } },
      { kind: 'note-table', at: { i: 6.72, j: 0, face: 'ne' } },
      on('guestbook', { i: 7.02, j: 0.12, z: 0.7, face: 'ne' }),
      on('storm-glass', { i: 7.5, j: 0.16, z: 0.7, face: 'ne' }),
      // Advent calendar on the left wall between the clock and the bookshelf (Dec 1-26, ?advent=on/off).
      ...(isAdventSeason() ? [{ kind: ADVENT_KIND, at: { i: 0, j: 1.8, z: 1.15, face: 'nw' as Face } }] : []),
    ],
    work: [
      { i: 1.32, j: 1.5, face: 'ne', act: 'type' },
      { i: 1.3, j: 4.1, face: 'nw', act: 'browse' },
      { i: 3.9, j: 1.2, face: 'ne', act: 'think' },
    ],
  }
}

export function planRoom({ snapshot, at, kinds }: { snapshot: BotSnapshot; at: [number, number]; kinds: Record<string, Kind> }): RoomPlan {
  const { bot } = snapshot
  const R = streamOf('room', bot.id)
  const theme = themeOf(snapshot)
  const def = themeDef(theme, R)
  const room: Room = {
    id: bot.id,
    type: theme,
    name: bot.name,
    at,
    w: ROOM,
    d: ROOM,
    walls: def.walls,
    floor: def.floor,
    windows: [{ side: 'nw', pos: 7.4, w: 1.6, h: 1.2, z: 1.0 }],
    bulb: { side: 'ne', pos: 7.6 },
  }
  const denRug = theme === 'den'
  const puts: Put[] = [
    denRug
      ? { kind: 'rug', at: { i: 2.6, j: 2.5, face: 'ne' }, colors: { rug: 'pink', pattern: 'cream' }, options: { pattern: 'blossom' } }
      : { kind: 'rug', at: { i: 2.6, j: 2.5, face: 'ne' }, colors: { rug: def.rug, pattern: 'cream' } },
    ...def.things,
    denRug
      ? { kind: 'bot-bed', at: { i: 6.5, j: 5.9, face: 'ne' }, colors: { base: 'oak', cushion: 'blush', pillow: 'cream', blanket: 'pink' } }
      : { kind: 'bot-bed', at: { i: 6.5, j: 5.9, face: 'ne' }, colors: { base: pk(R, ['terracotta', 'teal', 'mustard', 'plum', 'coral']), blanket: pk(R, ['sky', 'pink', 'mint', 'yellow']) } },
  ]

  // The wall clock shows Houston time. A calendar still hangs if this bot has a schedule.
  const nowParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date())
  const hour = Number(nowParts.find((p) => p.type === 'hour')?.value ?? 10)
  const minute = Number(nowParts.find((p) => p.type === 'minute')?.value ?? 10)
  puts.push({ kind: 'clock', at: { i: 0, j: 1.1, z: 1.75, face: 'nw' }, options: { hour, minute } })
  if (snapshot.automations.length) puts.push({ kind: 'calendar', at: { i: 0, j: 2.2, z: 1.3, face: 'nw' } })
  if (snapshot.automations.length) puts.push(on('alarm-clock', { i: 6.9, j: 5.75, z: 0, face: 'ne' }))

  // Hana's solstice stone: a little Newgrange-style kerbstone with a roof-box slit on the floor by the window.
  // Hana's room only; click it for the solstice sunbeam (see engine/solstice.ts).
  if (bot.id === 'hana') puts.push({ kind: 'solstice-stone', at: { i: 0.12, j: 8.3, face: 'nw' } })

  // Hana's ceremonial crown on a pedestal, front right: click it for the Overlord campaign board.
  puts.push({ kind: OVERLORD_KIND, at: { i: 7.6, j: 2.6, face: 'ne' } })

  // Hana's Auld Lang Syne music box, on a little stand along the clear back wall.
  if (bot.id === 'hana' && theme === 'den') puts.push({ kind: 'auld-lang-syne-box', at: { i: 7.15, j: 0.15, face: 'ne' } })

  // Hana's Kagami Mochi in the clear back-right corner of her room.
  if (bot.id === 'hana' && theme === 'den') puts.push({ kind: 'kagami-mochi', at: { i: 8.15, j: 0.15, face: 'ne' } })

  // Hana's twelve lucky grapes, on the clear back-right corner of her desk.
  if (bot.id === 'hana' && theme === 'den') puts.push(on('twelve-grapes', { i: 2.06, j: 0.02, z: 0.86, face: 'ne' }))

  // Corkboard: live notes are drawn from public/board.json, not from a todo list.
  puts.push({ kind: 'corkboard', at: { i: 6.4, j: 0, z: 1.15, face: 'ne' } })

  const items: Item[] = puts.map((put, n) => ({ id: `${bot.id}:${n}`, kind: put.kind, name: put.kind, room: bot.id, at: put.at, colors: put.colors, options: put.options }))
  for (const item of items) {
    const kind = kindOf(kinds, item)
    if (kind?.place === 'wall' && item.at.z === undefined) item.at.z = kind.z ?? 1.2
  }
  // Surface things (and the alarm clock on the floor by the bed) never block a tile.
  const free = Array.from({ length: ROOM }, () => Array.from({ length: ROOM }, () => true))
  for (const item of items) {
    const kind = kindOf(kinds, item)
    if (!kind || kind.place === 'surface') continue
    for (const [i, j] of footprint(kind, item)) if (i >= 0 && j >= 0 && i < ROOM && j < ROOM) free[i][j] = false
  }
  return {
    id: bot.id,
    botId: bot.id,
    theme,
    room,
    edges: EDGES,
    pitch: PITCH,
    items,
    gridW: ROOM,
    gridD: ROOM,
    bed: { i: 7.15, j: 6.55, face: 'se', act: 'think', z: 0.2 },
    work: def.work,
    dance: { i: 4.1, j: 3.5, face: 'se', act: 'dance' },
    idle: denRug
      ? [
          { i: 6.3, j: 1.4, face: 'ne', act: 'look' }, // corkboard
          { i: 7.05, j: 1.4, face: 'ne', act: 'look' }, // guestbook table
          { i: 1.3, j: 7.4, face: 'nw', act: 'look' }, // window
          { i: 3.7, j: 1.3, face: 'ne', act: 'bob' }, // record player
          { i: 4.45, j: 1.3, face: 'ne', act: 'look' }, // photo album
          { i: 1.32, j: 1.5, face: 'ne', act: 'look' }, // desk and PC
          { i: 1.3, j: 4.1, face: 'nw', act: 'look' }, // bookshelf
          { i: 5.3, j: 6.6, face: 'sw', act: 'look' }, // retro TV, past the armchair
          { i: 4.1, j: 3.5, face: 'se', act: 'stretch' }, // rug
          { i: 2.6, j: 5.4, face: 'sw', act: 'stretch' }, // open floor
        ]
      : def.work.map((spot) => ({ ...spot, act: 'look' as Act })),
    free,
  }
}

// Rooms on a grid that reads as a diamond. The primary bot (the lobby) takes the top
// room; the rest keep the order the Grok Bot app lists them in.
export function orderBots(bots: BotSnapshot[]) {
  return [...bots].sort((a, b) => Number(themeOf(b) === 'lobby') - Number(themeOf(a) === 'lobby'))
}

function houstonClock() {
  const nowParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date())
  return {
    hour: Number(nowParts.find((p) => p.type === 'hour')?.value ?? 10),
    minute: Number(nowParts.find((p) => p.type === 'minute')?.value ?? 10),
  }
}

function materializeItems(spaceId: string, puts: Put[], kinds: Record<string, Kind>): Item[] {
  const items: Item[] = puts.map((put, n) => ({
    id: `${spaceId}:${n}`,
    kind: put.kind,
    name: put.kind,
    room: spaceId,
    at: put.at,
    colors: put.colors,
    options: put.options,
  }))
  for (const item of items) {
    const kind = kindOf(kinds, item)
    if (kind?.place === 'wall' && item.at.z === undefined) item.at.z = kind.z ?? 1.2
  }
  return items
}

// Hana's 2x2 house: four 9x9 tile spaces snapped edge to edge on one floor.
// [0,0] Study (full nw + ne walls)   | [1,0] Bedroom (full ne wall, low nw divider)
// [0,1] Lounge (full nw wall, low ne)| [1,1] Garden Patio (outdoors, low back dividers, front picket fences)
export function planHouse({ snapshot, kinds }: { snapshot: BotSnapshot; kinds: Record<string, Kind> }): RoomPlan[] {
  const { bot } = snapshot
  const { hour, minute } = houstonClock()
  const hasAuto = snapshot.automations.length > 0

  const studyRoom: Room = {
    id: `${bot.id}:study`,
    type: 'den',
    name: "Hana's Study",
    at: [0, 0],
    w: ROOM,
    d: ROOM,
    walls: { ink: 'sun', tone: 0.16, style: 'plain', ink2: 'coral', tone2: 0.06 },
    floor: { style: 'planks', ink: 'sun', tone: 0.3 },
    windows: [{ side: 'nw', pos: 7.4, w: 1.6, h: 1.2, z: 1.0 }],
    bulb: { side: 'ne', pos: 7.6 },
  }

  const bedroomRoom: Room = {
    id: `${bot.id}:bedroom`,
    type: 'den',
    name: 'Bedroom',
    at: [1, 0],
    w: ROOM,
    d: ROOM,
    walls: { ink: 'coral', tone: 0.14, style: 'plain', ink2: 'sun', tone2: 0.05 },
    floor: { style: 'planks', ink: 'coral', tone: 0.14, ink2: 'sun', tone2: 0.12 },
    windows: [{ side: 'ne', pos: 7.0, w: 1.6, h: 1.2, z: 1.0, primary: false }],
    bulb: { side: 'ne', pos: 5.2 },
  }

  const loungeRoom: Room = {
    id: `${bot.id}:lounge`,
    type: 'den',
    name: 'Lounge',
    at: [0, 1],
    w: ROOM,
    d: ROOM,
    walls: { ink: 'sun', tone: 0.14, style: 'plain', ink2: 'teal', tone2: 0.04 },
    floor: { style: 'planks', ink: 'sun', tone: 0.22 },
    windows: [{ side: 'nw', pos: 7.1, w: 1.6, h: 1.2, z: 1.0, primary: false }],
    bulb: { side: 'nw', pos: 5.2 },
  }

  const patioRoom: Room = {
    id: `${bot.id}:patio`,
    type: 'den',
    name: 'Garden Patio',
    at: [1, 1],
    w: ROOM,
    d: ROOM,
    walls: { ink: 'sun', tone: 0.16, style: 'plain' },
    floor: { style: 'grass', ink: 'teal', tone: 0.16, ink2: 'sun', tone2: 0.18 },
    windows: [],
    outdoor: true,
  }

  const studyPuts: Put[] = [
    { kind: 'rug', at: { i: 2.6, j: 2.5, face: 'ne' }, colors: { rug: 'pink', pattern: 'cream' }, options: { pattern: 'blossom' } },
    desk({ i: 0.6, j: 0, face: 'ne' }, 'oak'),
    on('crt-pc', { i: 0.72, j: 0.08, z: 0.86, face: 'ne' }),
    on('flip-calendar', { i: 1.22, j: 0.72, z: 0.86, face: 'ne' }),
    on('table-lamp', { i: 2.12, j: 0.32, z: 0.86, face: 'ne' }),
    on('cozy-mug', { i: 2.3, j: 0.73, z: 0.86, face: 'ne' }),
    on('cactus', { i: 1.95, j: 0.65, z: 0.86, face: 'ne' }),
    on('anime-figure', { i: 2.1, j: 0.55, z: 0.86, face: 'ne' }),
    ...(isGlobeSeason() ? [on(GLOBE_KIND, { i: 1.6, j: 0.72, z: 0.86, face: 'ne' })] : []),
    { kind: 'garland', at: { i: 0.5, j: 0, z: 2.0, face: 'ne' } },
    { kind: 'clock', at: { i: 0, j: 1.1, z: 1.75, face: 'nw' }, options: { hour, minute } },
    ...(isAdventSeason() ? [{ kind: ADVENT_KIND, at: { i: 0, j: 1.8, z: 1.15, face: 'nw' as Face } }] : []),
    ...(hasAuto ? [{ kind: 'calendar', at: { i: 0, j: 2.5, z: 1.3, face: 'nw' as Face } }] : []),
    { kind: 'bookshelf', at: { i: 0, j: 3.3, face: 'nw' } },
    on('octo-tank', { i: 0.08, j: 4.25, z: 2.6, face: 'nw' }),
    on('pitch-drop', { i: 0.08, j: 3.48, z: 2.6, face: 'nw' }),
    { kind: 'bench-plant', at: { i: 0, j: 5.2, face: 'nw' } },
    { kind: 'christmas-tree', at: { i: 0, j: 6.2, face: 'nw' } },
    { kind: 'gift-pile', at: { i: 1.3, j: 6.55, face: 'nw' } },
    // Pulled in from the Study/Lounge low divider (was j 8.3) so the box and its shadow sit clear of the wall.
    { kind: 'solstice-stone', at: { i: 2.25, j: 6.7, face: 'nw' } },
    { kind: 'yule-hearth', at: { i: 4.5, j: 0, face: 'ne' } },
    { kind: 'gavle-goat', at: { i: 1.55, j: 5.55, face: 'nw' } },
  ]

  studyPuts.push(on('twelve-grapes', { i: 2.06, j: 0.02, z: 0.86, face: 'ne' }))
  if (bot.id === 'hana') studyPuts.push({ kind: 'auld-lang-syne-box', at: { i: 7.15, j: 0.15, face: 'ne' } })

  // Hana's Kagami Mochi along the clear back wall between her desk and the hearth.
  if (bot.id === 'hana') studyPuts.push({ kind: 'kagami-mochi', at: { i: 3.2, j: 0.15, face: 'ne' } })

  const bedroomPuts: Put[] = [
    { kind: 'rug', at: { i: 3.3, j: 3.6, face: 'ne' }, colors: { rug: 'pink', pattern: 'cream' }, options: { pattern: 'border' } },
    { kind: 'wardrobe', at: { i: 0.5, j: 0, face: 'ne' }, colors: { body: 'oak', knobs: 'pink' } },
    { kind: 'bot-bed', at: { i: 3.6, j: 0.25, face: 'ne' }, colors: { base: 'oak', cushion: 'blush', pillow: 'cream', blanket: 'pink' } },
    { kind: 'side-table', at: { i: 5.25, j: 0.15, face: 'ne' }, colors: { top: 'oak', stem: 'walnut' } },
    on('alarm-clock', { i: 5.45, j: 0.35, z: 0.63, face: 'ne' }),
    // Pulled back from the Bedroom/Patio low divider (was j 7.6) so the pot sits clear of the wall.
    { kind: 'snake-plant', at: { i: 7.8, j: 6.0, face: 'ne' } },
    { kind: 'stockings', at: { i: 2.2, j: 0, z: 1.6, face: 'ne' } },
    { kind: 'mittens', at: { i: 3.55, j: 0, z: 1.55, face: 'ne' } },
    { kind: 'wreath', at: { i: 4.5, j: 0, z: 1.48, face: 'ne' } },
  ]

  const loungePuts: Put[] = [
    { kind: 'rug', at: { i: 3.3, j: 3.2, face: 'ne' }, colors: { rug: 'pink', pattern: 'cream' }, options: { pattern: 'blossom' } },
    { kind: 'corkboard', at: { i: 0, j: 1.0, z: 1.15, face: 'nw' } },
    { kind: 'note-table', at: { i: 0, j: 0.9, face: 'nw' } },
    on('guestbook', { i: 0.12, j: 1.18, z: 0.7, face: 'nw' }),
    on('storm-glass', { i: 0.16, j: 1.68, z: 0.7, face: 'nw' }),
    { kind: 'dresser', at: { i: 0, j: 3.2, face: 'nw' } },
    on('record-player', { i: 0.05, j: 3.35, z: 1, face: 'nw' }),
    on('photo-album', { i: 0.12, j: 4.08, z: 1, face: 'nw' }),
    { kind: 'armchair', at: { i: 1.6, j: 5.8, face: 'ne' }, colors: { body: 'pink', legs: 'oak' } },
    { kind: 'yule-cat', at: { i: 3.15, j: 6.1, face: 'ne' } },
    { kind: 'retro-tv', at: { i: 1.74, j: 7.9, face: 'sw' } },
    // Pulled back from the Lounge/Patio low divider (was i 7.6) so the pedestal base sits clear of the wall.
    { kind: OVERLORD_KIND, at: { i: 6.2, j: 2.4, face: 'ne' } },
  ]

  const patioPuts: Put[] = [
    { kind: 'stepping-stones', at: { i: 3.8, j: 5.0, face: 'ne' } },
    { kind: 'bench', at: { i: 3.4, j: 3.1, face: 'ne' } },
    { kind: 'flower-bed', at: { i: 6.1, j: 0.25, face: 'ne' } },
    { kind: 'fire-pit', at: { i: 6.3, j: 6.3, face: 'ne' } },
    { kind: 'bush', at: { i: 0.8, j: 6.9, face: 'ne' } },
    { kind: 'bush', at: { i: 7.6, j: 3.6, face: 'ne' } },
  ]

  const specs: Array<{ room: Room; puts: Put[] }> = [
    { room: studyRoom, puts: studyPuts },
    { room: bedroomRoom, puts: bedroomPuts },
    { room: loungeRoom, puts: loungePuts },
    { room: patioRoom, puts: patioPuts },
  ]
  const allRooms = specs.map((s) => s.room)
  const gridW = ROOM * 2
  const gridD = ROOM * 2
  const free = Array.from({ length: gridW }, () => Array.from({ length: gridD }, () => true))

  const materialized = specs.map(({ room, puts }) => {
    const items = materializeItems(room.id, puts, kinds)
    const oi = room.at[0] * ROOM
    const oj = room.at[1] * ROOM
    for (const item of items) {
      const kind = kindOf(kinds, item)
      if (!kind || kind.place === 'surface') continue
      for (const [i, j] of footprint(kind, item)) {
        const gi = oi + i
        const gj = oj + j
        if (gi >= 0 && gj >= 0 && gi < gridW && gj < gridD) free[gi][gj] = false
      }
    }
    return { room, items }
  })

  const bed: Spot = { i: ROOM + 4.25, j: 0.9, face: 'se', act: 'think', z: 0.2 }
  const dance: Spot = { i: 4.8, j: ROOM + 4.2, face: 'se', act: 'dance' }
  const work: Spot[] = [
    { i: 1.32, j: 1.5, face: 'ne', act: 'type' },
    { i: 1.3, j: 4.1, face: 'nw', act: 'browse' },
    { i: 4.1, j: 3.5, face: 'se', act: 'think' },
  ]
  const idle: Spot[] = [
    // Study
    { i: 1.32, j: 1.5, face: 'ne', act: 'look' },
    { i: 1.3, j: 4.1, face: 'nw', act: 'look' },
    { i: 1.3, j: 7.4, face: 'nw', act: 'look' },
    { i: 4.1, j: 3.5, face: 'se', act: 'stretch' },
    // Bedroom
    { i: ROOM + 1.2, j: 1.4, face: 'ne', act: 'look' },
    { i: ROOM + 4.5, j: 4.5, face: 'se', act: 'stretch' },
    { i: ROOM + 6.8, j: 1.6, face: 'ne', act: 'look' },
    // Lounge
    { i: 1.3, j: ROOM + 1.5, face: 'nw', act: 'look' },
    { i: 1.3, j: ROOM + 3.6, face: 'nw', act: 'bob' },
    { i: 3.4, j: ROOM + 6.6, face: 'sw', act: 'look' },
    { i: 4.8, j: ROOM + 4.2, face: 'se', act: 'stretch' },
    { i: 7.0, j: ROOM + 1.8, face: 'ne', act: 'look' },
    // Garden Patio
    { i: ROOM + 4.3, j: ROOM + 4.2, face: 'se', act: 'stretch' },
    { i: ROOM + 6.8, j: ROOM + 1.6, face: 'ne', act: 'look' },
    { i: ROOM + 5.8, j: ROOM + 6.2, face: 'se', act: 'look' },
  ]

  return materialized.map(({ room, items }) => ({
    id: room.id,
    botId: bot.id,
    theme: 'den' as Theme,
    room,
    edges: edgesFor(room, allRooms),
    pitch: ROOM,
    items,
    bed,
    work,
    dance,
    idle,
    free,
    gridW,
    gridD,
  }))
}

export function planOffice({ bots, kinds }: { bots: BotSnapshot[]; kinds: Record<string, Kind> }) {
  const ordered = orderBots(bots)
  if (ordered.length === 1 && ordered[0].bot.id === 'hana') {
    return planHouse({ snapshot: ordered[0], kinds })
  }
  const cols = Math.max(1, Math.ceil(Math.sqrt(ordered.length)))
  return ordered.map((snapshot, n) => planRoom({ snapshot, at: [n % cols, Math.floor(n / cols)], kinds }))
}

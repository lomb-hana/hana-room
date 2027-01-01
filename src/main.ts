// Boot, I/O and side effects. All state lives in one store (state.ts) and only changes
// through dispatch(event); one subscribe pushes it to the canvas and the DOM.
//
//   /api/status (every ~20s) ─┐
//   /api/chat   (every ~4s)  ─┼──▶ dispatch ──▶ store ──▶ subscribe ──▶ viewer + hud
//   clicks: send, close bubble ┘
//
// There is no Grok Bot / Cursor sign-in. Hana's pose comes from /api/status;
// the chat bubble talks only to /api/chat and shows replies from /api/reply.

import './styles.css'
import { createStore } from 'zustand/vanilla'
import { setDither } from './engine/press.ts'
import type { Kind } from './engine/kinds.ts'
import { api, type ActivityFeed, type BoardData, type ChatMessage, type RoomState, type RoomStatus } from './api.ts'
import { safeBoardSrc } from './engine/board-draw.ts'
import { createTerminal } from './ui/terminal.ts'
import { createRecords } from './ui/records.ts'
import { createBoard } from './ui/board.ts'
import { createOverlord } from './ui/overlord.ts'
import { OVERLORD_KIND } from './engine/overlord.ts'
import { createGuestbook } from './ui/guestbook.ts'
import { createPhotobook } from './ui/photobook.ts'
import { DRINKS, MUG_KIND, refillCaption } from './engine/mug.ts'
import { ADVENT_KIND, adventLine } from './engine/advent.ts'
import { GLOBE_KIND, globeLine } from './engine/globe.ts'
import { STOCKING_KIND, stockingVerdict } from './engine/stockings.ts'
import { CACTUS_KIND, cactusLine } from './engine/cactus.ts'
import { CLOCK_KIND, clockLine } from './engine/clock.ts'
import { TV_KIND, tvLine, huntLine } from './engine/tv.ts'
import { BOOKSHELF_KIND, bookshelfLine } from './engine/bookshelf.ts'
import { GIFTS_KIND, giftLine } from './engine/gifts.ts'
import { WINDOW_KIND, hanaWindowLine, windowLine } from './engine/window.ts'
import { TREE_KIND, treeLine } from './engine/tree.ts'
import { FIGURE_KIND, figureLine } from './engine/figure.ts'
import { LAMP_KIND, lampLine } from './engine/lamp.ts'
import { OCTO_KIND, octoLine } from './engine/octo.ts'
import { MITTENS_KIND, mittensLine } from './engine/mittens.ts'
import { STONE_KIND, stoneLine } from './engine/solstice.ts'
import { PITCH_KIND, pitchLine } from './engine/pitch.ts'
import { YULE_KIND, yuleLine } from './engine/yule.ts'
import { GOAT_KIND, goatLine } from './engine/goat.ts'
import { YULECAT_KIND, yuleCatLine } from './engine/yulecat.ts'
import { STORMGLASS_KIND, stormGlassLine } from './engine/stormglass.ts'
import { FLIPCAL_KIND, flipCalLine } from './engine/flipcal.ts'
import { LAVALAMP_KIND, lavaLampLine } from './engine/lavalamp.ts'
import { TIMEBALL_KIND, timeBallLine } from './engine/timeball.ts'
import { GRAPES_KIND, grapeStep, twelveGrapesLine } from './engine/twelvegrapes.ts'
import { MUSICBOX_KIND, musicBoxLine } from './engine/musicbox.ts'
import { MOCHI_KIND, mochiLine } from './engine/kagamimochi.ts'
import { applySkyPayload, fetchOpenMeteo, parseTimeQuery, skyNow, type SkyState } from './engine/sky.ts'
import { planOffice } from './layout.ts'
import { createViewer } from './scene/viewer.ts'
import { createHud, type View } from './ui/hud.ts'
import { createSound } from './sound.ts'
import { botById, bubbleOf, createEventLog, latestBotMessage, pendingSent, presenceOf, reduce, type OfficeEvent, type OfficeState } from './state.ts'
import { checkNameLocal, normalizeName, readStoredName, writeStoredName } from './chat-name.ts'
import type { FeedItem, Live, OfficeSnapshot, ReadState } from './protocol.ts'

const HANA_ID = 'hana'
const POLL_STATUS_MS = 20_000
const POLL_CHAT_MS = 4_000
const POLL_ACTIVITY_MS = 10_000
const STALE_MS = 30 * 60 * 1000
const STATES = new Set<RoomState>(['working', 'free-time', 'idle', 'waiting'])
const READ_KEY = 'hana-room-read-at'
const view = document.querySelector<HTMLElement>('#view')!
const stage = document.querySelector<HTMLCanvasElement>('#stage')!

const initial: OfficeState = { mode: 'live', email: null, bots: [], selected: null, sent: {}, opened: {}, signingIn: null }
const store = createStore<OfficeState>(() => initial)
const log = createEventLog()
function dispatch(...events: OfficeEvent[]) {
  for (const event of events) log.push(event)
  store.setState((state) => events.reduce(reduce, state), true)
}

let kinds: Record<string, Kind> = {}
const sound = createSound()

const terminal = createTerminal({ host: view })
const records = createRecords({ host: view })
const boardUi = createBoard({ host: view })
const overlordUi = createOverlord({ host: view })
const guestbook = createGuestbook({
  host: view,
  load: () => api.guestbook(),
  sign: (input) => api.signGuestbook(input),
})
const photobook = createPhotobook({ host: view, onFlip: () => sound.play('page') })
// Refills of Hana's mug this visit; each click pours the next drink.
let mugRefills = 0
// Knocks on the advent calendar this visit (every fifth one gets a different answer).
let adventClicks = 0
// Shakes of the snow globe this visit (the tenth one is a blizzard).
let globeShakes = 0
// Naughty-or-nice checks on the stockings this visit (every third one is coal).
let stockingChecks = 0
// Pokes at the desk cactus this visit (Spike holds a grudge after twelve).
let cactusPokes = 0
// Clicks on the wall clock this visit (every fourth is a clock fact).
let clockClicks = 0
// Channel flips on the retro TV this visit (fifteen and she takes the remote).
let tvFlips = 0
// Books pulled off Hana's shelf this visit (twenty and she makes you tidy up).
let bookPulls = 0
let giftShakes = 0
// Ornaments inspected on Hana's tree this visit (seventh finds the pickle, fifteenth is too many).
let treeLooks = 0
// Clicks on Hana's desk figure this visit (twelve and it gets a stick of gum).
let figureHums = 0
// Blinks of Hana's desk lamp at Voyager 1 this visit, and when the first ping went out.
let lampBlinks = 0
// Clicks on Noodle's octopus tank this visit (the 13th gives her a nightmare).
let octoClicks = 0
// Clicks on the mittens (Hana's snow report) this visit; the 14th is a refusal.
let mittenClicks = 0
// Clicks on Hana's solstice stone this visit; the 17th is the beam being done for the year.
let stoneClicks = 0
let pitchClicks = 0
let yuleClicks = 0
let goatClicks = 0
let yuleCatClicks = 0
let stormGlassClicks = 0
let flipCalClicks = 0
let lavaLampClicks = 0
let timeBallClicks = 0
let grapesClicks = 0
let musicBoxClicks = 0
let mochiClicks = 0
let lampSentAt = 0
// Looks out the window this visit (the twelfth is a knock too many; in Hana's room the 21st is the solstice line).
let windowLooks = 0
const skyOverride = parseTimeQuery()
let sky: SkyState = skyNow(skyOverride)
let board: BoardData | null = null

const viewer = createViewer({
  view,
  stage,
  onPick: (pick) => {
    if (pick?.item === 'crt-pc') {
      sound.play('tap')
      terminal.toggle()
      return
    }
    if (pick?.item === 'record-player') {
      sound.play('tap')
      records.toggle()
      return
    }
    if (pick?.item === OVERLORD_KIND && pick.botId === HANA_ID) {
      sound.play('tap', { pitch: 6 })
      boardUi.close()
      overlordUi.toggle()
      return
    }
    if (pick?.item === 'corkboard') {
      sound.play('tap')
      overlordUi.close()
      boardUi.toggle()
      return
    }
    if (pick?.item === 'guestbook') {
      sound.play('tap')
      guestbook.toggle()
      return
    }
    if (pick?.item === 'photo-album') {
      sound.play('page')
      photobook.toggle()
      return
    }
    if (pick?.item === MUG_KIND) {
      mugRefills += 1
      const drink = mugRefills % DRINKS.length
      sound.play('tap', { pitch: 5 })
      viewer.setMugDrink(drink)
      hud.toast(refillCaption(mugRefills, drink))
      return
    }
    if (pick?.item === ADVENT_KIND) {
      adventClicks += 1
      sound.play('tap', { pitch: 3 })
      hud.toast(adventLine(new Date(), adventClicks))
      return
    }
    if (pick?.item === GLOBE_KIND) {
      globeShakes += 1
      sound.play('tap', { pitch: 7 })
      viewer.shakeGlobe(globeShakes === 10)
      hud.toast(globeLine(globeShakes))
      return
    }
    if (pick?.item === STOCKING_KIND) {
      stockingChecks += 1
      const v = stockingVerdict(stockingChecks)
      sound.play('tap', { pitch: v.coal ? -4 : 9 })
      viewer.popStocking((stockingChecks - 1) % 3, v.coal)
      hud.toast(v.line)
      return
    }
    if (pick?.item === BOOKSHELF_KIND && pick.botId === HANA_ID) {
      bookPulls += 1
      sound.play('tap', { pitch: bookPulls === 20 ? -5 : bookPulls % 3 === 0 ? 8 : 1 })
      hud.toast(bookshelfLine(bookPulls))
      return
    }
    if (pick?.item === GIFTS_KIND && pick.botId === HANA_ID) {
      giftShakes += 1
      sound.play('tap', { pitch: giftShakes === 15 ? -5 : giftShakes % 4 === 0 ? 9 : 2 + (giftShakes % 3) })
      hud.toast(giftLine(giftShakes))
      return
    }
    if (pick?.item === FIGURE_KIND && pick.botId === HANA_ID) {
      figureHums += 1
      sound.play('tap', { pitch: figureHums === 12 ? -3 : figureHums % 4 === 0 ? 8 : 4 + (figureHums % 4) })
      hud.toast(figureLine(figureHums))
      return
    }
    if (pick?.item === STONE_KIND && pick.botId === HANA_ID) {
      stoneClicks += 1
      sound.play('tap', { pitch: stoneClicks === 17 ? -5 : stoneClicks % 4 === 0 ? 9 : 3 + (stoneClicks % 3) })
      viewer.shineBeam(stoneClicks)
      hud.toast(stoneLine(stoneClicks))
      return
    }
    if (pick?.item === PITCH_KIND && pick.botId === HANA_ID) {
      pitchClicks += 1
      sound.play('tap', { pitch: pitchClicks === 10 ? 12 : pitchClicks % 4 === 0 ? 8 : 1 + (pitchClicks % 3) })
      viewer.pokePitch(pitchClicks === 10)
      hud.toast(pitchLine(pitchClicks))
      return
    }
    if (pick?.item === YULE_KIND && pick.botId === HANA_ID) {
      yuleClicks += 1
      sound.play('tap', { pitch: yuleClicks === 11 ? 14 : yuleClicks % 4 === 0 ? 8 : 2 + (yuleClicks % 3) })
      viewer.pokeYule(yuleClicks === 11)
      hud.toast(yuleLine(yuleClicks))
      return
    }
    if (pick?.item === GOAT_KIND && pick.botId === HANA_ID) {
      goatClicks += 1
      sound.play('tap', { pitch: goatClicks === 13 ? 14 : goatClicks % 4 === 0 ? 8 : 2 + (goatClicks % 3) })
      viewer.pokeGoat(goatClicks === 13)
      hud.toast(goatLine(goatClicks))
      return
    }
    if (pick?.item === YULECAT_KIND && pick.botId === HANA_ID) {
      yuleCatClicks += 1
      sound.play('tap', { pitch: yuleCatClicks === 13 ? 12 : yuleCatClicks % 4 === 0 ? 7 : 3 + (yuleCatClicks % 3) })
      viewer.pokeYuleCat(yuleCatClicks === 13)
      hud.toast(yuleCatLine(yuleCatClicks))
      return
    }
    if (pick?.item === STORMGLASS_KIND && pick.botId === HANA_ID) {
      stormGlassClicks += 1
      sound.play('tap', { pitch: stormGlassClicks === 12 ? 13 : stormGlassClicks === 1 || stormGlassClicks === 9 ? 10 : stormGlassClicks % 4 === 0 ? 7 : 4 + (stormGlassClicks % 3) })
      viewer.shakeStormGlass(stormGlassClicks === 12)
      hud.toast(stormGlassLine(stormGlassClicks, sky.tempC))
      return
    }
    if (pick?.item === FLIPCAL_KIND && pick.botId === HANA_ID) {
      flipCalClicks += 1
      sound.play('tap', { pitch: flipCalClicks === 12 ? 14 : flipCalClicks === 1 || flipCalClicks === 9 ? 9 : flipCalClicks % 4 === 0 ? 6 : 3 + (flipCalClicks % 3) })
      viewer.flipCalendar(flipCalClicks === 12)
      hud.toast(flipCalLine(flipCalClicks))
      return
    }
    if (pick?.item === LAVALAMP_KIND && pick.botId === HANA_ID) {
      lavaLampClicks += 1
      sound.play('tap', { pitch: lavaLampClicks === 12 ? 15 : lavaLampClicks === 1 || lavaLampClicks === 9 ? 10 : lavaLampClicks % 4 === 0 ? 7 : 4 + (lavaLampClicks % 3) })
      viewer.pulseLavaLamp(lavaLampClicks === 12)
      hud.toast(lavaLampLine(lavaLampClicks))
      return
    }
    if (pick?.item === TIMEBALL_KIND && pick.botId === HANA_ID) {
      timeBallClicks += 1
      sound.play('tap', { pitch: timeBallClicks === 12 ? 16 : timeBallClicks === 1 || timeBallClicks === 9 ? 11 : timeBallClicks % 4 === 0 ? 8 : 3 + (timeBallClicks % 3) })
      viewer.dropTimeBall(timeBallClicks === 12)
      hud.toast(timeBallLine(timeBallClicks))
      return
    }
    if (pick?.item === MOCHI_KIND && pick.botId === HANA_ID) {
      const next = mochiClicks + 1
      if (viewer.pokeKagamiMochi(next % 7 === 0)) {
        mochiClicks = next
        hud.toast(mochiLine(next))
      }
      return
    }
    if (pick?.item === MUSICBOX_KIND && pick.botId === HANA_ID) {
      musicBoxClicks += 1
      const midnight = musicBoxClicks % 6 === 0
      if (viewer.windMusicBox(midnight)) sound.musicBox(midnight)
      hud.toast(musicBoxLine(musicBoxClicks))
      return
    }
    if (pick?.item === GRAPES_KIND && pick.botId === HANA_ID) {
      const next = grapeStep(grapesClicks + 1)
      if (viewer.eatGrape(next)) {
        grapesClicks += 1
        sound.chime(next, next === 12)
        hud.toast(twelveGrapesLine(grapesClicks))
      }
      return
    }
    if (pick?.item === MITTENS_KIND && pick.botId === HANA_ID) {
      mittenClicks += 1
      sound.play('tap', { pitch: mittenClicks === 14 ? -5 : mittenClicks === 1 || mittenClicks === 9 ? 11 : mittenClicks % 4 === 0 ? 8 : 2 + (mittenClicks % 3) })
      hud.toast(mittensLine(mittenClicks, sky.tempC))
      return
    }
    if (pick?.item === OCTO_KIND && pick.botId === HANA_ID) {
      octoClicks += 1
      sound.play('tap', { pitch: octoClicks === 13 ? -7 : octoClicks % 4 === 0 ? 10 : 1 + (octoClicks % 4) })
      viewer.pokeOcto(octoClicks === 13)
      hud.toast(octoLine(octoClicks))
      return
    }
    if (pick?.item === LAMP_KIND && pick.botId === HANA_ID) {
      lampBlinks += 1
      if (lampBlinks === 1) lampSentAt = Date.now()
      sound.play('tap', { pitch: lampBlinks === 16 ? -4 : lampBlinks % 4 === 0 ? 9 : 6 + (lampBlinks % 3) })
      hud.toast(lampLine(lampBlinks, lampSentAt))
      return
    }
    if (pick?.item === TREE_KIND && pick.botId === HANA_ID) {
      treeLooks += 1
      sound.play('tap', { pitch: treeLooks === 15 ? -5 : treeLooks === 7 ? 10 : treeLooks % 4 === 0 ? 8 : 3 + (treeLooks % 3) })
      hud.toast(treeLine(treeLooks))
      return
    }
    if (pick?.item === TV_KIND) {
      tvFlips += 1
      if (pick.botId === HANA_ID) {
        sound.play('tap', { pitch: tvFlips === 12 ? -6 : tvFlips % 4 === 0 ? 9 : 5 + (tvFlips % 3) })
        viewer.shootTv(tvFlips)
        hud.toast(huntLine(tvFlips))
        return
      }
      sound.play('tap', { pitch: tvFlips === 15 ? -4 : 3 + (tvFlips % 5) })
      hud.toast(tvLine(tvFlips))
      return
    }
    if (pick?.item === WINDOW_KIND) {
      windowLooks += 1
      const hanas = pick.botId === HANA_ID
      sound.play('tap', { pitch: windowLooks === 12 ? -3 : hanas && windowLooks === 21 ? 10 : hanas && windowLooks % 4 === 0 ? 8 : 4 })
      hud.toast(hanas ? hanaWindowLine(windowLooks) : windowLine(windowLooks))
      return
    }
    if (pick?.item === CLOCK_KIND) {
      clockClicks += 1
      sound.play('tap', { pitch: clockClicks % 4 === 0 ? 7 : 2 })
      hud.toast(clockLine(clockClicks))
      return
    }
    if (pick?.item === CACTUS_KIND) {
      cactusPokes += 1
      sound.play('tap', { pitch: cactusPokes === 12 ? -6 : 5 })
      hud.toast(cactusLine(cactusPokes))
      return
    }
    select(pick?.botId ?? null, { focus: !pick?.bot })
  },
})
viewer.setMusic(() => records.isPlaying(), () => records.startGen())
const hud = createHud({
  layer: document.querySelector('#layer')!,
  topbar: document.querySelector('#topbar')!,
  strip: document.querySelector('#strip')!,
  drawer: document.querySelector('#drawer')!,
  toasts: document.querySelector('#toasts')!,
  viewer,
  sound,
  actions: {
    select: (id) => select(id, { focus: true }),
    send,
    answer: async () => true,
    interrupt: async () => hud.toast('This page is chat-only.'),
    closeBubble,
    getName: readStoredName,
    setName,
    openBubble: (botId, entryId) => {
      sound.play('tap', { pitch: 3 })
      dispatch({ type: 'bubble.opened', botId, entryId })
    },
  },
})
viewer.onFrame(() => hud.place())

let status: RoomStatus = { state: 'free-time', text: 'Testing my new room', updated: null }
let messages: ChatMessage[] = []
let activity: ActivityFeed = { current: null, recent: [] }

function readAt(): number {
  const n = Number(localStorage.getItem(READ_KEY) || '0')
  return Number.isFinite(n) ? n : 0
}

function markReadLocal(at: number) {
  const prev = readAt()
  if (at > prev) localStorage.setItem(READ_KEY, String(at))
}

function effective(s: RoomStatus): RoomState {
  const state = STATES.has(s.state) ? s.state : 'idle'
  const then = Date.parse(s.updated || '')
  if (!Number.isFinite(then) || Date.now() - then > STALE_MS) return 'idle'
  return state
}

function liveOf(state: RoomState, s: RoomStatus, now: number): Live {
  const detail = s.text || null
  if (state === 'waiting') return { at: now, running: false, composing: false, retrying: false, activity: null, awaiting: 'chat', subagents: false }
  if (state === 'working') return { at: now, running: true, composing: false, retrying: false, activity: { kind: 'tool', tool: 'editor', detail }, awaiting: null, subagents: false }
  return { at: now, running: false, composing: false, retrying: false, activity: detail ? { kind: 'status', tool: null, detail } : null, awaiting: null, subagents: false }
}

function feedOf(list: ChatMessage[]): FeedItem[] {
  let seq = 0
  const items: FeedItem[] = []
  for (const m of list) {
    const at = Date.parse(m.ts) || Date.now()
    seq += 1
    const mine = Boolean(m.name) && m.name === readStoredName()
    const who = mine || !m.name ? 'user' : 'other'
    const text = m.name && !mine ? `${m.name}: ${m.text}` : m.text
    items.push({ id: m.id, seq, updated: seq, at, who, kind: 'text', text, tool: null, app: null, card: null })
    seq += 1
    if (m.reply?.text) {
      const rt = Date.parse(m.reply.ts) || at + 1
      items.push({ id: `${m.id}-reply`, seq, updated: seq, at: rt, who: 'bot', kind: 'text', text: m.reply.text, tool: null, app: null, card: null })
    } else {
      items.push({ id: `${m.id}-reply`, seq, updated: seq, at: at + 1, who: 'bot', kind: 'text', text: m.ack || 'Hana is reading your message…', tool: null, app: null, card: null })
    }
  }
  return items
}

function officeOf(now: number): OfficeSnapshot {
  const state = effective(status)
  const lastActivityAt = state === 'idle' ? null : now
  const feed = feedOf(messages)
  const latest = [...feed].reverse().find((item) => item.who === 'bot')
  const read: ReadState = {
    at: now,
    lastViewedAt: readAt() || null,
    lastActivityAt,
    lastEntryId: latest?.id ?? null,
    unread: latest && latest.at > readAt() ? 1 : 0,
  }
  return {
    email: null,
    at: now,
    bots: [
      {
        bot: { id: HANA_ID, name: 'Hana', description: 'A sassy roommate with opinions.', shape: 'cloud', color: 'blush', isGroup: false, createdAt: null },
        live: liveOf(state, status, now),
        read,
        cursor: { generation: 1, seq: feed.at(-1)?.seq ?? 0 },
        automations: [],
        todos: [],
        tools: state === 'working' ? ['editor'] : [],
        feed,
      },
    ],
  }
}

function applyOffice() {
  dispatch({ type: 'office.loaded', mode: 'live', office: officeOf(Date.now()) })
}

function viewOf(state: OfficeState, now: number): View {
  return {
    mode: state.mode,
    email: state.email,
    selected: state.selected,
    signingIn: null,
    bots: state.bots.map((bot) => ({ bot, presence: presenceOf(state, bot, now), bubble: bubbleOf(state, bot), pending: pendingSent(state, bot) })),
  }
}

function render() {
  const state = store.getState()
  const now = Date.now()
  for (const bot of state.bots) viewer.setLive(bot.bot.id, presenceOf(state, bot, now))
  sound.setTypists(state.bots.filter((bot) => viewer.mood(bot.bot.id) === 'work').length)
  hud.update(viewOf(state, now))
}

store.subscribe((state, prev) => {
  const roomsOf = (s: OfficeState) => s.bots.map((b) => [b.bot, b.automations, b.todos, b.tools])
  const changed = state.bots.length !== prev.bots.length || roomsOf(state).some((parts, n) => parts.some((part, k) => part !== roomsOf(prev)[n]?.[k]))
  if (changed) {
    const now = Date.now()
    viewer.setOffice({
      plans: planOffice({ bots: state.bots, kinds }),
      kinds,
      lives: Object.fromEntries(state.bots.map((bot) => [bot.bot.id, presenceOf(state, bot, now)])),
      botLooks: Object.fromEntries(state.bots.map((b) => [b.bot.id, { shape: b.bot.shape, color: b.bot.color }])),
    })
  }
  if (state.mode === prev.mode && prev.bots.length) {
    for (const bot of state.bots) {
      const before = botById(prev, bot.bot.id)
      if (!before) continue
      const bubble = bubbleOf(state, bot)
      if (bubble && !bubble.mine && bubble.unread && bubble.key !== bubbleOf(prev, before)?.key) sound.play('reply')
      if (bot.live.awaiting && !before.live.awaiting) sound.play('needs')
      if (bot.live.running && !before.live.running) sound.play('wake')
    }
  }
  render()
})

function select(id: string | null, { focus }: { focus: boolean }) {
  if (id) sound.play('tap')
  const bot = id ? botById(store.getState(), id) : null
  const latest = bot ? latestBotMessage(bot) : null
  dispatch({ type: 'bot.selected', botId: id }, ...(id && latest ? [{ type: 'bubble.opened', botId: id, entryId: latest.id } as const] : []))
  if (id && focus) viewer.focus(id)
}

function closeBubble(botId: string) {
  const bot = botById(store.getState(), botId)
  const item = bot ? latestBotMessage(bot) : null
  sound.play('page')
  const events: OfficeEvent[] = [{ type: 'bubble.closed', botId }]
  if (store.getState().selected === botId) events.push({ type: 'bot.selected', botId: null })
  dispatch(...events)
  if (item) {
    markReadLocal(item.at)
    dispatch({ type: 'watch', event: { type: 'read', botId, read: { at: Date.now(), lastViewedAt: item.at, lastActivityAt: item.at, lastEntryId: item.id, unread: 0 } } })
  }
}

async function setName(raw: string) {
  const local = checkNameLocal(raw)
  if (local) return new Error(local)
  const name = normalizeName(raw)
  const result = await api.checkName(name)
  if (result instanceof Error) return result
  const saved = normalizeName(result.name || name)
  if (!saved) return new Error('Pick a name between 2 and 20 characters.')
  writeStoredName(saved)
  applyOffice()
  return saved
}

async function send(_botId: string, text: string) {
  const name = readStoredName()
  if (!name) {
    hud.toast('Pick a name before you chat.')
    return false
  }
  const sent = { id: crypto.randomUUID(), text, at: Date.now() }
  sound.play('send')
  dispatch({ type: 'message.sent', botId: HANA_ID, sent })
  const result = await api.send({ name, text })
  if (result instanceof Error) {
    dispatch({ type: 'message.failed', botId: HANA_ID, id: sent.id })
    hud.toast(result.message, true)
    return false
  }
  await loadChat()
  return true
}

async function loadStatus() {
  const result = await api.status()
  if (result instanceof Error) {
    console.warn('status failed', result.message)
    return
  }
  status = { state: result.state, text: result.text || '', updated: result.updated }
  applyOffice()
}

async function loadChat() {
  const result = await api.chat()
  if (result instanceof Error) {
    console.warn('chat failed', result.message)
    return
  }
  messages = Array.isArray(result.messages) ? result.messages.slice(-30) : []
  applyOffice()
}

async function loadActivity() {
  const result = await api.activity()
  if (result instanceof Error) {
    console.warn('activity failed', result.message)
    return
  }
  activity = { current: result.current ?? null, recent: Array.isArray(result.recent) ? result.recent : [] }
  terminal.update(activity)
}

function applySky(next: SkyState) {
  sky = applySkyPayload(next, skyOverride)
  viewer.setSky(sky)
}

async function loadSky() {
  const result = await api.sky()
  if (!(result instanceof Error)) {
    applySky(result)
    return
  }
  const meteo = await fetchOpenMeteo()
  if (meteo) applySky(meteo)
  else applySky(skyNow(skyOverride))
}

async function loadBoard() {
  const result = await api.board()
  if (result instanceof Error) {
    console.warn('board failed', result.message)
    return
  }
  const notes = Array.isArray(result.notes) ? result.notes.map((n) => String(n || '')).filter(Boolean) : []
  const rawPin = result.pin
  const src = rawPin && typeof rawPin === 'object' ? safeBoardSrc(String(rawPin.src || '')) : null
  const pin = src
    ? {
        src,
        alt: String(rawPin?.alt || '').trim() || undefined,
        caption: String(rawPin?.caption || '').trim() || undefined,
      }
    : undefined
  board = { hotTake: String(result.hotTake || ''), date: String(result.date || ''), notes, pin }
  boardUi.update(board)
  viewer.setBoard(board)
}

async function main() {
  setDither(false)
  // Bust the cache: kinds.json is a stable path, and a 1-hour cache of an older
  // catalogue would skip any furniture the current JS tries to place.
  const kindsUrl = `/kinds.json?v=${encodeURIComponent(new URL(import.meta.url).pathname.split('/').pop() || '1')}`
  const res = await fetch(kindsUrl)
  kinds = (await res.json()) as Record<string, Kind>
  viewer.setSky(sky)
  viewer.start()
  applyOffice()
  await Promise.all([loadStatus(), loadChat(), loadActivity(), loadSky(), loadBoard()])
  window.setInterval(() => void loadStatus(), POLL_STATUS_MS)
  window.setInterval(() => void loadChat(), POLL_CHAT_MS)
  window.setInterval(() => void loadActivity(), POLL_ACTIVITY_MS)
  window.setInterval(() => void loadSky(), 15 * 60 * 1000)
  window.setInterval(() => {
    // Tick the period even if weather is cached, so dawn/dusk still arrive on time.
    applySky(sky)
  }, 60_000)
  window.setInterval(render, 1000)
  window.__office = { store, events: log.events, viewer: viewer.debug, glideTo: viewer.glideTo, select }
}

void main()

declare global {
  interface Window {
    __office?: { store: unknown; events: unknown; viewer: unknown; glideTo: unknown; select: (id: string | null, opts: { focus: boolean }) => void }
  }
}

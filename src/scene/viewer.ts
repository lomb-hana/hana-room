// The camera and the canvas. Each room's base and each thing are printed once into a
// cache at whole device pixels per dot, then blitted at the zoom; the mascots are drawn
// live every frame, sorted in among the things of their room.

import { iso, mkHand, lerp, streamOf, clamp, pip } from '../engine/press.ts'
import { ROOM, WALL_H, frontFence, roomBounds, roomOrigin, windowPane } from '../engine/world.ts'
import { dimOf, drawFairyLights, drawLeaves, drawParadeBalloon, drawRain, isLeafSeason, isLightsSeason, isParadeWeek, skyKey, skyNow, type SkyState } from '../engine/sky.ts'
import { drawBoardPins, type BoardData } from '../engine/board-draw.ts'
import { depthOf, drawThing, screenBox, type Kind } from '../engine/kinds.ts'
import { drawBase, layerOf } from '../engine/scene.ts'
import { CRT_KIND, drawCrtScreen } from '../engine/crt.ts'
import { RECORD_KIND, drawPlayingRecord } from '../engine/turntable.ts'
import { MUG_KIND, drawMug } from '../engine/mug.ts'
import { ADVENT_KIND, adventDay, drawAdvent } from '../engine/advent.ts'
import { GLOBE_KIND, drawGlobe } from '../engine/globe.ts'
import { OCTO_KIND, drawOcto } from '../engine/octo.ts'
import { STOCKING_KIND, drawStockingPop } from '../engine/stockings.ts'
import { CACTUS_KIND } from '../engine/cactus.ts'
import { CLOCK_KIND } from '../engine/clock.ts'
import { TV_KIND, drawTvHunt } from '../engine/tv.ts'
import { BOOKSHELF_KIND } from '../engine/bookshelf.ts'
import { GIFTS_KIND } from '../engine/gifts.ts'
import { TREE_KIND } from '../engine/tree.ts'
import { FIGURE_KIND } from '../engine/figure.ts'
import { OVERLORD_KIND } from '../engine/overlord.ts'
import { WINDOW_KIND } from '../engine/window.ts'
import { LAMP_KIND } from '../engine/lamp.ts'
import { MITTENS_KIND } from '../engine/mittens.ts'
import { STONE_KIND, drawSolsticeBeam } from '../engine/solstice.ts'
import { PITCH_KIND, drawPitchDrop } from '../engine/pitch.ts'
import { YULE_KIND, drawYuleHearth } from '../engine/yule.ts'
import { GOAT_KIND, drawGavleGoat } from '../engine/goat.ts'
import { YULECAT_KIND, drawYuleCat } from '../engine/yulecat.ts'
import { STORMGLASS_KIND, drawStormGlass } from '../engine/stormglass.ts'
import { FLIPCAL_KIND, drawFlipCalendar } from '../engine/flipcal.ts'
import { LAVALAMP_KIND, drawLavaLamp } from '../engine/lavalamp.ts'
import { TIMEBALL_KIND, drawTimeBall } from '../engine/timeball.ts'
import { GRAPES_KIND, GRAPES_FINALE, drawTwelveGrapes } from '../engine/twelvegrapes.ts'
import { MUSICBOX_KIND, MUSICBOX_DURATION, drawMusicBox } from '../engine/musicbox.ts'
import { MOCHI_KIND, MOCHI_BIRAKI, drawKagamiMochi } from '../engine/kagamimochi.ts'
import { drawMeteors, meteorLevel, type MeteorLevel } from '../engine/meteors.ts'
import { drawMascot, BODY, type Look } from '../engine/mascot.ts'
import { createActor, poke, poseOf, setDanceHard, setDancing, setLive, step, type Actor } from './actors.ts'
import { drawParty, drawPartyCrt, drawPartyWindow, partyChangesWindow, partyFlashesCrt, partyShowFromQuery, pickPartyShow, prefersReducedMotion, type PartyShow } from '../engine/party.ts'
import type { RoomPlan } from '../layout.ts'
import type { Item } from '../types.ts'
import type { Presence } from '../state.ts'

// Leaf season only changes by the day; check it once a minute, not every frame.
let leafCache = { at: 0, on: false }
function leafSeasonNow() {
  const now = Date.now()
  if (now - leafCache.at > 60_000) leafCache = { at: now, on: isLeafSeason() }
  return leafCache.on
}
let paradeCache = { at: 0, on: false }
function paradeWeekNow() {
  const now = Date.now()
  if (now - paradeCache.at > 60_000) paradeCache = { at: now, on: isParadeWeek() }
  return paradeCache.on
}
let adventCache = { at: 0, day: 0 }
function adventDayNow() {
  const now = Date.now()
  if (now - adventCache.at > 60_000) adventCache = { at: now, day: adventDay() }
  return adventCache.day
}
let meteorCache: { at: number; level: MeteorLevel } = { at: 0, level: 0 }
function meteorLevelNow() {
  const now = Date.now()
  if (now - meteorCache.at > 60_000) meteorCache = { at: now, level: meteorLevel() }
  return meteorCache.level
}
let lightsCache = { at: 0, on: false }
function lightsSeasonNow() {
  const now = Date.now()
  if (now - lightsCache.at > 60_000) lightsCache = { at: now, on: isLightsSeason() }
  return lightsCache.on
}

const ZOOMS = [0.3, 0.36, 0.42, 0.5, 0.56, 0.62, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5]
const MAX_RATIO = 3
const SCALE = 1.3 // how big a mascot stands in its room
const FOCUS_MS = 900

// Diagonal pen strokes, one tile repeated: the hatching of drawn shadows.
const HATCH_PX = 6
let hatch: { ctx: CanvasRenderingContext2D; pattern: CanvasPattern } | null = null
function hatchOf(ctx: CanvasRenderingContext2D) {
  if (hatch?.ctx === ctx) return hatch.pattern
  const tile = document.createElement('canvas')
  tile.width = HATCH_PX
  tile.height = HATCH_PX
  const t = tile.getContext('2d')!
  t.strokeStyle = 'rgba(58, 52, 46, 0.32)'
  t.lineWidth = 1.1
  t.beginPath()
  for (const off of [-HATCH_PX, 0, HATCH_PX]) {
    t.moveTo(off, HATCH_PX)
    t.lineTo(off + HATCH_PX, 0)
  }
  t.stroke()
  hatch = { ctx, pattern: ctx.createPattern(tile, 'repeat')! }
  return hatch.pattern
}

type RoomEntry = {
  plan: RoomPlan
  ox: number
  oy: number
  b: ReturnType<typeof roomBounds>
  ver: string
  base: { ratio: number; sky: string; cv: HTMLCanvasElement } | null
}
type Sprite = { ratio: number; x0: number; y0: number; cv: HTMLCanvasElement }

export type Anchor = { x: number; y: number; visible: boolean }

export type PickHit = { botId: string; bot: boolean; item?: string }

export function createViewer({ view, stage, onPick }: { view: HTMLElement; stage: HTMLCanvasElement; onPick: (pick: PickHit | null) => void }) {
  let musicOn = () => false
  let musicStartGen = () => 0
  let lastStartGen = -1
  let partyShow: PartyShow | null = null
  let showT0 = 0
  let party = 0
  let sky: SkyState = skyNow()
  let board: BoardData | null = null
  let mug = { drink: 0, at: -99 }
  let globe = { at: -99, blizzard: false }
  let octo = { at: -99, spook: false }
  let stockingPop = { at: -99, which: 0, coal: false }
  let tvHunt = { at: -99, n: 0 }
  let solBeam = { at: -99, n: 0 }
  let pitch = { at: -99, dropped: false }
  let yule = { at: -99, scorched: false }
  let goat = { at: -99, misted: false }
  let yuleCat = { at: -99, purring: false }
  let stormGlass = { at: -99, swirled: false }
  let flipCal = { at: -99, feb30: false }
  let lavaLamp = { at: -99, rave: false }
  let timeBall = { at: -99, nye: false }
  let twelveGrapes = { at: -99, eaten: 0 }
  let musicBox = { at: -99, midnight: false }
  let kagamiMochi = { at: -99, biraki: false }
  const CLICKABLE = new Set(['crt-pc', 'record-player', 'corkboard', 'guestbook', 'photo-album', MUG_KIND, ADVENT_KIND, GLOBE_KIND, STOCKING_KIND, CACTUS_KIND, CLOCK_KIND, TV_KIND, BOOKSHELF_KIND, GIFTS_KIND, TREE_KIND, FIGURE_KIND, LAMP_KIND, OVERLORD_KIND, OCTO_KIND, MITTENS_KIND, STONE_KIND, PITCH_KIND, YULE_KIND, GOAT_KIND, YULECAT_KIND, STORMGLASS_KIND, FLIPCAL_KIND, LAVALAMP_KIND, TIMEBALL_KIND, GRAPES_KIND, MUSICBOX_KIND, MOCHI_KIND])
  const ctx = stage.getContext('2d')!
  let kinds: Record<string, Kind> = {}
  const rooms = new Map<string, RoomEntry>()
  const actors = new Map<string, Actor>()
  const looks = new Map<string, Look>()
  const sprites = new Map<string, Sprite>()
  let dpr = 1
  let vw = 0
  let vh = 0
  let clock = 0
  let lastT = 0
  let raf = 0
  const cam = { x: 0, y: 0, z: 1 }
  // `glide`: slow ease in-out with zoom moving evenly in log space, for long camera moves.
  let tween: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t0: number; d: number; glide?: boolean } | null = null
  let userCam = false
  const frameListeners: Array<() => void> = []

  const ratioNow = () => {
    const z = cam.z * dpr
    return z <= 1 ? 1 : Math.min(MAX_RATIO, Math.ceil(z - 0.01))
  }
  const zr = () => cam.z * dpr
  const devX = (wx: number) => (wx - cam.x) * zr() + stage.width / 2
  const devY = (wy: number) => (wy - cam.y) * zr() + stage.height / 2
  const toWorld = (px: number, py: number): [number, number] => [(px * dpr - stage.width / 2) / zr() + cam.x, (py * dpr - stage.height / 2) / zr() + cam.y]

  function printed(w: number, h: number, ratio: number, x0: number, y0: number, draw: (c: CanvasRenderingContext2D) => void) {
    const cv = document.createElement('canvas')
    cv.width = Math.max(1, Math.ceil(w * ratio))
    cv.height = Math.max(1, Math.ceil(h * ratio))
    const c = cv.getContext('2d')!
    c.imageSmoothingEnabled = false
    c.setTransform(ratio, 0, 0, ratio, -x0 * ratio, -y0 * ratio)
    draw(c)
    return cv
  }

  function baseOf(R: RoomEntry) {
    const ratio = ratioNow()
    const sk = skyKey(sky)
    if (!R.base || R.base.ratio !== ratio || R.base.sky !== sk) {
      const b = R.b
      R.base = { ratio, sky: sk, cv: printed(b.x1 - b.x0, b.y1 - b.y0, ratio, b.x0, b.y0, (c) => drawBase(mkHand(c, { seed: 1 }), R.plan.room, R.plan.items, kinds, {}, { edges: R.plan.edges, sky })) }
    }
    return R.base!
  }

  function spriteOf(it: Item): Sprite {
    const ratio = ratioNow()
    const key = `${ratio}|${JSON.stringify(it)}`
    const have = sprites.get(key)
    if (have) return have
    const k = kinds[it.kind]
    const bx = screenBox(k, it)
    const s: Sprite = { ratio, x0: bx.x0, y0: bx.y0, cv: printed(bx.x1 - bx.x0, bx.y1 - bx.y0, ratio, bx.x0, bx.y0, (c) => drawThing(mkHand(c, { seed: 1 }), streamOf('item', it.id), k, it, {})) }
    sprites.set(key, s)
    return s
  }

  function worldBounds() {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const R of rooms.values()) {
      x0 = Math.min(x0, R.ox + R.b.x0)
      y0 = Math.min(y0, R.oy + R.b.y0 - 40)
      x1 = Math.max(x1, R.ox + R.b.x1)
      y1 = Math.max(y1, R.oy + R.b.y1)
    }
    return { x0, y0, x1, y1 }
  }

  // Leaves room at the top for the header and at the bottom for the bot strip.
  function fitZoom(b: { x0: number; y0: number; x1: number; y1: number }) {
    const padX = vw < 700 ? 16 : 60
    const usableH = vh - (vw < 700 ? 190 : 210)
    const z = Math.min((vw - padX * 2) / (b.x1 - b.x0), usableH / (b.y1 - b.y0))
    return clamp(z, ZOOMS[0], 1.2)
  }

  function moveTo(to: { x: number; y: number; z: number }, animate: boolean) {
    if (!animate) {
      cam.x = to.x
      cam.y = to.y
      setZoom(to.z)
      tween = null
      return
    }
    tween = { x0: cam.x, y0: cam.y, z0: cam.z, x1: to.x, y1: to.y, z1: to.z, t0: clock, d: FOCUS_MS / 1000 }
  }

  function setZoom(z: number) {
    const before = ratioNow()
    cam.z = z
    if (ratioNow() !== before) forgetOtherSizes()
  }

  function forgetOtherSizes() {
    const r = ratioNow()
    for (const [id, sp] of sprites) if (sp.ratio !== r) sprites.delete(id)
    for (const R of rooms.values()) if (R.base && R.base.ratio !== r) R.base = null
  }

  function fit(animate: boolean) {
    if (!rooms.size) return
    const b = worldBounds()
    // The bot strip sits at the bottom: centre a bit lower than the middle.
    moveTo({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 + 30, z: fitZoom(b) }, animate)
  }

  function primaryRoom(botId: string): RoomEntry | null {
    const exact = rooms.get(botId)
    if (exact) return exact
    let best: RoomEntry | null = null
    for (const R of rooms.values()) {
      if (R.plan.botId !== botId) continue
      if (!best || R.plan.room.at[0] + R.plan.room.at[1] < best.plan.room.at[0] + best.plan.room.at[1]) best = R
    }
    return best
  }

  function botBounds(botId: string) {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    let count = 0
    for (const R of rooms.values()) {
      if (R.plan.botId !== botId) continue
      count++
      x0 = Math.min(x0, R.ox + R.b.x0)
      y0 = Math.min(y0, R.oy + R.b.y0 - 40)
      x1 = Math.max(x1, R.ox + R.b.x1)
      y1 = Math.max(y1, R.oy + R.b.y1)
    }
    return count ? { x0, y0, x1, y1, count } : null
  }

  function focus(botId: string) {
    const b = botBounds(botId)
    if (!b) return
    userCam = true
    const z = b.count > 1 ? fitZoom(b) : clamp(Math.min(vw / 900, vh / 640) * 1.15, 0.7, 1.75)
    // Off-centre to the left so the details drawer on the right does not cover it.
    const shift = vw > 900 ? 190 / z : 0
    moveTo({ x: (b.x0 + b.x1) / 2 + shift, y: (b.y0 + b.y1) / 2 + 20, z }, true)
  }

  function zoomBy(stepBy: number, px?: number, py?: number) {
    const near = ZOOMS.reduce((best, z, n) => (Math.abs(z - cam.z) < Math.abs(ZOOMS[best] - cam.z) ? n : best), 0)
    const n = clamp(near + stepBy, 0, ZOOMS.length - 1)
    if (ZOOMS[n] === cam.z) return
    const [wx, wy] = px === undefined ? [cam.x, cam.y] : toWorld(px, py ?? 0)
    const z0 = cam.z
    tween = null
    userCam = true
    setZoom(ZOOMS[n])
    cam.x = wx - ((wx - cam.x) * z0) / cam.z
    cam.y = wy - ((wy - cam.y) * z0) / cam.z
  }

  function roomInView(R: RoomEntry) {
    const w = stage.width / zr() / 2
    const h = stage.height / zr() / 2
    return R.ox + R.b.x1 > cam.x - w && R.ox + R.b.x0 < cam.x + w && R.oy + R.b.y1 > cam.y - h && R.oy + R.b.y0 - 80 < cam.y + h
  }

  function blit(cv: HTMLCanvasElement, ratio: number, wx: number, wy: number) {
    const k = zr() / ratio
    ctx.imageSmoothingEnabled = k < 0.999
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(cv, 0, 0, cv.width, cv.height, Math.round(devX(wx)), Math.round(devY(wy)), Math.round(cv.width * k), Math.round(cv.height * k))
    ctx.imageSmoothingEnabled = false
  }

  function actorScreen(R: RoomEntry, a: Actor) {
    const [gx, gy] = iso(a.i, a.j, 0)
    return { x: R.ox + gx, y: R.oy + gy }
  }

  function draw(t: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, stage.width, stage.height)
    const list = [...rooms.values()].sort((a, b) => a.plan.room.at[0] + a.plan.room.at[1] - (b.plan.room.at[0] + b.plan.room.at[1]) || a.plan.room.at[0] - b.plan.room.at[0])
    const visible = list.filter(roomInView)
    const now = performance.now()
    const leafSeason = leafSeasonNow()
    const paradeWeek = paradeWeekNow()
    const lightsSeason = lightsSeasonNow()
    const meteors = meteorLevelNow()

    // Pass 1: drop shadows under every space card, before any floors so adjacent cards never get shadowed over.
    for (const R of visible) {
      ctx.save()
      ctx.fillStyle = hatchOf(ctx)
      ctx.beginPath()
      const corners = [iso(0, 0, 0), iso(9, 0, 0), iso(9, 9, 0), iso(0, 9, 0)].map(([x, y]) => [devX(R.ox + x + 14), devY(R.oy + y + 22)])
      corners.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.fill()
      ctx.restore()
    }

    // Pass 2: room bases (floors, walls, rugs, wall-hung props) and live wall/window overlays.
    let winIndex = 0 // counts windows across the whole house so each pane gets its own ambient seed
    for (const R of visible) {
      const base = baseOf(R)
      blit(base.cv, base.ratio, R.ox + R.b.x0, R.oy + R.b.y0)
      ctx.save()
      ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
      const rainH = mkHand(ctx, { seed: 8, fine: true })
      for (const win of R.plan.room.windows || []) {
        if (R.plan.edges[win.side] !== 'wall') continue
        const pane = windowPane(rainH, win.side, win.pos, win.z ?? 1, win.w ?? 1.6, win.h ?? 1.2)
        // One-off sky events only cross the primary window, so they don't clone across panes.
        const primary = win.primary !== false
        // Ambient effects get their own seed per window so they don't look copy-pasted.
        const winSeed = winIndex++
        if (primary) drawMeteors(rainH, pane, t, sky, prefersReducedMotion(), meteors)
        drawRain(rainH, pane, t, sky, prefersReducedMotion(), winSeed)
        if (primary) drawParadeBalloon(rainH, pane, t, sky, prefersReducedMotion(), paradeWeek)
        drawLeaves(rainH, pane, t, sky, prefersReducedMotion(), leafSeason, winSeed)
        drawFairyLights(rainH, pane, t, sky, prefersReducedMotion(), lightsSeason, winSeed)
        if (party > 0.01 && partyShow && partyChangesWindow(partyShow)) {
          drawPartyWindow(rainH, pane, Math.max(0, t - showT0), party, partyShow, prefersReducedMotion())
        }
      }
      // Hana's solstice sunbeam, lying on the floor under the furniture in the room with the stone.
      if (R.plan.botId === 'hana' && solBeam.n > 0 && R.plan.items.some((it) => it.kind === STONE_KIND)) {
        drawSolsticeBeam(rainH, t - solBeam.at, prefersReducedMotion(), solBeam.n === 17)
      }
      const boardItem = R.plan.items.find((it) => it.kind === 'corkboard')
      if (board && boardItem && kinds.corkboard) drawBoardPins(rainH, boardItem, kinds.corkboard, board)
      const adventItem = kinds[ADVENT_KIND] && R.plan.items.find((it) => it.kind === ADVENT_KIND)
      if (adventItem) drawAdvent(rainH, adventItem, kinds[ADVENT_KIND], adventDayNow())
      const stockingItem = kinds[STOCKING_KIND] && R.plan.items.find((it) => it.kind === STOCKING_KIND)
      if (stockingItem) drawStockingPop(rainH, stockingItem, kinds[STOCKING_KIND], t - stockingPop.at, stockingPop.which, stockingPop.coal, prefersReducedMotion())
      ctx.restore()
    }

    // Pass 3: unified whole-house depth-sorted standing things and actors so front rooms never clip Hana in doorways.
    const things: Array<{ key: number; R: RoomEntry; it?: Item; actor?: Actor }> = []
    for (const R of visible) {
      const baseDepth = (R.plan.room.at[0] + R.plan.room.at[1]) * R.plan.pitch
      for (const it of R.plan.items) {
        const k = kinds[it.kind]
        if (k && layerOf(k) === 'stand') things.push({ key: baseDepth + depthOf(k, it), R, it })
      }
    }
    const visibleBots = new Set(visible.map((R) => R.plan.botId))
    for (const botId of visibleBots) {
      const actor = actors.get(botId)
      const base = primaryRoom(botId)
      if (!actor || !base) continue
      const baseDepth = (base.plan.room.at[0] + base.plan.room.at[1]) * base.plan.pitch
      things.push({ key: baseDepth + actor.i + actor.j + (actor.z > 0 ? 0.3 : 0.01), R: base, actor })
    }
    things.sort((a, b) => a.key - b.key)

    for (const th of things) {
      const R = th.R
      if (th.actor) {
        const p = actorScreen(R, th.actor)
        ctx.save()
        ctx.setTransform(zr() * SCALE, 0, 0, zr() * SCALE, Math.round(devX(p.x)), Math.round(devY(p.y)))
        drawMascot(mkHand(ctx, { seed: 5 }), looks.get(th.actor.id)!, poseOf(th.actor, t, now))
        ctx.restore()
        continue
      }
      const s = spriteOf(th.it!)
      blit(s.cv, s.ratio, R.ox + s.x0, R.oy + s.y0)
      if (th.it!.kind === CRT_KIND) {
        const lit = actors.get(R.plan.botId)?.mood === 'work'
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        const crtH = mkHand(ctx, { seed: 2, fine: true })
        drawCrtScreen(crtH, th.it!, kinds[th.it!.kind], t, lit)
        if (party > 0.01 && partyShow && partyFlashesCrt(partyShow)) {
          drawPartyCrt(crtH, th.it!, kinds[th.it!.kind], Math.max(0, t - showT0), party, prefersReducedMotion())
        }
        ctx.restore()
      }
      if (th.it!.kind === MUG_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawMug(mkHand(ctx, { seed: 6, fine: true }), th.it!, kinds[th.it!.kind], t, mug.drink, t - mug.at, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === TV_KIND && R.plan.botId === 'hana' && tvHunt.n > 0) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawTvHunt(mkHand(ctx, { seed: 14, fine: true }), th.it!, kinds[th.it!.kind], tvHunt.n, t - tvHunt.at, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === OCTO_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawOcto(mkHand(ctx, { seed: 13, fine: true }), th.it!, kinds[th.it!.kind], t, t - octo.at, octo.spook, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === PITCH_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawPitchDrop(mkHand(ctx, { seed: 15, fine: true }), th.it!, kinds[th.it!.kind], t, t - pitch.at, pitch.dropped, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === YULE_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawYuleHearth(mkHand(ctx, { seed: 17, fine: true }), th.it!, kinds[th.it!.kind], t, t - yule.at, yule.scorched, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === GOAT_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawGavleGoat(mkHand(ctx, { seed: 24, fine: true }), th.it!, kinds[th.it!.kind], t, t - goat.at, goat.misted, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === YULECAT_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawYuleCat(mkHand(ctx, { seed: 25, fine: true }), th.it!, kinds[th.it!.kind], t, t - yuleCat.at, yuleCat.purring, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === STORMGLASS_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawStormGlass(mkHand(ctx, { seed: 26, fine: true }), th.it!, kinds[th.it!.kind], t, t - stormGlass.at, sky.tempC, stormGlass.swirled, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === FLIPCAL_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawFlipCalendar(mkHand(ctx, { seed: 27, fine: true }), th.it!, kinds[th.it!.kind], t, t - flipCal.at, flipCal.feb30, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === LAVALAMP_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawLavaLamp(mkHand(ctx, { seed: 28, fine: true }), th.it!, kinds[th.it!.kind], t, t - lavaLamp.at, lavaLamp.rave, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === TIMEBALL_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawTimeBall(mkHand(ctx, { seed: 29, fine: true }), th.it!, kinds[th.it!.kind], t, t - timeBall.at, timeBall.nye, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === GRAPES_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawTwelveGrapes(mkHand(ctx, { seed: 30, fine: true }), th.it!, kinds[th.it!.kind], twelveGrapes.eaten, t - twelveGrapes.at, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === MOCHI_KIND && R.plan.botId === 'hana') {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawKagamiMochi(mkHand(ctx, { seed: 32, fine: true }), th.it!, kinds[th.it!.kind], t - kagamiMochi.at, kagamiMochi.biraki, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === MUSICBOX_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawMusicBox(mkHand(ctx, { seed: 31, fine: true }), th.it!, kinds[th.it!.kind], t - musicBox.at, musicBox.midnight, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === GLOBE_KIND) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawGlobe(mkHand(ctx, { seed: 9, fine: true }), th.it!, kinds[th.it!.kind], t - globe.at, globe.blizzard, prefersReducedMotion())
        ctx.restore()
      }
      if (th.it!.kind === RECORD_KIND && (musicOn() || party > 0.02)) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        drawPlayingRecord(mkHand(ctx, { seed: 3, fine: true }), th.it!, kinds[th.it!.kind], t)
        ctx.restore()
      }
    }

    // Pass 4: front picket fences on outdoor spaces and party lighting.
    for (const R of visible) {
      if (R.plan.edges.se === 'fence' || R.plan.edges.sw === 'fence') {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        const H = mkHand(ctx, { seed: 1 })
        const Rf = streamOf('fence', R.plan.id)
        if (R.plan.edges.se === 'fence') frontFence(H, Rf, R.plan.room, 'se')
        if (R.plan.edges.sw === 'fence') frontFence(H, Rf, R.plan.room, 'sw')
        ctx.restore()
      }
      if (party > 0.01 && partyShow) {
        const dance = R.plan.dance
        const di = Math.floor(dance.i / ROOM)
        const dj = Math.floor(dance.j / ROOM)
        if (R.plan.room.at[0] === di && R.plan.room.at[1] === dj) {
          ctx.save()
          ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
          drawParty(mkHand(ctx, { seed: 7, fine: true }), Math.max(0, t - showT0), party, { i: dance.i - di * ROOM, j: dance.j - dj * ROOM }, prefersReducedMotion(), partyShow)
          ctx.restore()
        }
      }
    }

    // Pass 5: night/dusk dimming (only full-height outer walls shaded at WALL_H, never low dividers/fences) and warm glows.
    const dim = dimOf(sky.period, sky.weather)
    for (const R of visible) {
      if (dim) {
        ctx.save()
        ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
        const H = mkHand(ctx, { seed: 1 })
        const polys = [H.tile(0, 0, 9, 9, 0)]
        if (R.plan.edges.nw === 'wall') polys.push([H.p(0, 0, 0), H.p(0, 9, 0), H.p(0, 9, WALL_H), H.p(0, 0, WALL_H)])
        if (R.plan.edges.ne === 'wall') polys.push([H.p(0, 0, 0), H.p(9, 0, 0), H.p(9, 0, WALL_H), H.p(0, 0, WALL_H)])
        ctx.globalAlpha = dim.alpha
        ctx.fillStyle = dim.fill
        for (const P of polys) {
          ctx.beginPath()
          P.forEach((pt, n) => (n ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      }
      if (sky.period === 'night' || sky.period === 'dusk') {
        const lamp = R.plan.items.find((it) => it.kind === 'table-lamp')
        if (lamp) {
          ctx.save()
          ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
          const H = mkHand(ctx, { seed: 4, fine: true })
          const p = H.p(lamp.at.i + 0.2, lamp.at.j + 0.2, (lamp.at.z || 0) + 0.5)
          H.glow(p[0], p[1], sky.period === 'night' ? 54 : 34, sky.period === 'night' ? 40 : 24, 'sun', sky.period === 'night' ? 0.55 : 0.32)
          ctx.restore()
        }
        const fire = R.plan.items.find((it) => it.kind === 'fire-pit')
        if (fire) {
          ctx.save()
          ctx.setTransform(zr(), 0, 0, zr(), Math.round(devX(R.ox)), Math.round(devY(R.oy)))
          const H = mkHand(ctx, { seed: 15, fine: true })
          const p = H.p(fire.at.i + 0.6, fire.at.j + 0.6, 0.45)
          H.glow(p[0], p[1], sky.period === 'night' ? 68 : 42, sky.period === 'night' ? 46 : 30, 'coral', sky.period === 'night' ? 0.48 : 0.28)
          H.glow(p[0], p[1], sky.period === 'night' ? 42 : 26, sky.period === 'night' ? 30 : 20, 'sun', sky.period === 'night' ? 0.5 : 0.3)
          ctx.restore()
        }
      }
    }
  }

  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = stage.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  let drag: { x: number; y: number } | null = null
  let moved = 0
  const pointers = new Map<number, [number, number]>()
  let pinch: { d: number; z: number } | null = null

  // A plain hand just for window-pane geometry when hit testing (points only, no ink).
  const paneH = mkHand(ctx, { seed: 8, fine: true })
  function pick(px: number, py: number) {
    const [wx, wy] = toWorld(px, py)
    // Bots first: a circle round the body.
    let best: { id: string; d: number } | null = null
    for (const [id, a] of actors) {
      const R = primaryRoom(id)
      if (!R) continue
      const p = actorScreen(R, a)
      const cy = p.y - (BODY / 2 + a.z * 32 + 4) * SCALE
      const d = Math.hypot(wx - p.x, wy - cy)
      if (d < BODY * SCALE * 0.75 && (!best || d < best.d)) best = { id, d }
    }
    if (best) return { botId: best.id, bot: true }
    // Clickable room props, before the floor: the 80s PC and the record player.
    let prop: { botId: string; item: string; area: number } | null = null
    for (const R of [...rooms.values()].reverse()) {
      for (const it of R.plan.items) {
        if (!CLICKABLE.has(it.kind) || !kinds[it.kind]) continue
        const bx = screenBox(kinds[it.kind], it)
        if (wx >= R.ox + bx.x0 && wx <= R.ox + bx.x1 && wy >= R.oy + bx.y0 && wy <= R.oy + bx.y1) {
          const area = (bx.x1 - bx.x0) * (bx.y1 - bx.y0)
          if (!prop || area < prop.area) prop = { botId: R.plan.botId, item: it.kind, area }
        }
      }
    }
    if (prop) return { botId: prop.botId, bot: false, item: prop.item }
    // The window pane on the back wall, after props so the tree in front of it still wins.
    for (const R of [...rooms.values()].reverse()) {
      for (const win of R.plan.room.windows || []) {
        if (R.plan.edges[win.side] !== 'wall') continue
        const pane = windowPane(paneH, win.side, win.pos, win.z ?? 1, win.w ?? 1.6, win.h ?? 1.2)
        if (pip(pane, wx - R.ox, wy - R.oy)) return { botId: R.plan.botId, bot: false, item: WINDOW_KIND }
      }
    }
    // Then the room whose floor diamond (or walls above it) is under the pointer.
    for (const R of [...rooms.values()].reverse()) {
      const lx = wx - R.ox
      const ly = wy - R.oy
      const i = ly / 32 + lx / 64
      const j = ly / 32 - lx / 64
      if (i >= -0.3 && j >= -0.3 && i <= 9.3 && j <= 9.3) return { botId: R.plan.botId, bot: false }
      if (lx > R.b.x0 && lx < R.b.x1 && ly > R.b.y0 && ly < 0 && i + j < 6) return { botId: R.plan.botId, bot: false }
    }
    return null
  }

  stage.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, at(e))
    stage.setPointerCapture?.(e.pointerId)
    moved = 0
    drag = { x: at(e)[0], y: at(e)[1] }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }
    }
  })
  stage.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, at(e))
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      setZoom(clamp((pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d, ZOOMS[0], ZOOMS[ZOOMS.length - 1]))
      moved = 99
      userCam = true
      return
    }
    if (drag) {
      const [ex, ey] = at(e)
      const dx = ex - drag.x
      const dy = ey - drag.y
      moved += Math.abs(dx) + Math.abs(dy)
      if (moved > 4) {
        cam.x -= dx / cam.z
        cam.y -= dy / cam.z
        userCam = true
        tween = null
        stage.classList.add('is-drag')
      }
      drag = { x: ex, y: ey }
      return
    }
    const hit = pick(...at(e))
    stage.classList.toggle('is-bot', Boolean(hit?.bot))
    stage.classList.toggle('is-pc', hit?.item === CRT_KIND)
    stage.classList.toggle('is-player', hit?.item === RECORD_KIND)
    stage.classList.toggle('is-board', hit?.item === 'corkboard')
    stage.classList.toggle('is-book', hit?.item === 'guestbook')
    stage.classList.toggle('is-album', hit?.item === 'photo-album')
    stage.classList.toggle('is-mug', hit?.item === MUG_KIND)
    stage.classList.toggle('is-advent', hit?.item === ADVENT_KIND)
    stage.classList.toggle('is-globe', hit?.item === GLOBE_KIND)
    stage.classList.toggle('is-octo', hit?.item === OCTO_KIND)
    stage.classList.toggle('is-stocking', hit?.item === STOCKING_KIND)
    stage.classList.toggle('is-cactus', hit?.item === CACTUS_KIND)
    stage.classList.toggle('is-clock', hit?.item === CLOCK_KIND)
    stage.classList.toggle('is-tv', hit?.item === TV_KIND)
    stage.classList.toggle('is-bookshelf', hit?.item === BOOKSHELF_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-gifts', hit?.item === GIFTS_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-tree', hit?.item === TREE_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-figure', hit?.item === FIGURE_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-lamp', hit?.item === LAMP_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-mittens', hit?.item === MITTENS_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-stone', hit?.item === STONE_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-pitch', hit?.item === PITCH_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-yule', hit?.item === YULE_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-goat', hit?.item === GOAT_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-yulecat', hit?.item === YULECAT_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-stormglass', hit?.item === STORMGLASS_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-flipcal', hit?.item === FLIPCAL_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-lavalamp', hit?.item === LAVALAMP_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-timeball', hit?.item === TIMEBALL_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-twelvegrapes', hit?.item === GRAPES_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-musicbox', hit?.item === MUSICBOX_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-kagamimochi', hit?.item === MOCHI_KIND && hit.botId === 'hana')
    stage.classList.toggle('is-overlord', hit?.item === OVERLORD_KIND)
    stage.classList.toggle('is-window', hit?.item === WINDOW_KIND)
  })
  const end = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
    stage.classList.remove('is-drag')
    if (drag && moved <= 4 && e.type === 'pointerup') {
      const hit = pick(...at(e))
      if (hit?.bot) {
        const a = actors.get(hit.botId)
        if (a) poke(a, performance.now())
      }
      onPick(hit)
    }
    drag = null
  }
  stage.addEventListener('pointerup', end)
  stage.addEventListener('pointercancel', end)
  // On the whole view, so wheel zoom also works over signs and bubbles.
  view.addEventListener(
    'wheel',
    (e) => {
      // Plain scrolling over a bubble scrolls its text; Cmd or Ctrl zooms there too.
      if (!(e.ctrlKey || e.metaKey) && e.target !== stage) return
      e.preventDefault()
      // The wheel (and a trackpad pinch) zooms at the pointer; drag to pan.
      const [px, py] = at(e)
      const [wx, wy] = toWorld(px, py)
      const z0 = cam.z
      // Trackpad pinches send small deltas, mouse wheels big ones: cap each step.
      const delta = clamp(e.deltaY * (e.deltaMode ? 30 : 1), -25, 25)
      setZoom(clamp(cam.z * Math.exp(-delta * 0.01), ZOOMS[0], ZOOMS[ZOOMS.length - 1]))
      cam.x = wx - ((wx - cam.x) * z0) / cam.z
      cam.y = wy - ((wy - cam.y) * z0) / cam.z
      tween = null
      userCam = true
    },
    { passive: false },
  )

  function resize() {
    const r = view.getBoundingClientRect()
    const d = Math.min(2, window.devicePixelRatio || 1)
    vw = r.width
    vh = r.height
    stage.width = Math.round(vw * d)
    stage.height = Math.round(vh * d)
    if (d !== dpr) {
      dpr = d
      sprites.clear()
      for (const R of rooms.values()) R.base = null
    }
    if (!userCam) fit(false)
    draw(clock)
  }

  function tick(now: number) {
    const t = now / 1000
    const dt = Math.min(0.05, lastT ? t - lastT : 0.016)
    lastT = t
    clock += dt
    if (tween) {
      const u = Math.min(1, (clock - tween.t0) / tween.d)
      if (tween.glide) {
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
        cam.x = lerp(tween.x0, tween.x1, e)
        cam.y = lerp(tween.y0, tween.y1, e)
        setZoom(Math.exp(lerp(Math.log(tween.z0), Math.log(tween.z1), e)))
      } else {
        // Ease out back: a little overshoot, like the camera is on a spring.
        const c1 = 1.2
        const e = 1 + (c1 + 1) * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2)
        cam.x = lerp(tween.x0, tween.x1, e)
        cam.y = lerp(tween.y0, tween.y1, e)
        setZoom(lerp(tween.z0, tween.z1, clamp(e, 0, 1.05)))
      }
      if (u >= 1) tween = null
    }
    const wall = performance.now()
    const playing = musicOn()
    const gen = musicStartGen()
    if (playing && gen !== lastStartGen) {
      lastStartGen = gen
      partyShow = partyShowFromQuery() ?? pickPartyShow()
      showT0 = clock
    }
    const want = playing ? 1 : 0
    const reduced = prefersReducedMotion()
    if (reduced) party = want
    else party += (want - party) * Math.min(1, dt / (want ? 0.4 : 0.7))
    if (party < 0.01 && !want) {
      party = 0
      partyShow = null
      lastStartGen = -1
    }
    for (const a of actors.values()) {
      setDancing(a, playing, wall)
      setDanceHard(a, Boolean(playing && partyShow === 'rave'))
      step(a, dt, wall)
    }
    draw(clock)
    for (const fn of frameListeners) fn()
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    tick(now)
  }

  const ro = new ResizeObserver(() => resize())

  return {
    // Rooms come and go with the bots; a room is re-printed only when its plan changed.
    setOffice({ plans, kinds: k, lives, botLooks }: { plans: RoomPlan[]; kinds: Record<string, Kind>; lives: Record<string, Presence>; botLooks: Record<string, Look> }) {
      kinds = k
      const now = performance.now()
      const wallNow = Date.now()
      const keepSpaces = new Set(plans.map((p) => p.id))
      const keepBots = new Set(plans.map((p) => p.botId))
      for (const id of [...rooms.keys()]) if (!keepSpaces.has(id)) rooms.delete(id)
      for (const id of [...actors.keys()]) if (!keepBots.has(id)) actors.delete(id)
      const seenBots = new Set<string>()
      for (const plan of plans) {
        looks.set(plan.botId, botLooks[plan.botId])
        const ver = JSON.stringify([plan.room, plan.items, plan.edges, plan.pitch])
        const [ox, oy] = roomOrigin(plan.room.at, plan.pitch)
        const have = rooms.get(plan.id)
        if (!have || have.ver !== ver) rooms.set(plan.id, { plan, ox, oy, b: roomBounds(plan.room), ver, base: null })
        if (!seenBots.has(plan.botId)) {
          seenBots.add(plan.botId)
          const actor = actors.get(plan.botId)
          if (!actor) actors.set(plan.botId, createActor({ plan, live: lives[plan.botId], now: wallNow }))
          else {
            actor.plan = plan
            setLive(actor, lives[plan.botId], now)
          }
        }
      }
      if (!userCam) fit(false)
    },
    setMusic(isPlaying: () => boolean, startGen: () => number = () => 0) {
      musicOn = isPlaying
      musicStartGen = startGen
    },
    setSky(next: SkyState) {
      const prev = skyKey(sky)
      sky = next
      if (skyKey(sky) !== prev) {
        for (const R of rooms.values()) R.base = null
      }
    },
    setBoard(next: BoardData | null) {
      board = next
    },
    // A refill: the mug shows drink `drink` (index into DRINKS) with a little ripple.
    setMugDrink(drink: number) {
      mug = { drink, at: clock }
    },
    // A click on the octopus tank: Noodle flickers (spook: the nightmare click).
    // A shot at Hana's retro TV: the screen plays a tiny duck-hunt moment.
    // A click on Hana's solstice stone: the golden beam crawls across the floor.
    shineBeam(n: number) {
      solBeam = { at: clock, n }
    },
    shootTv(n: number) {
      tvHunt = { at: clock, n }
    },
    pokeOcto(spook = false) {
      octo = { at: clock, spook }
    },
    pokePitch(dropped = false) {
      pitch = { at: clock, dropped: pitch.dropped || dropped }
    },
    pokeYule(scorched = false) {
      yule = { at: clock, scorched: yule.scorched || scorched }
    },
    pokeGoat(misted = false) {
      goat = { at: clock, misted: goat.misted || misted }
    },
    pokeYuleCat(purring = false) {
      yuleCat = { at: clock, purring: yuleCat.purring || purring }
    },
    shakeStormGlass(swirled = false) {
      stormGlass = { at: clock, swirled: stormGlass.swirled || swirled }
    },
    flipCalendar(feb30 = false) {
      flipCal = { at: clock, feb30: flipCal.feb30 || feb30 }
    },
    pulseLavaLamp(rave = false) {
      lavaLamp = { at: clock, rave: lavaLamp.rave || rave }
    },
    eatGrape(step: number) {
      if (twelveGrapes.eaten === 12 && clock - twelveGrapes.at < GRAPES_FINALE) return false
      twelveGrapes = { at: clock, eaten: step }
      return true
    },
    pokeKagamiMochi(biraki = false) {
      // Let the kagami biraki moment finish and reset before accepting another click.
      if (kagamiMochi.biraki && clock - kagamiMochi.at >= 0 && clock - kagamiMochi.at < MOCHI_BIRAKI) return false
      kagamiMochi = { at: clock, biraki }
      return true
    },
    windMusicBox(midnight = false) {
      if (!midnight && clock - musicBox.at >= 0 && clock - musicBox.at < MUSICBOX_DURATION) return false
      musicBox = { at: clock, midnight }
      return true
    },
    dropTimeBall(nye = false) {
      timeBall = { at: clock, nye: timeBall.nye || nye }
    },
    // A shake of the snow globe; `blizzard` piles on extra flakes.
    shakeGlobe(blizzard = false) {
      globe = { at: clock, blizzard }
    },
    // A naughty-or-nice ruling: a treat pops out of stocking `which` (coal or a candy cane).
    popStocking(which: number, coal: boolean) {
      stockingPop = { at: clock, which, coal }
    },
    setLive(botId: string, live: Presence) {
      const a = actors.get(botId)
      if (a) setLive(a, live, performance.now())
    },
    poke(botId: string) {
      const a = actors.get(botId)
      if (a) poke(a, performance.now())
    },
    mood: (botId: string) => actors.get(botId)?.mood ?? null,
    // Where a bot's head and its room's sign are on the page, in CSS px.
    anchors(botId: string) {
      const R = primaryRoom(botId)
      const a = actors.get(botId)
      if (!R || !a) return null
      const p = actorScreen(R, a)
      const head = { x: devX(p.x) / dpr, y: devY(p.y - (BODY + 8 + a.z * 32) * SCALE) / dpr }
      // The sign hangs over the room's back corner, the top of its box.
      const corner = iso(0, 0, WALL_H)
      const sign = { x: devX(R.ox + corner[0]) / dpr, y: devY(R.oy + corner[1] - 10) / dpr }
      const inView = (q: { x: number; y: number }) => q.x > -100 && q.y > -100 && q.x < vw + 100 && q.y < vh + 100
      return { head: { ...head, visible: inView(head) }, sign: { ...sign, visible: inView(sign) }, zoom: cam.z }
    },
    onFrame(fn: () => void) {
      frameListeners.push(fn)
    },
    focus,
    fit() {
      userCam = false
      fit(true)
    },
    zoomBy(stepBy: number) {
      zoomBy(stepBy)
    },
    // A slow camera move to a room (or the whole office when no bot), at zoom `z`.
    // `dx`/`dy` shift the target in world px.
    glideTo({ botId, z, ms, dx = 0, dy = 0 }: { botId?: string; z?: number; ms: number; dx?: number; dy?: number }) {
      const bb = botId ? botBounds(botId) : null
      const b = worldBounds()
      const x = bb ? (bb.x0 + bb.x1) / 2 : (b.x0 + b.x1) / 2
      const y = bb ? (bb.y0 + bb.y1) / 2 : (b.y0 + b.y1) / 2 + 30
      userCam = true
      tween = { x0: cam.x, y0: cam.y, z0: cam.z, x1: x + dx, y1: y + dy, z1: z ?? (bb ? cam.z : fitZoom(b)), t0: clock, d: ms / 1000, glide: true }
    },
    start() {
      ro.observe(view)
      raf = requestAnimationFrame(frame)
    },
    stop() {
      cancelAnimationFrame(raf)
      ro.disconnect()
    },
    debug: { cam, actors },
  }
}

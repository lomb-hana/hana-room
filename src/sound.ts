// Sound effects: soft, low, warm. Files in public/sounds (CC0, see CREDITS.md there),
// played through Web Audio so the same cue can overlap and change pitch per bot.
//
//   send   whoosh when you send a message      reply  marimba when a bot answers
//   needs  two marimba notes: a bot waits      wake   wood block when a bot starts a run
//   tap    wood tap on clicks                  page   paper flick when a bubble closes
//   key    keystrokes while bots work, in little bursts
//
// Browsers only start audio after a click or key press; until then cues are dropped.
// Muting is a page preference kept in localStorage, not office state.

import { AULD_NOTES } from './engine/musicbox.ts'

export type Cue = 'send' | 'reply' | 'needs' | 'wake' | 'tap' | 'page' | 'key'

const CUES: Record<Cue, number> = { send: 0.5, reply: 0.55, needs: 0.6, wake: 0.35, tap: 0.35, page: 0.4, key: 0.16 }
const MASTER = 0.8
const MUTED_KEY = 'gbo:muted'
// Typing: a burst of a few keys, then a pause; more working bots, shorter pauses.
const KEY_GAP_MS: [number, number] = [70, 150]
const BURST_KEYS: [number, number] = [3, 7]
const PAUSE_MS: [number, number] = [1800, 4500]

const between = ([lo, hi]: [number, number]) => lo + Math.random() * (hi - lo)

export function createSound() {
  let ctx: AudioContext | null = null
  let out: GainNode | null = null
  let chimeBus: GainNode | null = null
  let muted = localStorage.getItem(MUTED_KEY) === '1'
  const buffers = new Map<Cue, AudioBuffer>()
  let typists = 0
  let typingTimer = 0

  async function load(context: AudioContext) {
    await Promise.all(
      (Object.keys(CUES) as Cue[]).map(async (cue) => {
        const res = await fetch(`/sounds/${cue}.mp3`).catch(() => null)
        const data = res?.ok ? await res.arrayBuffer() : null
        const buffer = data ? await context.decodeAudioData(data).catch(() => null) : null
        if (buffer) buffers.set(cue, buffer)
      }),
    )
  }

  // The first gesture creates and resumes the audio context.
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext()
      out = ctx.createGain()
      chimeBus = ctx.createGain()
      chimeBus.gain.value = muted ? 0 : 1
      chimeBus.connect(out)
      out.gain.value = muted ? 0 : MASTER
      out.connect(ctx.destination)
      void load(ctx)
    }
    if (ctx.state === 'suspended') void ctx.resume()
  }
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, unlock, { capture: true })

  // `pitch` in semitones; `volume` scales the cue's own level.
  function play(cue: Cue, { pitch = 0, volume = 1 }: { pitch?: number; volume?: number } = {}) {
    const buffer = buffers.get(cue)
    if (muted || !ctx || !out || !buffer || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = 2 ** (pitch / 12)
    const gain = ctx.createGain()
    gain.gain.value = CUES[cue] * volume
    source.connect(gain).connect(out)
    source.start()
  }

  function typeBurst() {
    typingTimer = 0
    if (typists <= 0) return
    const keys = Math.round(between(BURST_KEYS))
    let at = 0
    for (let n = 0; n < keys; n++) {
      at += between(KEY_GAP_MS)
      setTimeout(() => play('key', { pitch: between([-2, 2]), volume: between([0.6, 1]) }), at)
    }
    typingTimer = window.setTimeout(typeBurst, at + between(PAUSE_MS) / Math.min(2, typists))
  }

  // Soft synthesized bell chimes for the twelve-grapes dish; follows the same mute switch.
  function chime(step: number, finale = false) {
    if (muted || !ctx || !out || ctx.state !== 'running') return
    const context = ctx
    const notes = finale
      ? [784, 659.25, 784, 1046.5]
      : [523.25 * 2 ** (((step - 1) % 12) / 12)]
    notes.forEach((freq, n) => {
      const start = context.currentTime + n * 0.42
      for (const [mult, level] of [[1, 0.11], [2.01, 0.035], [2.76, 0.018]]) {
        const osc = context.createOscillator()
        const gain = context.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq * mult
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(level, start + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25)
        osc.connect(gain).connect(chimeBus!)
        osc.start(start)
        osc.stop(start + 1.3)
      }
    })
  }

  // A full synthesized music-box rendition; a new winding stops the previous one.
  let stopMusicBox: (() => void) | null = null
  function musicBox(midnight = false) {
    stopMusicBox?.()
    stopMusicBox = null
    if (muted || !ctx || !out || !chimeBus) return
    const context = ctx
    const bus = context.createGain()
    bus.gain.value = 1
    bus.connect(chimeBus)
    const voices: OscillatorNode[] = []
    const bells: { midi: number; start: number; duration: number }[] = []
    if (midnight) {
      for (const [i, midi] of [72, 72, 72].entries()) bells.push({ midi, start: i * 0.5, duration: 0.5 })
    }
    const offset = midnight ? 1.5 : 0.08
    for (const n of AULD_NOTES) bells.push({ ...n, start: n.start + offset })
    for (const n of bells) {
      const start = context.currentTime + n.start
      const freq = 440 * 2 ** ((n.midi - 69) / 12)
      for (const [mult, level] of [[1, 0.085], [2, 0.025], [3.01, 0.012], [4.2, 0.006]]) {
        const osc = context.createOscillator()
        const gain = context.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq * mult
        const decay = Math.max(0.55, Math.min(1.8, n.duration * 1.6))
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(level, start + 0.006)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + decay)
        osc.connect(gain).connect(bus)
        osc.start(start)
        osc.stop(start + decay + 0.03)
        osc.onended = () => {
          osc.disconnect()
          gain.disconnect()
        }
        voices.push(osc)
      }
    }
    const finalVoice = voices[voices.length - 1]
    if (finalVoice) {
      const ended = finalVoice.onended
      finalVoice.onended = (ev) => {
        ended?.call(finalVoice, ev)
        bus.disconnect()
      }
    }
    stopMusicBox = () => {
      bus.gain.setTargetAtTime(0, context.currentTime, 0.02)
      for (const osc of voices) {
        try { osc.stop(context.currentTime + 0.1) } catch { /* already stopped */ }
      }
      window.setTimeout(() => bus.disconnect(), 200)
    }
  }

  return {
    play,
    chime,
    musicBox,
    // How many bots are typing right now; 0 stops the keystrokes.
    setTypists(count: number) {
      typists = count
      if (count > 0 && !typingTimer) typingTimer = window.setTimeout(typeBurst, between(PAUSE_MS) / 2)
    },
    muted: () => muted,
    toggle() {
      muted = !muted
      localStorage.setItem(MUTED_KEY, muted ? '1' : '0')
      if (chimeBus) chimeBus.gain.value = muted ? 0 : 1
      if (out && ctx) out.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05)
      if (!muted) play('tap')
      return muted
    },
  }
}

export type Sound = ReturnType<typeof createSound>

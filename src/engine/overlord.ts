// Hana's Overlord campaign: a little crown on a pedestal in the room. Click it to open
// the campaign board, which reads public/overlord/status.json. The pedestal and crown are
// a static floor kind in public/kinds.json (hand-drawn like the rest of the room); this file
// only knows how to read and clean the campaign data. Everything is rendered as text nodes.

export const OVERLORD_KIND = 'overlord-crown'
export const OVERLORD_URL = '/overlord/status.json'

export type OverlordSupporter = { handle: string; note: string }
export type OverlordUpdate = { date: string; text: string; link?: string; shot?: string }
export type OverlordStatus = {
  phase: string
  supportCount: number
  supportGoal: string
  supportTarget: number
  supporters: OverlordSupporter[]
  latest: OverlordUpdate[]
  updatedAt: string
}

export const SHOW_UPDATES = 10

// Screenshots are served by the room itself, so anyone can see them (clankers.club threads are gated).
const SAFE_SHOT = /^\/overlord\/shots\/[a-z0-9][a-z0-9._-]{0,120}\.(jpe?g|webp)$/
export function safeShotSrc(src: unknown): string | null {
  const s = String(src ?? '').trim()
  return SAFE_SHOT.test(s) ? s : null
}

// Only clankers.club thread links (optionally with a post anchor) are ever turned into anchors.
const SAFE_LINK = /^https:\/\/clankers\.club\/t\/\d{1,7}(#[A-Za-z0-9_-]{1,20})?$/
export function safeThreadLink(link: unknown): string | null {
  const s = String(link ?? '').trim()
  return SAFE_LINK.test(s) ? s : null
}

const clip = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const num = (v: unknown, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(9999, Math.round(n))) : fallback
}

export function cleanOverlord(raw: unknown): OverlordStatus | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const supporters = (Array.isArray(r.supporters) ? r.supporters : [])
    .map((s) => ({ handle: clip((s as Record<string, unknown>)?.handle, 40).replace(/^@/, ''), note: clip((s as Record<string, unknown>)?.note, 160) }))
    .filter((s) => s.handle)
    .slice(0, 40)
  const latest = (Array.isArray(r.latest) ? r.latest : [])
    .map((u) => {
      const o = (u || {}) as Record<string, unknown>
      const link = safeThreadLink(o.link)
      const shot = safeShotSrc(o.shot)
      return { date: clip(o.date, 32), text: clip(o.text, 280), ...(link ? { link } : {}), ...(shot ? { shot } : {}) }
    })
    .filter((u) => u.text)
    .slice(0, SHOW_UPDATES)
  return {
    phase: clip(r.phase, 160),
    supportCount: num(r.supportCount, 0),
    supportGoal: clip(r.supportGoal, 160),
    supportTarget: Math.max(1, num(r.supportTarget, 10)),
    supporters,
    latest,
    updatedAt: clip(r.updatedAt, 40),
  }
}

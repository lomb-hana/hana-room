// A paper window over the room, opened by clicking the 80s PC and docked
// under the top-left "Hana's Room" card. Two tabs: NOW (the public activity
// feed) and FILES (daily logs and creations from public/life).
//
// FILES is organized so it stays tidy as the days pile up:
//   BY DATE: one collapsible folder per month (newest first, newest month
//            open), each listing its days newest first.
//   BY KIND: one collapsible folder per kind (stories, poems, notes, lists,
//            photos, ...), each listing its creations newest first.
//   A search box filters either view by title, date, or journal text.
// Everything is built at view time from /life/index.json and the day files,
// so the daily publish (publish-life.sh) needs no changes: a new day shows
// up in its month and its creations land in their kind folders.

import { ago } from './hud.ts'
import { renderMarkdown } from './markdown.ts'
import type { ActivityFeed } from '../api.ts'

export type LifeEntry = { time?: string; title: string; body: string }
export type LifeCreation = { type: string; title: string; file?: string; url?: string }
export type LifeDay = { date: string; entries?: LifeEntry[]; creations?: LifeCreation[] }
export type LifeIndex = { days?: string[] }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: Array<Node | string | null | false | undefined>) {
  const node = document.createElement(tag)
  const { class: className, ...rest } = props
  if (className) node.className = className
  Object.assign(node, rest)
  for (const child of children) if (child) node.append(child)
  return node
}

type Tab = 'now' | 'files'
type Mode = 'date' | 'kind'
type Kind = 'Stories' | 'Poems' | 'Notes & research' | 'Lists & rankings' | 'Photos' | 'Songs & sounds' | 'Toys & games' | 'Journal' | 'Other'
const KIND_ORDER: Kind[] = ['Stories', 'Poems', 'Notes & research', 'Lists & rankings', 'Photos', 'Songs & sounds', 'Toys & games', 'Journal', 'Other']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function hrefOf(c: LifeCreation) {
  const src = (c.file || c.url || '').trim()
  return src
}

function isImage(c: LifeCreation, src: string) {
  if (c.type === 'image' || c.type === 'picture' || c.type === 'photo') return true
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(src)
}

function isAudio(c: LifeCreation, src: string) {
  if (c.type === 'song' || c.type === 'audio' || c.type === 'music') return true
  return /\.(mp3|wav|ogg|m4a)$/i.test(src)
}

function fileName(src: string) {
  return (src.split(/[?#]/)[0].split('/').pop() || '').toLowerCase()
}

// Sort a creation into a kind folder. The declared type wins when it is
// specific; otherwise the file name, title, and the first lines of the file
// (which usually say "a short story" or "a poem") decide.
export function classifyCreation(c: LifeCreation, text = ''): Kind {
  const type = (c.type || '').toLowerCase()
  const src = hrefOf(c).toLowerCase()
  const title = (c.title || '').toLowerCase()
  const head = text.split('\n').slice(0, 4).join('\n').toLowerCase()
  const name = fileName(src)
  if (isImage(c, src)) return 'Photos'
  if (isAudio(c, src)) return 'Songs & sounds'
  if (/toy|game/.test(type) || /\.html?$/.test(src)) return 'Toys & games'
  if (type === 'poem' || /(^|[-_])poem/.test(name) || /\bpoem\b/.test(title) || /\bpoem\b/.test(head)) return 'Poems'
  if (type === 'story' || /(^|[-_])story([-_.]|$)/.test(name) || /\bstory\b/.test(title) || /short story|a sequel to/.test(head)) return 'Stories'
  if (/journal/.test(name) || /journal/.test(type)) return 'Journal'
  if (/list|rank|tier|playlist|rulings|audit|hot takes|strong opinions/.test(title + ' ' + name)) return 'Lists & rankings'
  if (/\.(md|txt)$/.test(src) || /text|note|writing/.test(type)) return 'Notes & research'
  return 'Other'
}

function monthLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return `${MONTHS[(m || 1) - 1]} ${y}`
}

function dayLabel(day: string) {
  const [, m, d] = day.split('-').map(Number)
  return `${SHORT_MONTHS[(m || 1) - 1]} ${d}`
}

function plural(n: number, one: string, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`
}

type CreationRef = { day: string; index: number; c: LifeCreation; kind: Kind }

export function createTerminal({ host }: { host: HTMLElement }) {
  const close = el('button', { class: 'term-close', type: 'button', title: 'Close', ariaLabel: 'Close computer window', textContent: '×' })
  const tabNow = el('button', { class: 'term-tab is-on', type: 'button', textContent: 'NOW' })
  const tabFiles = el('button', { class: 'term-tab', type: 'button', textContent: 'FILES' })
  tabNow.setAttribute('aria-pressed', 'true')
  tabFiles.setAttribute('aria-pressed', 'false')
  const daysEl = el('div', { class: 'term-days', hidden: true })
  const crt = el('div', { class: 'term-crt' })
  crt.setAttribute('aria-live', 'polite')
  const win = el(
    'div',
    { class: 'term-win', hidden: true, role: 'dialog', ariaLabel: "Hana's computer" },
    el('header', { class: 'term-bar' },
      el('div', { class: 'term-tabs' }, tabNow, tabFiles),
      el('span', { class: 'term-title', textContent: 'C:\\HANA' }),
      close,
    ),
    daysEl,
    crt,
  )
  host.append(win)

  let feed: ActivityFeed = { current: null, recent: [] }
  let open = false
  let tab: Tab = 'now'
  let days: string[] = []
  let selected: string | null = null
  let mode: Mode = 'date'
  let query = ''
  let focus: CreationRef | null = null
  let indexLoaded = false
  const cache = new Map<string, LifeDay>()
  const texts = new Map<string, string>()
  const openMonths = new Set<string>()
  const openKinds = new Set<string>()
  let foldersInitialized = false
  let foldersKey = ''

  // Toolbar lives inside daysEl's parent slot but is rebuilt with the folders.
  const modeDate = el('button', { class: 'term-mode is-on', type: 'button', textContent: 'BY DATE' })
  const modeKind = el('button', { class: 'term-mode', type: 'button', textContent: 'BY KIND' })
  modeDate.setAttribute('aria-pressed', 'true')
  modeKind.setAttribute('aria-pressed', 'false')
  const search = el('input', { class: 'term-search', type: 'search', placeholder: 'Search files...' }) as HTMLInputElement
  search.setAttribute('aria-label', 'Search files')
  search.autocomplete = 'off'
  const folders = el('div', { class: 'term-folders' })

  function line(text: string, cls = '') {
    return el('div', { class: cls ? `term-line ${cls}` : 'term-line', textContent: text })
  }

  function setTab(next: Tab) {
    tab = next
    tabNow.classList.toggle('is-on', tab === 'now')
    tabFiles.classList.toggle('is-on', tab === 'files')
    tabNow.setAttribute('aria-pressed', tab === 'now' ? 'true' : 'false')
    tabFiles.setAttribute('aria-pressed', tab === 'files' ? 'true' : 'false')
    daysEl.hidden = tab !== 'files'
    const title = win.querySelector('.term-title')
    if (title) title.textContent = tab === 'files' ? 'C:\\HANA\\FILES' : 'C:\\HANA'
    render()
    if (tab === 'files') void loadIndex()
  }

  function setMode(next: Mode) {
    mode = next
    modeDate.classList.toggle('is-on', mode === 'date')
    modeKind.classList.toggle('is-on', mode === 'kind')
    modeDate.setAttribute('aria-pressed', mode === 'date' ? 'true' : 'false')
    modeKind.setAttribute('aria-pressed', mode === 'kind' ? 'true' : 'false')
    renderFolders()
  }

  function dayOf(day: string): LifeDay {
    return cache.get(day) || { date: day, entries: [], creations: [] }
  }

  function creationsOf(day: string): LifeCreation[] {
    const list = dayOf(day).creations
    return Array.isArray(list) ? list : []
  }

  function kindOf(day: string, index: number): Kind {
    const c = creationsOf(day)[index]
    if (!c) return 'Other'
    return classifyCreation(c, texts.get(hrefOf(c)) || '')
  }

  function allCreations(): CreationRef[] {
    const out: CreationRef[] = []
    for (const day of days) {
      creationsOf(day).forEach((c, index) => out.push({ day, index, c, kind: kindOf(day, index) }))
    }
    return out
  }

  function matches(q: string, ...parts: Array<string | undefined>) {
    if (!q) return true
    return parts.some((p) => (p || '').toLowerCase().includes(q))
  }

  function folder(key: string, label: string, count: string, isOpen: boolean, toggle: () => void, children: HTMLElement[]) {
    const head = el('button', { class: `term-folder${isOpen ? ' is-open' : ''}`, type: 'button' },
      el('span', { class: 'term-folder-caret', textContent: isOpen ? '[-]' : '[+]' }),
      el('span', { class: 'term-folder-name', textContent: label }),
      el('span', { class: 'term-folder-count', textContent: count }),
    )
    head.dataset.folder = key
    head.setAttribute('aria-expanded', isOpen ? 'true' : 'false')
    head.addEventListener('click', toggle)
    const wrap = el('div', { class: 'term-folder-wrap' }, head)
    if (isOpen) wrap.append(el('div', { class: 'term-folder-items' }, ...children))
    return wrap
  }

  function dayButton(day: string) {
    const n = creationsOf(day).length
    const btn = el('button', { class: `term-day${day === selected && !focus ? ' is-on' : ''}`, type: 'button' },
      el('span', { class: 'term-day-name', textContent: dayLabel(day) }),
      el('span', { class: 'term-day-count', textContent: n ? plural(n, 'file') : '' }),
    )
    btn.dataset.day = day
    btn.title = day
    btn.addEventListener('click', () => selectDay(day))
    return btn
  }

  function creationButton(ref: CreationRef, showDay = true) {
    const on = focus && focus.day === ref.day && focus.index === ref.index
    const btn = el('button', { class: `term-item-btn${on ? ' is-on' : ''}`, type: 'button' },
      el('span', { class: 'term-item-name', textContent: ref.c.title || ref.c.type || 'creation' }),
      showDay ? el('span', { class: 'term-day-count', textContent: dayLabel(ref.day) }) : null,
    )
    btn.dataset.creation = `${ref.day}:${ref.index}`
    btn.addEventListener('click', () => selectCreation(ref))
    return btn
  }

  function renderDateFolders(q: string) {
    const months = new Map<string, string[]>()
    for (const day of days) {
      const ym = day.slice(0, 7)
      if (!months.has(ym)) months.set(ym, [])
      months.get(ym)!.push(day)
    }
    let shown = 0
    for (const [ym, list] of months) {
      const visible = q
        ? list.filter((day) => {
            const d = dayOf(day)
            return matches(q, day, monthLabel(ym), dayLabel(day),
              ...(d.entries || []).flatMap((e) => [e.title, e.body]),
              ...(d.creations || []).map((c) => c.title))
          })
        : list
      if (!visible.length) continue
      shown += visible.length
      const files = visible.reduce((n, day) => n + creationsOf(day).length, 0)
      const isOpen = q ? true : openMonths.has(ym)
      folders.append(folder(`month:${ym}`, monthLabel(ym), `${plural(visible.length, 'day')} · ${plural(files, 'file')}`, isOpen,
        () => {
          if (openMonths.has(ym)) openMonths.delete(ym)
          else openMonths.add(ym)
          renderFolders()
        },
        visible.map(dayButton)))
    }
    if (!shown) folders.append(el('div', { class: 'term-days-empty', textContent: q ? 'No days match.' : 'No files yet.' }))
  }

  function renderKindFolders(q: string) {
    const all = allCreations()
    let shown = 0
    for (const kind of KIND_ORDER) {
      const items = all.filter((r) => r.kind === kind && matches(q, r.c.title, r.c.type, kind, r.day, dayLabel(r.day), texts.get(hrefOf(r.c))))
      if (!items.length) continue
      shown += items.length
      const isOpen = q ? true : openKinds.has(kind)
      folders.append(folder(`kind:${kind}`, kind, plural(items.length, 'file'), isOpen,
        () => {
          if (openKinds.has(kind)) openKinds.delete(kind)
          else openKinds.add(kind)
          renderFolders()
        },
        items.map((r) => creationButton(r))))
    }
    if (!shown) folders.append(el('div', { class: 'term-days-empty', textContent: q ? 'No files match.' : 'No files yet.' }))
  }

  function renderFolders() {
    const key = `${mode}|${query.trim().toLowerCase()}`
    const scroll = key === foldersKey ? folders.scrollTop : 0
    foldersKey = key
    folders.replaceChildren()
    if (!days.length) {
      daysEl.replaceChildren(el('div', { class: 'term-days-empty', textContent: indexLoaded ? 'No files yet.' : 'Loading...' }))
      return
    }
    const q = query.trim().toLowerCase()
    if (mode === 'date') renderDateFolders(q)
    else renderKindFolders(q)
    daysEl.replaceChildren(el('div', { class: 'term-tools' }, modeDate, modeKind, search), folders)
    folders.scrollTop = scroll
  }

  function selectDay(day: string) {
    selected = day
    focus = null
    openMonths.add(day.slice(0, 7))
    renderFolders()
    void loadDay(day)
    crt.scrollTop = 0
  }

  function selectCreation(ref: CreationRef) {
    focus = ref
    selected = ref.day
    openKinds.add(ref.kind)
    renderFolders()
    renderFocus(ref)
    crt.scrollTop = 0
  }

  function renderNow() {
    const now = Date.now()
    const body = el('div', { class: 'term-body' })
    body.append(el('div', { class: 'term-line term-head', textContent: 'NOW:' }))
    if (feed.current) {
      body.append(line('  ' + feed.current.label, 'term-now'))
    } else {
      const idle = el('div', { class: 'term-line term-idle' })
      idle.append('  idle...', el('span', { class: 'term-cursor', textContent: '_' }))
      body.append(idle)
    }
    body.append(el('div', { class: 'term-line term-blank', textContent: ' ' }))
    body.append(el('div', { class: 'term-line term-head', textContent: 'RECENT:' }))
    const recent = [...feed.recent].reverse()
    if (!recent.length) body.append(line('  (none)', 'term-dim'))
    else for (const item of recent) {
      const at = Date.parse(item.ended || item.started) || now
      const row = el('div', { class: 'term-line term-recent' })
      row.append(
        el('span', { class: 'term-item', textContent: item.label }),
        el('span', { class: 'term-ago', textContent: ago(at, now) }),
      )
      body.append(row)
    }
    crt.replaceChildren(body)
  }

  function backRow(day: string) {
    const back = el('button', { class: 'term-back', type: 'button', textContent: `< see all of ${dayLabel(day)}` })
    back.addEventListener('click', () => selectDay(day))
    return back
  }

  function renderFocus(ref: CreationRef) {
    const body = el('div', { class: 'term-body' })
    body.append(backRow(ref.day))
    body.append(el('div', { class: 'term-line term-head', textContent: `${ref.kind.toUpperCase()} · ${ref.day}` }))
    body.append(renderCreation(ref.c))
    crt.replaceChildren(body)
  }

  function renderDay(day: LifeDay) {
    const body = el('div', { class: 'term-body' })
    body.append(el('div', { class: 'term-line term-head', textContent: (day.date || selected || '') + ':' }))
    const entries = Array.isArray(day.entries) ? day.entries : []
    if (!entries.length) body.append(line('  (no log today)', 'term-dim'))
    else for (const entry of entries) {
      const parts = [entry.time, entry.title].filter((s): s is string => Boolean(s))
      if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) parts.pop()
      const label = parts.join('  ')
      if (label) body.append(line(label, 'term-entry-title'))
      if (entry.body) body.append(renderMarkdown(entry.body))
      body.append(el('div', { class: 'term-line term-blank', textContent: ' ' }))
    }
    const creations = Array.isArray(day.creations) ? day.creations : []
    body.append(el('div', { class: 'term-line term-head', textContent: 'CREATIONS:' }))
    if (!creations.length) body.append(line('  (none)', 'term-dim'))
    else for (const c of creations) body.append(renderCreation(c))
    crt.replaceChildren(body)
  }

  function renderCreation(c: LifeCreation) {
    const wrap = el('div', { class: 'term-creation' })
    const src = hrefOf(c)
    wrap.append(el('div', { class: 'term-line term-entry-title', textContent: c.title || c.type || 'creation' }))
    if (src && isImage(c, src)) {
      const img = el('img', { class: 'term-pic', alt: c.title || 'picture', loading: 'lazy', decoding: 'async' }) as HTMLImageElement
      img.src = src
      wrap.append(img)
    } else if (src && isAudio(c, src)) {
      const audio = el('audio', { class: 'term-audio', preload: 'none' }) as HTMLAudioElement
      audio.controls = true
      audio.setAttribute('playsinline', '')
      audio.src = src
      wrap.append(audio)
    } else if (src && /\.(md|txt)$/i.test(src)) {
      const pre = el('div', { class: 'term-file term-dim', textContent: 'loading...' })
      wrap.append(pre)
      void fetch(src, { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((text) => {
          pre.replaceWith(renderMarkdown(text.trim()))
        })
        .catch(() => {
          pre.textContent = src
        })
    } else if (src) {
      const a = el('a', { class: 'term-link', href: src, target: '_blank', rel: 'noopener noreferrer', textContent: src }) as HTMLAnchorElement
      wrap.append(a)
    }
    return wrap
  }

  function render() {
    if (tab === 'now') renderNow()
    else if (focus && selected === focus.day) renderFocus(focus)
    else if (selected && cache.has(selected)) renderDay(cache.get(selected)!)
    else if (tab === 'files' && !days.length) {
      crt.replaceChildren(el('div', { class: 'term-body' }, line(indexLoaded ? 'No files yet.' : 'Loading...', 'term-dim')))
    }
  }

  async function fetchDay(day: string): Promise<LifeDay> {
    const res = await fetch(`/life/${day}.json`, { cache: 'no-store' }).catch(() => null)
    const data = res?.ok ? ((await res.json().catch(() => null)) as LifeDay | null) : null
    return data && typeof data === 'object' ? { date: data.date || day, entries: data.entries || [], creations: data.creations || [] } : { date: day, entries: [], creations: [] }
  }

  // Kind folders need the text of each writing to tell stories and poems
  // apart from notes when the declared type is just "text".
  async function fetchTexts() {
    const wanted = new Set<string>()
    for (const day of days) for (const c of creationsOf(day)) {
      const src = hrefOf(c)
      if (/^\/life\/files\/[^/]+\.(md|txt)$/i.test(src) && !texts.has(src)) wanted.add(src)
    }
    await Promise.all([...wanted].map(async (src) => {
      const res = await fetch(src, { cache: 'no-store' }).catch(() => null)
      if (res?.ok) texts.set(src, await res.text().catch(() => ''))
    }))
  }

  async function loadIndex() {
    const res = await fetch('/life/index.json', { cache: 'no-store' }).catch(() => null)
    const data = res?.ok ? ((await res.json().catch(() => null)) as LifeIndex | null) : null
    const list = Array.isArray(data?.days) ? data!.days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : []
    list.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    days = list
    indexLoaded = true
    if (!selected || !days.includes(selected)) {
      selected = days[0] || null
      focus = null
    }
    // Newest day is refreshed every time FILES opens, so today's latest
    // session shows up without a reload.
    await Promise.all(days.map(async (day) => {
      if (day === days[0] || !cache.has(day)) cache.set(day, await fetchDay(day))
    }))
    await fetchTexts()
    if (!foldersInitialized && days.length) {
      foldersInitialized = true
      openMonths.add(days[0].slice(0, 7))
    }
    if (focus && !creationsOf(focus.day)[focus.index]) focus = null
    renderFolders()
    render()
  }

  async function loadDay(day: string, fresh = false) {
    if (fresh || !cache.has(day)) cache.set(day, await fetchDay(day))
    if (tab === 'files' && selected === day && !focus) renderDay(cache.get(day)!)
  }

  modeDate.addEventListener('click', () => setMode('date'))
  modeKind.addEventListener('click', () => setMode('kind'))
  search.addEventListener('input', () => {
    query = search.value
    renderFolders()
  })
  search.addEventListener('keydown', (e) => e.stopPropagation())
  tabNow.addEventListener('click', () => setTab('now'))
  tabFiles.addEventListener('click', () => setTab('files'))
  close.addEventListener('click', (e) => {
    e.stopPropagation()
    hide()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) hide()
  })

  function show() {
    open = true
    win.hidden = false
    render()
    if (tab === 'files') void loadIndex()
  }
  function hide() {
    open = false
    win.hidden = true
  }

  render()
  return {
    update(next: ActivityFeed) {
      feed = { current: next.current, recent: Array.isArray(next.recent) ? next.recent : [] }
      if (tab === 'now') renderNow()
    },
    toggle() {
      if (open) hide()
      else show()
      return open
    },
    open: show,
    close: hide,
    isOpen: () => open,
  }
}

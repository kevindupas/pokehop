import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { Icon, type IconName } from '../components/Icon'
import { Sprite } from '../components/Sprite'
import { useT } from '../i18n'
import { SpritesContext } from '../lib/settings'
import type { Scene } from './scene'
import { project, rubber, spring, Tracker } from './spring'

/** `in`: leaves with the others; `out`: could, but stays; `old`: already there. */
export type CellState = 'in' | 'out' | 'fix' | 'no' | 'old'
export type Cell = {
  id: string
  species: number
  shiny: boolean
  egg: boolean
  name: string
  level: number
  state: CellState
  /** Hidden by the filter. */
  faded?: boolean
}
export type BoxPage = { id: string; name: string; cells: (Cell | null)[] }

const BADGE: Partial<Record<CellState, IconName>> = { fix: 'wrench', no: 'x' }
const LONG_PRESS = 330
const byPad = () => 'gamepad' in document.documentElement.dataset

/** Sprite of a box or a card. Without a picture (offline), its number. */
export function MonSprite(p: { species: number; shiny: boolean; name: string; animated?: boolean }) {
  const on = useContext(SpritesContext)
  return <Sprite {...p} fill size={64} fallback={on ? <SlowNumber n={p.species} /> : undefined} />
}

/** The number only shows if the picture takes long: no flash while turning the boxes. */
const SlowNumber = ({ n }: { n: number }) => <span className="hh-number">{n}</span>

/**
 * The boxes, turned with a finger. A press shows a Pokémon, a second one ticks it; a long press then ticks
 * every Pokémon the finger goes over.
 */
export function Boxes({
  pages,
  cols = 6,
  index,
  onIndex,
  focus,
  onFocus,
  onPress,
  onPaint,
}: {
  pages: BoxPage[]
  cols?: number
  index: number
  onIndex: (i: number) => void
  focus: number | null
  onFocus: (slot: number) => void
  /** Second press, or A on the gamepad. */
  onPress: (slot: number) => void
  /** Long press, then the slots gone over: same state for all. */
  onPaint?: (slot: number, on: boolean) => void
}) {
  const view = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  /** The party (6 slots) is in two rows of three, in the middle: its cells keep the size of the others. */
  const rows = Math.max(...pages.map((p) => Math.ceil(p.cells.length / cols)))
  /** Position in boxes: 2.4 is between the 3rd and the 4th. */
  const pos = useRef(index)
  const stop = useRef<() => void>(() => {})
  const place = useCallback((x: number) => {
    pos.current = x
    if (track.current) track.current.style.transform = `translate3d(${-100 * x}%,0,0)`
  }, [])
  const speed = useRef(0)

  useEffect(() => {
    // Far away (picked in the list): only the last box slides in.
    if (Math.abs(pos.current - index) > 1.5) pos.current = index + Math.sign(pos.current - index)
    stop.current()
    stop.current = spring(pos.current, index, speed.current, place)
    speed.current = 0
    // The gamepad cursor stays on the same slot of the new box.
    if (byPad() && focus !== null)
      view.current
        ?.querySelector<HTMLElement>(`[data-box="${index}"] [data-slot="${focus}"]`)
        ?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, place])
  useEffect(() => () => stop.current(), [])

  type Touch = {
    x: number
    y: number
    from: number
    slot: number | null
    again: boolean
    mode: 'wait' | 'turn' | 'paint' | 'off'
    paint: boolean
    timer: number
  }
  const touch = useRef<Touch | null>(null)
  const tracker = useRef(new Tracker())
  const [painting, setPainting] = useState(false)
  const swallow = useRef(false)

  const slotAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-box="${index}"] [data-slot]`)
    return el ? Number(el.dataset.slot) : null
  }
  const cellAt = (slot: number | null) => (slot === null ? null : (pages[index]?.cells[slot] ?? null))

  const down = (e: PointerEvent) => {
    if (!e.isPrimary) return
    stop.current()
    swallow.current = false
    tracker.current = new Tracker()
    tracker.current.add(e.clientX)
    const slot = slotAt(e.clientX, e.clientY)
    const cell = cellAt(slot)
    const id = e.pointerId
    const t: Touch = {
      x: e.clientX,
      y: e.clientY,
      from: pos.current,
      slot,
      again: slot !== null && slot === focus,
      mode: 'wait',
      paint: cell?.state === 'out',
      timer: window.setTimeout(() => {
        if (t.mode !== 'wait' || slot === null || !onPaint || !cell || !['in', 'out'].includes(cell.state))
          return
        t.mode = 'paint'
        swallow.current = true
        view.current?.setPointerCapture(id)
        navigator.vibrate?.(12)
        setPainting(true)
        onPaint(slot, t.paint)
      }, LONG_PRESS),
    }
    touch.current = t
  }
  const move = (e: PointerEvent) => {
    const t = touch.current
    if (!t || !e.isPrimary) return
    tracker.current.add(e.clientX)
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y]
    if (t.mode === 'wait' && Math.hypot(dx, dy) > 10) {
      clearTimeout(t.timer)
      t.mode = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'off'
      if (t.mode === 'turn') {
        t.x += Math.sign(dx) * 10
        swallow.current = true
        view.current?.setPointerCapture(e.pointerId)
      }
    }
    if (t.mode === 'turn') {
      const w = view.current?.clientWidth || 1
      const x = t.from - (e.clientX - t.x) / w
      const end = pages.length - 1
      place(x < 0 ? rubber(x, 1) : x > end ? end + rubber(x - end, 1) : x)
    } else if (t.mode === 'paint') {
      const slot = slotAt(e.clientX, e.clientY)
      if (slot !== null) onPaint?.(slot, t.paint)
    }
  }
  const up = (e: PointerEvent) => {
    const t = touch.current
    if (!t || !e.isPrimary) return
    clearTimeout(t.timer)
    setPainting(false)
    if (t.mode === 'turn') {
      const w = view.current?.clientWidth || 1
      const v = -tracker.current.speed / w
      const goal = Math.round(pos.current + project(v * w) / w)
      const next = Math.max(0, Math.min(pages.length - 1, Math.max(index - 1, Math.min(index + 1, goal))))
      if (next === index) stop.current = spring(pos.current, index, v, place)
      else {
        speed.current = v
        onIndex(next)
      }
      touch.current = null
    } else if (t.mode !== 'wait') touch.current = null
    // A turn stopped with a finger goes on.
    if (t.mode !== 'turn' && pos.current !== index) stop.current = spring(pos.current, index, 0, place)
  }

  return (
    <div
      ref={view}
      className="hh-boxes"
      data-painting={painting || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={track} className="hh-track">
        {pages.map(
          (page, p) =>
            Math.abs(p - index) <= 1 && (
              <div
                key={page.id}
                data-box={p}
                className="hh-box"
                inert={p !== index}
                style={spot(p, page, cols, rows)}
              >
                {page.cells.map((c, slot) => (
                  <BoxCell
                    key={slot}
                    cell={c}
                    slot={slot}
                    current={p === index && focus === slot}
                    onFocus={() => byPad() && onFocus(slot)}
                    onClick={() => {
                      if (swallow.current) return
                      // Without a touch before it, it is the gamepad: the Pokémon is already shown.
                      const again = touch.current ? touch.current.again : true
                      touch.current = null
                      onFocus(slot)
                      if (again) onPress(slot)
                    }}
                  />
                ))}
              </div>
            ),
        )}
      </div>
    </div>
  )
}

/** Columns a box is shown in. */
export const colsOf = (page: BoxPage, cols: number) => (page.cells.length === 6 ? 3 : cols)

function spot(p: number, page: BoxPage, cols: number, rows: number): CSSProperties {
  const c = colsOf(page, cols)
  const r = c === cols ? rows : 2
  return {
    left: `${100 * p + 50 * (1 - c / cols)}%`,
    top: `${50 * (1 - r / rows)}%`,
    width: `${(100 * c) / cols}%`,
    height: `${(100 * r) / rows}%`,
    gridTemplateColumns: `repeat(${c}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${r}, minmax(0, 1fr))`,
  }
}

/** The boxes as the upper screen shows them. */
export const stripOf = (pages: BoxPage[], cols: number, index: number): Scene['strip'] =>
  pages.map((p, i) => ({
    name: p.name,
    cols: colsOf(p, cols),
    active: i === index,
    cells: p.cells.map((c) => c?.state ?? null),
  }))

function BoxCell({
  cell,
  slot,
  current,
  onFocus,
  onClick,
}: {
  cell: Cell | null
  slot: number
  current: boolean
  onFocus: () => void
  onClick: () => void
}) {
  const t = useT()
  const badge = cell && BADGE[cell.state]
  return (
    <button
      type="button"
      data-slot={slot}
      data-state={cell?.state}
      data-faded={cell?.faded || undefined}
      aria-current={current || undefined}
      aria-pressed={cell?.state === 'in' ? true : cell?.state === 'out' ? false : undefined}
      aria-label={cell ? `${cell.name}, ${t.common.lv(cell.level)}` : t.mobile.hh.emptySlot}
      className="hh-cell"
      onFocus={onFocus}
      onClick={onClick}
    >
      {cell && (
        <>
          <span className="hh-mon">
            <MonSprite species={cell.species} shiny={cell.shiny} name={cell.name} />
          </span>
          {cell.state === 'in' && (
            <span className="hh-tick">
              <Icon name="check" size={11} strokeWidth={3.6} />
            </span>
          )}
          {badge && (
            <span className="hh-badge">
              <Icon name={badge} size={11} strokeWidth={3.2} />
            </span>
          )}
          {cell.shiny && <Star />}
          {cell.egg && <Icon name="egg" size={14} strokeWidth={2.6} className="hh-egg" />}
        </>
      )}
    </button>
  )
}

const Star = () => (
  <svg viewBox="0 0 9 9" className="hh-star" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="#ffe04a" d="M4 0h1v2h1v1h3v1H8v1H7v2h1v2H7V8H5V7H4v1H2v1H1V7h1V5H1V4H0V3h3V2h1z" />
  </svg>
)

/** Small picture of a box: what is in it, and what leaves. */
export function MiniBox({
  page,
  cols = 6,
  active,
  onClick,
}: {
  page: BoxPage
  cols?: number
  active: boolean
  onClick: () => void
}) {
  const leaving = page.cells.filter((c) => c?.state === 'in').length
  const all = page.cells.filter(Boolean).length
  return (
    <button type="button" className="hh-mini" aria-current={active || undefined} onClick={onClick}>
      <span className="hh-dots" style={{ gridTemplateColumns: `repeat(${colsOf(page, cols)}, 1fr)` }}>
        {page.cells.map((c, i) => (
          <i key={i} data-state={c?.state} />
        ))}
      </span>
      <span className="hh-mini-name">{page.name}</span>
      <span className="hh-mini-count">
        {leaving}/{all}
      </span>
    </button>
  )
}

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { project, spring, Tracker } from '../handheld/spring'
import { useBack } from '../lib/back'

/** Finger travel before a press becomes a drag. */
const SLOP = 8

/** The first box around `el`, up to `root`, that can still scroll up. */
function scrolledBox(el: Element | null, root: Element): boolean {
  for (let e = el; e && e !== root; e = e.parentElement)
    if (e.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true
  return false
}

/**
 * Android: panel that comes from the bottom. A finger pushes it back down from anywhere, its content included (a
 * content scrolled down first goes back to its top). Without `onClose`, work is in progress: it stays.
 */
export function Sheet({
  label,
  onClose,
  footer,
  children,
}: {
  label: string
  onClose?: () => void
  /** Buttons that stay in sight under the content. */
  footer?: ReactNode
  children: ReactNode
}) {
  const layer = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const y = useRef(0)
  const stop = useRef<() => void>(() => {})
  const closing = useRef(false)
  const latest = useRef(onClose)
  useEffect(() => {
    latest.current = onClose
  }, [onClose])

  const height = () => panel.current?.offsetHeight || 1
  const place = (v: number) => {
    y.current = v
    if (panel.current) panel.current.style.transform = `translate3d(0,${Math.max(v, v / 6)}px,0)`
    if (shade.current) shade.current.style.opacity = String(1 - Math.min(1, Math.max(0, v / height())))
  }
  const close = (v = 0) => {
    if (closing.current || !latest.current) return
    closing.current = true
    stop.current()
    stop.current = spring(y.current, height() + 20, v, place, () => latest.current?.(), { response: 0.28 })
  }
  useBack(() => close())

  useLayoutEffect(() => {
    place(height())
    stop.current = spring(height(), 0, 0, place)
    return () => stop.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Not React's events: only a listener that is not passive can take the finger from the scrolling.
  useEffect(() => {
    const root = layer.current!
    let from: { x: number; y: number; at: number; speed: Tracker; mode: 'wait' | 'drag' | 'off' } | null =
      null
    const down = (e: TouchEvent) => {
      if (closing.current || e.touches.length > 1) return void (from = null)
      const f = e.touches[0]
      from = { x: f.clientX, y: f.clientY, at: y.current, speed: new Tracker(), mode: 'wait' }
      if (scrolledBox(e.target as Element, root)) from.mode = 'off'
    }
    const move = (e: TouchEvent) => {
      if (!from || from.mode === 'off') return
      const f = e.touches[0]
      const [dx, dy] = [f.clientX - from.x, f.clientY - from.y]
      if (from.mode === 'wait') {
        if (Math.hypot(dx, dy) < SLOP) return
        if (dy <= Math.abs(dx) || !e.cancelable) return void (from.mode = 'off')
        from.mode = 'drag'
        from.y = f.clientY
        stop.current()
      }
      e.preventDefault()
      from.speed.add(f.clientY)
      const pulled = from.at + f.clientY - from.y
      // Nothing to close yet: it only gives a little.
      place(latest.current ? pulled : Math.min(pulled, pulled / 5))
    }
    const up = () => {
      const f = from
      from = null
      if (f?.mode !== 'drag') return
      const v = f.speed.speed
      if (latest.current && y.current + project(v) > height() / 2) close(v)
      else stop.current = spring(y.current, 0, v, place)
    }
    root.addEventListener('touchstart', down, { passive: true })
    root.addEventListener('touchmove', move, { passive: false })
    root.addEventListener('touchend', up)
    root.addEventListener('touchcancel', up)
    return () => {
      root.removeEventListener('touchstart', down)
      root.removeEventListener('touchmove', move)
      root.removeEventListener('touchend', up)
      root.removeEventListener('touchcancel', up)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The gamepad starts from the sheet.
  useEffect(() => {
    if ('gamepad' in document.documentElement.dataset)
      panel.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }, [])

  return (
    <div ref={layer} role="dialog" aria-modal="true" aria-label={label} className="hh-sheet-layer">
      <div ref={shade} className="hh-shade" onClick={() => close()} />
      <div ref={panel} className="hh-sheet">
        <div className="hh-grip">
          <i />
        </div>
        <div className="hh-sheet-body">{children}</div>
        {footer && <div className="hh-sheet-foot">{footer}</div>}
      </div>
    </div>
  )
}

import { useEffect, useRef } from 'react'

/** What Escape (keyboard), Back (Android) and B (gamepad) close, the last one opened first. */
const stack: { current: () => void }[] = []

function closeTop(e: Event) {
  const top = stack.at(-1)
  if (!top) return
  e.preventDefault()
  // Android: App would otherwise go back one step too.
  e.stopImmediatePropagation()
  top.current()
}
window.addEventListener('pokehop:back', closeTop)
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeTop(e)
})

/** While `active`, Escape or Back calls `close`, and nothing opened before gets it. */
export function useBack(close: () => void, active = true) {
  const latest = useRef(close)
  useEffect(() => {
    latest.current = close
  }, [close])
  useEffect(() => {
    if (!active) return
    const entry = { current: () => latest.current() }
    stack.push(entry)
    return () => {
      stack.splice(stack.indexOf(entry), 1)
    }
  }, [active])
}

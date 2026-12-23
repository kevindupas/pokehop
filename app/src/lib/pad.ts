import { invoke } from '../platform'

/**
 * Gamepad (Android): the app sends each button as a `pokehop:pad` event. Moving goes to the nearest control in
 * that direction, inside the dialog on top if there is one.
 */
type Direction = 'up' | 'down' | 'left' | 'right'

const CONTROLS = 'button, input, select, a[href], [role="button"][tabindex]'
const LAYERS = '[role="dialog"], [data-layer]'

/** Where the last control was, in the page or dialog it belonged to: moving starts from there once it is gone. */
let last: { layer: Element; rect: DOMRect } | null = null

const scope = (): Element => [...document.querySelectorAll(LAYERS)].at(-1) ?? document.body

function controls(root: Element): HTMLElement[] {
  const all = [...root.querySelectorAll<HTMLElement>(CONTROLS)]
  if (root.matches(CONTROLS)) all.push(root as HTMLElement)
  return all.filter(
    (el) =>
      !el.matches(':disabled') &&
      // The tick of a Pokémon has its own gamepad button (X).
      !el.parentElement?.closest('[role="button"]') &&
      el.checkVisibility({ visibilityProperty: true }) &&
      el.getBoundingClientRect().width > 0,
  )
}

/** Distance to `to`, going in that direction; null if it is not that way. */
function distance(from: DOMRect, to: DOMRect, dir: Direction): number | null {
  const horizontal = dir === 'left' || dir === 'right'
  const sign = dir === 'right' || dir === 'down' ? 1 : -1
  const centre = (r: DOMRect, x: boolean) => (x ? r.left + r.width / 2 : r.top + r.height / 2)
  const ahead = (centre(to, horizontal) - centre(from, horizontal)) * sign
  if (ahead <= 1) return null
  const gap = horizontal
    ? Math.max(0, sign > 0 ? to.left - from.right : from.left - to.right)
    : Math.max(0, sign > 0 ? to.top - from.bottom : from.top - to.bottom)
  // How far it is on the side: 0 when both are lined up.
  const side = horizontal
    ? Math.max(0, to.top - from.bottom, from.top - to.bottom)
    : Math.max(0, to.left - from.right, from.left - to.right)
  const offset = Math.abs(centre(to, !horizontal) - centre(from, !horizontal))
  // Beside rather than ahead (overlapping in that direction): not that way.
  if (gap === 0 && side > 0) return null
  return gap + ahead / 10 + side * 3 + offset / 10
}

function scrollBox(from: Element | null, root: Element): Element | null {
  const scrolls = (el: Element) =>
    el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)
  for (let el = from; el && root.contains(el); el = el.parentElement) if (scrolls(el)) return el
  const size = (el: Element) => el.clientWidth * el.clientHeight
  return (
    [...(root.querySelector('main') ?? root).querySelectorAll('*')]
      .filter(scrolls)
      .sort((a, b) => size(b) - size(a))[0] ?? null
  )
}

function focus(el: HTMLElement, layer: Element) {
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  last = { layer, rect: el.getBoundingClientRect() }
}

function current(root: Element): HTMLElement | null {
  const el = document.activeElement
  if (el instanceof HTMLElement && el !== document.body && root.contains(el)) return el
  // Nothing yet, but the page already shows one: the game or the Pokémon under the cursor.
  return root === document.body
    ? root.querySelector<HTMLElement>(':is(.hh-cart, .hh-box:not([inert]) .hh-cell)[aria-current]')
    : null
}

function move(dir: Direction) {
  const root = scope()
  const all = controls(root)
  const active = current(root)
  const from = active?.getBoundingClientRect() ?? (last?.layer === root ? last.rect : null)
  if (!from) {
    const first = root === document.body ? all.find((el) => el.closest('main')) : all[0]
    if (first ?? all[0]) focus(first ?? all[0], root)
    return
  }
  let best: HTMLElement | null = null
  let bestDistance = Infinity
  for (const el of all) {
    if (el === active) continue
    const d = distance(from, el.getBoundingClientRect(), dir)
    if (d !== null && d < bestDistance) [best, bestDistance] = [el, d]
  }
  if (dir === 'up' || dir === 'down') {
    // Text to read before the next control (documentation, report): scroll first.
    const box = scrollBox(active, root)
    const page = box ? box.clientHeight * 0.6 : 0
    const r = best?.getBoundingClientRect()
    const far = !r || (dir === 'down' ? r.top - from.bottom : from.top - r.bottom) > page
    if (box && far) {
      const before = box.scrollTop
      box.scrollBy({ top: dir === 'down' ? page : -page })
      if (box.scrollTop !== before) {
        // A control scrolled out of sight must not be pressed by surprise: start again from the edge.
        const view = box.getBoundingClientRect()
        const now = active?.getBoundingClientRect()
        if (now && (now.bottom <= view.top || now.top >= view.bottom)) {
          active?.blur()
          const edge = dir === 'down' ? view.top - 1 : view.bottom
          last = { layer: root, rect: new DOMRect(now.left, edge, now.width, 1) }
        }
        return
      }
    }
  }
  if (best) focus(best, root)
}

function press() {
  const layer = scope()
  const el = current(layer)
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (el instanceof HTMLSelectElement) {
    // The system list can't be opened from here: each press takes the next option.
    const options = [...el.options].filter((o) => !o.disabled)
    const next = options[(options.findIndex((o) => o.selected) + 1) % options.length]
    if (!next) return
    el.value = next.value
    el.dispatchEvent(new Event('change', { bubbles: true }))
  } else if (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button'].includes(el.type)) {
    void invoke('show_keyboard')
  } else el.click()
  // The control pressed is often gone: the next move starts from where it was.
  if (rect.width > 0) last = { layer, rect }
}

const clickPad = (name: string) =>
  scope().querySelector<HTMLElement>(`[data-pad="${name}"]:not(:disabled)`)?.click()

window.addEventListener('pokehop:pad', (e) => {
  const action = (e as CustomEvent<string>).detail
  document.documentElement.dataset.gamepad = ''
  if (action === 'up' || action === 'down' || action === 'left' || action === 'right') move(action)
  else if (action === 'press') press()
  else if (action === 'mark') {
    const tick = current(scope())?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    if (tick) tick.click()
    else clickPad(action)
  } else clickPad(action)
})
// Back to the touch screen: no more focus outline.
window.addEventListener('pointerdown', () => delete document.documentElement.dataset.gamepad)

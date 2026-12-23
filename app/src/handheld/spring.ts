const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Moves a value to `to` like a spring, starting at speed `v` (per second): a movement can be taken over at any
 * time and goes on from where it is. Returns the function that stops it.
 */
export function spring(
  from: number,
  to: number,
  v: number,
  step: (x: number) => void,
  done?: () => void,
  { response = 0.34, damping = 1 } = {},
): () => void {
  if (still()) {
    step(to)
    done?.()
    return () => {}
  }
  const w = (2 * Math.PI) / response
  const small = Math.max(Math.abs(from - to), 1e-6) / 500
  let x = from
  let last = performance.now()
  let frame = requestAnimationFrame(function tick(now) {
    let dt = Math.min(0.05, Math.max(0, now - last) / 1000)
    last = now
    for (; dt > 0; dt -= 0.004) {
      const h = Math.min(dt, 0.004)
      v += (-w * w * (x - to) - 2 * damping * w * v) * h
      x += v * h
    }
    if (Math.abs(x - to) < small && Math.abs(v) < small * 20) {
      step(to)
      done?.()
      return
    }
    step(x)
    frame = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(frame)
}

/** Where a movement released at speed `v` (px/s) would come to rest. */
export const project = (v: number, rate = 0.99) => ((v / 1000) * rate) / (1 - rate)

/** Past the edge, the content follows less and less. */
export const rubber = (over: number, size: number) =>
  Math.sign(over) * ((Math.abs(over) * size * 0.4) / (size + 0.4 * Math.abs(over)))

/** Speed of a finger, from its last moves. */
export class Tracker {
  private points: { p: number; t: number }[] = []
  add(p: number) {
    const t = performance.now()
    this.points = [...this.points.filter((q) => t - q.t < 90), { p, t }]
  }
  get speed() {
    const [a, b] = [this.points[0], this.points.at(-1)]
    return a && b && b.t > a.t ? ((b.p - a.p) / (b.t - a.t)) * 1000 : 0
  }
}

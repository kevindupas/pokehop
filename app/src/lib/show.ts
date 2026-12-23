import { useEffect, useRef, useState } from 'react'

/** Length of a flight, and minimum length of the animation (in ms). */
export const FLIGHT = 2100
const MIN_SHOW = 4200

export type Phase = 'fly' | 'land' | 'done'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Where the transfer animation is. Once the save is checked (`ready`), no more balls leave, the last ones land,
 * then the arrival is celebrated.
 */
export function usePhase(ready: boolean, onArrived?: () => void): Phase {
  const [phase, setPhase] = useState<Phase>('fly')
  const start = useRef(0)
  const arrived = useRef(onArrived)
  useEffect(() => {
    arrived.current = onArrived
  }, [onArrived])
  useEffect(() => {
    start.current = performance.now()
  }, [])
  useEffect(() => {
    if (!ready) return
    const still = reducedMotion()
    const wait = still ? 0 : Math.max(0, MIN_SHOW - (performance.now() - start.current))
    const land = setTimeout(() => setPhase('land'), wait)
    const done = setTimeout(
      () => {
        setPhase('done')
        arrived.current?.()
      },
      wait + (still ? 0 : FLIGHT),
    )
    return () => {
      clearTimeout(land)
      clearTimeout(done)
    }
  }, [ready])
  return phase
}

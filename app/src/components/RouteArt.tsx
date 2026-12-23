import type { ReactNode } from 'react'
import { Console3ds, GameCart } from './Cartridges'

export type Art = {
  /** Cartridges the Pokémon leave from (fanned out). */
  from: string[]
  /** Drawing of where they arrive. */
  to: ReactNode
  /** The fan holds Game Boy carts, narrower than the GBA ones. */
  gb?: boolean
  /** Distance between two cartridges of the fan (wider when they are of different kinds). */
  spread?: number
  /** Right edge of the fan, from its centre, when it isn't the usual one (GBA or Game Boy carts, usual spread). */
  fanEdge?: number
  /** Half the width of the arrival drawing, once on the page: the arrow stops GAP before it. */
  toHalf?: number
}

/** The three routes of the home page. */
export const ROUTE_ART: Record<'gen3' | 'vc' | 'adv', Art> = {
  gen3: { from: ['S', 'R', 'E'], to: <GameCart game="W" /> },
  vc: {
    from: ['RD', 'C', 'GD'],
    gb: true,
    to: (
      <g transform="scale(0.82)">
        <Console3ds />
      </g>
    ),
  },
  adv: {
    from: ['RD', 'E', 'Pt'],
    spread: 50,
    fanEdge: 82.5,
    toHalf: 54,
    to: (
      <>
        <g transform="translate(-16 2) rotate(-8)">
          <GameCart game="SN" />
        </g>
        <g transform="translate(16 2) rotate(8)">
          <GameCart game="MN" />
        </g>
      </>
    ),
  },
}

/** Drawing layout (SVG units): fan centre, arrival centre, and the space around the arrow. */
const FAN_X = 90
const TO_X = 350
const GAP = 16

/** Cartridges on the left, a dotted arrow, and where the Pokémon arrive. */
export function RouteArt({ from, to, gb = false, spread = 34, fanEdge, toHalf = 37 }: Art) {
  // Right edge of the fan: Game Boy carts are narrower than GBA ones.
  const fanRight = FAN_X + (fanEdge ?? (gb ? 69 : 88))
  const arrowStart = fanRight + GAP
  const arrowTip = TO_X - toHalf - GAP
  return (
    <svg viewBox="-18 0 425 150" className="h-auto w-full max-w-[425px] overflow-visible" aria-hidden="true">
      <g transform={`translate(${FAN_X} 78) scale(0.8)`}>
        {from.map((game, i) => {
          const side = i - (from.length - 1) / 2
          return (
            <g key={game} transform={`translate(${side * spread} ${Math.abs(side) * 8}) rotate(${side * 9})`}>
              <GameCart game={game} />
            </g>
          )
        })}
      </g>
      {/* Dotted arrow, centred in the gap between the fan and the arrival. */}
      <path
        d={`M${arrowStart} 78H${arrowTip - 10}`}
        stroke="var(--color-accent)"
        strokeWidth="4"
        strokeDasharray="2 10"
        strokeLinecap="round"
      />
      <path
        d={`M${arrowTip - 9} 70l9 8-9 8`}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform={`translate(${TO_X} 78) scale(0.8)`}>{to}</g>
    </svg>
  )
}

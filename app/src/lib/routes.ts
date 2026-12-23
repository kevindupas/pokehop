/** Generation of a save from its `kind` (gen1 … gen7); Gen 1 and 2 count as one. */
export const genOf = (kind: string) => Math.max(2, Number(kind.replace('gen', '')) || 0)

/** Same rule as the CLI (Hop.CanReach): Gen 1/2 → Gen 7 only; from Gen 3 on, any later game or the same one. */
export const reach = (from: number, to: number): 'route' | 'trade' | null =>
  from <= 2 ? (to === 7 ? 'route' : null) : to > from ? 'route' : to === from ? 'trade' : null

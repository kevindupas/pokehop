import type { ScanResult } from '../api'
import type { ConsoleOrigin } from '../bindings/ConsoleOrigin'
import { genOf, reach } from '../lib/routes'

/** A game on the shelf: found in a linked folder, picked by hand, or fetched from the 3DS (`origin`). */
export type Game = ScanResult['saves'][number] & { origin?: ConsoleOrigin }

/** The saves the Pokémon of `from` can go to, the most usual route first. */
export function destinations(from: Game, games: Game[]): Game[] {
  const gen = genOf(from.save.kind)
  const rank = (g: Game) => (reach(gen, genOf(g.save.kind)) === 'route' ? genOf(g.save.kind) : 100)
  return games
    .filter((g) => g.path !== from.path && reach(gen, genOf(g.save.kind)))
    .sort(
      (a, b) =>
        (gen === 3 ? Number(b.save.kind === 'gen5') - Number(a.save.kind === 'gen5') : 0) ||
        rank(a) - rank(b),
    )
}

/** The three routes of the home page: Gen 3 to Black/White, Gen 1/2 to the Virtual Console, one save to another. */
export type Route = 'gen3' | 'vc' | 'adv'

/** Can the Pokémon of this game leave by that route? */
export const fits = (route: Route, g: Game) =>
  route === 'adv' ||
  (route === 'gen3' ? g.save.kind === 'gen3' : g.save.kind === 'gen1' || g.save.kind === 'gen2')

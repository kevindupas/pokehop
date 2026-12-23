import { gameInfo } from '../lib/games'

export const HOME_TINT = '#2f6fe0'

/** Black and White have no colour of their own: a cool grey keeps the interface readable. */
export const tintOf = (game: string | undefined) =>
  !game ? HOME_TINT : ['B', 'W', 'B2', 'W2'].includes(game) ? '#7286a8' : gameInfo(game).from

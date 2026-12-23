import { useContext } from 'react'
import { GameEmblem } from '../components/GameEmblem'
import { Sprite } from '../components/Sprite'
import { gameInfo } from '../lib/games'
import { SpritesContext } from '../lib/settings'
import { tintOf } from './tint'

/**
 * Picture of a game: the Pokémon of its box on a Poké Ball, its cartridge in the corner. The games after
 * Black/White only have their cartridge: there is no sprite of their Pokémon.
 */
export function GameFace({ game }: { game: string }) {
  const sprites = useContext(SpritesContext)
  const { mascot } = gameInfo(game)
  const pictured = sprites && mascot >= 1 && mascot <= 649
  return (
    <span className="hh-face" style={{ '--cart': tintOf(game) } as React.CSSProperties}>
      {pictured && <Sprite species={mascot} name="" size={150} fallback={null} className="hh-face-mon" />}
      <GameEmblem game={game} size={132} className={pictured ? 'hh-face-small' : 'hh-face-cart'} />
    </span>
  )
}

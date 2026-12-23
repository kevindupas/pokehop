import type { SaveSummary } from '../bindings/SaveSummary'
import type { Dict } from '../i18n'
import type { SaveInfo } from './scene'

export const saveInfo = (s: SaveSummary, t: Dict): SaveInfo => ({
  game: s.game,
  name: s.gameName,
  trainer: s.trainerName || '—',
  facts: [
    { label: 'Pokémon', value: String(s.pokemonCount) },
    { label: t.card.playTime, value: s.playTime },
    { label: t.card.badges, value: String(s.badges) },
    { label: t.card.pokedex, value: `${s.dexCaught}/${s.dexMax}` },
  ],
})

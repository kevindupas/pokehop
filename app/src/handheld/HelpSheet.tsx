import { GameEmblem } from '../components/GameEmblem'
import { Icon } from '../components/Icon'
import { useT } from '../i18n'
import { Sheet } from '../components/Sheet'

/** Games of each generation, and one cartridge for each generation they can go to. */
const ROUTES = [
  { games: ['RD', 'BU', 'YW', 'GD', 'SI', 'C'], art: 'C', to: ['SN'], vc: true },
  { games: ['R', 'S', 'E', 'FR', 'LG'], art: 'E', to: ['Pt', 'B', 'X', 'SN'] },
  { games: ['D', 'P', 'Pt', 'HG', 'SS'], art: 'Pt', to: ['B', 'X', 'SN'] },
  { games: ['B', 'W', 'B2', 'W2'], art: 'B', to: ['X', 'SN'] },
  { games: ['X', 'Y', 'OR', 'AS'], art: 'X', to: ['SN'] },
]
const FAMILY: Record<string, string[]> = {
  Pt: ['D', 'P', 'Pt'],
  B: ['B', 'W'],
  X: ['X', 'Y'],
  SN: ['SN', 'MN'],
}

/** How it works, and which game can send its Pokémon where. */
export function HelpSheet({ onClose }: { onClose: () => void }) {
  const t = useT()
  const h = t.mobile.hh
  const name = (g: string) => (t.games as Record<string, { name: string }>)[g].name
  return (
    <Sheet label={h.help} onClose={onClose}>
      <h2 className="hh-sheet-title">{h.help}</h2>
      <ol className="hh-steps">
        {h.helpSteps.map((s, i) => (
          <li key={s}>
            <b>{i + 1}</b> {s}
          </li>
        ))}
      </ol>
      <h3 className="hh-label">{h.whereTitle}</h3>
      <ul className="hh-where">
        {ROUTES.map((r) => (
          <li key={r.art}>
            <GameEmblem game={r.art} size={46} />
            <span className="hh-where-from">{r.games.map(name).join(', ')}</span>
            <Icon name="arrow-right" size={20} strokeWidth={3} />
            <span className="hh-where-to">
              {r.vc && <i>{h.vcTitle}</i>}
              {r.to.map((g) => (
                <i key={g}>
                  <GameEmblem game={g} size={26} /> {FAMILY[g].map(name).join(' / ')}
                </i>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="hh-text">{h.whereSame}</p>
    </Sheet>
  )
}

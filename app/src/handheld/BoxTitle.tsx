import { Icon } from '../components/Icon'
import { useT } from '../i18n'

/** Name of the box between its two arrows; a press on it lists every box. */
export function BoxTitle({
  name,
  count,
  index,
  total,
  onStep,
  onList,
}: {
  name: string
  count: string
  index: number
  total: number
  onStep: (d: number) => void
  onList?: () => void
}) {
  const t = useT()
  return (
    <div className="hh-boxbar">
      <button
        type="button"
        data-pad="previous"
        aria-label={t.pokemon.previousBox}
        disabled={index === 0}
        onClick={() => onStep(-1)}
      >
        <Icon name="chevron-left" size={22} strokeWidth={3} />
        <kbd className="hh-key">L</kbd>
      </button>
      <button type="button" className="hh-boxname" onClick={onList} disabled={!onList}>
        <span className="truncate">{name}</span>
        <small>{count}</small>
      </button>
      <button
        type="button"
        data-pad="next"
        aria-label={t.pokemon.nextBox}
        disabled={index >= total - 1}
        onClick={() => onStep(1)}
      >
        <kbd className="hh-key">R</kbd>
        <Icon name="chevron-right" size={22} strokeWidth={3} />
      </button>
    </div>
  )
}

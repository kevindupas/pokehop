import { useContext, useEffect, useState } from 'react'
import { Console3ds } from '../components/Cartridges'
import { Icon } from '../components/Icon'
import { TransferShow } from '../components/TransferShow'
import { Spinner } from '../components/ui'
import { useT } from '../i18n'
import { useBack } from '../lib/back'
import { usePhase } from '../lib/show'
import { DualContext, useSceneOver, type Show } from './scene'
import { HOME_TINT } from './tint'

type Props = Show & { onArrived: () => void; onClose: () => void }

/** The transfer, while it is written: on two screens, it plays on the upper one. */
export function Transfer(p: Props) {
  const dual = useContext(DualContext)
  return dual ? <Below {...p} /> : <TransferShow {...p} target={p.vc ? <Console3ds /> : undefined} />
}

function Below({ onArrived, onClose, ...show }: Props) {
  const t = useT()
  const done = usePhase(show.ready, onArrived) === 'done'
  useSceneOver({ tint: HOME_TINT, show })
  useBack(() => done && onClose())
  const texts = show.texts
  return (
    <div role="dialog" aria-modal="true" aria-label={t.show.label} className="hh-below">
      <span className="hh-below-mark" data-done={done || undefined}>
        {done ? <Icon name="check" size={44} strokeWidth={3} /> : <Spinner />}
      </span>
      <h2 aria-live="polite">
        {done
          ? (texts?.arrived ?? t.show.arrived(show.mons.length, show.bwName))
          : (texts?.running ?? t.show.running)}
      </h2>
      <p>{done ? (texts?.verified ?? t.show.verified) : t.mobile.hh.lookUp}</p>
      {/* Keeps its room: nothing moves when it appears. */}
      <Next shown={done} label={t.show.next} onClick={onClose} />
    </div>
  )
}

function Next({ shown, label, onClick }: { shown: boolean; label: string; onClick: () => void }) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (shown) button?.focus()
  }, [shown, button])
  return (
    <button
      ref={setButton}
      type="button"
      className="hh-btn"
      data-tone="main"
      style={{ visibility: shown ? 'visible' : 'hidden' }}
      onClick={onClick}
    >
      <kbd className="hh-key">A</kbd> {label} <Icon name="arrow-right" size={18} strokeWidth={2.6} />
    </button>
  )
}

import { useContext, useLayoutEffect, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { Spinner } from '../components/ui'
import { useT } from '../i18n'
import { DualContext, type Action } from './scene'

/** Colour of the interface: the one of the game shown. */
export function useTint(tint: string) {
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--game', tint)
  }, [tint])
}

const PAD: Partial<Record<NonNullable<Action['key']>, string>> = { X: 'mark', Y: 'extra', '+': 'menu' }

export function ActionButton({
  a,
  act,
  pad = true,
}: {
  a: Action
  act: (id: string) => void
  pad?: boolean
}) {
  return (
    <button
      type="button"
      className="hh-btn"
      data-tone={a.tone ?? 'plain'}
      data-pad={pad && a.key ? PAD[a.key] : undefined}
      data-small={a.small || undefined}
      aria-label={a.label}
      disabled={a.disabled}
      onClick={() => act(a.id)}
    >
      {a.key && <kbd className="hh-key">{a.key}</kbd>}
      {a.icon && <Icon name={a.icon} size={18} strokeWidth={2.4} className="hh-btn-icon" />}
      <span className="truncate">{a.label}</span>
    </button>
  )
}

/**
 * A page under its only bar: title, box, and buttons. The screen is low, all the rest is for the page. With two
 * screens, it is on the lower one, nearly square: the buttons are under the page, large, and the title is up there
 * when the box needs the bar.
 */
export function Frame({
  title,
  step,
  middle,
  onBack,
  busy,
  actions = [],
  lead = [],
  status,
  act,
  hints = [],
  children,
}: {
  title: ReactNode
  /** Step of the transfer, and how many there are. */
  step?: [number, number]
  /** In the middle of the bar: the name of the box. */
  middle?: ReactNode
  onBack?: (() => void) | null
  busy?: string | null
  actions?: Action[]
  /** Two screens: what can be done with the Pokémon shown, before the buttons of the page. */
  lead?: Action[]
  /** Before the buttons. */
  status?: ReactNode
  act?: (id: string) => void
  /** Gamepad keys that have no button on the screen. */
  hints?: { key: string; label: string }[]
  children: ReactNode
}) {
  const t = useT()
  const dual = useContext(DualContext)
  // The pages of the menu have the menu below: their few buttons stay in the bar.
  const below = dual && !!onBack
  const buttons = (list: Action[]) =>
    list.map((a) => <ActionButton key={a.id} a={a} act={act ?? (() => {})} />)
  return (
    <div className="hh-frame">
      <header className="hh-top">
        {onBack && (
          <button type="button" className="hh-back" aria-label={t.common.back} onClick={onBack}>
            <Icon name="chevron-left" size={22} strokeWidth={2.8} />
          </button>
        )}
        {!(below && middle) && (
          <h1 className="hh-title">
            {step && <small>{t.mobile.hh.step(...step)}</small>}
            <span className="truncate">{title}</span>
          </h1>
        )}
        {middle ? <div className="hh-middle">{middle}</div> : <span className="flex-1" />}
        {busy && (
          <span className="hh-busy">
            <Spinner /> {!middle && <span className="truncate">{busy}</span>}
          </span>
        )}
        {status}
        {!below && buttons(actions)}
      </header>
      <main className="hh-main">{children}</main>
      {below && lead.length + actions.length > 0 && (
        <footer className="hh-actions">{buttons([...lead, ...actions])}</footer>
      )}
      {!dual && hints.length > 0 && (
        <footer className="hh-bar hh-hints">
          {hints.map((h) => (
            <span key={h.key}>
              <kbd className="hh-key">{h.key}</kbd> {h.label}
            </span>
          ))}
        </footer>
      )}
    </div>
  )
}

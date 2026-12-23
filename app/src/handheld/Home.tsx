import { useState } from 'react'
import { errorMessage, type ScanResult } from '../api'
import { Icon } from '../components/Icon'
import { ROUTE_ART, RouteArt } from '../components/RouteArt'
import { Spinner } from '../components/ui'
import { useT } from '../i18n'
import { Frame, useTint } from './Frame'
import type { Route } from './games'
import { useScene } from './scene'
import { HOME_TINT } from './tint'

/** What do you want to transfer? The three routes of PokeHop, one card each. */
export function Home({
  found,
  count,
  error,
  onStart,
  onAdd,
  onHelp,
}: {
  found: ScanResult | null
  /** Games ready to be used. */
  count: number
  error: unknown
  onStart: (route: Route) => void
  onAdd: () => void
  onHelp: () => void
}) {
  const t = useT()
  const h = t.mobile.hh
  const o = t.home
  const [at, setAt] = useState(0)
  useTint(HOME_TINT)

  const cards = [
    {
      id: 'gen3' as const,
      tag: o.officialTitle,
      title: o.gen3Title,
      games: o.gen3Games,
      text: o.gen3Text,
      steps: o.gen3Steps,
    },
    {
      id: 'vc' as const,
      tag: o.officialTitle,
      title: o.vcTitle,
      games: o.vcGames,
      text: o.vcText,
      steps: o.vcSteps,
    },
    {
      id: 'adv' as const,
      tag: o.shortcutTitle,
      title: o.advTitle,
      games: o.advGames,
      text: o.advText,
      steps: o.advSteps,
    },
  ]
  const card = cards[at]
  const act = (id: string) => (id === 'add' ? onAdd() : id === 'help' ? onHelp() : onStart(card.id))
  useScene({
    tint: HOME_TINT,
    title: card.title,
    art: card.id,
    text: card.text,
    facts: card.steps.map((s, i) => ({ label: String(i + 1), value: s })),
  })

  return (
    <Frame
      title={o.title}
      actions={[
        { id: 'help', label: h.help, key: 'Y', icon: 'info', small: true },
        { id: 'add', label: h.addGame, key: 'X', icon: 'plus' },
      ]}
      act={act}
      hints={[
        { key: 'A', label: o.start },
        { key: 'X', label: h.addGame },
        { key: 'Y', label: h.help },
      ]}
    >
      <div className="hh-home">
        {error != null && <p className="hh-note">{errorMessage(error, t)}</p>}
        {found?.folders
          .filter((f) => !f.available)
          .map((f) => (
            <p key={f.uri} className="hh-note">
              {f.name} · {t.mobile.folders.lost}
            </p>
          ))}
        <div className="hh-ways-in">
          {cards.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="hh-cart hh-way"
              aria-current={i === at || undefined}
              onFocus={() => setAt(i)}
              onClick={() => onStart(c.id)}
            >
              <span className="hh-way-art">
                <i>{c.tag}</i>
                <RouteArt {...ROUTE_ART[c.id]} />
              </span>
              <span className="hh-way-text">
                <b>{c.title}</b>
                <span>{c.games}</span>
              </span>
              <span className="hh-way-go">
                <span>{o.start}</span> <Icon name="arrow-right" size={18} strokeWidth={2.6} />
              </span>
            </button>
          ))}
        </div>
        <p className="hh-home-count">
          {!found && error == null ? (
            <>
              <Spinner /> {t.mobile.picker.searching}
            </>
          ) : (
            h.gamesReady(count)
          )}
        </p>
      </div>
    </Frame>
  )
}

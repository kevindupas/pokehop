import type { ReactNode } from 'react'
import { errorMessage } from '../api'
import { Console3ds, GameCart } from '../components/Cartridges'
import { Icon } from '../components/Icon'
import { useT, type Dict } from '../i18n'
import { fileName } from '../lib/ui'
import type { AppState } from '../state'
import { saveInfo } from './cards'
import { Frame, useTint } from './Frame'
import { GameFace } from './GameFace'
import { destinations, fits, type Game, type Route } from './games'
import { useScene, type Action, type Stop } from './scene'
import { HOME_TINT } from './tint'

export type FrameProps = { onBack: (() => void) | null; busy: string | null }

/** First step of the three routes: the save the Pokémon leave from on the left, where they arrive on the right. */
export function RoutePage({
  app,
  route,
  games,
  from,
  to,
  frame,
  onFrom,
  onTo,
  onAdd,
  onNext,
}: {
  app: AppState
  route: Route
  games: Game[]
  /** Paths chosen: several Gen 3 games can leave together for Black/White. */
  from: string[]
  to: string | null
  frame: FrameProps
  onFrom: (path: string) => void
  onTo: (path: string) => void
  onAdd: () => void
  onNext: () => void
}) {
  const t = useT()
  const m = t.mobile
  const h = m.hh
  const { saves, inventory, updateSaves } = app
  useTint(HOME_TINT)

  const starts = games.filter((g) => fits(route, g))
  const first = starts.find((g) => g.path === from.at(-1))
  const goals =
    route === 'gen3'
      ? games.filter((g) => g.save.kind === 'gen5')
      : route === 'adv' && first
        ? destinations(first, games)
        : []
  const goal = goals.find((g) => g.path === to)
  const ready =
    !!first && (route === 'vc' || !!goal) && (route !== 'gen3' || (!!inventory?.bwSave && !app.busy))

  const add: Action = { id: 'add', label: h.addGame, key: 'X', icon: 'plus' }
  const next: Action = { id: 'next', label: h.seePokemon, key: '+', tone: 'main', disabled: !ready }
  const act = (id: string) => (id === 'add' ? onAdd() : onNext())
  const actions = [add, next]
  const title = { gen3: t.home.gen3Title, vc: t.home.vcTitle, adv: t.home.advTitle }[route]
  const stop = (g: Game): Stop => ({
    game: g.save.game,
    name: g.save.gameName,
    text: `${g.save.trainerName || '—'} · ${t.common.pokemon(g.save.pokemonCount)}`,
  })
  useScene({
    tint: HOME_TINT,
    head: title,
    art: route,
    title: first ? undefined : h.pickStart,
    trip: first && {
      from: from.flatMap((p) => starts.filter((g) => g.path === p)).map(stop),
      to: route === 'vc' ? { game: 'vc', name: h.vcTitle, text: h.vcHint } : goal ? stop(goal) : null,
    },
    facts: first && saveInfo(first.save, t).facts,
  })

  const ambiguous =
    route === 'gen3'
      ? saves.gen3.filter(
          (p) => inventory?.gen3Saves.find((s) => s.path === p)?.gameAmbiguous || saves.games[p],
        )
      : []

  return (
    <Frame title={title} step={[1, route === 'gen3' ? 3 : 2]} actions={actions} act={act} {...frame}>
      <div className="hh-route">
        <Side
          title={h.from}
          hint={route === 'gen3' && starts.length > 1 ? h.several : undefined}
          art={{ gen3: ['S', 'E', 'R'], vc: ['RD', 'C', 'GD'], adv: ['C', 'E', 'Pt'] }[route]}
          empty={{ gen3: m.gen3Empty, vc: m.vcEmpty, adv: m.fromEmpty }[route]}
          onAdd={onAdd}
        >
          {starts.map((g) => (
            <Pick
              key={g.path}
              game={g}
              many={route === 'gen3'}
              on={from.includes(g.path)}
              onClick={() => onFrom(g.path)}
            />
          ))}
          {ambiguous.map((p) => (
            <WhichGame
              key={p}
              path={p}
              rs={['RS', 'R', 'S'].includes(
                saves.games[p] ?? inventory?.gen3Saves.find((s) => s.path === p)?.game ?? '',
              )}
              value={saves.games[p]}
              t={t}
              onPick={(g) => updateSaves((s) => ({ ...s, games: { ...s.games, [p]: g } }))}
            />
          ))}
        </Side>
        <div className="hh-arrow" aria-hidden="true">
          <Icon name="arrow-right" size={28} strokeWidth={2.6} />
        </div>
        {route === 'vc' ? (
          <Side title={h.to} art={[]} empty="" onAdd={onAdd}>
            <div className="hh-goal">
              <svg viewBox="-75 -75 150 150" aria-hidden="true">
                <Console3ds />
              </svg>
              <b>{h.vcTitle}</b>
              <span>{h.vcHint}</span>
            </div>
          </Side>
        ) : (
          <Side
            title={h.to}
            art={route === 'gen3' ? ['B', 'W'] : ['B', 'X', 'US']}
            empty={route === 'gen3' ? m.bwEmpty : first ? h.noGoal : h.pickStart}
            onAdd={route === 'gen3' || first ? onAdd : undefined}
          >
            {goals.map((g) => (
              <Pick key={g.path} game={g} on={g.path === to} onClick={() => onTo(g.path)} />
            ))}
          </Side>
        )}
      </div>
      {app.error != null && <p className="hh-note">{errorMessage(app.error, t)}</p>}
    </Frame>
  )
}

/** One end of the trip: its games, or how to add one. */
function Side({
  title,
  hint,
  art,
  empty,
  onAdd,
  children,
}: {
  title: string
  hint?: string
  /** Cartridges drawn while there is no game. */
  art: string[]
  empty: string
  onAdd?: () => void
  children: ReactNode
}) {
  const h = useT().mobile.hh
  const none = Array.isArray(children) ? children.flat().length === 0 : !children
  return (
    <section className="hh-end">
      <header>
        <h2 className="hh-label">{title}</h2>
        {hint && <span>{hint}</span>}
      </header>
      {none ? (
        <button type="button" className="hh-end-empty" disabled={!onAdd} onClick={onAdd}>
          <svg viewBox="-120 -52 240 104" aria-hidden="true">
            {art.map((g, i) => {
              const side = i - (art.length - 1) / 2
              return (
                <g key={g} transform={`translate(${side * 58} ${Math.abs(side) * 7}) rotate(${side * 10})`}>
                  <GameCart game={g} />
                </g>
              )
            })}
          </svg>
          <span>{empty}</span>
          {onAdd && (
            <b>
              <Icon name="plus" size={18} strokeWidth={2.8} /> {h.addGame}
            </b>
          )}
        </button>
      ) : (
        <div className="hh-picks">{children}</div>
      )}
    </section>
  )
}

function Pick({
  game,
  on,
  many = false,
  onClick,
}: {
  game: Game
  on: boolean
  many?: boolean
  onClick: () => void
}) {
  const t = useT()
  const s = game.save
  return (
    <button type="button" className="hh-pick" aria-pressed={on} onClick={onClick}>
      <GameFace game={s.game} />
      <span className="min-w-0 flex-1">
        <b className="block truncate">{s.gameName}</b>
        <span className="block truncate">
          {s.trainerName || '—'} · {t.common.pokemon(s.pokemonCount)}
        </span>
      </span>
      <span className="hh-check" data-many={many || undefined}>
        {on && <Icon name="check" size={16} strokeWidth={3.6} />}
      </span>
    </button>
  )
}

/** Some saves fit two games: only the player knows. */
function WhichGame({
  path,
  rs,
  value,
  t,
  onPick,
}: {
  path: string
  rs: boolean
  value: string | undefined
  t: Dict
  onPick: (g: string) => void
}) {
  return (
    <div className="hh-which">
      <p>
        {t.card.whichGame} <span className="text-ink-300">{fileName(path)}</span>
      </p>
      <div>
        {(rs ? (['R', 'S'] as const) : (['FR', 'LG'] as const)).map((g) => (
          <button
            key={g}
            type="button"
            className="hh-chip"
            aria-pressed={value === g}
            onClick={() => onPick(g)}
          >
            {t.games[g].name}
          </button>
        ))}
      </div>
    </div>
  )
}

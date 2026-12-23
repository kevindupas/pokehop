import { useEffect, useState } from 'react'
import { Console3ds, GameCart } from '../components/Cartridges'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { ROUTE_ART, RouteArt } from '../components/RouteArt'
import { TransferShow } from '../components/TransferShow'
import { setLang } from '../i18n'
import { SpritesContext } from '../lib/settings'
import { unlockSound } from '../lib/sound'
import { invoke } from '../platform'
import { MonSprite } from './Boxes'
import { useTint } from './Frame'
import { Facts, Moves, Status, Types, typeStyle } from './Inspector'
import type { Fact, MonCard, Scene, Stop } from './scene'
import './upper.css'

/** The upper screen of a console with two: nothing to press, it shows what the lower one is about (scene.ts). */
export function Companion() {
  const [scene, setScene] = useState<Scene | null>(null)
  useEffect(() => {
    const on = (e: Event) => setScene((e as CustomEvent<Scene>).detail)
    window.addEventListener('pokehop:scene', on)
    // What was sent before this page was ready; an event got meanwhile is newer.
    void invoke<string | null>('companion_scene').then(
      (s) => s && setScene((now) => now ?? (JSON.parse(s) as Scene | null)),
    )
    return () => window.removeEventListener('pokehop:scene', on)
  }, [])
  useTint(scene?.tint ?? '#2f6fe0')
  const lang = scene?.lang
  useEffect(() => {
    if (lang) setLang(lang)
  }, [lang])
  const playing = !!scene?.show
  useEffect(() => {
    if (playing) unlockSound()
  }, [playing])
  return (
    <SpritesContext.Provider value={localStorage.getItem('gen3-to-bw.sprites') !== '0'}>
      {scene?.show ? (
        <TransferShow {...scene.show} target={scene.show.vc ? <Console3ds /> : undefined} />
      ) : (
        <div className="up">{scene ? <View scene={scene} /> : <Logo size={150} />}</div>
      )}
    </SpritesContext.Provider>
  )
}

function View({ scene: s }: { scene: Scene }) {
  return (
    <>
      {(s.head || s.count) && (
        <header className="up-head">
          <h1 className="truncate">{s.head}</h1>
          {s.count && (
            <span>
              <b>{s.count.value}</b> {s.count.label}
            </span>
          )}
        </header>
      )}
      {s.mon ? <Mon mon={s.mon} /> : s.trip ? <Trip trip={s.trip} facts={s.facts} /> : <Words scene={s} />}
      {s.strip && <Strip boxes={s.strip} />}
    </>
  )
}

function Mon({ mon }: { mon: MonCard }) {
  return (
    <section className="up-mon" style={mon.types[0] && typeStyle(mon.types[0].id)}>
      <div className="up-hero">
        <div className="hh-stage" data-ground>
          <MonSprite species={mon.species} shiny={mon.shiny} name={mon.name} animated />
        </div>
      </div>
      <div className="up-card">
        <h2 className="truncate">{mon.name}</h2>
        <p>
          <span>
            {mon.level} · {mon.number}
          </span>
          <Types types={mon.types} />
          <Status s={mon.status} />
        </p>
        <Moves moves={mon.moves} />
        {mon.notes.length > 0 && <p className="hh-note">{mon.notes.join(' ')}</p>}
        <Facts facts={mon.facts} />
      </div>
    </section>
  )
}

const Cart = ({ game }: { game: string }) => (
  <svg viewBox="-75 -62 150 124" aria-hidden="true">
    {game === 'vc' ? <Console3ds /> : <GameCart game={game} />}
  </svg>
)

function Trip({ trip, facts }: { trip: NonNullable<Scene['trip']>; facts?: Fact[] }) {
  const { from, to } = trip
  const end = (stops: Stop[]) => (
    <div className="up-end">
      <div className="up-carts" data-n={Math.min(3, stops.length)}>
        {stops.slice(0, 3).map((s, i) => (
          <Cart key={i} game={s.game} />
        ))}
      </div>
      <h2>{stops.map((s) => s.name).join(' + ')}</h2>
      {stops.length === 1 && <p>{stops[0].text}</p>}
    </div>
  )
  return (
    <section className="up-trip">
      <div>
        {end(from)}
        <Icon name="arrow-right" size={54} strokeWidth={2.2} />
        {to ? end([to]) : <div className="up-end up-unknown">?</div>}
      </div>
      {from.length === 1 && facts && (
        <dl>
          {facts.map((f) => (
            <div key={f.label}>
              <dd>{f.value}</dd>
              <dt>{f.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

function Words({ scene: s }: { scene: Scene }) {
  const steps = !!s.facts?.length && s.facts.every((f) => /^\d$/.test(f.label))
  return (
    <section
      className="up-words"
      data-side={(s.art && steps) || undefined}
      data-picture={!!s.picture || undefined}
    >
      {s.picture && <img src={s.picture} alt="" />}
      {s.art && (
        <div className="up-art">
          <RouteArt {...ROUTE_ART[s.art]} />
        </div>
      )}
      {s.icon && (
        <span className="up-icon" data-done={s.icon === 'check' || undefined}>
          <Icon name={s.icon} size={46} strokeWidth={2.4} />
        </span>
      )}
      <div>
        {s.title && <h2>{s.title}</h2>}
        {s.typed !== undefined && <p className="up-typed">{s.typed || '…'}</p>}
        {s.text && <p>{s.text.replace(/ ([:;!?»])/g, '\u00a0$1')}</p>}
        {steps ? (
          <ol className="hh-steps">
            {s.facts!.map((f) => (
              <li key={f.label}>
                <b>{f.label}</b> {f.value}
              </li>
            ))}
          </ol>
        ) : (
          s.facts && s.facts.length > 0 && <Facts facts={s.facts} />
        )}
      </div>
      {s.crowd && (
        <div className="up-crowd">
          {s.crowd.map((m, i) => (
            <span key={i} style={{ animationDelay: `${i * 40}ms` }}>
              <MonSprite {...m} />
            </span>
          ))}
        </div>
      )}
    </section>
  )
}

/** Every box, small; those of a long list around the one shown. */
function Strip({ boxes }: { boxes: NonNullable<Scene['strip']> }) {
  const MAX = 15
  const at = boxes.findIndex((b) => b.active)
  const first = Math.max(0, Math.min(boxes.length - MAX, at - Math.floor(MAX / 2)))
  return (
    <footer className="up-strip">
      {boxes.slice(first, first + MAX).map((b, i) => (
        <span key={first + i} data-active={b.active || undefined}>
          <span className="hh-dots" style={{ gridTemplateColumns: `repeat(${b.cols}, 1fr)` }}>
            {b.cells.map((c, k) => (
              <i key={k} data-state={c ?? undefined} />
            ))}
          </span>
          <small>{b.active ? b.name : ''}</small>
        </span>
      ))}
    </footer>
  )
}

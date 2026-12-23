import type { CSSProperties } from 'react'
import type { MonResult } from '../bindings/MonResult'
import type { VcMon } from '../bindings/VcMon'
import { GameEmblem } from '../components/GameEmblem'
import { Icon } from '../components/Icon'
import type { Dict } from '../i18n'
import { badgeOf, BADGES, monLabel, pad3, pad5 } from '../lib/ui'
import { MonSprite } from './Boxes'
import { ActionButton } from './Frame'
import { typeColor } from './types'
import type { Action, Fact, MonCard, SaveInfo, Scene } from './scene'

const base = (m: MonResult | VcMon, t: Dict) => ({
  species: m.info.species,
  shiny: m.info.isShiny,
  egg: m.info.isEgg,
  level: t.common.lv(m.info.level),
  types: m.info.types,
  number: `N° ${pad3(m.info.species)}`,
  notes: m.reasons.map((r) => r.message),
})

const tail = (m: MonResult | VcMon, t: Dict): Fact[] => [
  { label: t.pokemon.trainer, value: `${m.info.otName} · ${pad5(m.info.tid)}` },
  { label: t.pokemon.origin, value: m.info.originGame },
  {
    label: t.pokemon.location,
    value: m.source.box ? t.pokemon.inBox(m.source.box, m.source.slot) : t.pokemon.inParty(m.source.slot),
  },
  { label: t.pokemon.language, value: m.info.language },
]

const itemText = (m: MonResult | VcMon, t: Dict) =>
  !m.info.heldItem
    ? '—'
    : m.item
      ? `${m.info.heldItem} ${m.item.kept ? t.pokemon.itemKept : t.pokemon.itemRemoved}`
      : m.info.heldItem

/** Card of a Gen 3 Pokémon. */
export function monCard(m: MonResult, ticked: boolean, t: Dict): MonCard {
  const badge = badgeOf(m)
  const hot = new Set(m.fixable?.hms.map((h) => h.name) ?? m.hmMoves)
  const h = t.mobile.hh
  return {
    ...base(m, t),
    name: monLabel(m, t),
    status:
      badge === 'ok' || badge === 'pending'
        ? {
            label: ticked ? h.leaves : h.stays,
            color: ticked ? 'var(--color-ok)' : 'var(--color-ink-200)',
            icon: ticked ? 'check' : 'dot',
          }
        : {
            label: badge === 'fixable' ? h.toFix : t.badges[badge].label,
            color: BADGES[badge].color,
            icon: BADGES[badge].icon,
          },
    notes: [...m.fixesApplied, ...m.reasons.map((r) => r.message)],
    moves: m.info.moves.map((v) => ({ name: v.name, type: v.type, hot: hot.has(v.name) })),
    facts: [
      { label: h.nature, value: m.info.nature },
      { label: t.pokemon.item, value: itemText(m, t) },
      ...tail(m, t),
    ],
  }
}

/** It left in an earlier transfer: nothing is wrong with it. */
export const isGone = (m: VcMon) => m.reasons.some((r) => r.code === 'already_transferred')

/** Card of a Gen 1/2 Pokémon, with what Poké Transporter makes of it. */
export function vcCard(m: VcMon, t: Dict, goes = m.inBox1): MonCard {
  const i = m.info
  const ok = m.status === 'ok'
  const tr = m.transported
  const h = t.mobile.hh
  return {
    ...base(m, t),
    name: i.isEgg
      ? t.common.eggOf(i.speciesName)
      : i.isNicknamed
        ? `${i.nickname} (${i.speciesName})`
        : i.speciesName,
    status: ok
      ? {
          label: goes ? h.leaves : h.stays,
          color: goes ? 'var(--color-ok)' : 'var(--color-ink-200)',
          icon: goes ? 'check' : 'dot',
        }
      : isGone(m)
        ? { label: h.already, color: 'var(--color-ink-200)', icon: 'check' }
        : { label: t.badges.refused.label, color: 'var(--color-bad)', icon: 'x' },
    moves: i.moves.map((v) => ({ name: v.name, type: v.type, hot: false })),
    facts: [
      ...(tr
        ? [
            { label: t.vc.natureLabel, value: tr.nature },
            {
              label: t.vc.ability,
              value: tr.ability + (tr.hiddenAbility ? ` (${t.vc.hidden})` : ''),
            },
          ]
        : []),
      { label: t.pokemon.item, value: itemText(m, t) },
      ...tail(m, t),
    ],
  }
}

export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="hh-facts">
    {facts.map((f) => (
      <div key={f.label} data-long={f.value.length > 40 || /^\d$/.test(f.label) || undefined}>
        <dt>{f.label}</dt>
        <dd>{f.value}</dd>
      </div>
    ))}
  </dl>
)

export const Status = ({ s }: { s: MonCard['status'] }) => (
  <span className="hh-status" style={{ color: s.color }}>
    <Icon name={s.icon} size={15} strokeWidth={3} /> {s.label}
  </span>
)

export const typeStyle = (type: number) => ({ '--type': typeColor(type) }) as CSSProperties

export const Types = ({ types }: { types: MonCard['types'] }) => (
  <span className="hh-types">
    {types.map((x) => (
      <i key={x.id} style={typeStyle(x.id)}>
        {x.name}
      </i>
    ))}
  </span>
)

export const Moves = ({ moves }: { moves: MonCard['moves'] }) => (
  <ul className="hh-moves">
    {moves.map((v) => (
      <li key={v.name} data-hot={v.hot || undefined} style={typeStyle(v.type)}>
        <span className="truncate">{v.name}</span>
        {v.hot && <Icon name="wrench" size={14} strokeWidth={2.8} />}
      </li>
    ))}
  </ul>
)

export function MonView({
  mon,
  actions,
  act,
}: {
  mon: MonCard
  actions: Action[]
  act: (id: string) => void
}) {
  return (
    <article className="hh-inspect">
      <header className="hh-hero" style={mon.types[0] && typeStyle(mon.types[0].id)}>
        <div className="hh-stage" data-ground>
          <MonSprite species={mon.species} shiny={mon.shiny} name={mon.name} animated />
        </div>
        <div className="hh-hero-text">
          <h2 className="hh-plate truncate">{mon.name}</h2>
          <span className="hh-level">
            {mon.level} · {mon.number}
          </span>
          <Types types={mon.types} />
          <Status s={mon.status} />
        </div>
      </header>
      <div className="hh-details">
        <Moves moves={mon.moves} />
        {mon.notes.map((n) => (
          <p key={n} className="hh-note">
            {n}
          </p>
        ))}
        <Facts facts={mon.facts} />
      </div>
      {actions.length > 0 && (
        <div className="hh-inspect-actions">
          {actions.map((a) => (
            <ActionButton key={a.id} a={a} act={act} pad={false} />
          ))}
        </div>
      )}
    </article>
  )
}

/** Upright phone: the Pokémon in short, under the box. A press opens its full card. */
export function MonPeek({
  mon,
  actions,
  act,
  onOpen,
}: {
  mon: MonCard
  actions: Action[]
  act: (id: string) => void
  onOpen: () => void
}) {
  return (
    <section className="hh-peek">
      <button type="button" className="hh-peek-main" onClick={onOpen}>
        <span className="hh-stage">
          <MonSprite species={mon.species} shiny={mon.shiny} name={mon.name} animated />
        </span>
        <span className="min-w-0 flex-1">
          <span className="hh-peek-name">{mon.name}</span>
          <span className="hh-peek-sub">
            {mon.level} · {mon.facts[0]?.value}
          </span>
          <Status s={mon.status} />
        </span>
        <Icon name="chevron-right" size={20} strokeWidth={2.6} className="-rotate-90 text-ink-300" />
      </button>
      <Moves moves={mon.moves} />
      {actions.map((a) => (
        <ActionButton key={a.id} a={a} act={act} pad={false} />
      ))}
    </section>
  )
}

export const SaveView = ({
  save,
  actions,
  act,
}: {
  save: SaveInfo
  actions: Action[]
  act: (id: string) => void
}) => (
  <article className="hh-inspect hh-inspect-save">
    <header className="hh-hero">
      <div className="hh-stage">
        <GameEmblem game={save.game} size={132} />
      </div>
      <div className="hh-hero-text">
        <h2 className="hh-plate truncate">{save.name}</h2>
        <span className="hh-level">{save.trainer}</span>
      </div>
    </header>
    <Facts facts={save.facts} />
    <div className="hh-inspect-actions">
      {actions.map((a) => (
        <ActionButton key={a.id} a={a} act={act} pad={false} />
      ))}
    </div>
  </article>
)

/** What a scene shows, on the side of the page. */
export function SceneView({ scene, act }: { scene: Scene; act: (id: string) => void }) {
  if (scene.mon) return <MonView mon={scene.mon} actions={scene.actions ?? []} act={act} />
  if (scene.save) return <SaveView save={scene.save} actions={scene.actions ?? []} act={act} />
  return (
    <article className="hh-inspect hh-inspect-text">
      {scene.title && (
        <h2 className="hh-plate">
          <span className="truncate">{scene.title}</span>
        </h2>
      )}
      {scene.text && <p className="hh-text">{scene.text}</p>}
      {scene.facts && <Facts facts={scene.facts} />}
      <div className="hh-inspect-actions">
        {(scene.actions ?? []).map((a) => (
          <ActionButton key={a.id} a={a} act={act} pad={false} />
        ))}
      </div>
    </article>
  )
}

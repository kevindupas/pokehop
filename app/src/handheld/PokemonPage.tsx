import { useMemo, useState } from 'react'
import type { MonResult } from '../bindings/MonResult'
import { Icon } from '../components/Icon'
import { formatNumber, useT } from '../i18n'
import { easyFixes, pickMissing, selectable } from '../lib/pick'
import { BADGES, badgeOf, FILTERS, monLabel, pad3, type Filter } from '../lib/ui'
import type { AppState } from '../state'
import { Boxes, MiniBox, stripOf, type BoxPage, type Cell } from './Boxes'
import { Sheet } from '../components/Sheet'
import { Frame, useTint } from './Frame'
import { tintOf } from './tint'
import { monCard, MonPeek, MonView, SceneView } from './Inspector'
import type { FrameProps } from './RoutePage'
import { useScene, type Action, type Scene } from './scene'
import { BoxTitle } from './BoxTitle'
import { FixSheet } from './FixSheet'

/** The PC boxes of the Gen 3 saves: the Pokémon that leave are lit, the others stay in the shade. */
export function PokemonPage({
  app,
  frame,
  dual,
  onNext,
}: {
  app: AppState
  frame: FrameProps
  dual: boolean
  onNext: () => void
}) {
  const t = useT()
  const h = t.mobile.hh
  const { mons, selected, setSelection, capacity, fixes, pokemonFilter: filter } = app
  const saves = useMemo(() => app.inventory?.gen3Saves ?? [], [app.inventory])
  const save = saves[Math.min(app.currentSave, saves.length - 1)]
  const [index, setIndex] = useState(0)
  const [focus, setFocus] = useState<number | null>(0)
  const [query, setQuery] = useState('')
  const [shinyOnly, setShinyOnly] = useState(false)
  const [sheet, setSheet] = useState<'mon' | 'boxes' | 'options' | null>(null)
  const [fixing, setFixing] = useState<MonResult | null>(null)
  const tint = tintOf(save?.game)
  useTint(tint)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (m: MonResult) =>
      (filter === 'all' || badgeOf(m) === filter) &&
      (!shinyOnly || m.info.isShiny) &&
      (!q ||
        m.info.speciesName.toLowerCase().includes(q) ||
        m.info.nickname.toLowerCase().includes(q) ||
        pad3(m.info.species).includes(q))
  }, [filter, shinyOnly, query])

  /** Party (if any), then the boxes. */
  const slots = useMemo(() => {
    if (!save) return []
    const own = mons.filter((m) => m.source.saveId === save.id)
    const at = (box: number | null, n: number) => {
      const row: (MonResult | null)[] = Array.from({ length: n }, () => null)
      for (const m of own) if (m.source.box === box && m.source.slot <= n) row[m.source.slot - 1] = m
      return row
    }
    const list = Array.from({ length: save.boxCount }, (_, b) => ({
      id: `${save.id}-${b + 1}`,
      name: save.boxNames[b] ?? t.common.box(b + 1),
      mons: at(b + 1, save.boxSlotCount || 30),
    }))
    const party = at(null, 6)
    return party.some(Boolean)
      ? [{ id: `${save.id}-party`, name: t.common.party, mons: party }, ...list]
      : list
  }, [mons, save, t])

  const pages: BoxPage[] = useMemo(
    () =>
      slots.map((b) => ({
        id: b.id,
        name: b.name,
        cells: b.mons.map(
          (m): Cell | null =>
            m && {
              id: m.id,
              species: m.info.species,
              shiny: m.info.isShiny,
              egg: m.info.isEgg,
              name: monLabel(m, t),
              level: m.info.level,
              state: selectable(m)
                ? selected.has(m.id)
                  ? 'in'
                  : 'out'
                : badgeOf(m) === 'fixable'
                  ? 'fix'
                  : 'no',
              faded: !matches(m),
            },
        ),
      })),
    [slots, selected, matches, t],
  )
  const box = slots[Math.min(index, slots.length - 1)]
  const mon = focus === null ? null : (box?.mons[focus] ?? null)

  const full = capacity !== null && selected.size >= capacity
  const set = (list: MonResult[], on: boolean) =>
    setSelection((s) => {
      for (const m of list)
        if (selectable(m)) {
          if (on) s.add(m.id)
          else s.delete(m.id)
        }
      return s
    })
  const press = (slot: number) => {
    const m = box?.mons[slot]
    if (!m) return
    if (badgeOf(m) === 'fixable') return void (app.inventory?.bwSave && !app.busy && setFixing(m))
    if (!selectable(m)) return
    if (full && !selected.has(m.id)) return app.notify(t.pokemon.noRoom, false)
    set([m], !selected.has(m.id))
  }

  const ticked = !!mon && selected.has(mon.id)
  const monActions: Action[] = !mon
    ? []
    : badgeOf(mon) === 'fixable' || fixes[mon.id]
      ? [
          {
            id: 'fix',
            label: fixes[mon.id] ? t.fix.edit : t.fix.title,
            icon: 'wrench',
            tone: 'warn',
            disabled: !!app.busy,
          },
          ...(selectable(mon) ? [{ id: 'tick', label: ticked ? h.keep : h.take, key: 'A' as const }] : []),
        ]
      : selectable(mon)
        ? [{ id: 'tick', label: ticked ? h.keep : h.take, key: 'A', tone: ticked ? 'plain' : 'main' }]
        : []
  const act = (id: string) => {
    if (id === 'tick' && focus !== null) press(focus)
    else if (id === 'fix' && mon) setFixing(mon)
    else if (id === 'next') onNext()
    else if (id === 'options') setSheet('options')
  }
  const next: Action = { id: 'next', label: h.next, key: '+', tone: 'main', disabled: selected.size === 0 }
  const filtered = filter !== 'all' || shinyOnly || query !== ''
  const options: Action = {
    id: 'options',
    label: h.options,
    key: 'X',
    icon: filtered ? 'warning' : 'all',
    small: true,
  }
  // The panel beside the box; on two screens, what the upper one shows.
  const scene: Scene = mon
    ? { tint, mon: monCard(mon, ticked, t), actions: monActions }
    : { tint, title: box?.name ?? '', text: h.pickOne }
  useScene({
    ...scene,
    head: save?.gameName,
    count: {
      value: formatNumber(selected.size),
      label: capacity !== null ? `/ ${formatNumber(capacity)}` : '',
    },
    strip: stripOf(pages, 6, index),
  })

  if (!save || !box)
    return (
      <Frame title={t.pokemon.addSaves} {...frame}>
        {null}
      </Frame>
    )

  const go = (i: number) => setIndex(Math.max(0, Math.min(slots.length - 1, i)))
  const inBox = box.mons.filter((m): m is MonResult => !!m)

  return (
    <Frame
      title={save.gameName}
      step={[2, 3]}
      actions={[options, next]}
      lead={monActions}
      middle={
        <BoxTitle
          name={box.name}
          count={`${inBox.filter((m) => selected.has(m.id)).length}/${inBox.length}`}
          index={index}
          total={slots.length}
          onStep={(d) => go(index + d)}
          onList={() => setSheet('boxes')}
        />
      }
      act={act}
      hints={[
        { key: 'A', label: h.tick },
        { key: 'L/R', label: h.box },
      ]}
      status={
        <span className="hh-count">
          <b>{formatNumber(selected.size)}</b>
          {capacity !== null && <span>/ {formatNumber(capacity)}</span>}
        </span>
      }
      {...frame}
    >
      <div className="hh-pc" data-layout={dual ? 'dual' : 'single'}>
        <section className="hh-pc-box">
          <Boxes
            key={save.id}
            pages={pages}
            index={index}
            onIndex={go}
            focus={focus}
            onFocus={setFocus}
            onPress={press}
            onPaint={(slot, on) => {
              const m = box.mons[slot]
              if (m && selected.has(m.id) !== on) set([m], on)
            }}
          />
        </section>
        {!dual && (
          <>
            <section className="hh-side">
              <SceneView scene={scene} act={act} />
            </section>
            <div className="hh-under">
              {mon ? (
                <MonPeek
                  mon={monCard(mon, ticked, t)}
                  actions={monActions.slice(0, 1)}
                  act={act}
                  onOpen={() => setSheet('mon')}
                />
              ) : (
                <p className="hh-peek hh-peek-empty">{h.pickOne}</p>
              )}
            </div>
          </>
        )}
      </div>

      {sheet === 'mon' && mon && (
        <Sheet label={monLabel(mon, t)} onClose={() => setSheet(null)}>
          <MonView mon={monCard(mon, ticked, t)} actions={monActions} act={act} />
        </Sheet>
      )}
      {sheet === 'boxes' && (
        <Sheet label={h.boxes} onClose={() => setSheet(null)}>
          {saves.length > 1 && (
            <div className="hh-chips">
              {saves.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className="hh-chip"
                  aria-pressed={s === save}
                  onClick={() => {
                    app.setCurrentSave(i)
                    setIndex(0)
                  }}
                >
                  {s.gameName} · {s.trainerName}
                </button>
              ))}
            </div>
          )}
          <div className="hh-minis">
            {pages.map((p, i) => (
              <MiniBox
                key={p.id}
                page={p}
                active={i === index}
                onClick={() => {
                  go(i)
                  setSheet(null)
                }}
              />
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'options' && (
        <Options
          app={app}
          shinyOnly={shinyOnly}
          setShinyOnly={setShinyOnly}
          query={query}
          setQuery={setQuery}
          inBox={inBox}
          set={set}
          onClose={() => setSheet(null)}
        />
      )}
      {fixing && (
        <FixSheet
          mon={fixing}
          current={fixes[fixing.id] ?? null}
          busy={!!app.busy}
          onCancel={() => setFixing(null)}
          onApply={(fix) => {
            setFixing(null)
            void app.setFixes({ [fixing.id]: fix })
          }}
        />
      )}
    </Frame>
  )
}

function Options({
  app,
  shinyOnly,
  setShinyOnly,
  query,
  setQuery,
  inBox,
  set,
  onClose,
}: {
  app: AppState
  shinyOnly: boolean
  setShinyOnly: (on: boolean) => void
  query: string
  setQuery: (q: string) => void
  inBox: MonResult[]
  set: (list: MonResult[], on: boolean) => void
  onClose: () => void
}) {
  const t = useT()
  const h = t.mobile.hh
  const { mons, capacity, pokemonFilter: filter } = app
  const counts = new Map<Filter, number>([['all', mons.length]])
  for (const m of mons) counts.set(badgeOf(m), (counts.get(badgeOf(m)) ?? 0) + 1)
  const easy = easyFixes(mons, app.fixes)
  const owned = app.analysis?.bwSpecies ?? null
  const boxOn = inBox.filter(selectable)
  const all = boxOn.length > 0 && boxOn.every((m) => app.selected.has(m.id))

  const run = (work: () => void) => () => {
    work()
    onClose()
  }
  const everything = (on: boolean) => {
    set(mons, on)
    const n = mons.filter(selectable).length
    app.notify(on ? t.pokemon.ticked(Math.min(n, capacity ?? n), n) : t.pokemon.allUnticked)
  }
  const missing = () => {
    if (!owned) return
    const { ids, fixable } = pickMissing(mons, owned)
    const kept = ids.slice(0, capacity ?? ids.length)
    app.setSelection(() => new Set(kept))
    const extra = fixable > 0 ? ` ${t.pokemon.missingFixable(fixable)}` : ''
    app.notify(t.pokemon.missingTicked(kept.length, ids.length) + extra)
  }

  return (
    <Sheet label={h.options} onClose={onClose}>
      <div className="hh-menu">
        {easy.length > 0 && app.inventory?.bwSave && (
          <button
            type="button"
            data-tone="warn"
            disabled={!!app.busy}
            onClick={run(() => void app.setFixes(Object.fromEntries(easy.map(([m, f]) => [m.id, f]))))}
          >
            <Icon name="wrench" size={20} />
            <span>
              {t.fix.bulk(easy.length)}
              <small>{h.fixHint}</small>
            </span>
          </button>
        )}
        <button type="button" disabled={!owned || !!app.busy} onClick={run(missing)}>
          <Icon name="pokeball" size={20} />
          <span>
            {t.pokemon.missingOnly}
            <small>{t.pokemon.missingTip}</small>
          </span>
        </button>
        <button type="button" disabled={boxOn.length === 0} onClick={run(() => set(inBox, !all))}>
          <Icon name="box" size={20} />
          <span>{all ? h.keepBox : h.takeBox}</span>
        </button>
        <button type="button" onClick={run(() => everything(true))}>
          <Icon name="check" size={20} />
          <span>{h.takeAll}</span>
        </button>
        <button type="button" onClick={run(() => everything(false))}>
          <Icon name="x" size={20} />
          <span>{h.keepAll}</span>
        </button>
      </div>
      <h3 className="hh-label">{h.show}</h3>
      <div className="hh-chips">
        {FILTERS.filter((f) => f === 'all' || (counts.get(f) ?? 0) > 0).map((f) => (
          <button
            key={f}
            type="button"
            className="hh-chip"
            aria-pressed={filter === f}
            onClick={() => app.setPokemonFilter(f)}
          >
            {f !== 'all' && (
              <span style={{ color: BADGES[f].color }}>
                <Icon name={BADGES[f].icon} size={14} strokeWidth={3} />
              </span>
            )}
            {f === 'all' ? t.pokemon.all : t.badges[f].short} {formatNumber(counts.get(f) ?? 0)}
          </button>
        ))}
        <button
          type="button"
          className="hh-chip"
          aria-pressed={shinyOnly}
          onClick={() => setShinyOnly(!shinyOnly)}
        >
          <Icon name="sparkle" size={14} className="text-yellow-300" /> {t.pokemon.shinies}
        </button>
      </div>
      <input
        className="field hh-search"
        placeholder={t.pokemon.search}
        aria-label={t.pokemon.search}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </Sheet>
  )
}

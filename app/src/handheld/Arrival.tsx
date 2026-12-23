import { useEffect, useMemo, useState } from 'react'
import { api, errorMessage } from '../api'
import type { MonResult } from '../bindings/MonResult'
import { GameEmblem } from '../components/GameEmblem'
import { Icon } from '../components/Icon'
import { Spinner, Toggle } from '../components/ui'
import { formatNumber, getT, useT } from '../i18n'
import { monLabel } from '../lib/ui'
import { ConfirmWrite, DoneScreen } from '../screens/TransferScreen'
import type { AppState } from '../state'
import { Boxes, MiniBox, stripOf, type BoxPage, type Cell } from './Boxes'
import { BoxTitle } from './BoxTitle'
import { Sheet } from '../components/Sheet'
import { Frame, useTint } from './Frame'
import { tintOf } from './tint'
import { monCard, SceneView } from './Inspector'
import type { FrameProps } from './RoutePage'
import { useScene, type Action, type Fact, type Scene } from './scene'

/** The Black/White boxes as they will be, then the writing itself and its result. */
export function Arrival({
  app,
  frame,
  dual,
  onHome,
}: {
  app: AppState
  frame: FrameProps
  dual: boolean
  onHome: () => void
}) {
  return app.result?.apply ? (
    <Done app={app} onHome={onHome} />
  ) : (
    <Preview app={app} frame={frame} dual={dual} />
  )
}

function Preview({ app, frame, dual }: { app: AppState; frame: FrameProps; dual: boolean }) {
  const t = useT()
  const h = t.mobile.hh
  const bw = app.inventory?.bwSave ?? null
  const boxes = useMemo(() => app.inventory?.bwBoxes ?? [], [app.inventory])
  const sim = app.simulation
  const s = sim?.summary ?? null
  const tp = sim?.transporterPlan ?? null
  const wanted = app.selected.size
  const slots = bw?.boxSlotCount || 30
  const tint = tintOf(bw?.game ?? 'B')
  useTint(tint)
  const [chosen, setChosen] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const [sheet, setSheet] = useState<'boxes' | 'options' | null>(null)
  const [output, setOutput] = useState<string | null>(null)
  const [failed, setFailed] = useState<unknown>(null)

  // The preview is always up to date: it runs again as soon as it is missing. Nothing is written.
  const { simulate, busy, error } = app
  useEffect(() => {
    if (bw && !sim && !busy && error == null && wanted > 0) void simulate()
  }, [bw, sim, busy, error, wanted, simulate])

  const pages: BoxPage[] = useMemo(() => {
    const incoming = new Map<string, MonResult>()
    for (const m of sim?.mons ?? [])
      if (m.status === 'ok' && m.target) incoming.set(`${m.target.box}:${m.target.slot}`, m)
    const names = new Map((tp?.passes ?? []).map((p) => [p.box, tp?.keepBoxNames ? null : p.boxName]))
    const moved = tp?.box1MovedTo ?? null
    return boxes.map((b) => {
      const here = moved ? (b.box === 1 ? [] : b.box === moved ? boxes[0].occupied : b.occupied) : b.occupied
      const old = new Map(here.map((o) => [o.slot, o]))
      return {
        id: String(b.box),
        name: names.get(b.box) ?? (b.box === moved && !tp?.keepBoxNames ? boxes[0].name : b.name),
        cells: Array.from({ length: slots }, (_, i): Cell | null => {
          const n = incoming.get(`${b.box}:${i + 1}`)
          if (n)
            return {
              id: n.id,
              species: n.info.species,
              shiny: n.info.isShiny,
              egg: n.info.isEgg,
              name: monLabel(n, t),
              level: n.info.level,
              state: 'in',
            }
          const o = old.get(i + 1)
          return o
            ? {
                id: `old-${b.box}-${i}`,
                species: o.species,
                shiny: o.isShiny,
                egg: o.isEgg,
                name: o.isEgg ? t.common.eggOf(o.speciesName) : o.speciesName,
                level: o.level,
                state: 'old',
              }
            : null
        }),
      }
    })
  }, [boxes, sim, tp, slots, t])

  // First shown: the first box that receives Pokémon.
  const index = Math.min(chosen ?? Math.max(0, (tp?.passes[0]?.box ?? 1) - 1), Math.max(0, pages.length - 1))
  const go = (i: number) => setChosen(Math.max(0, Math.min(pages.length - 1, i)))
  const page = pages[index]

  const missing = s?.missing ?? 0
  const facts: Fact[] = !s
    ? []
    : [
        { label: t.results.toTransfer, value: formatNumber(s.transferred) },
        { label: t.results.boxesFilled, value: String(tp?.passCount ?? 0) },
        {
          label: t.results.shinies,
          value: formatNumber((sim?.mons ?? []).filter((m) => m.status === 'ok' && m.info.isShiny).length),
        },
        ...(s.itemsRemoved ? [{ label: t.results.itemsRemoved, value: formatNumber(s.itemsRemoved) }] : []),
      ]
  const write: Action = {
    id: 'write',
    label: s ? h.transfer(s.transferred) : t.bw.transfer,
    key: '+',
    tone: 'main',
    disabled: !s || missing > 0 || s.transferred === 0 || !!busy,
  }
  const options: Action = { id: 'options', label: h.options, key: 'X', icon: 'gear' }
  const act = (id: string) => {
    if (id === 'options') setSheet('options')
    if (id === 'write' && app.saves.bw) {
      setFailed(null)
      api.defaultOutputPath(app.saves.bw).then(setOutput, (e: unknown) => setFailed(e))
    }
  }
  const national = sim?.nationalDexUnlocked ?? bw?.nationalDex ?? null
  const text =
    wanted === 0
      ? t.bw.noneTicked
      : !s
        ? t.bw.computing
        : missing > 0
          ? plain(t.bw.notEnough(missing))
          : tp?.box1MovedTo
            ? t.bw.box1Moves(tp.box1Occupied, tp.box1MovedTo)
            : t.bw.nothingMoves(bw?.gameName ?? '')
  const scene: Scene = {
    tint,
    title: h.arrivalTitle(bw?.gameName ?? t.common.blackWhite),
    text,
    facts:
      national === false ? [...facts, { label: t.transfer.nationalDex, value: h.nationalMissing }] : facts,
  }
  // The one under the finger or the cursor, if it is among those who arrive.
  const cell = focus === null ? null : page?.cells[focus]
  const one = cell && sim?.mons.find((m) => m.id === cell.id)
  useScene({
    ...(one ? { tint, mon: monCard(one, true, t) } : scene),
    head: `${h.arrival} · ${bw?.gameName ?? ''}`,
    count: s ? { value: formatNumber(s.transferred), label: h.ready } : undefined,
    strip: stripOf(pages, 6, index),
  })

  if (!bw || !page)
    return (
      <Frame title={t.bw.addSave} {...frame}>
        {null}
      </Frame>
    )
  const arriving = page.cells.filter((c) => c?.state === 'in').length

  return (
    <Frame
      title={h.arrival}
      step={[3, 3]}
      actions={[options, write]}
      middle={
        <BoxTitle
          name={page.name}
          count={arriving > 0 ? `+${arriving}` : `${page.cells.filter(Boolean).length}/${slots}`}
          index={index}
          total={pages.length}
          onStep={(d) => go(index + d)}
          onList={() => setSheet('boxes')}
        />
      }
      act={act}
      hints={[{ key: 'L/R', label: h.box }]}
      {...frame}
    >
      <div className="hh-pc" data-layout={dual ? 'dual' : 'single'}>
        <section className="hh-pc-box">
          <Boxes
            pages={pages}
            index={index}
            onIndex={go}
            focus={focus}
            onFocus={setFocus}
            onPress={() => {}}
          />
        </section>
        {!dual && (
          <>
            <section className="hh-side">
              <SceneView scene={scene} act={act} />
            </section>
            <div className="hh-under">
              <section className="hh-peek hh-summary">
                <div className="hh-trip">
                  <span className="flex -space-x-5">
                    {(app.inventory?.gen3Saves ?? []).slice(0, 3).map((g) => (
                      <GameEmblem key={g.id} game={g.game} size={58} />
                    ))}
                  </span>
                  <span className="hh-trip-count">
                    {s ? formatNumber(s.transferred) : <Spinner />}
                    <Icon name="arrow-right" size={22} strokeWidth={3} />
                  </span>
                  <GameEmblem game={bw.game} size={58} />
                </div>
                <p className="hh-text">{text}</p>
                {national === false && <p className="hh-note">{t.transfer.nationalDexMissing}</p>}
              </section>
            </div>
          </>
        )}
      </div>
      {failed != null && <p className="hh-note">{errorMessage(failed, t)}</p>}

      {sheet === 'boxes' && (
        <Sheet label={h.boxes} onClose={() => setSheet(null)}>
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
        <Sheet label={h.options} onClose={() => setSheet(null)}>
          <Setting
            title={(boxes[0]?.occupied.length ?? 0) > 0 ? t.bw.freeBox1 : t.bw.startInBox1}
            hint={
              (boxes[0]?.occupied.length ?? 0) > 0
                ? t.bw.freeBox1Hint(boxes[0].occupied.length)
                : t.bw.startInBox1Hint
            }
            on={app.startBox === 1}
            disabled={!!busy}
            onChange={(on) => {
              app.setStartBox(on ? 1 : 2)
              setChosen(null)
            }}
          />
          <Setting
            title={t.bw.keepNames}
            hint={app.keepBoxNames ? t.bw.keepNamesOn : t.bw.keepNamesOff}
            on={app.keepBoxNames}
            disabled={!!busy}
            onChange={app.setKeepBoxNames}
          />
        </Sheet>
      )}
      {output && sim && s && (
        <ConfirmWrite
          output={output}
          sim={sim}
          gen3={app.inventory?.gen3Saves ?? []}
          bw={bw}
          busy={!!busy}
          onCancel={() => setOutput(null)}
          onConfirm={async () => {
            if (await app.write(output)) setOutput(null)
          }}
        />
      )}
    </Frame>
  )
}

const plain = (rich: string) => rich.replace(/<\/?[bc]>/g, '')

export function Setting({
  title,
  hint,
  on,
  disabled,
  onChange,
}: {
  title: string
  hint?: string
  on: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <label className="hh-setting">
      <span>
        <b>{title}</b>
        {hint && <small>{hint}</small>}
      </span>
      <Toggle checked={on} disabled={disabled} onChange={onChange} label={title} />
    </label>
  )
}

function Done({ app, onHome }: { app: AppState; onHome: () => void }) {
  const t = useT()
  const h = t.mobile.hh
  const doc = app.result!
  const a = doc.apply!
  const tint = tintOf(doc.bwSave?.game ?? 'B')
  useTint(tint)
  const actions: Action[] = [
    ...(a.verified
      ? [{ id: 'copy', label: t.mobile.saveCopy, key: 'X' as const, icon: 'download' as const }]
      : []),
    { id: 'home', label: h.finish, key: '+', tone: 'main' },
  ]
  const act = (id: string) => {
    if (id === 'home') onHome()
    if (id === 'copy')
      api.exportSave(a.outputPath).then(
        (ok) => ok && app.notify(getT().mobile.copySaved),
        (e: unknown) => app.notify(errorMessage(e, getT()), false),
      )
  }
  useScene({
    tint,
    icon: a.verified ? 'check' : 'warning',
    title: a.verified ? t.done.written(a.written) : t.done.failed,
    text: a.verified ? h.doneText : t.done.dontUse,
    crowd: a.verified
      ? doc.mons
          .filter((m) => m.status === 'ok')
          .slice(0, 60)
          .map((m) => ({ species: m.info.species, shiny: m.info.isShiny, name: m.info.speciesName }))
      : undefined,
  })
  return (
    <Frame title={h.doneTitle} onBack={onHome} actions={actions} act={act}>
      <div className="hh-plain hh-done @container">
        <DoneScreen
          doc={doc}
          gen3={app.inventory?.gen3Saves ?? []}
          notify={app.notify}
          origin={
            app.plugin3ds && app.bwConsole && app.bwConsole.path === app.saves.bw
              ? app.bwConsole.origin
              : null
          }
        />
      </div>
    </Frame>
  )
}

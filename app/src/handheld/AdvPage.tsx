import { useMemo, useState } from 'react'
import { api, errorMessage } from '../api'
import type { ConsoleOrigin } from '../bindings/ConsoleOrigin'
import type { ConsoleUpload } from '../bindings/ConsoleUpload'
import type { SmReportDocument } from '../bindings/SmReportDocument'
import type { VcMon } from '../bindings/VcMon'
import { Gen7SendModal } from '../components/ConsoleModal'
import { Spinner } from '../components/ui'
import { getT, useT } from '../i18n'
import type { AdvState } from '../lib/adv'
import { playSound, unlockSound } from '../lib/sound'
import type { AppState } from '../state'
import { Boxes, MiniBox, stripOf, type BoxPage, type Cell } from './Boxes'
import { BoxTitle } from './BoxTitle'
import { Sheet } from '../components/Sheet'
import { Frame, useTint } from './Frame'
import { isGone, SceneView, vcCard } from './Inspector'
import type { FrameProps } from './RoutePage'
import { useScene, type Action, type Scene } from './scene'
import { tintOf } from './tint'
import { Transfer } from './Transfer'

type Props = { adv: AdvState; app: AppState; frame: FrameProps; dual: boolean; onHome: () => void }

/** From one save straight into another: what leaves, then the new save. */
export function AdvPage(p: Props) {
  const t = useT()
  if (p.adv.doc) return <Checked key={`${p.adv.from}|${p.adv.to}`} {...p} doc={p.adv.doc} />
  return (
    <Frame title={t.mobile.hh.seePokemon} {...p.frame}>
      <div className="hh-empty">
        {p.adv.error != null ? (
          <p className="hh-note">{errorMessage(p.adv.error, t)}</p>
        ) : (
          <p className="flex items-center gap-3">
            <Spinner /> {t.adv.checking}
          </p>
        )}
      </div>
    </Frame>
  )
}

function Checked({ adv, app, frame, dual, onHome, doc }: Props & { doc: SmReportDocument }) {
  const t = useT()
  const h = t.mobile.hh
  const s = doc.save
  const tint = tintOf(s.game)
  useTint(tint)
  const [index, setIndex] = useState(0)
  const [focus, setFocus] = useState<number | null>(null)
  const [boxes, setBoxes] = useState(false)
  const [show, setShow] = useState<{ ready: boolean } | null>(null)
  const [sendOpen, setSendOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<unknown>(null)
  const [sent, setSent] = useState<ConsoleUpload | null>(null)
  const written = doc.mode === 'sm-apply' && doc.apply?.verified ? doc.apply : null
  const going = doc.mons.filter((m) => m.target).length
  const gone = doc.mons.filter(isGone).length
  const refused = doc.summary.refused - gone
  const cols = s.boxSlotCount === 20 ? 5 : 6

  const slots = useMemo(() => {
    const at = (box: number | null, n: number) => {
      const row: (VcMon | null)[] = Array.from({ length: n }, () => null)
      for (const m of doc.mons)
        if ((m.source.box ?? null) === box && m.source.slot <= n) row[m.source.slot - 1] = m
      return row
    }
    const list = Array.from({ length: s.boxCount }, (_, b) => ({
      name: s.boxNames[b] || t.common.box(b + 1),
      mons: at(b + 1, s.boxSlotCount || 30),
    }))
    const party = at(null, 6)
    return party.some(Boolean) ? [{ name: t.common.party, mons: party }, ...list] : list
  }, [doc, s, t])
  const pages: BoxPage[] = useMemo(
    () =>
      slots.map((b, i) => ({
        id: String(i),
        name: b.name,
        cells: b.mons.map(
          (m): Cell | null =>
            m && {
              id: m.id,
              species: m.info.species,
              shiny: m.info.isShiny,
              egg: m.info.isEgg,
              name: m.info.speciesName,
              level: m.info.level,
              state: m.target ? 'in' : m.status === 'ok' ? 'out' : isGone(m) ? 'old' : 'no',
            },
        ),
      })),
    [slots],
  )
  const go = (i: number) => setIndex(Math.max(0, Math.min(slots.length - 1, i)))
  const mon = focus === null ? null : (slots[index]?.mons[focus] ?? null)
  const page = pages[index]

  const actions: Action[] = written
    ? [
        { id: 'copy', label: t.mobile.saveCopy, key: 'X', icon: 'download' },
        ...(app.plugin3ds && doc.target.kind === 'gen7' && !sent
          ? [{ id: 'send', label: t.adv.send, key: 'Y' as const, icon: 'gamepad' as const }]
          : []),
        { id: 'home', label: h.finish, key: '+', tone: 'main' },
      ]
    : [
        {
          id: 'write',
          label: h.transfer(going),
          key: '+',
          tone: 'main',
          disabled: going === 0 || doc.summary.missing > 0 || !!adv.busy,
        },
      ]
  const write = async () => {
    unlockSound()
    setShow({ ready: false })
    const d = await adv.write()
    if (d?.apply?.verified) setShow({ ready: true })
    else {
      setShow(null)
      playSound('error')
    }
  }
  const act = (id: string) => {
    if (id === 'write') void write()
    if (id === 'send') setSendOpen(true)
    if (id === 'home') onHome()
    if (id === 'copy' && written)
      api.exportSave(written.outputPath).then(
        (ok) => ok && app.notify(getT().mobile.copySaved),
        (e: unknown) => app.notify(errorMessage(e, getT()), false),
      )
  }
  const send = async (choice: ConsoleOrigin) => {
    if (!written) return
    setSending(true)
    setSendError(null)
    try {
      const up = await api.consoleUploadGen7(choice, written.outputPath, doc.target.game)
      setSent(up)
      setSendOpen(false)
      playSound('success')
      app.notify(getT().vc.sentToast(up.backup))
    } catch (e) {
      setSendError(e)
      playSound('error')
    } finally {
      setSending(false)
    }
  }

  const guide: Scene = {
    tint,
    title: written ? t.done.written(written.written) : h.arrivalTitle(doc.target.gameName),
    text: written
      ? h.doneText
      : doc.summary.missing > 0
        ? t.adv.noRoom(doc.summary.missing)
        : going === 0
          ? refused > 0 || gone === 0
            ? t.adv.noneGo
            : h.allGone
          : h.pickOneView,
    facts: written
      ? t.adv.next(doc.target.kind).map((r, i) => ({ label: String(i + 1), value: r }))
      : [
          { label: t.results.toTransfer, value: String(going) },
          ...(gone > 0 ? [{ label: h.already, value: String(gone) }] : []),
          ...(refused > 0 ? [{ label: t.badges.refused.label, value: String(refused) }] : []),
        ],
  }
  const scene: Scene = mon ? { tint, mon: vcCard(mon, t, !!mon.target) } : guide
  useScene({
    ...scene,
    icon: written && !mon ? 'check' : undefined,
    head: `${s.gameName} → ${doc.target.gameName}`,
    count: written ? undefined : { value: String(going), label: h.ready },
    strip: stripOf(pages, cols, index),
  })

  return (
    <Frame
      title={s.gameName}
      step={[2, 2]}
      middle={
        // Once it is written, the bar is for what to do with the new save.
        !written && (
          <BoxTitle
            name={page.name}
            count={String(page.cells.filter(Boolean).length)}
            index={index}
            total={pages.length}
            onStep={(d) => go(index + d)}
            onList={() => setBoxes(true)}
          />
        )
      }
      actions={actions}
      act={act}
      hints={written ? [] : [{ key: 'L/R', label: h.box }]}
      {...frame}
    >
      {adv.error != null && <p className="hh-note">{errorMessage(adv.error, t)}</p>}
      <div className="hh-pc" data-layout={dual ? 'dual' : 'single'} data-cols={cols}>
        <section className="hh-pc-box">
          <Boxes
            pages={pages}
            cols={cols}
            index={index}
            onIndex={go}
            focus={focus}
            onFocus={setFocus}
            onPress={() => setFocus(null)}
          />
        </section>
        {!dual && (
          <section className="hh-side">
            <SceneView scene={scene} act={act} />
          </section>
        )}
      </div>

      {boxes && (
        <Sheet label={h.boxes} onClose={() => setBoxes(false)}>
          <div className="hh-minis">
            {pages.map((p, i) => (
              <MiniBox
                key={p.id}
                page={p}
                cols={cols}
                active={i === index}
                onClick={() => {
                  go(i)
                  setBoxes(false)
                }}
              />
            ))}
          </div>
        </Sheet>
      )}
      {sendOpen && (
        <Gen7SendModal
          game={doc.target.game}
          busy={sending}
          error={sendError}
          onClose={() => {
            setSendOpen(false)
            setSendError(null)
          }}
          onSend={(choice) => void send(choice)}
        />
      )}
      {show && (
        <Transfer
          mons={doc.mons.filter((m) => m.target)}
          games={[s.game]}
          bwGame={doc.target.game}
          bwName={doc.target.gameName}
          texts={{
            running: t.adv.showRunning,
            writing: t.adv.showWriting,
            arrived: t.adv.showArrived(written?.written ?? going),
            verified: t.adv.showVerified,
          }}
          ready={show.ready}
          onArrived={() => playSound('success')}
          onClose={() => {
            setShow(null)
            setFocus(null)
          }}
        />
      )}
    </Frame>
  )
}

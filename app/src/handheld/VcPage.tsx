import { useMemo, useState } from 'react'
import { api, errorMessage } from '../api'
import type { ConsoleOrigin } from '../bindings/ConsoleOrigin'
import type { VcMon } from '../bindings/VcMon'
import type { VcReportDocument } from '../bindings/VcReportDocument'
import { VcSendModal } from '../components/ConsoleModal'
import { Spinner } from '../components/ui'
import { getT, useT } from '../i18n'
import { playSound, unlockSound } from '../lib/sound'
import type { VcState } from '../lib/vc'
import type { AppState } from '../state'
import { Boxes, MiniBox, stripOf, type BoxPage, type Cell } from './Boxes'
import { BoxTitle } from './BoxTitle'
import { Sheet } from '../components/Sheet'
import { Frame, useTint } from './Frame'
import { tintOf } from './tint'
import { Transfer } from './Transfer'
import { MonPeek, MonView, SceneView, vcCard } from './Inspector'
import type { FrameProps } from './RoutePage'
import { useScene, type Action, type Scene } from './scene'

/** A Gen 1/2 save, checked for Poké Transporter on the 3DS Virtual Console: box 1 is the one that leaves. */
export function VcPage(p: { vc: VcState; app: AppState; frame: FrameProps; dual: boolean }) {
  const t = useT()
  const { vc, frame } = p
  if (vc.doc && !vc.busy) return <Checked key={vc.path} {...p} doc={vc.doc} />
  return (
    <Frame title={t.mobile.hh.vcTitle} {...frame}>
      <div className="hh-empty">
        {vc.error != null ? (
          <p className="hh-note">{errorMessage(vc.error, t)}</p>
        ) : (
          <p className="flex items-center gap-3">
            <Spinner /> {t.vc.checking}
          </p>
        )}
      </div>
    </Frame>
  )
}

function Checked({
  vc,
  app,
  frame,
  dual,
  doc,
}: {
  vc: VcState
  app: AppState
  frame: FrameProps
  dual: boolean
  doc: VcReportDocument
}) {
  const t = useT()
  const h = t.mobile.hh
  const s = doc.save
  const tint = tintOf(s.game)
  useTint(tint)
  const [index, setIndex] = useState(0)
  const [focus, setFocus] = useState<number | null>(null)
  const [sheet, setSheet] = useState<'mon' | 'boxes' | null>(null)
  const [picking, setPicking] = useState(false)
  const [sendError, setSendError] = useState<unknown>(null)
  const [show, setShow] = useState<{ ready: boolean } | null>(null)
  const sent = vc.sent && vc.sent.path === vc.path ? vc.sent.up : null

  // Box 1 first (it is the one Poké Transporter sends), the party last.
  const slots = useMemo(() => {
    const at = (box: number | null, n: number) => {
      const row: (VcMon | null)[] = Array.from({ length: n }, () => null)
      for (const m of doc.mons)
        if ((m.source.box ?? null) === box && m.source.slot <= n) row[m.source.slot - 1] = m
      return row
    }
    return [
      ...Array.from({ length: s.boxCount }, (_, b) => ({
        name: s.boxNames[b] || t.common.box(b + 1),
        mons: at(b + 1, s.boxSlotCount || 20),
      })),
      { name: t.common.party, mons: at(null, 6) },
    ]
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
              state: m.status !== 'ok' ? 'no' : m.inBox1 ? 'in' : 'out',
            },
        ),
      })),
    [slots],
  )
  const go = (i: number) => setIndex(Math.max(0, Math.min(slots.length - 1, i)))
  const mon = focus === null ? null : (slots[index]?.mons[focus] ?? null)

  const actions: Action[] =
    app.plugin3ds && !vc.origin
      ? [{ id: 'send', label: t.vc.send, key: '+', tone: 'main', disabled: doc.summary.box1Total === 0 }]
      : []
  const act = (id: string) => id === 'send' && setPicking(true)
  const guide: Scene = {
    tint,
    title: sent ? h.sentTitle : t.vc.ready(doc.summary.box1Ok),
    text: sent ? plain(t.vc.sent(sent.backup)) : index === 0 ? t.vc.box1 : t.vc.othersHint,
    facts: [
      ...(doc.summary.box1Refused > 0
        ? [{ label: t.badges.refused.label, value: String(doc.summary.box1Refused) }]
        : []),
      ...t.vc.route.map((r, i) => ({ label: String(i + 1), value: r })),
    ],
  }
  const scene: Scene = mon ? { tint, mon: vcCard(mon, t) } : guide
  useScene({
    ...scene,
    head: `${s.gameName} · ${h.vcTitle}`,
    count: { value: String(doc.summary.box1Ok), label: h.ready },
    strip: stripOf(pages, 5, index),
  })

  const send = async (choice: ConsoleOrigin) => {
    if (!vc.path) return
    unlockSound()
    setSendError(null)
    setShow({ ready: false })
    try {
      const up = await api.consoleUploadVc(choice, vc.path, doc.transferGame, doc.transferLanguage)
      vc.setSent({ path: vc.path, up })
      setPicking(false)
      setShow({ ready: true })
    } catch (e) {
      setShow(null)
      setSendError(e)
      playSound('error')
    }
  }

  const page = pages[index]
  return (
    <Frame
      title={s.gameName}
      step={[2, 2]}
      actions={actions}
      middle={
        <BoxTitle
          name={page.name}
          count={index === 0 ? t.vc.sentTag : String(page.cells.filter(Boolean).length)}
          index={index}
          total={pages.length}
          onStep={(d) => go(index + d)}
          onList={() => setSheet('boxes')}
        />
      }
      act={act}
      hints={[{ key: 'L/R', label: h.box }]}
      status={
        <span className="hh-count">
          <b>{doc.summary.box1Ok}</b>
          <span>{h.ready}</span>
        </span>
      }
      {...frame}
    >
      <div className="hh-pc" data-layout={dual ? 'dual' : 'single'} data-cols="5">
        <section className="hh-pc-box">
          <Boxes
            pages={pages}
            cols={5}
            index={index}
            onIndex={go}
            focus={focus}
            onFocus={setFocus}
            onPress={() => (dual ? setFocus(null) : mon && setSheet('mon'))}
          />
        </section>
        {!dual && (
          <>
            <section className="hh-side">
              <SceneView scene={scene} act={act} />
            </section>
            <div className="hh-under">
              {mon ? (
                <MonPeek mon={vcCard(mon, t)} actions={[]} act={act} onOpen={() => setSheet('mon')} />
              ) : (
                <section className="hh-peek hh-summary">
                  <h2 className="hh-peek-name">{guide.title}</h2>
                  <p className="hh-text">{guide.text}</p>
                  <p className="hh-text">{t.vc.route[0]}</p>
                </section>
              )}
            </div>
          </>
        )}
      </div>

      {sheet === 'mon' && mon && (
        <Sheet label={mon.info.speciesName} onClose={() => setSheet(null)}>
          <MonView mon={vcCard(mon, t)} actions={[]} act={act} />
        </Sheet>
      )}
      {sheet === 'boxes' && (
        <Sheet label={h.boxes} onClose={() => setSheet(null)}>
          <div className="hh-minis">
            {pages.map((p, i) => (
              <MiniBox
                key={p.id}
                page={p}
                cols={5}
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
      {picking && (
        <VcSendModal
          doc={doc}
          error={sendError}
          onClose={() => {
            setPicking(false)
            setSendError(null)
          }}
          onSend={(choice) => void send(choice)}
        />
      )}
      {show && (
        <Transfer
          mons={doc.mons.filter((m) => m.inBox1 && m.status === 'ok')}
          games={[s.game]}
          bwGame=""
          bwName=""
          vc
          texts={{
            running: t.vc.showRunning,
            writing: t.vc.showWriting,
            arrived: t.vc.showArrived(doc.summary.box1Ok),
            verified: t.vc.showVerified,
          }}
          ready={show.ready}
          onArrived={() => playSound('success')}
          onClose={() => {
            setShow(null)
            if (sent) app.notify(getT().vc.sentToast(sent.backup))
          }}
        />
      )}
    </Frame>
  )
}

const plain = (rich: string) => rich.replace(/<\/?[bc]>/g, '')

import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage, type ScanResult } from '../api'
import { formatDateTime, getLang, useT } from '../i18n'
import { setPicker, type PickOptions } from '../platform'
import { GameEmblem } from './GameEmblem'
import { Icon } from './Icon'
import { Alert, Button, Modal, Spinner } from './ui'

type Request = PickOptions & { done: (paths: string[] | null) => void }

/** Android: every "choose a save" button opens this list of the saves found in the linked folders. */
export function SavePicker() {
  const [request, setRequest] = useState<Request | null>(null)
  useEffect(
    () =>
      setPicker(
        (options) =>
          new Promise((resolve) =>
            setRequest({
              ...options,
              done: (paths) => {
                setRequest(null)
                resolve(paths)
              },
            }),
          ),
      ),
    [],
  )
  return request && <PickerModal {...request} />
}

function PickerModal({ multiple, kinds, done }: Request) {
  const t = useT()
  const m = t.mobile.picker
  const [found, setFound] = useState<ScanResult | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [picked, setPicked] = useState<string[]>([])

  const scan = useCallback(() => api.scanSaves(getLang()).then(setFound, (e: unknown) => setError(e)), [])
  useEffect(() => void scan(), [scan])

  const act = async (work: () => Promise<void>) => {
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(e)
    }
  }
  const rescan = () => {
    setError(null)
    setFound(null)
    void scan()
  }
  const link = () =>
    act(async () => {
      if (await api.linkFolder()) rescan()
    })
  const pickFile = () =>
    act(async () => {
      const paths = await api.pickFiles(!!multiple)
      if (paths.length > 0) done(paths)
    })

  const saves = found?.saves.filter((s) => !kinds || kinds.includes(s.save.kind)) ?? []
  const lost = found?.folders.filter((f) => !f.available) ?? []
  const choose = (path: string) => {
    if (!multiple) done([path])
    else setPicked((p) => (p.includes(path) ? p.filter((x) => x !== path) : [...p, path]))
  }

  return (
    <Modal
      title={multiple ? m.pickMany : m.pickOne}
      onClose={() => done(null)}
      footer={
        <>
          <Button variant="ghost" onClick={() => done(null)}>
            {t.common.cancel}
          </Button>
          <Button onClick={() => void pickFile()}>
            <Icon name="file" size={16} /> {m.pickFile}
          </Button>
          {multiple && saves.length > 0 && (
            <Button variant="primary" disabled={picked.length === 0} onClick={() => done(picked)}>
              {m.add(picked.length)}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {error != null && <Alert tone="bad">{errorMessage(error, t)}</Alert>}
        {lost.map((f) => (
          <Alert key={f.uri} tone="warn">
            <b>{f.name}</b> · {t.mobile.folders.lost}
          </Alert>
        ))}
        {!found && error == null && (
          <p className="flex items-center gap-2 text-ink-300">
            <Spinner /> {m.searching}
          </p>
        )}
        {found && saves.length === 0 && (
          <p className="text-[14px] text-ink-200">{found.folders.length === 0 ? m.noFolder : m.empty}</p>
        )}
        {saves.length > 0 && (
          <ul className="space-y-2">
            {saves.map((s) => {
              const on = picked.includes(s.path)
              return (
                <li key={s.path}>
                  <button
                    type="button"
                    aria-pressed={multiple ? on : undefined}
                    onClick={() => choose(s.path)}
                    className={`flex min-h-[60px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                      on ? 'border-accent bg-accent/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500'
                    }`}
                  >
                    <GameEmblem game={s.save.game} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {s.save.gameName} · {s.save.trainerName || '—'}
                      </span>
                      <span className="block truncate text-[12px] text-ink-300">
                        {t.common.pokemon(s.save.pokemonCount)}
                        {s.modified && ` · ${formatDateTime(new Date(s.modified))}`}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-ink-300">
                        {s.folder}/{s.file}
                      </span>
                    </span>
                    {on && <Icon name="check" size={18} strokeWidth={3} className="text-accent" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void link()}>
            <Icon name="folder" size={16} /> {m.linkFolder}
          </Button>
          {found && found.folders.length > 0 && (
            <Button variant="ghost" onClick={rescan}>
              <Icon name="refresh" size={16} /> {m.refresh}
            </Button>
          )}
        </div>
        <p className="text-[12px] text-ink-300">{m.readOnly}</p>
      </div>
    </Modal>
  )
}

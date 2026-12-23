import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage, type LinkedFolder } from '../api'
import { getLang, useT } from '../i18n'
import { Icon } from './Icon'
import { Alert, Button } from './ui'

/** Settings (Android): folders searched for saves, and the optional folder that receives copies. */
export function FolderSettings() {
  const t = useT()
  const m = t.mobile.folders
  const [folders, setFolders] = useState<LinkedFolder[]>([])
  const [copies, setCopies] = useState<LinkedFolder | null>(null)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(
    () =>
      Promise.all([api.scanSaves(getLang()), api.copiesFolder()]).then(
        ([scan, folder]) => {
          setFolders(scan.folders)
          setCopies(folder)
        },
        (e: unknown) => setError(e),
      ),
    [],
  )
  useEffect(() => void load(), [load])

  const run = async (work: () => Promise<unknown>) => {
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(e)
    }
    await load()
  }

  const row = (f: LinkedFolder, unlink: () => Promise<void>) => (
    <li
      key={f.uri}
      className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-850 py-1.5 pr-1.5 pl-3"
    >
      <Icon name="folder" size={16} className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">{f.name}</span>
        {!f.available && <span className="block text-[12px] text-warn">{m.lost}</span>}
      </span>
      <Button variant="ghost" onClick={() => void run(unlink)}>
        {m.unlink}
      </Button>
    </li>
  )

  return (
    <div className="mt-5 space-y-3 border-t border-ink-700 pt-5">
      <div>
        <div className="font-medium">{m.title}</div>
        <p className="mt-1 text-[13px] text-ink-300">{m.hint}</p>
      </div>
      {folders.length > 0 && (
        <ul className="space-y-2">{folders.map((f) => row(f, () => api.unlinkFolder(f.uri)))}</ul>
      )}
      <Button onClick={() => void run(api.linkFolder)}>{t.mobile.picker.linkFolder}</Button>
      <div className="pt-2">
        <div className="font-medium">{m.copiesTitle}</div>
        <p className="mt-1 text-[13px] text-ink-300">{m.copiesHint}</p>
      </div>
      {copies && <ul>{row(copies, api.unlinkCopiesFolder)}</ul>}
      <Button onClick={() => void run(api.linkCopiesFolder)}>{copies ? m.copiesChange : m.copiesPick}</Button>
      {error != null && <Alert tone="bad">{errorMessage(error, t)}</Alert>}
    </div>
  )
}

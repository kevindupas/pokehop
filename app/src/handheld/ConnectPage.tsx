import { useState } from 'react'
import { api, errorMessage } from '../api'
import type { ConsoleGame } from '../bindings/ConsoleGame'
import type { ConsoleOrigin } from '../bindings/ConsoleOrigin'
import { AddressPad } from '../components/AddressPad'
import { backupLabel } from '../components/ConsoleModal'
import { Icon } from '../components/Icon'
import { Spinner } from '../components/ui'
import { gameName, getLang, useT } from '../i18n'
import { ADDRESS_KEY, savedAddress } from '../lib/address'
import { Frame, useTint } from './Frame'
import { GameFace } from './GameFace'
import type { Game } from './games'
import type { FrameProps } from './RoutePage'
import { useScene } from './scene'
import { HOME_TINT } from './tint'

/** The three kinds of games PokeHop reads on a 3DS, each with its own way to list and download. */
const KINDS = [
  { list: api.consoleList, get: api.consoleDownload },
  { list: api.consoleListVc, get: api.consoleDownloadVc },
  { list: api.consoleListGen7, get: api.consoleDownloadGen7 },
]
type Found = ConsoleGame & { get: (typeof KINDS)[number]['get'] }

/** Connects to the 3DS (ftpd) and copies a game backed up by Checkpoint. Nothing is changed on the 3DS. */
export function ConnectPage({
  frame,
  dual,
  onGame,
}: {
  frame: FrameProps
  dual: boolean
  onGame: (game: Game) => void
}) {
  const t = useT()
  const h = t.mobile.hh
  const [address, setAddress] = useState(savedAddress)
  const [games, setGames] = useState<Found[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  useTint(HOME_TINT)

  const connect = async () => {
    setBusy('list')
    setError(null)
    const all: Found[] = []
    let failed: unknown = null
    let answered = false
    // One after the other: ftpd takes few connections at once.
    for (const k of KINDS)
      try {
        all.push(...(await k.list(address.trim())).map((g) => ({ ...g, get: k.get })))
        answered = true
      } catch (e) {
        failed ??= e
        // The 3DS does not answer at all: no need to wait two more times.
        if (!answered) break
      }
    setBusy(null)
    if (!answered) return setError(failed)
    localStorage.setItem(ADDRESS_KEY, address.trim())
    setGames(all.filter((g) => g.backups.length > 0))
  }

  const take = async (g: Found, backup: Found['backups'][number]) => {
    const origin: ConsoleOrigin = {
      address: address.trim(),
      folder: g.folder,
      backup: backup.name,
      file: backup.file,
    }
    setBusy(g.folder + backup.name)
    setError(null)
    try {
      const d = await g.get(origin)
      const { save } = await api.saveInfo(d.path, getLang())
      onGame({
        path: d.path,
        file: backup.file,
        folder: '3DS',
        modified: null,
        save,
        origin: d.origin,
      })
    } catch (e) {
      setError(e)
      setBusy(null)
    }
  }

  useScene(
    games
      ? {
          tint: HOME_TINT,
          icon: 'gamepad',
          title: h.connected,
          text: games.length ? h.connectedHint : h.connectedNone,
        }
      : {
          tint: HOME_TINT,
          head: h.connect3ds,
          title: h.on3ds,
          facts: h.connectSteps.map((s, i) => ({ label: String(i + 1), value: s })),
          text: h.connectSafe,
          typed: address,
        },
  )

  const problem = error != null && <p className="hh-note">{errorMessage(error, t)}</p>
  if (games)
    return (
      <Frame title={h.connected} {...frame} onBack={() => setGames(null)}>
        <div className="hh-route hh-consoles">
          <section>
            {problem}
            <p className="hh-text">{games.length ? h.connectedHint : h.connectedNone}</p>
            <div className="hh-picks">
              {games.flatMap((g) =>
                g.backups.map((b, i) => (
                  <button
                    key={g.folder + b.name}
                    type="button"
                    className="hh-pick"
                    disabled={!!busy}
                    onClick={() => void take(g, b)}
                  >
                    <GameFace game={g.game} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{gameName(t, g.game)}</b>
                      <span className="block truncate">
                        {backupLabel(b.name)}
                        {i === 0 && g.backups.length > 1 && ` · ${h.latest}`}
                      </span>
                    </span>
                    {busy === g.folder + b.name ? <Spinner /> : <Icon name="download" size={22} />}
                  </button>
                )),
              )}
            </div>
          </section>
        </div>
      </Frame>
    )
  return (
    <Frame title={h.connect3ds} {...frame}>
      <div className="hh-connect">
        {dual ? (
          // The steps are on the upper screen, as large as the address.
          problem
        ) : (
          <section>
            <h2 className="hh-label">{h.on3ds}</h2>
            <ol className="hh-steps">
              {h.connectSteps.map((s, i) => (
                <li key={s}>
                  <b>{i + 1}</b> {s}
                </li>
              ))}
            </ol>
            {problem || <p className="hh-ask-sub">{h.connectSafe}</p>}
          </section>
        )}
        <AddressPad
          address={address}
          setAddress={setAddress}
          busy={!!busy}
          onConnect={() => void connect()}
        />
      </div>
    </Frame>
  )
}

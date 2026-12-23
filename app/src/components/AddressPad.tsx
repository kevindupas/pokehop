import { useT } from '../i18n'
import { DEFAULT_ADDRESS } from '../lib/address'
import { Icon } from './Icon'
import { Spinner } from './ui'

const KEYS = ['1', '2', '3', 'del', '4', '5', '6', ':', '7', '8', '9', 'go', '.', '0'] as const

/**
 * Android: the address of the 3DS and the keys to type it, in one piece. On its side, the system keyboard would
 * cover the whole screen, field included; these keys also work with a gamepad.
 */
export function AddressPad({
  address,
  setAddress,
  busy,
  onConnect,
}: {
  address: string
  setAddress: (a: string) => void
  busy: boolean
  onConnect: () => void
}) {
  const t = useT()
  const h = t.mobile.hh
  // The name found by default is one block: the first key replaces it.
  const typed = /^[\d.:]*$/.test(address)
  const press = (k: string) => setAddress(((typed ? address : '') + k).slice(0, 21))
  return (
    <div className="hh-dial">
      <div className="hh-dial-screen" role="status" aria-label={t.console.address}>
        <span className="truncate" data-empty={!address || undefined}>
          {address || '192.168.1.12'}
        </span>
        {typed && !busy && <i />}
      </div>
      <div className="hh-dial-keys">
        {KEYS.map((k) =>
          k === 'go' ? (
            <button
              key={k}
              type="button"
              className="hh-dial-go"
              disabled={!address.trim() || busy}
              onClick={onConnect}
            >
              {busy ? <Spinner /> : <Icon name="arrow-right" size={22} strokeWidth={3} />}
              {t.console.connect}
            </button>
          ) : k === 'del' ? (
            <button
              key={k}
              type="button"
              aria-label={h.erase}
              disabled={!address || busy}
              onClick={() => setAddress(typed ? address.slice(0, -1) : '')}
            >
              <Icon name="chevron-left" size={22} strokeWidth={3} />
            </button>
          ) : (
            <button
              key={k}
              type="button"
              data-zero={k === '0' || undefined}
              disabled={busy}
              onClick={() => press(k)}
            >
              {k}
            </button>
          ),
        )}
      </div>
      {address !== DEFAULT_ADDRESS && (
        <button
          type="button"
          className="hh-dial-auto"
          disabled={busy}
          onClick={() => setAddress(DEFAULT_ADDRESS)}
        >
          {h.autoAddress}
        </button>
      )}
    </div>
  )
}

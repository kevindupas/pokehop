import type { MonFix } from '../bindings/MonFix'
import type { MonResult } from '../bindings/MonResult'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui'
import { useT } from '../i18n'
import { useFix } from '../lib/fix'
import { monLabel } from '../lib/ui'
import { MonSprite } from './Boxes'

/**
 * Fixes a refused Pokémon as the Gen 3 game would. All on one screen: what it forgets, the moves it can relearn as
 * buttons (a system list could open on the wrong screen of a console with two), and the moves it leaves with.
 */
export function FixSheet({
  mon,
  current,
  busy,
  onCancel,
  onApply,
}: {
  mon: MonResult
  current: MonFix | null
  busy: boolean
  onCancel: () => void
  onApply: (fix: MonFix | null) => void
}) {
  const t = useT()
  const h = t.mobile.hh
  const { f, kept, learned, replacement, setReplacement, missing, fix } = useFix(mon, current)
  const forgets = f.hms.length > 0
  return (
    <Sheet
      label={t.fix.title}
      onClose={busy ? undefined : onCancel}
      footer={
        <>
          {current && (
            <Button variant="ghost" className="mr-auto" onClick={() => onApply(null)} disabled={busy}>
              {t.fix.undo}
            </Button>
          )}
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={() => onApply(fix)} disabled={busy || missing}>
            {current ? t.fix.update : t.fix.title}
          </Button>
        </>
      }
    >
      <div className="hh-fix" data-wide={(forgets && f.replacements.length > 0) || undefined}>
        <div className="hh-fix-now">
          <header>
            <span>
              <MonSprite species={mon.info.species} shiny={mon.info.isShiny} name={mon.info.speciesName} />
            </span>
            <div>
              <h2 className="hh-label truncate">{monLabel(mon, t)}</h2>
              <p>{t.common.level(mon.info.level)}</p>
            </div>
          </header>
          {forgets && (
            <ul>
              {kept.map((m) => (
                <li key={m.id}>{m.name}</li>
              ))}
              {f.hms.map((m) => (
                <li key={m.id} data-out>
                  <s>{m.name}</s> <small>{h.fixForgets}</small>
                </li>
              ))}
              {learned && (
                <li data-in>
                  <Icon name="sparkle" size={15} /> {learned.name}
                </li>
              )}
            </ul>
          )}
          {f.mail && (
            <p className="hh-note">
              {t.fix.takeMail}: <b>{f.mail}</b>. {t.fix.takeMailHint}
            </p>
          )}
        </div>
        {forgets && f.replacements.length > 0 && (
          <div className="hh-fix-new">
            <h3>{f.replacementRequired ? h.fixLearnsMust : h.fixLearns}</h3>
            <div className="hh-chips">
              {!f.replacementRequired && (
                <button
                  type="button"
                  className="hh-chip"
                  aria-pressed={replacement === null}
                  onClick={() => setReplacement(null)}
                >
                  {h.fixNone}
                </button>
              )}
              {f.replacements.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="hh-chip"
                  aria-pressed={replacement === m.id}
                  onClick={() => setReplacement(m.id)}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="hh-fix-note">{h.fixNote}</p>
    </Sheet>
  )
}

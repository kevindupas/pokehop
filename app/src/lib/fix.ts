import { useState } from 'react'
import type { MonFix } from '../bindings/MonFix'
import type { MonResult } from '../bindings/MonResult'

/** What the fix dialogs show: the moves before and after, and the fix to apply. */
export function useFix(mon: MonResult, current: MonFix | null) {
  const f = mon.fixable!
  const [replacement, setReplacement] = useState<number | null>(current?.replacement ?? null)
  const forgets = f.hms.length > 0
  const hmIds = new Set(f.hms.map((h) => h.id))

  // Moves before the fix: those of the Pokémon as it is, or rebuilt when the fix is already applied (its HM moves
  // forgotten, the relearned move added).
  const before =
    current && mon.fixesApplied.length > 0
      ? [...mon.info.moves.filter((m) => m.id !== current.replacement), ...f.hms]
      : mon.info.moves
  const kept = before.filter((m) => !hmIds.has(m.id))
  const learned = f.replacements.find((m) => m.id === replacement) ?? null
  const after = forgets ? [...kept, ...(learned ? [learned] : [])] : before
  const fix: MonFix = {
    forgetHms: forgets,
    replacement: forgets ? replacement : null,
    removeMail: f.mail !== null,
  }
  return {
    f,
    hmIds,
    before,
    kept,
    learned,
    after,
    replacement,
    setReplacement,
    /** It would have no move left: one has to be chosen. */
    missing: f.replacementRequired && replacement === null,
    fix,
  }
}

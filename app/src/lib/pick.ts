import type { MonFix } from '../bindings/MonFix'
import type { MonResult } from '../bindings/MonResult'
import { badgeOf } from './ui'

/** Choosing the Pokémon that leave: the rules shared by the desktop and Android screens. */
export const selectable = (m: MonResult) => m.status === 'ok' || m.status === 'listed'

/** Simple fix: HM moves to forget without a move to pick, and/or Mail to take back. */
export function easyFix(m: MonResult): MonFix | null {
  const f = m.fixable
  if (!f || badgeOf(m) !== 'fixable' || f.replacementRequired) return null
  return { forgetHms: f.hms.length > 0, replacement: null, removeMail: f.mail !== null }
}

/** Pokémon that `easyFix` can fix, without those already fixed. */
export function easyFixes(mons: MonResult[], done: Record<string, unknown>): [MonResult, MonFix][] {
  const list: [MonResult, MonFix][] = []
  for (const m of mons) {
    const f = done[m.id] ? null : easyFix(m)
    if (f) list.push([m, f])
  }
  return list
}

/**
 * A single Pokémon for each species missing from Black/White: Shiny first, then the highest level.
 * `fixable`: species that would be added by fixing a Pokémon.
 */
export function pickMissing(mons: MonResult[], owned: number[]): { ids: string[]; fixable: number } {
  const have = new Set(owned)
  // Already sent in an earlier transfer: they aren't missing, even if they have left Black/White.
  for (const m of mons) if (m.reasons.some((r) => r.code === 'already_transferred')) have.add(m.info.species)
  const best = new Map<number, MonResult>()
  for (const m of mons) {
    if (!selectable(m) || have.has(m.info.species)) continue
    const b = best.get(m.info.species)
    const better = !b || (m.info.isShiny !== b.info.isShiny ? m.info.isShiny : m.info.level > b.info.level)
    if (better) best.set(m.info.species, m)
  }
  const fixable = new Set(
    mons
      .filter((m) => badgeOf(m) === 'fixable' && !have.has(m.info.species) && !best.has(m.info.species))
      .map((m) => m.info.species),
  ).size
  return { ids: [...best.values()].map((m) => m.id), fixable }
}

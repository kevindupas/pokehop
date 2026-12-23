import { createContext, useEffect, useState } from 'react'
import type { IconName } from '../components/Icon'
import type { ShowMon } from '../components/TransferShow'
import { useLang } from '../i18n'
import type { Lang } from '../i18n/lang'
import { invoke } from '../platform'
import type { CellState } from './Boxes'
import type { Route } from './games'

/**
 * Consoles with two screens (AYN Thor), used like a DS: the interface is on the lower screen, under the thumbs, and
 * describes what the upper one shows. A scene is plain data, with its texts already in the right language. On a
 * single screen, the first part of a scene is the panel beside the box.
 */
export type Key = 'A' | 'B' | 'X' | 'Y' | '+' | 'L/R'
export type Action = {
  id: string
  label: string
  key?: Key
  icon?: IconName
  tone?: 'main' | 'plain' | 'warn'
  disabled?: boolean
  /** Two screens: only its picture, to leave room for the others. */
  small?: boolean
}
export type Fact = { label: string; value: string }
export type MonCard = {
  species: number
  shiny: boolean
  egg: boolean
  name: string
  level: string
  number: string
  status: { label: string; color: string; icon: IconName }
  notes: string[]
  types: { id: number; name: string }[]
  moves: { name: string; type: number; hot: boolean }[]
  facts: Fact[]
}
export type SaveInfo = { game: string; name: string; trainer: string; facts: Fact[] }
/** One end of a trip. `vc`: the 3DS, in place of a cartridge. */
export type Stop = { game: string | 'vc'; name: string; text: string }
export type Show = {
  mons: ShowMon[]
  games: string[]
  bwGame: string
  bwName: string
  /** They arrive on the 3DS, not in a cartridge. */
  vc?: boolean
  texts?: { running: string; writing: string; arrived: string; verified: string }
  ready: boolean
}
export type Scene = {
  /** Language of the interface: it can change while the upper screen is open. */
  lang?: Lang
  tint: string
  mon?: MonCard
  save?: SaveInfo
  title?: string
  text?: string
  facts?: Fact[]
  actions?: Action[]
  // Upper screen only.
  /** What the page is about, on top. */
  head?: string
  /** How many leave, and out of how many. */
  count?: { value: string; label: string }
  icon?: IconName
  /** Picture of the app, for the guide. */
  picture?: string
  art?: Route
  trip?: { from: Stop[]; to: Stop | null }
  /** Every box, small. */
  strip?: { name: string; cols: number; active: boolean; cells: (CellState | null)[] }[]
  /** Those who have arrived. */
  crowd?: { species: number; shiny: boolean; name: string }[]
  /** What is being typed on the keys. */
  typed?: string
  show?: Show
}

/** True while there are two screens. */
export const DualContext = createContext(false)

/** Follows the second screen: it can be opened and closed while the app runs. */
export function useDual(): boolean {
  const [dual, setDual] = useState(false)
  useEffect(() => {
    const on = (e: Event) => setDual((e as CustomEvent<boolean>).detail)
    window.addEventListener('pokehop:dual', on)
    invoke<boolean>('companion_on').then(setDual, () => setDual(false))
    return () => window.removeEventListener('pokehop:dual', on)
  }, [])
  useEffect(() => {
    document.documentElement.toggleAttribute('data-dual', dual)
  }, [dual])
  return dual
}

/** One at a time: commands sent together can overtake each other, and an old scene would stay. */
let sent: Promise<unknown> = Promise.resolve()
let page = 'null'
/** The transfer animation: it covers what the page shows. */
let over: string | null = null
const send = () => {
  const scene = over ?? page
  sent = sent.then(() => invoke('companion_show', { scene })).catch(() => {})
}

/** Shows `scene` on the upper screen. */
export function useScene(scene: Scene) {
  const json = JSON.stringify({ ...scene, lang: useLang() })
  useEffect(() => {
    page = json
    if (over === null) send()
  }, [json])
}

/** Shows `scene` over the one of the page, as long as the caller is there. */
export function useSceneOver(scene: Scene) {
  const json = JSON.stringify({ ...scene, lang: useLang() })
  useEffect(() => {
    over = json
    send()
  }, [json])
  useEffect(
    () => () => {
      over = null
      send()
    },
    [],
  )
}

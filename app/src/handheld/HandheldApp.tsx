import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, errorMessage, type ScanResult } from '../api'
import { Icon, type IconName } from '../components/Icon'
import { Toast } from '../components/ui'
import { getLang, useLang, useT } from '../i18n'
import { useAdv } from '../lib/adv'
import { SpritesContext } from '../lib/settings'
import { playSound, unlockSound } from '../lib/sound'
import { fileName } from '../lib/ui'
import { useVc } from '../lib/vc'
import { ReportScreen } from '../screens/ReportScreen'
import { useAppState } from '../state'
import { Arrival } from './Arrival'
import { Frame, useTint } from './Frame'
import { AddSheet, type AddWay } from './AddSheet'
import { AdvPage } from './AdvPage'
import { ConnectPage } from './ConnectPage'
import { fits, type Game, type Route } from './games'
import { GuidePage } from './GuidePage'
import { HelpSheet } from './HelpSheet'
import { Home } from './Home'
import { PokemonPage } from './PokemonPage'
import { RoutePage } from './RoutePage'
import { DualContext, useDual, useScene } from './scene'
import { SettingsPage } from './SettingsPage'
import { SideNav, type Tab } from './SideNav'
import { HOME_TINT } from './tint'
import { Transfer } from './Transfer'
import { VcPage } from './VcPage'
import './handheld.css'

export type Page =
  'home' | 'route' | 'pokemon' | 'arrival' | 'vc' | 'adv' | 'report' | 'docs' | 'settings' | '3ds'

const TABS: readonly Tab[] = ['home', '3ds', 'report', 'docs', 'settings']

const SPRITES_KEY = 'gen3-to-bw.sprites'

/** The interface of the Android app: a phone on its side, and consoles with one or two screens. */
export function HandheldApp() {
  const t = useT()
  const h = t.mobile.hh
  const lang = useLang()
  const app = useAppState()
  // The page itself shows what went well: only the problems need a message.
  const { notify } = app
  const warn = useCallback((message: string, ok = true) => void (ok || notify(message, false)), [notify])
  const vc = useVc(warn)
  const adv = useAdv(warn)
  const dual = useDual()
  const [page, setPage] = useState<Page>('home')
  const [sprites, setSprites] = useState(() => localStorage.getItem(SPRITES_KEY) !== '0')
  /** Page the 3DS was opened from: its game goes back there. */
  const [asked, setAsked] = useState<Page>('home')
  const [sheet, setSheet] = useState<'add' | 'help' | null>(null)
  /** Games picked by hand or fetched from the 3DS, before those of the folders. */
  const [extra, setExtra] = useState<Game[]>([])
  const [route, setRoute] = useState<Route>('gen3')
  const [pair, setPair] = useState<{ from: string | null; to: string | null }>({ from: null, to: null })

  // ---- Saves of the linked folders ----
  const [found, setFound] = useState<ScanResult | null>(null)
  const [scanError, setScanError] = useState<unknown>(null)
  const scan = useCallback(
    () =>
      api.scanSaves(getLang()).then(
        (r) => {
          setScanError(null)
          setFound(r)
        },
        (e: unknown) => setScanError(e),
      ),
    [],
  )
  useEffect(() => {
    void scan()
    // Back from an emulator: the saves may have changed.
    const seen = () => document.visibilityState === 'visible' && void scan()
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [scan, lang])

  const games = useMemo((): Game[] => {
    const known = new Set(extra.map((g) => g.path))
    return [...extra, ...(found?.saves ?? []).filter((g) => !known.has(g.path))]
  }, [extra, found])

  /** Page before, for Back and B. */
  const before: Record<Page, Page> = {
    home: 'home',
    route: 'home',
    pokemon: 'route',
    arrival: 'pokemon',
    vc: 'route',
    adv: 'route',
    report: 'home',
    docs: 'home',
    settings: 'home',
    '3ds': asked,
  }
  const previous = before[page]
  const tab = TABS.find((x) => x === page)
  // The menu is there: no Back button, unless the 3DS was opened in the middle of a route.
  const nav = tab && !(tab === '3ds' && asked === 'route')
  const back = nav ? null : () => setPage(previous)
  // Android's Back button and B, once nothing is open (lib/back.ts).
  useEffect(() => {
    const on = (e: Event) => {
      if (page === 'home') return
      e.preventDefault()
      setPage(previous)
    }
    window.addEventListener('pokehop:back', on)
    return () => window.removeEventListener('pokehop:back', on)
  }, [page, previous])

  // Language changed while saves are loaded: the texts of the engine follow, once the current task is over.
  const { dataLang, refreshLanguage, busy } = app
  const loaded = app.saves.gen3.length > 0
  useEffect(() => {
    if (lang !== dataLang && loaded && !busy) void refreshLanguage()
  }, [lang, dataLang, loaded, busy, refreshLanguage])

  // ---- The route chosen on the home page, and its two ends ----
  const path = (p: string | null) => games.find((g) => g.path === p)
  const setFrom = (p: string) => {
    if (route !== 'gen3') return setPair({ from: p, to: null })
    app.updateSaves((s) => ({
      ...s,
      gen3: s.gen3.includes(p) ? s.gen3.filter((x) => x !== p) : [...s.gen3, p],
    }))
  }
  const setTo = (p: string) => {
    if (route !== 'gen3') return setPair((c) => ({ ...c, to: p }))
    const origin = path(p)?.origin
    if (origin) app.setBwConsole({ path: p, origin })
    app.updateSaves((s) => ({ ...s, bw: p }))
  }
  const start = (r: Route) => {
    app.clearError()
    setRoute(r)
    // With a single possible game, it is already chosen.
    const one = (list: Game[]) => (list.length === 1 ? list[0].path : null)
    const from = one(games.filter((g) => fits(r, g)))
    if (r === 'gen3') {
      const bw = one(games.filter((g) => g.save.kind === 'gen5'))
      const known = (p: string | null) => !!path(p)
      app.updateSaves((s) => {
        const gen3 = s.gen3.filter(known)
        return {
          ...s,
          gen3: gen3.length ? gen3 : from ? [from] : [],
          bw: known(s.bw) ? s.bw : bw,
        }
      })
    } else
      setPair((c) =>
        path(c.from) && fits(r, path(c.from)!) ? c : { from: r === 'vc' ? from : null, to: null },
      )
    setPage('route')
  }
  const leave = () => {
    const from = path(pair.from)
    if (route === 'gen3') setPage('pokemon')
    else if (route === 'vc' && from) {
      void vc.check(from.path, from.origin)
      setPage('vc')
    } else if (from && pair.to) {
      adv.setPair(from.path, pair.to)
      setPage('adv')
    }
  }
  const finish = () => {
    setPair({ from: null, to: null })
    setPage('home')
    void scan()
  }

  // ---- Adding a game ----
  const added = (list: Game[]) => {
    const fresh = new Set(list.map((g) => g.path))
    setExtra((e) => [...list, ...e.filter((g) => !fresh.has(g.path))])
    for (const g of list) app.notify(h.gameAdded(g.save.gameName))
  }
  const connect = () => {
    setAsked(page)
    setPage('3ds')
  }
  const add = async (way: AddWay) => {
    setSheet(null)
    if (way === '3ds') return connect()
    setScanError(null)
    try {
      if (way === 'folder') {
        if (await api.linkFolder()) await scan()
        return
      }
      const list: Game[] = []
      for (const path of await api.pickFiles(true)) {
        const { save } = await api.saveInfo(path, getLang())
        list.push({ path, file: fileName(path), folder: '', modified: null, save })
      }
      added(list)
    } catch (e) {
      setScanError(e)
      setPage('home')
    }
  }

  const show = app.show
  const leaving = show?.doc.mons.filter((m) => m.status === 'ok') ?? []
  const frame = { onBack: back, busy: app.busy ? t.busy[app.busy] : null }

  return (
    <DualContext.Provider value={dual}>
      <SpritesContext.Provider value={sprites}>
        <div className="hh-app" data-page={page}>
          {nav && (
            <SideNav
              tab={tab}
              plugin3ds={app.plugin3ds}
              onTab={(x) => {
                setAsked('home')
                setPage(x)
              }}
            />
          )}
          {page === 'home' && (
            <Home
              found={found}
              count={games.length}
              error={scanError}
              onStart={start}
              onAdd={() => setSheet('add')}
              onHelp={() => setSheet('help')}
            />
          )}
          {page === '3ds' && (
            <ConnectPage
              frame={frame}
              dual={dual}
              onGame={(g) => {
                added([g])
                setPage(asked)
              }}
            />
          )}
          {page === 'route' && (
            <RoutePage
              app={app}
              route={route}
              games={games}
              from={route === 'gen3' ? app.saves.gen3 : pair.from ? [pair.from] : []}
              to={route === 'gen3' ? app.saves.bw : pair.to}
              frame={frame}
              onFrom={setFrom}
              onTo={setTo}
              onAdd={() => setSheet('add')}
              onNext={leave}
            />
          )}
          {page === 'pokemon' && (
            <PokemonPage app={app} frame={frame} dual={dual} onNext={() => setPage('arrival')} />
          )}
          {page === 'arrival' && <Arrival app={app} frame={frame} dual={dual} onHome={finish} />}
          {page === 'vc' && <VcPage vc={vc} app={app} frame={frame} dual={dual} />}
          {page === 'settings' && (
            <SettingsPage
              app={app}
              frame={frame}
              sprites={sprites}
              onSprites={(on) => {
                setSprites(on)
                localStorage.setItem(SPRITES_KEY, on ? '1' : '0')
              }}
            />
          )}
          {page === 'adv' && <AdvPage adv={adv} app={app} frame={frame} dual={dual} onHome={finish} />}
          {page === 'report' && (
            <Plain title={t.nav.report} text={h.reportAbout} icon="file" onBack={back}>
              <ReportScreen notify={app.notify} dataLang={app.dataLang} />
            </Plain>
          )}
          {page === 'docs' && <GuidePage frame={frame} />}
        </div>

        {app.error != null && (
          <div role="alert" className="hh-error">
            <span className="whitespace-pre-line">{errorMessage(app.error, t)}</span>
            <button type="button" aria-label={t.common.close} onClick={app.clearError}>
              <Icon name="x" size={18} strokeWidth={3} />
            </button>
          </div>
        )}

        {sheet === 'add' && (
          <AddSheet
            plugin3ds={app.plugin3ds}
            onPick={(way) => void add(way)}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet === 'help' && <HelpSheet onClose={() => setSheet(null)} />}

        {show && (
          <Transfer
            mons={leaving}
            games={[
              ...new Set(
                show.doc.gen3Saves
                  .filter((sv) => leaving.some((m) => m.source.saveId === sv.id))
                  .map((sv) => sv.game),
              ),
            ]}
            bwGame={show.doc.bwSave?.game ?? 'B'}
            bwName={show.doc.bwSave?.gameName ?? t.common.blackWhite}
            ready={show.message !== null}
            onArrived={() => {
              unlockSound()
              playSound('success')
            }}
            // The page under it says what was written.
            onClose={app.closeShow}
          />
        )}

        <div className="hh-toasts">
          {app.toasts.map((m) => (
            <Toast key={m.id} message={m.message} ok={m.ok} onDone={() => app.hideToast(m.id)} />
          ))}
        </div>
      </SpritesContext.Provider>
    </DualContext.Provider>
  )
}

/** Pages shared with the desktop app, in the frame of this one. */
function Plain({
  title,
  text,
  icon,
  onBack,
  children,
}: {
  title: string
  /** On the upper screen, with `icon`. */
  text: string
  icon: IconName
  onBack: (() => void) | null
  children: React.ReactNode
}) {
  useTint(HOME_TINT)
  useScene({ tint: HOME_TINT, icon, title, text })
  return (
    <Frame title={title} onBack={onBack}>
      <div className="hh-plain @container">{children}</div>
    </Frame>
  )
}

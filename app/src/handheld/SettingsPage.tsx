import { useEffect, useState } from 'react'
import { api } from '../api'
import { FolderSettings } from '../components/FolderSettings'
import { JournalSettings } from '../components/JournalSettings'
import { LANG_NAMES, LANGS, setLang, useLang, useT } from '../i18n'
import { playSound, setSoundsEnabled, soundsEnabled, unlockSound } from '../lib/sound'
import type { AppState } from '../state'
import { Setting } from './Arrival'
import { Frame, useTint } from './Frame'
import { HOME_TINT } from './tint'
import type { FrameProps } from './RoutePage'
import { useScene } from './scene'

export function SettingsPage({
  app,
  frame,
  sprites,
  onSprites,
}: {
  app: AppState
  frame: FrameProps
  sprites: boolean
  onSprites: (on: boolean) => void
}) {
  const t = useT()
  const lang = useLang()
  const [sounds, setSounds] = useState(soundsEnabled)
  const [versions, setVersions] = useState('')
  useTint(HOME_TINT)
  useScene({ tint: HOME_TINT, icon: 'gear', title: t.settings.title, text: versions })
  useEffect(() => {
    api
      .appInfo()
      .then((v) => setVersions(`PokeHop ${v.appVersion} · PKHeX.Core ${v.pkhexVersion}`))
      .catch((e: unknown) => console.error(e))
  }, [])

  return (
    <Frame title={t.settings.title} {...frame}>
      <div className="hh-settings">
        <section>
          <h2 className="hh-label">{t.settings.language}</h2>
          <div className="hh-chips">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                className="hh-chip"
                aria-pressed={l === lang}
                onClick={() => setLang(l)}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
          <Setting
            title={t.settings.sprites}
            hint={t.settings.spritesHint}
            on={sprites}
            onChange={onSprites}
          />
          <Setting
            title={t.settings.sounds}
            hint={t.settings.soundsHint}
            on={sounds}
            onChange={(on) => {
              setSounds(on)
              setSoundsEnabled(on)
              if (on) {
                unlockSound()
                setTimeout(() => playSound('success'), 60)
              }
            }}
          />
          <Setting
            title={t.plugins.console.name}
            hint={t.mobile.hh.wifiHint}
            on={app.plugin3ds}
            onChange={app.setPlugin3ds}
          />
        </section>
        <section>
          <FolderSettings />
          <JournalSettings
            onCleared={() => {
              app.notify(t.settings.journalCleared)
              void app.reload()
            }}
          />
          <p className="hh-version">{versions}</p>
        </section>
      </div>
    </Frame>
  )
}

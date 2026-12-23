import { useContext, useEffect, useRef, useState } from 'react'
import { useLang, useT } from '../i18n'
import { GUIDE } from '../i18n/guide'
import { useBack } from '../lib/back'
import { Frame, useTint } from './Frame'
import type { FrameProps } from './RoutePage'
import { DualContext, useScene } from './scene'
import { HOME_TINT } from './tint'

/** Pictures of this app: `fr-box.webp` on one screen, `fr-dual-box.webp` for the lower of two. */
const SHOTS = import.meta.glob<string>('./guide/*.webp', { query: '?url', import: 'default', eager: true })

/** The guide: the subjects on the left, one short text at a time. With two screens, its picture is on the upper one. */
export function GuidePage({ frame }: { frame: FrameProps }) {
  const t = useT()
  const h = t.mobile.hh
  const lang = useLang()
  const dual = useContext(DualContext)
  const chapters = GUIDE[lang]
  const [id, setId] = useState(chapters[0].id)
  const [large, setLarge] = useState(false)
  const text = useRef<HTMLElement>(null)
  const c = chapters.find((x) => x.id === id) ?? chapters[0]
  const src = c.shot && SHOTS[`./guide/${lang === 'fr' ? 'fr' : 'en'}-${dual ? 'dual-' : ''}${c.shot}.webp`]
  useTint(HOME_TINT)
  useScene({
    tint: HOME_TINT,
    title: c.title,
    ...(src ? { picture: src } : { icon: 'book', text: c.note ?? h.guideAbout }),
  })
  useBack(() => setLarge(false), large)
  useEffect(() => {
    text.current?.scrollTo(0, 0)
  }, [id])
  const List = c.steps ? 'ol' : 'ul'

  return (
    <Frame title={h.guide} {...frame}>
      <div className="hh-guide">
        <nav>
          {chapters.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-current={x.id === c.id ? 'page' : undefined}
              onClick={() => setId(x.id)}
            >
              {x.title}
            </button>
          ))}
        </nav>
        <article ref={text}>
          <h2>{c.title}</h2>
          <div>
            <List className="hh-steps">
              {c.lines.map((l, i) => (
                <li key={l}>
                  <b>{c.steps ? i + 1 : '•'}</b> {l}
                </li>
              ))}
            </List>
            {src && !dual && (
              <button type="button" className="hh-shot" aria-label={h.enlarge} onClick={() => setLarge(true)}>
                <img src={src} alt="" />
              </button>
            )}
          </div>
          {c.note && <p className="hh-tip">{c.note}</p>}
        </article>
      </div>
      {large && src && (
        <button
          type="button"
          className="hh-large"
          aria-label={t.docs.closeZoom}
          onClick={() => setLarge(false)}
        >
          <img src={src} alt="" />
        </button>
      )}
    </Frame>
  )
}

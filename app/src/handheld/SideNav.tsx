import { Icon, type IconName } from '../components/Icon'
import { Logo } from '../components/Logo'
import { useT } from '../i18n'

export type Tab = 'home' | '3ds' | 'report' | 'docs' | 'settings'

/** Menu of the app, on the left under the thumb. The steps of a transfer take the whole screen instead. */
export function SideNav({
  tab,
  plugin3ds,
  onTab,
}: {
  tab: Tab
  plugin3ds: boolean
  onTab: (t: Tab) => void
}) {
  const t = useT()
  const items: { id: Tab; icon: IconName; label: string }[] = [
    { id: 'home', icon: 'home', label: t.nav.home },
    ...(plugin3ds ? [{ id: '3ds' as const, icon: 'gamepad' as const, label: '3DS' }] : []),
    { id: 'report', icon: 'file', label: t.nav.report },
    { id: 'docs', icon: 'book', label: t.mobile.hh.guide },
    { id: 'settings', icon: 'gear', label: t.nav.settings },
  ]
  return (
    <nav className="hh-nav">
      <Logo size={34} />
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          aria-current={i.id === tab ? 'page' : undefined}
          onClick={() => onTab(i.id)}
        >
          <Icon name={i.icon} size={22} strokeWidth={2} />
          {i.label}
        </button>
      ))}
    </nav>
  )
}

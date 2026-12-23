import { Icon, type IconName } from '../components/Icon'
import { useT } from '../i18n'
import { Sheet } from '../components/Sheet'

export type AddWay = 'folder' | 'file' | '3ds'

/** The ways to put a game on the shelf. */
export function AddSheet({
  plugin3ds,
  onPick,
  onClose,
}: {
  plugin3ds: boolean
  onPick: (way: AddWay) => void
  onClose: () => void
}) {
  const h = useT().mobile.hh
  const ways: { id: AddWay; icon: IconName; title: string; text: string }[] = [
    { id: 'folder', icon: 'folder', title: h.addFolder, text: h.addFolderHint },
    { id: 'file', icon: 'file', title: h.addFile, text: h.addFileHint },
    ...(plugin3ds
      ? [{ id: '3ds' as const, icon: 'gamepad' as const, title: h.connect3ds, text: h.connect3dsHint }]
      : []),
  ]
  return (
    <Sheet label={h.addGame} onClose={onClose}>
      <h2 className="hh-sheet-title">{h.addGame}</h2>
      <div className="hh-ways">
        {ways.map((w) => (
          <button key={w.id} type="button" onClick={() => onPick(w.id)}>
            <Icon name={w.icon} size={30} strokeWidth={2.2} />
            <b>{w.title}</b>
            <span>{w.text}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

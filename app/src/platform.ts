import { invoke as tauriInvoke } from '@tauri-apps/api/core'
import { getCurrentWebview, type DragDropEvent } from '@tauri-apps/api/webview'
import * as dialog from '@tauri-apps/plugin-dialog'

/**
 * What differs between the desktop app (Tauri) and the Android app. On Android, the .NET side puts a
 * `pokehop` object in the page (see src/PokeHop.Android/MainActivity.cs).
 */
interface NativePort {
  postMessage: (message: string) => void
  onmessage: ((e: MessageEvent<string>) => void) | null
}

const port = (window as { pokehop?: NativePort }).pokehop

export const isAndroid = !!port
if (isAndroid) document.documentElement.dataset.platform = 'android'

const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>()
let lastId = 0

if (port)
  port.onmessage = (e) => {
    const { id, result, error } = JSON.parse(e.data) as { id: number; result?: unknown; error?: unknown }
    const call = pending.get(id)
    pending.delete(id)
    if (error) call?.reject(error)
    else call?.resolve(result)
  }

/** Calls a command of the backend: Rust on desktop, .NET on Android. */
export function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!port) return tauriInvoke<T>(command, args)
  return new Promise<T>((resolve, reject) => {
    const id = ++lastId
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
    port.postMessage(JSON.stringify({ id, command, args }))
  })
}

/** `kinds`: generations of save offered (`gen1` … `gen7`); left out: all of them. Android only. */
export type PickOptions = dialog.OpenDialogOptions & { kinds?: string[] }

type Picker = (options: PickOptions) => Promise<string[] | null>
let picker: Picker | null = null

/** Android: the list of saves that stands in for the system's file dialog (SavePicker). */
export function setPicker(p: Picker): () => void {
  picker = p
  return () => {
    picker = null
  }
}

/** Files chosen, null if the user gives up. */
export async function open({ kinds, ...options }: PickOptions): Promise<string[] | null> {
  if (isAndroid) return picker?.({ kinds, ...options }) ?? null
  const picked: string | string[] | null = await dialog.open(options)
  return typeof picked === 'string' ? [picked] : picked
}

/** Where to write. On Android: in the app, a copy can then be saved anywhere. */
export const save = async (options: dialog.SaveDialogOptions): Promise<string | null> =>
  isAndroid ? (options.defaultPath ?? null) : dialog.save(options)

/** Files dropped on the window (desktop only). Returns the function that stops listening. */
export function onDragDrop(handler: (event: { payload: DragDropEvent }) => void): () => void {
  if (isAndroid) return () => {}
  const un = getCurrentWebview().onDragDropEvent(handler)
  return () => void un.then((f) => f())
}

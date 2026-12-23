import { api, errorMessage } from '../api'
import { getT } from '../i18n'
import { isAndroid } from '../platform'

/** Android: copies a save just written to the folder chosen in the settings, if there is one. */
export async function keepCopies(
  path: string,
  backupDir: string | null | undefined,
  notify: (message: string, ok?: boolean) => void,
) {
  if (!isAndroid) return
  try {
    if (await api.keepCopies(path, backupDir ?? null)) notify(getT().mobile.copiesKept)
  } catch (e) {
    const t = getT()
    notify(t.mobile.copiesFailed(errorMessage(e, t)), false)
  }
}

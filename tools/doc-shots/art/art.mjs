// The pictures that show the app in its devices: README banner, Thor, phone, link preview.
// Usage: node tools/doc-shots/art/art.mjs   (needs Google Chrome and cwebp)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ASSETS = path.resolve(HERE, '../../../docs/assets')
const PICTURES = {
  hero: 'hero.webp',
  'thor-box': 'shots/android-thor.webp',
  phone: 'shots/android-phone.webp',
  social: 'social.png', // GitHub's link preview takes no WebP.
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokehop-art-'))
const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] })
for (const [id, file] of Object.entries(PICTURES)) {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 })
  await page.goto(`${pathToFileURL(path.join(HERE, 'art.html'))}#${id}`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const png = path.join(tmp, `${id}.png`)
  await page.locator(`#${id}`).screenshot({ path: png, omitBackground: true })
  const out = path.join(ASSETS, file)
  if (file.endsWith('.png')) fs.copyFileSync(png, out)
  else execFileSync('cwebp', ['-quiet', '-q', '88', png, '-o', out])
  await page.close()
}
await browser.close()
fs.rmSync(tmp, { recursive: true })

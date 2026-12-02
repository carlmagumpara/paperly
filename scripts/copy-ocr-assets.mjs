// Vendor Tesseract.js engine + language assets into public/ so OCR runs
// entirely offline from the app's own origin (no CDN, no user data leaves).
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nm = path.join(root, 'node_modules')
const out = path.join(root, 'public')

async function main() {
  // 1. Web Worker script
  const tesseractDir = path.join(out, 'tesseract')
  await mkdir(tesseractDir, { recursive: true })
  await copyFile(path.join(nm, 'tesseract.js', 'dist', 'worker.min.js'), path.join(tesseractDir, 'worker.min.js'))

  // 2. WASM core (all variants; tesseract.js picks per device)
  const coreSrc = path.join(nm, 'tesseract.js-core')
  const coreOut = path.join(out, 'tesseract-core')
  await mkdir(coreOut, { recursive: true })
  for (const file of await readdir(coreSrc)) {
    if (file.startsWith('tesseract-core') && (file.endsWith('.js') || file.endsWith('.wasm'))) {
      await copyFile(path.join(coreSrc, file), path.join(coreOut, file))
    }
  }

  // 3. English language data (gzipped traineddata)
  const tessdataOut = path.join(out, 'tessdata')
  await mkdir(tessdataOut, { recursive: true })
  const langSrc = path.join(nm, '@tesseract.js-data', 'eng', '4.0.0', 'eng.traineddata.gz')
  await copyFile(langSrc, path.join(tessdataOut, 'eng.traineddata.gz'))

  console.log('OCR assets copied to public/ (tesseract, tesseract-core, tessdata).')
}

main().catch((error) => {
  console.error('Failed to copy OCR assets:', error)
  process.exit(1)
})

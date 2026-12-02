import { createWorker } from 'tesseract.js'
import { getPageTextItems } from '../../lib/pdf.js'

/**
 * In-browser OCR powered by Tesseract.js (WASM). No server and no network
 * access to user documents: pages are rendered to a canvas locally and the
 * engine assets + language data are served from the app's own origin.
 */

const DEFAULT_LANGUAGE = 'eng'
const OCR_SCALE = 2.5
const MAX_OCR_DIMENSION = 4200

let workerPromise = null
let workerLanguage = null

function assetUrl(path) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
  return `${base.replace(/\/$/, '')}/${path}`
}

/** One shared Tesseract worker; recreated if the language changes. */
export async function getOcrWorker(language = DEFAULT_LANGUAGE) {
  if (workerPromise && workerLanguage === language) return workerPromise
  if (workerPromise) {
    try {
      ;(await workerPromise).terminate()
    } catch {
      /* ignore */
    }
    workerPromise = null
  }
  workerLanguage = language
  workerPromise = createWorker(language, 1, {
    workerPath: assetUrl('tesseract/worker.min.js'),
    corePath: assetUrl('tesseract-core'),
    langPath: assetUrl('tessdata'),
    gzip: true,
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: () => {},
  }).catch((error) => {
    workerPromise = null
    workerLanguage = null
    throw error
  })
  return workerPromise
}

export async function terminateOcrWorker() {
  const pending = workerPromise
  workerPromise = null
  workerLanguage = null
  if (pending) {
    try {
      ;(await pending).terminate()
    } catch {
      /* ignore */
    }
  }
}

/** Render one page, unrotated-native, to an offscreen canvas for OCR. */
export async function renderPageForOcr(pdf, pageNumber, { scale = OCR_SCALE } = {}) {
  const page = await pdf.getPage(pageNumber)
  // Native orientation renders scanned content upright for recognition.
  const baseViewport = page.getViewport({ scale: 1 })
  const maxDim = Math.max(baseViewport.width, baseViewport.height, 1)
  const safeScale = Math.max(0.5, Math.min(scale, MAX_OCR_DIMENSION / maxDim))
  const viewport = page.getViewport({ scale: safeScale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(viewport.width))
  canvas.height = Math.max(1, Math.ceil(viewport.height))
  const context = canvas.getContext('2d', { alpha: false })
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: context, viewport }).promise
  return { canvas, viewport, page }
}

/** Flatten Tesseract v6+ `blocks` output into a flat word list. */
function flattenWords(data) {
  const words = []
  const blocks = Array.isArray(data?.blocks) ? data.blocks : []
  for (const block of blocks) {
    for (const paragraph of block?.paragraphs || []) {
      for (const line of paragraph?.lines || []) {
        for (const word of line?.words || []) {
          if (word && typeof word.text === 'string' && word.text.trim() && word.bbox) words.push(word)
        }
      }
    }
  }
  return words
}

/**
 * Convert a Tesseract word box (pixels in the rendered viewport) into a raw
 * text item in PDF user space — the same shape pdf.js produces — so it can go
 * through the app's normal `mapItem` pipeline for any display rotation.
 */
export function wordToRawItem(word, viewport) {
  const { x0, y0, x1, y1 } = word.bbox
  const canvasW = viewport.width
  const canvasH = viewport.height
  const clampX = (v) => Math.min(Math.max(v, 0), canvasW)
  const clampY = (v) => Math.min(Math.max(v, 0), canvasH)
  const left = clampX(Math.min(x0, x1))
  const right = clampX(Math.max(x0, x1))
  const top = clampY(Math.min(y0, y1))
  const bottom = clampY(Math.max(y0, y1))
  if (right - left < 1 || bottom - top < 1) return null

  // Sample all four corners; with rotation a pixel rect maps to a PDF-space rect.
  const corners = [
    viewport.convertToPdfPoint(left, top),
    viewport.convertToPdfPoint(right, top),
    viewport.convertToPdfPoint(left, bottom),
    viewport.convertToPdfPoint(right, bottom),
  ]
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const pdfLeft = Math.min(...xs)
  const pdfRight = Math.max(...xs)
  const pdfBottom = Math.min(...ys)
  const pdfTop = Math.max(...ys)
  const width = Math.max(pdfRight - pdfLeft, 0.01)
  const height = Math.max(pdfTop - pdfBottom, 0.01)
  const fontSize = Math.max(height, 1)
  const str = word.text.trim()
  return {
    str,
    width,
    height,
    // Horizontal glyph on a baseline at the box bottom — matches pdf.js items.
    transform: [fontSize, 0, 0, fontSize, pdfLeft, pdfBottom],
  }
}

/** Run OCR on one rendered PDF page. */
export async function ocrPdfPage(pdf, pageNumber, { language = DEFAULT_LANGUAGE, scale = OCR_SCALE } = {}) {
  const worker = await getOcrWorker(language)
  const { canvas, viewport } = await renderPageForOcr(pdf, pageNumber, { scale })
  try {
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true })
    const words = flattenWords(data)
      .map((word) => wordToRawItem(word, viewport))
      .filter(Boolean)
    return {
      text: (data?.text || '').trim(),
      words,
      confidence: typeof data?.confidence === 'number' ? data.confidence : null,
    }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

export function ocrKey(sourceId, sourcePageIndex) {
  return `${sourceId}:${sourcePageIndex}`
}

async function pageHasPdfText(source, sourcePageIndex) {
  try {
    const items = await getPageTextItems(source.renderPdf, sourcePageIndex + 1)
    return items.length > 0
  } catch {
    return false
  }
}

/**
 * OCR every page in the document that lacks a searchable PDF text layer.
 * Returns a map keyed by `ocrKey(sourceId, sourcePageIndex)`. Sequential by
 * design (single Tesseract worker); `onProgress` receives { page, total }.
 */
export async function runOcrOnDocument(
  state,
  { language = DEFAULT_LANGUAGE, scale = OCR_SCALE, skipKeys = new Set(), onProgress } = {},
) {
  const results = {}
  const seen = new Set()
  const pages = Array.isArray(state?.pages) ? state.pages : []
  const total = pages.length
  let pageNumber = 0

  for (const page of pages) {
    pageNumber += 1
    onProgress?.({ page: pageNumber, total })
    if (page.blank) continue
    const source = state.sources?.[page.sourceId]
    if (!source?.renderPdf) continue
    const key = ocrKey(page.sourceId, page.sourcePageIndex)
    if (seen.has(key) || skipKeys.has(key)) continue
    seen.add(key)
    // Pages that already carry a PDF text layer don't need OCR.
    if (await pageHasPdfText(source, page.sourcePageIndex)) continue
    const result = await ocrPdfPage(source.renderPdf, page.sourcePageIndex + 1, { language, scale })
    results[key] = { ...result, sourceId: page.sourceId, sourcePageIndex: page.sourcePageIndex }
  }
  return results
}

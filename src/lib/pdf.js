import * as pdfjs from 'pdfjs-dist'
import { PDFDocument } from 'pdf-lib'
import { suggestFontFamily } from '../utils/pdfFonts.js'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export { pdfjs, PDFDocument }

/**
 * Load a source document with PDF.js for rendering/text extraction.
 * PDF.js may transfer the supplied buffer, so callers should pass a copy.
 */
export async function loadRenderDocument(bytes, password = '') {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    password,
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: false,
  })
  const pdf = await task.promise
  return { pdf, task }
}

/** Load a source document with pdf-lib for editing/export. */
export async function loadEditDocument(bytes) {
  return PDFDocument.load(new Uint8Array(bytes), { ignoreEncryption: true })
}

const canvasQueues = new WeakMap()

/**
 * Render one page to a canvas. Renders for the same canvas are serialized so
 * that a cancelled/zoomed render never collides with the next one.
 */
export function renderPageToCanvas(pdf, pageNumber, canvas, { scale = 1, rotation = 0 } = {}) {
  const previous = canvasQueues.get(canvas) || Promise.resolve()
  const job = previous.catch(() => {}).then(() =>
    pdf.getPage(pageNumber).then((page) => {
      const viewport = page.getViewport({ scale, rotation })
      const context = canvas.getContext('2d', { alpha: false })
      const outputScale = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(viewport.width * outputScale)
      canvas.height = Math.floor(viewport.height * outputScale)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      context.setTransform(outputScale, 0, 0, outputScale, 0, 0)
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, viewport.width, viewport.height)
      const renderTask = page.render({ canvasContext: context, viewport })
      return { renderTask, viewport, page }
    }),
  )
  canvasQueues.set(canvas, job.catch(() => {}))
  return job
}

/** Extract text items from a page for search. */
export async function getPageTextItems(pdf, pageNumber) {
  const page = await pdf.getPage(pageNumber)
  const content = await page.getTextContent()
  return content.items
    .filter((item) => typeof item.str === 'string' && item.str.trim())
    .map((item) => item.str.trim())
}

function composeTransform(m1, m2) {
  const [a1, b1, c1, d1, e1, f1] = m1
  const [a2, b2, c2, d2, e2, f2] = m2
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

/**
 * Map one raw pdf.js-style text item (`{ str, transform, width, height }` in
 * PDF user space) to a box normalised to the displayed page. OCR results can
 * reuse this with synthetic raw items.
 */
export function mapRawItemToDisplay(viewport, item, styles = null) {
  const matrix = composeTransform(viewport.transform, item.transform)
  const fontSize = Math.hypot(matrix[0], matrix[1]) || Math.hypot(matrix[2], matrix[3]) || 12
  const width = Math.max(item.width || fontSize * item.str.length * 0.5, 1)
  const height = Math.max(item.height || fontSize * 1.2, fontSize * 1.05)
  const clamp01 = (value) => Math.min(1, Math.max(0, value))
  const style = styles && item.fontName ? styles[item.fontName] : null
  return {
    text: item.str,
    fontSize,
    x: clamp01(matrix[4] / viewport.width),
    y: clamp01((matrix[5] - height) / viewport.height),
    w: clamp01(width / viewport.width),
    h: clamp01(height / viewport.height),
    fontName: item.fontName ?? null,
    // pdf.js maps to a generic family; translate to this app's supported keys.
    pdfFontFamily: style?.fontFamily ?? null,
    fontFamily: style ? suggestFontFamily(style.fontFamily) : null,
  }
}

/**
 * Searchable text items with boxes normalised to the displayed page. Used by
 * the "Edit original text" tool to place a cover and a replacement overlay.
 *
 * `extraRawItems` (synthetic pdf.js-style items, e.g. OCR results in PDF user
 * space) are used only when the page has no searchable PDF text of its own.
 */
export async function getPositionedTextItems(pdf, pageNumber, rotation = 0, extraRawItems = []) {
  const page = await pdf.getPage(pageNumber)
  const viewport = page.getViewport({ scale: 1, rotation })
  const content = await page.getTextContent()
  const native = content.items
    .filter((item) => typeof item.str === 'string' && item.str.trim() && Array.isArray(item.transform))
    .map((item) => mapRawItemToDisplay(viewport, item, content.styles))
  if (native.length) return native
  return (extraRawItems || [])
    .filter((item) => typeof item.str === 'string' && item.str.trim() && Array.isArray(item.transform))
    .map((item) => mapRawItemToDisplay(viewport, item))
}

export function isPasswordError(error) {
  return error?.name === 'PasswordException' || error?.message?.includes('password')
}

export function isRenderError(error) {
  return error?.name === 'InvalidPDFException' || error?.name === 'FormatError' || Boolean(error?.message?.includes('Invalid PDF'))
}

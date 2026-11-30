import { loadEditDocument, loadRenderDocument, isPasswordError } from '../../lib/pdf.js'
import { validatePdfFile } from '../../utils/helpers.js'
import { makeSource } from './editorModel.js'

export class PasswordRequiredError extends Error {
  constructor() {
    super('This PDF is password-protected.')
    this.name = 'PasswordRequiredError'
    this.code = 'PASSWORD'
  }
}

/** Read and validate a PDF file, preparing both render (PDF.js) and edit (pdf-lib) documents. */
export async function loadSourceFromFile(file, password = '') {
  await validatePdfFile(file)
  const bytes = await file.arrayBuffer()
  if (!bytes.byteLength) throw new Error('This file is empty.')

  const header = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 8)))
  if (!header.startsWith('%PDF-')) {
    throw new Error('This file is not a valid PDF (missing PDF header). Please check the file and try again.')
  }

  let render
  try {
    render = await loadRenderDocument(bytes.slice(0), password)
  } catch (error) {
    if (isPasswordError(error)) throw new PasswordRequiredError()
    throw new Error(`This PDF could not be opened: ${error?.message || 'the file may be damaged.'}`)
  }

  let editDoc = null
  let editError = null
  try {
    editDoc = await loadEditDocument(bytes.slice(0))
  } catch {
    editError =
      'This document uses encryption or a feature that pdf-lib cannot edit. You can view and annotate it, but exporting is unavailable.'
  }

  const pageCount = render.pdf.numPages
  const pageSizes = await Promise.all(
    Array.from({ length: pageCount }, async (_, index) => {
      const page = await render.pdf.getPage(index + 1)
      const viewWidth = page.view[2] - page.view[0]
      const viewHeight = page.view[3] - page.view[1]
      const rotation = ((page.rotate || 0) % 360 + 360) % 360
      const turned = rotation % 180 === 90
      return {
        width: turned ? viewHeight : viewWidth,
        height: turned ? viewWidth : viewHeight,
        rotation,
      }
    }),
  )

  return makeSource({
    name: file.name,
    bytes,
    renderPdf: render.pdf,
    editDoc,
    editError,
    pageCount,
    pageSizes,
  })
}

export function releaseSource(source) {
  try {
    source?.renderPdf?.destroy?.()
  } catch {
    // A document may already be destroyed by PDF.js.
  }
}

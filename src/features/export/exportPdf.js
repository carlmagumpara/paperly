import { PDFDocument, StandardFonts, LineCapStyle, degrees, rgb } from 'pdf-lib'
import { loadRenderDocument, mapRawItemToDisplay } from '../../lib/pdf.js'
import { displayDimensions, displayRectToPdf, displayToPdf, contentRotation } from '../../utils/coordinates.js'
import { isPath, supportsFill } from '../../utils/annotations.js'
import { pageDimensions, totalRotation } from '../editor/editorModel.js'

const FONT_KEYS = {
  Helvetica: { 400: StandardFonts.Helvetica, 700: StandardFonts.HelveticaBold },
  Times: { 400: StandardFonts.TimesRoman, 700: StandardFonts.TimesRomanBold },
  Courier: { 400: StandardFonts.Courier, 700: StandardFonts.CourierBold },
}

function parseColor(hex, fallback = null) {
  if (!hex || hex === 'transparent') return fallback
  const value = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(value)) return fallback
  return rgb(
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255,
  )
}

function dataUrlToBytes(src) {
  const base64 = src?.split(',')[1]
  if (!base64) throw new Error('An embedded image could not be read.')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function wrapText(text, font, size, maxWidth) {
  const lines = []
  String(text ?? '').split('\n').forEach((paragraph) => {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (!words.length) {
      lines.push('')
      return
    }
    let current = words[0]
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) current = candidate
      else {
        lines.push(current)
        current = words[i]
      }
    }
    lines.push(current)
  })
  return lines
}

export function drawTextAnnotation(page, ann, dims, rotation, font, options = {}) {
  const fontSize = Math.max(4, ann.fontSize || 14)
  const boxWidth = Math.max(ann.w * dims.width, fontSize)
  const lineHeight = fontSize * 1.25
  const lines = wrapText(ann.text, font, fontSize, boxWidth)
  const align = ann.align || 'left'

  lines.forEach((line, index) => {
    const lineWidth = font.widthOfTextAtSize(line, fontSize)
    let x = ann.x
    if (align === 'center') x += (boxWidth - lineWidth) / (2 * dims.width)
    if (align === 'right') x += (boxWidth - lineWidth) / dims.width
    const y = ann.y + (fontSize * 0.92 + index * lineHeight) / dims.height
    const mapped = displayToPdf(x, y, dims, rotation)
    page.drawText(line, {
      x: mapped.x,
      y: mapped.y,
      size: fontSize,
      font,
      color: parseColor(ann.color, rgb(0, 0, 0)),
      opacity: ann.opacity ?? 1,
      rotate: degrees(contentRotation(rotation)),
      maxWidth: undefined,
      ...options,
    })
  })
}

function drawPath(page, ann, dims, rotation) {
  const points = (ann.points || []).map((point) => displayToPdf(point.x, point.y, dims, rotation))
  const color = parseColor(ann.color, rgb(0, 0, 0))
  const thickness = Math.max(0.5, ann.strokeWidth || 2)
  for (let i = 1; i < points.length; i += 1) {
    page.drawLine({
      start: points[i - 1],
      end: points[i],
      thickness,
      color,
      opacity: ann.opacity ?? 1,
      capStyle: LineCapStyle.Round,
      joinStyle: LineCapStyle.Round,
    })
  }
}

async function drawAnnotation(page, ann, dims, rotation, cache) {
  if (ann.opacity === 0) return
  const type = ann.type
  const fontKey = FONT_KEYS[ann.fontFamily] || FONT_KEYS.Helvetica
  const font = await cache.getFont(fontKey[ann.fontWeight === 700 ? 700 : 400])

  if (type === 'text' || type === 'date') {
    drawTextAnnotation(page, ann, dims, rotation, font)
    return
  }

  if (type === 'stamp') {
    const rect = displayRectToPdf(ann, dims, rotation)
    page.drawRectangle({
      ...rect,
      borderColor: parseColor(ann.stroke, rgb(0.85, 0.15, 0.15)),
      borderWidth: ann.strokeWidth || 2,
      opacity: ann.opacity ?? 1,
    })
    drawTextAnnotation(page, { ...ann, align: 'center' }, dims, rotation, font)
    return
  }

  if (type === 'note') {
    const rect = displayRectToPdf(ann, dims, rotation)
    page.drawRectangle({
      ...rect,
      color: parseColor(ann.fill, rgb(0.99, 0.9, 0.25)),
      borderColor: parseColor(ann.stroke, rgb(0.7, 0.55, 0.1)),
      borderWidth: 1,
      opacity: ann.opacity ?? 1,
    })
    const noteX = ann.x > 0.5 ? ann.x - 0.3 : ann.x + ann.w + 0.012
    const noteY = ann.y
    drawTextAnnotation(
      page,
      { ...ann, x: noteX, y: noteY, w: 0.29, fontSize: 10, fontWeight: 400, color: '#1f2937' },
      dims,
      rotation,
      font,
    )
    return
  }

  if (type === 'redact') {
    const rect = displayRectToPdf(ann, dims, rotation)
    page.drawRectangle({
      ...rect,
      color: parseColor(ann.fill, rgb(1, 1, 1)),
      opacity: ann.opacity ?? 1,
    })
    return
  }

  if (type === 'rect' || type === 'ellipse') {
    const rect = displayRectToPdf(ann, dims, rotation)
    const options = {
      color: supportsFill(type) && ann.fill !== 'transparent' ? parseColor(ann.fill) : undefined,
      opacity: ann.opacity ?? 1,
      borderWidth: ann.strokeWidth || 0,
      borderColor: parseColor(ann.stroke, rgb(0.1, 0.4, 0.9)),
    }
    if (type === 'rect') page.drawRectangle({ ...rect, ...options })
    else
      page.drawEllipse({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        xScale: Math.max(rect.width / 2, 0.1),
        yScale: Math.max(rect.height / 2, 0.1),
        ...options,
      })
    return
  }

  if (isPath(type)) {
    drawPath(page, ann, dims, rotation)
    return
  }

  if (type === 'image' || type === 'signature') {
    if (!ann.src) return
    try {
      const isJpeg = ann.src.startsWith('data:image/jpeg')
      let image = cache.images.get(ann.src)
      if (!image) {
        const bytes = dataUrlToBytes(ann.src)
        image = isJpeg ? await cache.doc.embedJpg(bytes) : await cache.doc.embedPng(bytes)
        cache.images.set(ann.src, image)
      }
      // The bottom-left corner in display space, mapped back to unrotated PDF space.
      const corner = displayToPdf(ann.x, ann.y + ann.h, dims, rotation)
      page.drawImage(image, {
        x: corner.x,
        y: corner.y,
        width: Math.max(ann.w * dims.width, 1),
        height: Math.max(ann.h * dims.height, 1),
        rotate: degrees(contentRotation(rotation)),
        opacity: ann.opacity ?? 1,
      })
    } catch (error) {
      console.error('Failed to embed image:', error)
    }
  }
}

/**
 * Build a PDF from editor state. `pageIndices` selects a subset of state.pages.
 * Annotations are drawn into pdf-lib's unrotated coordinate space using the
 * same normalized display coordinates the editor uses on screen.
 */
/** Build a pdf.js-style viewport object for a pdf-lib page + total rotation. */
function pdfViewportFor(display, rotation) {
  const W = display.width
  const H = display.height
  const r = ((rotation % 360) + 360) % 360
  const transform =
    r === 90 ? [0, 1, 1, 0, 0, 0] : r === 180 ? [-1, 0, 0, 1, W, 0] : r === 270 ? [0, -1, -1, 0, W, H] : [1, 0, 0, -1, 0, H]
  return { width: W, height: H, transform }
}

export async function buildPdf(state, { pageIndices, includeAnnotations = true, onProgress, ocrResults, embedOcr = true } = {}) {
  const out = await PDFDocument.create()
  const indices = pageIndices || state.pages.map((_, index) => index)
  if (!indices.length) throw new Error('There are no pages to export.')

  const fonts = new Map()
  const cache = {
    doc: out,
    images: new Map(),
    getFont: async (key) => {
      if (!fonts.has(key)) fonts.set(key, await out.embedFont(key, { subset: false }))
      return fonts.get(key)
    },
  }

  const total = indices.length
  for (let position = 0; position < total; position += 1) {
    const index = indices[position]
    const record = state.pages[index]
    if (!record) continue
    let page

    if (record.blank) {
      page = out.addPage([record.blank.width, record.blank.height])
    } else {
      const source = state.sources[record.sourceId]
      if (!source?.editDoc) {
        throw new Error(
          source?.editError ||
            'This document cannot be exported because its source file could not be loaded for editing.',
        )
      }
      // Copy a fresh object for every output slot: duplicates must remain
      // independent so rotation and overlays never leak between pages.
      const [sourcePage] = await out.copyPages(source.editDoc, [record.sourcePageIndex])
      page = out.addPage(sourcePage)
    }

    const baseRotation = page.getRotation().angle
    const rotation = (((baseRotation + record.rotation) % 360) + 360) % 360
    page.setRotation(degrees(rotation))

    if (includeAnnotations && record.annotations?.length) {
      const dims = {
        width: page.getWidth(),
        height: page.getHeight(),
      }
      const display = displayDimensions(dims, rotation)
      for (const annotation of record.annotations) {
        await drawAnnotation(page, annotation, display, rotation, cache)
      }
    }

    // Embed an invisible OCR text layer for scanned pages (searchable PDF).
    if (embedOcr && ocrResults && !record.blank) {
      const ocr = ocrResults[`${record.sourceId}:${record.sourcePageIndex}`]
      if (ocr?.words?.length) {
        const dims = { width: page.getWidth(), height: page.getHeight() }
        const display = displayDimensions(dims, rotation)
        const viewport = pdfViewportFor(display, rotation)
        const font = await cache.getFont(StandardFonts.Helvetica)
        for (const raw of ocr.words) {
          if (typeof raw?.str !== 'string' || !raw.str.trim() || !Array.isArray(raw.transform)) continue
          const mapped = mapRawItemToDisplay(viewport, raw)
          drawTextAnnotation(
            page,
            {
              text: mapped.text,
              x: mapped.x,
              y: mapped.y,
              w: mapped.w,
              h: mapped.h,
              fontSize: Math.max(1, mapped.fontSize),
              fontFamily: 'Helvetica',
              fontWeight: 400,
              align: 'left',
              color: '#000000',
            },
            display,
            rotation,
            font,
            { opacity: 0 },
          )
        }
      }
    }

    onProgress?.(Math.round(((position + 1) / total) * 90))
  }

  onProgress?.(95)
  const bytes = await out.save()
  onProgress?.(100)
  return bytes
}

/** Exported pages can be reopened with PDF.js — useful for verification in tests. */
export async function verifyPdfBytes(bytes) {
  const { pdf, task } = await loadRenderDocument(bytes.slice(0))
  const count = pdf.numPages
  await task.destroy()
  return count
}

export { pageDimensions, totalRotation }

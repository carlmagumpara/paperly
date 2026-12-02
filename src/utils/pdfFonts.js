import { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream } from 'pdf-lib'

/**
 * Font inspection for PDFs.
 *
 * A PDF does not have one document-wide font; fonts are declared per page in
 * `/Resources` → `/Font`. Each entry has an internal `/BaseFont` name, a
 * `/Subtype` (Type1, TrueType, Type0/CID, Type3…), `/Encoding`, and a
 * `/FontDescriptor`. The font program may or may not be embedded
 * (`/FontFile`, `/FontFile2`, `/FontFile3`); non-embedded fonts are
 * substituted by the viewer. Embedded fonts are often subsetted with a
 * `ABCDEF+` prefix. Composite (Type0) fonts nest the real font under
 * `/DescendantFonts`. Scanned pages have no fonts at all.
 */

/** Font programs may be keyed by any of these in `/FontDescriptor`. */
const FONT_FILE_KEYS = [
  ['FontFile', 'Type1'],
  ['FontFile2', 'TrueType'],
  ['FontFile3', 'CFF/OpenType'],
]

/** Embedded subsets are prefixed with six uppercase letters + `+`. */
const SUBSET_PREFIX = /^[A-Z]{6}\+/

/** PDF `/FontFamily` names used by this app (see FONT_KEYS in exportPdf.js). */
export const SUPPORTED_FONT_FAMILIES = ['Helvetica', 'Times', 'Courier']

function nameValue(obj) {
  return obj instanceof PDFName ? obj.decodeText() : undefined
}

/** Strip the `ABCDEF+` subset tag, e.g. `ABCDEF+ArialMT` → `ArialMT`. */
export function stripSubsetPrefix(name) {
  return name ? name.replace(SUBSET_PREFIX, '') : name
}

function encodingInfo(fontDict) {
  const enc = fontDict.lookup(PDFName.of('Encoding'))
  if (!enc) return null
  if (enc instanceof PDFName) return nameValue(enc) || null
  if (enc instanceof PDFDict) {
    const baseEncoding = nameValue(enc.lookup(PDFName.of('BaseEncoding'))) || null
    const differences = enc.lookupMaybe(PDFName.of('Differences'), PDFArray)
    return { type: 'custom', baseEncoding, differences: differences ? differences.size() : 0 }
  }
  return 'custom'
}

function embeddedInfo(descriptor) {
  if (!descriptor) return { embeddedFontFile: null, embeddedFormat: null }
  for (const [key, format] of FONT_FILE_KEYS) {
    const stream = descriptor.lookupMaybe(PDFName.of(key), PDFStream)
    if (stream) {
      const subtype = nameValue(stream.dict.lookup(PDFName.of('Subtype')))
      return { embeddedFontFile: key, embeddedFormat: subtype || format }
    }
  }
  return { embeddedFontFile: null, embeddedFormat: null }
}

function fontInfo(fontDict, resourceName) {
  const baseFont = nameValue(fontDict.lookup(PDFName.of('BaseFont'))) || null
  const subtype = nameValue(fontDict.lookup(PDFName.of('Subtype'))) || null
  const descriptor = fontDict.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict)
  const own = embeddedInfo(descriptor)

  const descendantFonts = []
  const descendants = fontDict.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray)
  if (descendants) {
    for (let i = 0; i < descendants.size(); i += 1) {
      const child = descendants.lookupMaybe(i, PDFDict)
      if (child) descendantFonts.push(fontInfo(child, null))
    }
  }

  // For composite (Type0) fonts the font file lives on the descendant font.
  const nested = descendantFonts.find((d) => d.embeddedFontFile)
  const embeddedFontFile = own.embeddedFontFile || nested?.embeddedFontFile || null
  const embeddedFormat = own.embeddedFormat || nested?.embeddedFormat || null

  return {
    resourceName: resourceName ?? null,
    baseFont,
    name: stripSubsetPrefix(baseFont),
    subset: baseFont ? SUBSET_PREFIX.test(baseFont) : false,
    subtype,
    encoding: encodingInfo(fontDict),
    embedded: Boolean(embeddedFontFile),
    embeddedFontFile,
    embeddedFormat,
    descriptorFontName: descriptor ? nameValue(descriptor.lookup(PDFName.of('FontName'))) || null : null,
    descendantFonts,
  }
}

/** List every font declared on one page. `page` is a pdf-lib `PDFPage`. */
export function listFontsOnPage(page) {
  const fonts = page.node.Resources()?.lookupMaybe(PDFName.Font, PDFDict)
  if (!fonts) return []
  const result = []
  for (const key of fonts.keys()) {
    const fontDict = fonts.lookupMaybe(key, PDFDict)
    if (fontDict) result.push(fontInfo(fontDict, nameValue(key) || null))
  }
  return result
}

function uniqueKey(font) {
  return [font.baseFont, font.subtype, font.embeddedFontFile, JSON.stringify(font.encoding)].join('|')
}

/**
 * List all fonts used in a pdf-lib `PDFDocument`.
 * Returns `{ pages, fonts }`: per-page lists plus a de-duplicated summary.
 */
export function listPdfFonts(doc) {
  const pages = doc.getPages().map((page, index) => ({
    pageNumber: index + 1,
    fonts: listFontsOnPage(page),
  }))
  const seen = new Map()
  for (const page of pages) {
    for (const font of page.fonts) {
      const key = uniqueKey(font)
      if (!seen.has(key)) seen.set(key, { ...font, pages: [page.pageNumber] })
      else seen.get(key).pages.push(page.pageNumber)
    }
  }
  return { pages, fonts: [...seen.values()] }
}

/** Convenience: load raw PDF bytes and list fonts. */
export async function listPdfFontsFromBytes(bytes, { ignoreEncryption = true } = {}) {
  const doc = await PDFDocument.load(new Uint8Array(bytes), { ignoreEncryption })
  return listPdfFonts(doc)
}

/**
 * Map a font name (raw `/BaseFont` or pdf.js generic family) to one of this
 * app's supported editing families. Falls back to Helvetica.
 */
export function suggestFontFamily(nameOrFamily) {
  const value = stripSubsetPrefix(String(nameOrFamily || '')).toLowerCase()
  if (!value) return 'Helvetica'
  // monospace first, then sans before serif ("sans-serif" contains "serif")
  if (value.includes('monospace') || value.includes('mono') || value.includes('courier') || value.includes('consolas')) {
    return 'Courier'
  }
  if (value.includes('sans')) return 'Helvetica'
  if (value.includes('serif') || value.includes('times') || value.includes('roman') || value.includes('georgia') || value.includes('garamond')) {
    return 'Times'
  }
  return 'Helvetica'
}

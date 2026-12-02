import { createAnnotation } from '../../utils/annotations.js'
import { clamp } from '../../utils/helpers.js'

/** Pick the smallest searchable text box containing the clicked point. */
export function findTextItemAtPoint(items = [], point) {
  let match = null
  for (const item of items) {
    const inside =
      point.x >= item.x - 0.002 &&
      point.x <= item.x + item.w + 0.002 &&
      point.y >= item.y - 0.004 &&
      point.y <= item.y + item.h + 0.004
    if (!inside) continue
    const area = item.w * item.h
    if (!match || area < match.area) match = { item, area }
  }
  return match?.item || null
}

/**
 * Build a white cover over an existing text run plus a real text overlay that
 * can be edited, moved and styled. Added in this order so the replacement
 * paints above the cover in both the editor and the exported PDF.
 */
export function makeTextReplacement(item, displayedPage) {
  const padX = (item.fontSize * 0.14) / displayedPage.width
  const padY = (item.fontSize * 0.28) / displayedPage.height
  const cover = createAnnotation('redact', {
    x: clamp(item.x - padX, 0, 1),
    y: clamp(item.y - padY, 0, 1),
    w: clamp(item.w + padX * 2, 0.006, 1),
    h: clamp(item.h + padY * 2, 0.006, 1),
    fill: '#ffffff',
    stroke: 'transparent',
    strokeWidth: 0,
    opacity: 1,
  })
  const replacement = createAnnotation('text', {
    text: '',
    x: item.x,
    y: clamp(item.y - padY, 0, 1),
    w: clamp(
      Math.max(item.w * 2.2, (item.text.length * item.fontSize * 0.58) / displayedPage.width),
      0.04,
      0.9,
    ),
    h: clamp(item.h + padY * 2, 0.012, 0.9),
    fontSize: Math.round(item.fontSize * 10) / 10,
    fontFamily: item.fontFamily || 'Helvetica',
    fontWeight: 400,
    align: 'left',
    color: '#0f172a',
    source: 'replacement',
  })
  // createAnnotation resets `text` for new text boxes — restore the original.
  replacement.text = item.text
  return [cover, replacement]
}

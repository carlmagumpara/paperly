import { DEFAULT_ANNOTATION, HIGHLIGHT_COLORS, NOTE_TEXT, STAMP_TEXT } from './constants.js'
import { formatDate, uid } from './helpers.js'

const SHAPE_TYPES = new Set(['rect', 'ellipse', 'line'])
const PATH_TYPES = new Set(['line', 'freehand', 'highlight', 'underline', 'strikethrough'])

export function isShape(type) {
  return SHAPE_TYPES.has(type)
}

export function isPath(type) {
  return PATH_TYPES.has(type)
}

export function hasBox(type) {
  return !isPath(type) || type === 'line'
}

export function supportsFill(type) {
  return type === 'rect' || type === 'ellipse' || type === 'redact'
}

export function supportsStroke(type) {
  return type === 'rect' || type === 'ellipse' || type === 'line' || type === 'freehand'
}

export function supportsText(type) {
  return ['text', 'note', 'stamp', 'date'].includes(type)
}

export function createAnnotation(type, data = {}) {
  const annotation = {
    id: uid('ann'),
    type,
    x: 0.1,
    y: 0.1,
    w: 0.18,
    h: 0.06,
    points: [],
    ...DEFAULT_ANNOTATION,
    ...data,
  }
  if (type === 'highlight') {
    annotation.color = HIGHLIGHT_COLORS[0]
    annotation.opacity = 0.42
    annotation.strokeWidth = 10
  }
  if (type === 'underline' || type === 'strikethrough') {
    annotation.color = '#e11d48'
    annotation.strokeWidth = 2
  }
  if (type === 'note') {
    annotation.text = NOTE_TEXT
    annotation.w = 0.045
    annotation.h = 0.045
    annotation.fill = '#fde047'
  }
  if (type === 'stamp') {
    annotation.text = STAMP_TEXT
    annotation.color = '#dc2626'
    annotation.fontSize = 28
    annotation.fontWeight = 700
    annotation.w = 0.34
    annotation.h = 0.09
    annotation.stroke = '#dc2626'
    annotation.strokeWidth = 3
  }
  if (type === 'date') {
    annotation.text = formatDate()
    annotation.fontSize = 14
    annotation.w = 0.22
    annotation.h = 0.05
  }
  if (type === 'text') {
    annotation.text = ''
    annotation.color = '#0f172a'
  }
  return annotation
}

export function annotationBounds(annotation) {
  if (isPath(annotation.type) && annotation.points?.length) {
    const xs = annotation.points.map((p) => p.x)
    const ys = annotation.points.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
  }
  return { x: annotation.x, y: annotation.y, w: annotation.w, h: annotation.h }
}

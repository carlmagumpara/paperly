import { clamp01 } from './helpers.js'

/** Normalized pointer position (0..1) relative to a displayed page rectangle. */
export function pointFromEvent(event, rect) {
  return {
    x: clamp01((event.clientX - rect.left) / rect.width),
    y: clamp01((event.clientY - rect.top) / rect.height),
  }
}

export function normalizedRect(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  }
}

export function translatePoints(points, dx, dy) {
  return points.map((point) => ({ x: clamp01(point.x + dx), y: clamp01(point.y + dy) }))
}

export function translateRect(rect, dx, dy, bounds = { w: 1, h: 1 }) {
  return {
    ...rect,
    x: clamp01(rect.x + dx),
    y: clamp01(rect.y + dy),
    w: Math.min(rect.w, bounds.w),
    h: Math.min(rect.h, bounds.h),
  }
}

export function displayDimensions(page, rotation = 0) {
  const turned = ((rotation % 180) + 180) % 180 === 90
  return {
    width: turned ? page.height : page.width,
    height: turned ? page.width : page.height,
  }
}

/**
 * Map a normalized point on the *displayed* (rotated) page to the unrotated
 * PDF user-space coordinates used by pdf-lib. Origin is top-left in, origin
 * is bottom-left out. `rotation` is the clockwise page rotation in degrees.
 */
export function displayToPdf(nx, ny, page, rotation = 0) {
  const r = ((rotation % 360) + 360) % 360
  const { width: W, height: H } = page
  switch (r) {
    case 90:
      return { x: ny * W, y: nx * H }
    case 180:
      return { x: (1 - nx) * W, y: ny * H }
    case 270:
      return { x: (1 - ny) * W, y: (1 - nx) * H }
    default:
      return { x: nx * W, y: (1 - ny) * H }
  }
}

/** Map a normalized displayed rectangle to an unrotated pdf-lib rectangle. */
export function displayRectToPdf(rect, page, rotation = 0) {
  const topLeft = displayToPdf(rect.x, rect.y, page, rotation)
  const bottomRight = displayToPdf(rect.x + rect.w, rect.y + rect.h, page, rotation)
  return {
    x: Math.min(topLeft.x, bottomRight.x),
    y: Math.min(topLeft.y, bottomRight.y),
    width: Math.abs(bottomRight.x - topLeft.x),
    height: Math.abs(bottomRight.y - topLeft.y),
  }
}

/** Rotation (counter-clockwise, pdf-lib) that keeps drawn content upright. */
export function contentRotation(pageRotation = 0) {
  return ((pageRotation % 360) + 360) % 360
}

import { uid } from '../../utils/helpers.js'

export function makeSource({ name, bytes, renderPdf, editDoc, pageCount, pageSizes, editError }) {
  return {
    id: uid('src'),
    name,
    bytes,
    renderPdf,
    editDoc,
    editError,
    pageCount,
    pageSizes,
  }
}

export function makePage({ sourceId, sourcePageIndex, rotation = 0, annotations = [], blank }) {
  return {
    id: uid('page'),
    sourceId,
    sourcePageIndex,
    rotation: ((rotation % 360) + 360) % 360,
    annotations,
    blank: blank || null,
  }
}

export function makeBlankPage(width = 612, height = 792) {
  return makePage({ sourceId: 'blank', sourcePageIndex: -1, blank: { width, height } })
}

export function pageDimensions(state, page) {
  if (page.blank) return { width: page.blank.width, height: page.blank.height, rotation: 0 }
  const source = state.sources[page.sourceId]
  const size = source?.pageSizes?.[page.sourcePageIndex] || { width: 612, height: 792, rotation: 0 }
  return size
}

export function totalRotation(state, page) {
  const base = pageDimensions(state, page).rotation || 0
  return ((base + page.rotation) % 360 + 360) % 360
}

export function updatePage(state, pageId, updater) {
  return {
    ...state,
    pages: state.pages.map((page) => (page.id === pageId ? updater(page) : page)),
  }
}

export function replaceAnnotations(state, pageId, annotations) {
  return updatePage(state, pageId, (page) => ({ ...page, annotations }))
}

export function addAnnotations(state, pageId, annotations) {
  return updatePage(state, pageId, (page) => ({
    ...page,
    annotations: [...page.annotations, ...annotations],
  }))
}

export function removeAnnotations(state, pageId, ids) {
  return updatePage(state, pageId, (page) => ({
    ...page,
    annotations: page.annotations.filter((ann) => !ids.includes(ann.id)),
  }))
}

export function reorderPages(state, fromIndex, toIndex) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return state
  const pages = [...state.pages]
  const [moved] = pages.splice(fromIndex, 1)
  pages.splice(toIndex, 0, moved)
  return { ...state, pages }
}

export function removePages(state, ids) {
  if (!ids.length) return state
  const idSet = new Set(ids)
  return { ...state, pages: state.pages.filter((page) => !idSet.has(page.id)) }
}

export function duplicatePages(state, ids) {
  if (!ids.length) return state
  const idSet = new Set(ids)
  const pages = []
  state.pages.forEach((page) => {
    pages.push(page)
    if (idSet.has(page.id)) {
      pages.push({
        ...page,
        id: uid('page'),
        annotations: page.annotations.map((ann) => ({ ...ann, id: uid('ann'), points: ann.points?.map((p) => ({ ...p })) })),
      })
    }
  })
  return { ...state, pages }
}

export function rotatePages(state, ids, delta) {
  if (!ids.length) return state
  const idSet = new Set(ids)
  return {
    ...state,
    pages: state.pages.map((page) =>
      idSet.has(page.id)
        ? { ...page, rotation: ((page.rotation + delta) % 360 + 360) % 360 }
        : page,
    ),
  }
}

export function appendPages(state, pages, atIndex = state.pages.length) {
  const next = [...state.pages]
  next.splice(atIndex, 0, ...pages)
  return { ...state, pages: next }
}

export function documentMetadata(state) {
  const count = state.pages.length
  const sizes = state.pages.map((page) => pageDimensions(state, page))
  const rotations = state.pages.map((page) => totalRotation(state, page))
  const first = sizes[0] || { width: 612, height: 792 }
  return {
    pageCount: count,
    dimensions: `${Math.round(first.width)} × ${Math.round(first.height)} pt`,
    pageSize: count ? `${(first.width / 72).toFixed(1)} × ${(first.height / 72).toFixed(1)} in` : '—',
    rotations,
    uniqueSizes: [...new Set(sizes.map((size) => `${Math.round(size.width)}×${Math.round(size.height)}`))],
  }
}

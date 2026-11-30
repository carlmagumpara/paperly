import { MAX_FILE_SIZE } from './constants.js'

let idCounter = 0

export function uid(prefix = 'id') {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function clamp01(value) {
  return clamp(value, 0, 1)
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** index
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

export function formatDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function safeName(name) {
  return (name || 'document')
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .slice(0, 100) || 'document'
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Give the browser time to start the download before releasing the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Could not read the selected file.'))
    reader.readAsDataURL(file)
  })
}

export async function validatePdfFile(file) {
  if (!file) throw new Error('No file was selected.')
  if (file.size === 0) throw new Error('This file is empty. Please choose a different file.')
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`This file is too large (${formatBytes(file.size)}). The limit is ${formatBytes(MAX_FILE_SIZE)}.`)
  }
  const namedPdf = /\.pdf$/i.test(file.name || '')
  const typedPdf = file.type === 'application/pdf' || file.type === ''
  if (!namedPdf || !typedPdf) {
    throw new Error('Only PDF files are supported. Please choose a file with a .pdf extension.')
  }
  return file
}

export function parsePageRanges(input, totalPages) {
  const ranges = []
  const text = (input || '').trim()
  if (!text) return ranges
  for (const part of text.split(/[\s,]+/)) {
    if (!part) continue
    const match = part.match(/^(\d+)(?:-(\d+))?$/)
    if (!match) throw new Error(`"${part}" is not a valid page range.`)
    const start = Number(match[1])
    const end = match[2] ? Number(match[2]) : start
    if (start < 1 || end < start) throw new Error(`Invalid page range: "${part}".`)
    if (start > totalPages) throw new Error(`Page ${start} does not exist (document has ${totalPages} pages).`)
    ranges.push({ start: start - 1, end: Math.min(end, totalPages) - 1 })
  }
  return ranges.sort((a, b) => a.start - b.start)
}

export function rangesToIndices(ranges) {
  const indices = []
  for (const { start, end } of ranges) {
    for (let i = start; i <= end; i += 1) {
      if (!indices.includes(i)) indices.push(i)
    }
  }
  return indices
}

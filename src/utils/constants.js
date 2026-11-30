export const MAX_FILE_SIZE = 60 * 1024 * 1024

export const TOOLS = [
  { id: 'select', label: 'Select', shortcut: 'V' },
  { id: 'text', label: 'Text', shortcut: 'T' },
  { id: 'editText', label: 'Edit original text', shortcut: 'M' },
  { id: 'highlight', label: 'Highlight', shortcut: 'H' },
  { id: 'underline', label: 'Underline', shortcut: 'U' },
  { id: 'strikethrough', label: 'Strikethrough', shortcut: 'S' },
  { id: 'rect', label: 'Rectangle', shortcut: 'R' },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O' },
  { id: 'line', label: 'Line', shortcut: 'L' },
  { id: 'freehand', label: 'Draw', shortcut: 'D' },
  { id: 'note', label: 'Sticky note', shortcut: 'N' },
  { id: 'image', label: 'Image', shortcut: 'I' },
  { id: 'signature', label: 'Signature', shortcut: 'G' },
  { id: 'stamp', label: 'Stamp', shortcut: 'P' },
  { id: 'date', label: 'Date', shortcut: 'E' },
]

export const FONT_FAMILIES = [
  { value: 'Helvetica', label: 'Helvetica', pdfFont: 'Helvetica' },
  { value: 'Times', label: 'Times New Roman', pdfFont: 'TimesRoman' },
  { value: 'Courier', label: 'Courier (monospace)', pdfFont: 'Courier' },
]

export const FONT_WEIGHTS = [
  { value: 400, label: 'Regular', suffix: '' },
  { value: 700, label: 'Bold', suffix: 'Bold' },
]

export const TEXT_ALIGNMENTS = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

export const COLOR_PRESETS = [
  '#0f172a',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#ffffff',
]

export const HIGHLIGHT_COLORS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fecdd3', '#e9d5ff']

export const DEFAULT_ANNOTATION = {
  text: '',
  fontFamily: 'Helvetica',
  fontSize: 14,
  fontWeight: 400,
  align: 'left',
  color: '#0f172a',
  fill: 'transparent',
  stroke: '#2563eb',
  opacity: 1,
  strokeWidth: 2,
}

export const NOTE_TEXT = 'Add a note…'
export const STAMP_TEXT = 'APPROVED'

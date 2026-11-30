import React from 'react'
import {
  CalendarDays,
  Circle,
  Highlighter,
  Image as ImageIcon,
  MessageSquareText,
  Minus,
  MousePointer2,
  PenLine,
  Pencil,
  Redo2,
  Square,
  Stamp,
  Strikethrough,
  TextCursorInput,
  Trash2,
  Type,
  Underline,
  Undo2,
} from 'lucide-react'
import { Tooltip } from '../../components/Tooltip.jsx'
import { cn } from '../../lib/cn.js'
import { TOOLS } from '../../utils/constants.js'

const ICONS = {
  select: MousePointer2,
  text: Type,
  editText: TextCursorInput,
  highlight: Highlighter,
  underline: Underline,
  strikethrough: Strikethrough,
  rect: Square,
  ellipse: Circle,
  line: Minus,
  freehand: Pencil,
  note: MessageSquareText,
  image: ImageIcon,
  signature: PenLine,
  stamp: Stamp,
  date: CalendarDays,
}

const GROUPS = [
  ['select'],
  ['text', 'editText', 'note', 'stamp', 'date'],
  ['highlight', 'underline', 'strikethrough'],
  ['rect', 'ellipse', 'line', 'freehand'],
  ['image', 'signature'],
]

export function AnnotationToolbar({
  activeTool,
  onToolChange,
  onCustomTool,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onDelete,
  canDelete,
  orientation = 'vertical',
  className,
}) {
  const horizontal = orientation === 'horizontal'
  const renderTool = (toolId) => {
    const tool = TOOLS.find((item) => item.id === toolId)
    const Icon = ICONS[toolId]
    const isCustom = ['image', 'signature'].includes(toolId)
    return (
      <Tooltip key={toolId} label={`${tool?.label || toolId} (${tool?.shortcut || ''})`} position={horizontal ? 'bottom' : 'right'}>
        <button
          type="button"
          aria-label={tool?.label}
          aria-pressed={activeTool === toolId}
          onClick={() => (isCustom ? onCustomTool?.(toolId) : onToolChange?.(toolId))}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors',
            activeTool === toolId
              ? 'bg-brand-600 text-white shadow-sm dark:bg-brand-500 dark:text-slate-950'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
          )}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </Tooltip>
    )
  }

  return (
    <aside
      aria-label="Annotation tools"
      className={cn(
        'scrollbar-thin flex shrink-0 items-center gap-1 bg-white dark:bg-slate-900',
        horizontal
          ? 'h-12 w-full overflow-x-auto border-b border-slate-200 px-2 dark:border-slate-800'
          : 'h-full w-14 flex-col overflow-y-auto border-r border-slate-200 py-3 dark:border-slate-800',
        className,
      )}
    >
      {GROUPS.map((group, index) => (
        <React.Fragment key={index}>
          {index > 0 && (
            <div className={cn('shrink-0 bg-slate-200 dark:bg-slate-700', horizontal ? 'mx-1 h-6 w-px' : 'my-1 h-px w-6')} />
          )}
          {group.map(renderTool)}
        </React.Fragment>
      ))}
      <div className={cn('shrink-0 bg-slate-200 dark:bg-slate-700', horizontal ? 'mx-1 h-6 w-px' : 'my-1 h-px w-6')} />
      <Tooltip label="Undo (Ctrl+Z)" position={horizontal ? 'bottom' : 'right'}>
        <button
          type="button"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={onUndo}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <Undo2 className="h-[18px] w-[18px]" />
        </button>
      </Tooltip>
      <Tooltip label="Redo (Ctrl+Shift+Z)" position={horizontal ? 'bottom' : 'right'}>
        <button
          type="button"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={onRedo}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <Redo2 className="h-[18px] w-[18px]" />
        </button>
      </Tooltip>
      <Tooltip label="Delete selected (Delete)" position={horizontal ? 'bottom' : 'right'}>
        <button
          type="button"
          aria-label="Delete selected annotation"
          disabled={!canDelete}
          onClick={onDelete}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-red-900/30"
        >
          <Trash2 className="h-[18px] w-[18px]" />
        </button>
      </Tooltip>
    </aside>
  )
}

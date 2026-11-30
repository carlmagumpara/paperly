import React from 'react'
import { Check, Copy, GripVertical, RotateCw, Trash2 } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { displayDimensions } from '../../utils/coordinates.js'
import { useCanvasRender } from './useCanvasRender.js'
import { useInView } from './useInView.js'

const THUMB_WIDTH = 122

export function PageThumbnail({
  page,
  index,
  source,
  pageSize,
  rotation,
  selected,
  onSelect,
  onDragStart,
  onDragOver,
  onDrop,
  onRotate,
  onDuplicate,
  onDelete,
}) {
  const { ref: wrapperRef, inView } = useInView({ rootMargin: '300px 0px' })
  const display = displayDimensions(pageSize, rotation)
  const scale = THUMB_WIDTH / display.width
  const { canvasRef, status } = useCanvasRender({
    pdf: page.blank ? null : source?.renderPdf,
    pageNumber: page.blank ? null : page.sourcePageIndex + 1,
    rotation,
    scale,
    enabled: inView && !page.blank,
  })

  return (
    <div
      ref={wrapperRef}
      draggable
      onDragStart={(event) => onDragStart?.(event, index)}
      onDragOver={(event) => onDragOver?.(event, index)}
      onDrop={(event) => onDrop?.(event, index)}
      onClick={(event) => onSelect?.(index, event)}
      className={cn(
        'group relative rounded-lg border-2 p-1.5 transition-colors',
        selected
          ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
          : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700',
      )}
    >
      <div className="relative mx-auto overflow-hidden bg-white shadow-sm ring-1 ring-slate-900/10" style={{ width: THUMB_WIDTH, height: Math.max(display.height * scale, 20) }}>
        {page.blank ? (
          <div className="checkerboard h-full w-full" />
        ) : (
          <canvas ref={canvasRef} className="block" />
        )}
        {status === 'loading' && inView && <div className="absolute inset-0 animate-pulse bg-slate-100" />}
        {selected && (
          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-white">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
        )}
        <span className="absolute bottom-1 left-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
          {index + 1}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between px-0.5">
        <GripVertical className="h-3.5 w-3.5 cursor-grab text-slate-300 group-hover:text-slate-500 dark:text-slate-600" />
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            title="Rotate page"
            aria-label={`Rotate page ${index + 1}`}
            onClick={(event) => {
              event.stopPropagation()
              onRotate?.(index)
            }}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <RotateCw className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Duplicate page"
            aria-label={`Duplicate page ${index + 1}`}
            onClick={(event) => {
              event.stopPropagation()
              onDuplicate?.(index)
            }}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Delete page"
            aria-label={`Delete page ${index + 1}`}
            onClick={(event) => {
              event.stopPropagation()
              onDelete?.(index)
            }}
            className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/40"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  )
}

import React from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { displayDimensions } from '../../utils/coordinates.js'
import { AnnotationLayer } from '../annotations/AnnotationLayer.jsx'
import { useCanvasRender } from './useCanvasRender.js'
import { useInView } from './useInView.js'
import { usePositionedTextItems } from './usePositionedTextItems.js'

export function PDFPage({
  page,
  source,
  pageSize,
  rotation,
  scale,
  scrollRoot,
  activeTool,
  selectedAnnotationId,
  editingAnnotationId,
  onSelectAnnotation,
  onSetEditingAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onCheckpoint,
  onToolConsumed,
  onMissingText,
  ocrRawItems,
  registerElement,
  index,
}) {
  const { ref: wrapperRef, inView } = useInView({ root: scrollRoot })
  const pageNumber = page.blank ? null : page.sourcePageIndex + 1
  const { canvasRef, status, error } = useCanvasRender({
    pdf: page.blank ? null : source?.renderPdf,
    pageNumber,
    rotation,
    scale,
    enabled: inView && !page.blank,
  })

  const base = page.blank ? { width: page.blank.width, height: page.blank.height } : pageSize
  const display = displayDimensions(base, rotation)
  const width = Math.max(display.width * scale, 1)
  const height = Math.max(display.height * scale, 1)
  const textItems = usePositionedTextItems(
    page.blank ? null : source?.renderPdf,
    pageNumber,
    rotation,
    inView && !page.blank,
    ocrRawItems,
  )

  return (
    <div
      ref={(node) => {
        wrapperRef.current = node
        registerElement?.(index, node)
      }}
      data-page-index={index}
      className="relative mx-auto w-fit"
      style={{ width, height }}
    >
      <div
        className={cn(
          'relative overflow-hidden bg-white shadow-[0_2px_16px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/10 dark:ring-slate-100/10',
          page.blank && 'checkerboard',
        )}
        style={{ width, height }}
      >
        {page.blank ? (
          <div className="flex h-full w-full items-center justify-center bg-white text-xs text-slate-300">Blank page</div>
        ) : (
          <canvas ref={canvasRef} className="block" aria-label={`PDF page ${pageNumber}`} />
        )}

        {status === 'loading' && inView && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-slate-200/70">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white p-6 text-center text-sm text-slate-500">
            <AlertTriangle className="h-6 w-6 text-amber-500" />
            <span>This page could not be rendered.</span>
            <span className="text-xs text-slate-400">{error?.message || 'Unknown rendering error'}</span>
          </div>
        )}

        {inView && (
          <AnnotationLayer
            annotations={page.annotations}
            pageId={page.id}
            width={width}
            height={height}
            scale={scale}
            activeTool={activeTool}
            selectedId={selectedAnnotationId}
            editingId={editingAnnotationId}
            onSelect={onSelectAnnotation}
            onSetEditing={onSetEditingAnnotation}
            onAdd={onAddAnnotation}
            onUpdate={onUpdateAnnotation}
            onCheckpoint={onCheckpoint}
            onToolConsumed={onToolConsumed}
            textItems={textItems}
            pageDisplaySize={display}
            onMissingText={onMissingText}
          />
        )}
      </div>
      <span className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 text-[11px] text-slate-500 dark:text-slate-400">
        {index + 1}
      </span>
    </div>
  )
}

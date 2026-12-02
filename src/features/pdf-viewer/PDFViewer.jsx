import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { EmptyState } from '../../components/EmptyState.jsx'
import { FileX2 } from 'lucide-react'
import { pageDimensions, totalRotation } from '../editor/editorModel.js'
import { PDFPage } from './PDFPage.jsx'

export const PDFViewer = forwardRef(function PDFViewer(
  {
    state,
    scale,
    activeTool,
    selectedAnnotationId,
    editingAnnotationId,
    onSelectAnnotation,
    onSetEditingAnnotation,
    onAddAnnotation,
    onUpdateAnnotation,
    onCheckpoint,
    onToolConsumed,
    onPageChange,
    onViewportWidth,
    onMissingText,
    ocrResults,
  },
  ref,
) {
  const scrollRef = useRef(null)
  const elementsRef = useRef([])
  const currentRef = useRef(0)
  const onPageChangeRef = useRef(onPageChange)
  onPageChangeRef.current = onPageChange

  useImperativeHandle(ref, () => ({
    scrollToPage(index) {
      const element = elementsRef.current[index]
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    getScrollElement: () => scrollRef.current,
  }))

  useEffect(() => {
    const root = scrollRef.current
    if (!root) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        let best = null
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry
        }
        if (best) {
          const index = Number(best.target.dataset.pageIndex)
          if (Number.isFinite(index) && index !== currentRef.current) {
            currentRef.current = index
            onPageChangeRef.current?.(index)
          }
        }
      },
      { root, rootMargin: '-10% 0px -55% 0px', threshold: [0, 0.1, 0.3, 0.6, 1] },
    )
    elementsRef.current.forEach((element) => element && observer.observe(element))
    return () => observer.disconnect()
  }, [state.pages.length])

  useEffect(() => {
    const root = scrollRef.current
    if (!root || !onViewportWidth) return undefined
    const report = () => onViewportWidth(root.clientWidth)
    report()
    const observer = new ResizeObserver(report)
    observer.observe(root)
    return () => observer.disconnect()
  }, [onViewportWidth])

  if (!state?.pages?.length) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={FileX2}
          title="No pages to display"
          description="Open a PDF or add a blank page to get started."
        />
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className="scrollbar-thin relative h-full w-full overflow-auto bg-slate-100/80 px-5 pt-6 pb-16 dark:bg-slate-900/60 sm:px-8"
      aria-label="PDF document pages"
    >
      <div className="mx-auto flex w-fit flex-col items-center gap-8">
        {state.pages.map((page, index) => {
          const source = page.blank ? null : state.sources[page.sourceId]
          return (
            <PDFPage
              key={page.id}
              index={index}
              page={page}
              source={source}
              pageSize={pageDimensions(state, page)}
              rotation={totalRotation(state, page)}
              scale={scale}
              scrollRoot={scrollRef}
              activeTool={activeTool}
              selectedAnnotationId={selectedAnnotationId}
              editingAnnotationId={editingAnnotationId}
              onSelectAnnotation={(id) => onSelectAnnotation?.(index, id)}
              onSetEditingAnnotation={(id) => onSetEditingAnnotation?.(index, id)}
              onAddAnnotation={(annotation) => onAddAnnotation?.(index, annotation)}
              onUpdateAnnotation={(id, patch, options) => onUpdateAnnotation?.(index, id, patch, options)}
              onCheckpoint={onCheckpoint}
              onToolConsumed={onToolConsumed}
              onMissingText={onMissingText}
              ocrRawItems={page.blank ? undefined : ocrResults?.[`${page.sourceId}:${page.sourcePageIndex}`]?.words}
              registerElement={(pageIndex, node) => {
                elementsRef.current[pageIndex] = node
              }}
            />
          )
        })}
      </div>
    </div>
  )
})

import React, { useRef, useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { cn } from '../../lib/cn.js'
import { createAnnotation, isPath } from '../../utils/annotations.js'
import { pointFromEvent, normalizedRect, translatePoints } from '../../utils/coordinates.js'
import { clamp, clamp01 } from '../../utils/helpers.js'
import { findTextItemAtPoint, makeTextReplacement } from '../text-edit/textEdit.js'

const INSTANT_TOOLS = new Set(['text', 'note', 'stamp', 'date'])
const PATH_TOOLS = new Set(['line', 'freehand', 'highlight', 'underline', 'strikethrough'])
const BOX_TOOLS = new Set(['rect', 'ellipse'])
const DRAWING_TOOLS = new Set([...PATH_TOOLS, ...BOX_TOOLS])

function PathShape({ annotation, width, height, scale, interactive, onPointerDown, onDoubleClick }) {
  const points = annotation.points || []
  if (points.length < 2) return null
  return (
    <svg
      className="absolute inset-0 h-full w-full overflow-visible"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ pointerEvents: interactive ? 'stroke' : 'none' }}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      <polyline
        points={points.map((point) => `${point.x * width},${point.y * height}`).join(' ')}
        fill="none"
        stroke={annotation.color}
        strokeWidth={Math.max((annotation.strokeWidth || 2) * scale, 1)}
        strokeOpacity={annotation.opacity ?? 1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AnnotationLayer({
  annotations = [],
  pageId,
  width,
  height,
  scale,
  activeTool = 'select',
  selectedId,
  editingId,
  onSelect,
  onSetEditing,
  onAdd,
  onUpdate,
  onCheckpoint,
  onToolConsumed,
  textItems = [],
  pageDisplaySize,
  onMissingText,
}) {
  const layerRef = useRef(null)
  const draftRef = useRef(null)
  const dragRef = useRef(null)
  const [draft, setDraft] = useState(null)

  const interactive = activeTool === 'select'
  const allAnnotations = draft ? [...annotations, draft] : annotations

  const getRect = () => layerRef.current?.getBoundingClientRect()

  const handleBackgroundPointerDown = (event) => {
    if (event.button !== 0) return
    if (activeTool === 'select') {
      onSelect?.(null)
      onSetEditing?.(null)
      return
    }
    if (activeTool !== 'editText' && !DRAWING_TOOLS.has(activeTool) && !INSTANT_TOOLS.has(activeTool)) return
    const rect = getRect()
    if (!rect) return
    const point = pointFromEvent(event, rect)

    if (activeTool === 'editText') {
      event.preventDefault()
      const item = findTextItemAtPoint(textItems, point)
      if (!item || !pageDisplaySize) {
        onMissingText?.()
        return
      }
      const additions = makeTextReplacement(item, pageDisplaySize)
      onCheckpoint?.()
      onAdd?.(additions)
      onSelect?.(additions[1].id)
      window.setTimeout(() => onSetEditing?.(additions[1].id), 0)
      onToolConsumed?.()
      return
    }

    if (INSTANT_TOOLS.has(activeTool)) {
      event.preventDefault()
      const annotation = createAnnotation(activeTool, {
        x: clamp(point.x - 0.09, 0, 0.9),
        y: clamp(point.y - 0.02, 0, 0.96),
      })
      onCheckpoint?.()
      onAdd?.(annotation)
      onSelect?.(annotation.id)
      if (activeTool === 'text') window.setTimeout(() => onSetEditing?.(annotation.id), 0)
      onToolConsumed?.()
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    const base = createAnnotation(activeTool)
    draftRef.current = {
      tool: activeTool,
      start: point,
      annotation: PATH_TOOLS.has(activeTool) ? { ...base, points: [point, point] } : base,
    }
    setDraft(draftRef.current.annotation)
  }

  const handlePointerMove = (event) => {
    const rect = getRect()
    if (!rect) return
    const point = pointFromEvent(event, rect)

    if (draftRef.current) {
      const current = draftRef.current
      if (current.tool === 'freehand') {
        const last = current.annotation.points[current.annotation.points.length - 1]
        if (Math.abs(point.x - last.x) + Math.abs(point.y - last.y) > 0.003) {
          current.annotation = {
            ...current.annotation,
            points: [...current.annotation.points, point],
          }
          setDraft(current.annotation)
        }
      } else if (PATH_TOOLS.has(current.tool)) {
        current.annotation = { ...current.annotation, points: [current.start, point] }
        setDraft(current.annotation)
      } else if (BOX_TOOLS.has(current.tool)) {
        current.annotation = { ...current.annotation, ...normalizedRect(current.start, point) }
        setDraft(current.annotation)
      }
      return
    }

    const drag = dragRef.current
    if (!drag) return
    const dx = point.x - drag.start.x
    const dy = point.y - drag.start.y
    const original = drag.original
    if (drag.mode === 'resize') {
      onUpdate?.(
        drag.id,
        {
          w: clamp(original.w + dx, 0.02, 1 - original.x),
          h: clamp(original.h + dy, 0.012, 1 - original.y),
        },
        { live: true },
      )
    } else if (isPath(original.type)) {
      onUpdate?.(drag.id, { points: translatePoints(original.points, dx, dy) }, { live: true })
    } else {
      onUpdate?.(
        drag.id,
        {
          x: clamp01(original.x + dx),
          y: clamp01(original.y + dy),
        },
        { live: true },
      )
    }
  }

  const handlePointerUp = () => {
    if (draftRef.current) {
      const { annotation } = draftRef.current
      draftRef.current = null
      setDraft(null)
      const tooSmall = isPath(annotation.type)
        ? annotation.points.length < 2
        : annotation.w < 0.004 || annotation.h < 0.004
      if (!tooSmall) {
        onAdd?.(annotation)
        onSelect?.(annotation.id)
        onToolConsumed?.()
      }
      return
    }
    if (dragRef.current) dragRef.current = null
  }

  const startAnnotationDrag = (event, annotation, mode = 'move') => {
    if (activeTool !== 'select' || event.button !== 0) return
    event.stopPropagation()
    onSelect?.(annotation.id)
    const rect = getRect()
    if (!rect) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      id: annotation.id,
      mode,
      start: pointFromEvent(event, rect),
      original: { ...annotation, points: annotation.points?.map((point) => ({ ...point })) },
    }
    onCheckpoint?.()
  }

  const renderAnnotation = (annotation, isDraft = false) => {
    const selected = !isDraft && selectedId === annotation.id
    const shared = {
      onPointerDown: (event) => startAnnotationDrag(event, annotation),
      onDoubleClick: (event) => {
        if (annotation.type === 'text' && activeTool === 'select') {
          event.stopPropagation()
          onSetEditing?.(annotation.id)
        }
      },
    }
    const style = {
      left: `${annotation.x * 100}%`,
      top: `${annotation.y * 100}%`,
      width: `${annotation.w * 100}%`,
      height: `${annotation.h * 100}%`,
      opacity: annotation.opacity ?? 1,
    }

    let content = null
    if (isPath(annotation.type)) {
      content = (
        <PathShape
          annotation={annotation}
          width={width}
          height={height}
          scale={scale}
          interactive={!isDraft}
          {...shared}
        />
      )
    } else if (annotation.type === 'note') {
      content = (
        <div
          style={style}
          className={cn(
            'absolute flex items-center justify-center rounded-sm border border-amber-600/40 bg-yellow-300 text-amber-900 shadow-sm',
            interactive && 'cursor-move',
            selected && 'ring-2 ring-brand-500 ring-offset-1',
          )}
          {...shared}
          title={annotation.text}
        >
          <MessageSquareText className="h-3 w-3" style={{ width: Math.min(width * annotation.w * 0.7, 18) }} />
        </div>
      )
    } else if (annotation.type === 'image' || annotation.type === 'signature') {
      content = (
        <img
          src={annotation.src}
          alt={annotation.type === 'signature' ? 'Signature' : 'Inserted image'}
          draggable={false}
          style={style}
          className={cn('absolute object-fill', interactive && 'cursor-move', selected && 'ring-2 ring-brand-500 ring-offset-1')}
          {...shared}
        />
      )
    } else if (annotation.type === 'rect' || annotation.type === 'ellipse' || annotation.type === 'redact') {
      content = (
        <div
          style={{
            ...style,
            backgroundColor: annotation.fill === 'transparent' ? 'transparent' : annotation.fill,
            border:
              annotation.type === 'redact'
                ? 'none'
                : `${Math.max((annotation.strokeWidth || 0) * scale, 0)}px solid ${annotation.stroke}`,
            borderRadius: annotation.type === 'ellipse' ? '50%' : 0,
          }}
          className={cn('absolute', interactive && 'cursor-move', selected && 'ring-2 ring-brand-500 ring-offset-1')}
          {...shared}
        />
      )
    } else {
      const editing = editingId === annotation.id
      content = (
        <div
          style={style}
          className={cn(
            'absolute',
            annotation.type === 'stamp' && 'flex items-center justify-center rounded-sm border-2',
            interactive && !editing && 'cursor-move',
            selected && 'ring-2 ring-brand-500 ring-offset-1',
          )}
          {...(annotation.type === 'stamp'
            ? { borderColor: annotation.stroke }
            : {})}
          {...shared}
        >
          {editing ? (
            <textarea
              autoFocus
              value={annotation.text}
              onChange={(event) => onUpdate?.(annotation.id, { text: event.target.value }, { live: true })}
              onBlur={() => onSetEditing?.(null)}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Escape') onSetEditing?.(null)
              }}
              className="h-full w-full resize-none bg-white/95 p-0.5 text-slate-900 shadow-sm outline outline-2 outline-brand-500 dark:bg-slate-900 dark:text-white"
              style={{
                fontSize: Math.max(annotation.fontSize * scale, 8),
                fontFamily: annotation.fontFamily,
                fontWeight: annotation.fontWeight,
                textAlign: annotation.align,
                lineHeight: 1.25,
              }}
            />
          ) : (
            <div
              className="h-full w-full overflow-hidden break-words whitespace-pre-wrap"
              style={{
                fontSize: Math.max(annotation.fontSize * scale, 6),
                fontFamily: annotation.fontFamily,
                fontWeight: annotation.fontWeight,
                textAlign: annotation.align,
                color: annotation.color,
                lineHeight: 1.25,
              }}
            >
              {annotation.text || (selected ? 'Type text…' : '')}
            </div>
          )}
        </div>
      )
    }

    return (
      <React.Fragment key={annotation.id || 'draft'}>
        {content}
        {selected && !isDraft && annotation.type !== 'text' && (
          <button
            type="button"
            aria-label="Resize annotation"
            onPointerDown={(event) => {
              event.stopPropagation()
              startAnnotationDrag(event, annotation, 'resize')
            }}
            className="absolute z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-600 bg-white shadow-sm cursor-nwse-resize"
            style={{ left: `${(annotation.x + annotation.w) * 100}%`, top: `${(annotation.y + annotation.h) * 100}%` }}
          />
        )}
      </React.Fragment>
    )
  }

  return (
    <div
      ref={layerRef}
      data-page-layer={pageId}
      className="absolute inset-0 z-10 touch-none"
      style={{ pointerEvents: activeTool === 'select' ? 'none' : 'auto', cursor: activeTool === 'select' ? 'default' : 'crosshair' }}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="absolute inset-0" style={{ pointerEvents: 'none' }}>
        {allAnnotations.map((annotation) => (
          <div key={annotation.id} className="absolute inset-0" style={{ pointerEvents: 'none' }}>
            <div style={{ pointerEvents: activeTool === 'select' ? 'auto' : 'none' }} className="absolute inset-0">
              {renderAnnotation(annotation, annotation === draft)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

import React, { useRef } from 'react'
import {
  Copy,
  Download,
  FilePlus2,
  FileStack,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
} from 'lucide-react'
import { Button, IconButton } from '../../components/Button.jsx'
import { Tooltip } from '../../components/Tooltip.jsx'
import { cn } from '../../lib/cn.js'
import { pageDimensions, totalRotation } from '../editor/editorModel.js'
import { PageThumbnail } from '../pdf-viewer/PageThumbnail.jsx'

export function PageSidebar({
  state,
  selectedPages,
  onSelectPages,
  onPageActivate,
  onAddBlank,
  onImport,
  onRotate,
  onDuplicate,
  onDelete,
  onReorder,
  onExtract,
  onExportSelected,
  className,
}) {
  const anchorRef = useRef(0)
  const dragIndexRef = useRef(null)

  const handleSelect = (index, event) => {
    if (event.shiftKey) {
      const from = Math.min(anchorRef.current, index)
      const to = Math.max(anchorRef.current, index)
      onSelectPages(Array.from({ length: to - from + 1 }, (_, offset) => from + offset))
    } else if (event.metaKey || event.ctrlKey) {
      onSelectPages(
        selectedPages.includes(index)
          ? selectedPages.filter((value) => value !== index)
          : [...selectedPages, index].sort((a, b) => a - b),
      )
      anchorRef.current = index
    } else {
      onSelectPages([index])
      anchorRef.current = index
    }
    onPageActivate?.(index)
  }

  const selection = selectedPages.slice().sort((a, b) => a - b)
  const hasSelection = selection.length > 0

  return (
    <aside
      aria-label="Pages sidebar"
      className={cn('flex h-full w-48 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900', className)}
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Pages</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{state.pages.length} total</p>
        </div>
        <div className="flex gap-0.5">
          <Tooltip label="Add blank page" position="bottom">
            <IconButton size="icon-sm" aria-label="Add blank page" onClick={onAddBlank}>
              <FilePlus2 className="h-4 w-4" />
            </IconButton>
          </Tooltip>
          <Tooltip label="Import pages from PDF" position="bottom">
            <IconButton size="icon-sm" aria-label="Import pages from PDF" onClick={onImport}>
              <FileStack className="h-4 w-4" />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
        <p className="mb-2 text-[11px] text-slate-400">
          {hasSelection ? `${selection.length} selected` : 'Click a page · Shift for range'}
        </p>
        <div className="grid grid-cols-4 gap-1">
          <Tooltip label="Rotate left" position="bottom">
            <IconButton size="icon-sm" aria-label="Rotate selected pages left" disabled={!hasSelection} onClick={() => onRotate(-90)}>
              <RotateCcw className="h-3.5 w-3.5" />
            </IconButton>
          </Tooltip>
          <Tooltip label="Rotate right" position="bottom">
            <IconButton size="icon-sm" aria-label="Rotate selected pages right" disabled={!hasSelection} onClick={() => onRotate(90)}>
              <RotateCw className="h-3.5 w-3.5" />
            </IconButton>
          </Tooltip>
          <Tooltip label="Duplicate" position="bottom">
            <IconButton size="icon-sm" aria-label="Duplicate selected pages" disabled={!hasSelection} onClick={() => onDuplicate()}>
              <Copy className="h-3.5 w-3.5" />
            </IconButton>
          </Tooltip>
          <Tooltip label="Delete" position="bottom">
            <IconButton
              size="icon-sm"
              aria-label="Delete selected pages"
              disabled={!hasSelection || state.pages.length <= 1}
              onClick={() => onDelete()}
              className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </Tooltip>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1">
          <Button size="xs" variant="ghost" disabled={!hasSelection} onClick={() => onExtract()} className="justify-center">
            <Scissors className="h-3.5 w-3.5" /> Extract
          </Button>
          <Button size="xs" variant="ghost" disabled={!hasSelection} onClick={() => onExportSelected()} className="justify-center">
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
        </div>
      </div>

      <div className="scrollbar-thin flex-1 space-y-1 overflow-y-auto p-2">
        {state.pages.map((page, index) => (
          <PageThumbnail
            key={page.id}
            page={page}
            index={index}
            source={page.blank ? null : state.sources[page.sourceId]}
            pageSize={pageDimensions(state, page)}
            rotation={totalRotation(state, page)}
            selected={selectedPages.includes(index)}
            onSelect={handleSelect}
            onDragStart={(event, pageIndex) => {
              dragIndexRef.current = pageIndex
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', String(pageIndex))
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
            }}
            onDrop={(event, pageIndex) => {
              event.preventDefault()
              const from = dragIndexRef.current ?? Number(event.dataTransfer.getData('text/plain'))
              if (Number.isFinite(from)) onReorder(from, pageIndex)
              dragIndexRef.current = null
            }}
            onRotate={(pageIndex) => {
              onSelectPages([pageIndex])
              onRotate(90, [pageIndex])
            }}
            onDuplicate={(pageIndex) => {
              onSelectPages([pageIndex])
              onDuplicate([pageIndex])
            }}
            onDelete={(pageIndex) => {
              onSelectPages([pageIndex])
              onDelete([pageIndex])
            }}
          />
        ))}
      </div>
    </aside>
  )
}

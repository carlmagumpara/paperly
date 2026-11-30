import React from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus } from 'lucide-react'
import { IconButton } from '../../components/Button.jsx'
import { Input } from '../../components/Input.jsx'
import { Tooltip } from '../../components/Tooltip.jsx'
import { cn } from '../../lib/cn.js'

export function PageNavigation({
  currentPage,
  totalPages,
  onPageChange,
  zoom,
  onZoom,
  onFit,
  className,
}) {
  const go = (page) => onPageChange(Math.min(Math.max(page - 1, 0), Math.max(totalPages - 1, 0)))

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <Tooltip label="Previous page" position="bottom">
          <IconButton size="icon-sm" variant="ghost" aria-label="Previous page" onClick={() => go(currentPage)} disabled={currentPage <= 0}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
        </Tooltip>
        <div className="flex items-center gap-1 px-1 text-xs text-slate-600 dark:text-slate-300">
          <Input
            aria-label="Current page"
            value={currentPage + 1}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (Number.isFinite(value)) go(value)
            }}
            className="h-7 w-10 border-0 bg-transparent px-1 text-center shadow-none focus:ring-0"
          />
          <span className="text-slate-400">/</span>
          <span className="min-w-5 text-center">{totalPages}</span>
        </div>
        <Tooltip label="Next page" position="bottom">
          <IconButton
            size="icon-sm"
            variant="ghost"
            aria-label="Next page"
            onClick={() => go(currentPage + 2)}
            disabled={currentPage >= totalPages - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </Tooltip>
      </div>

      <div className="ml-1 flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <Tooltip label="Zoom out (−)" position="bottom">
          <IconButton size="icon-sm" variant="ghost" aria-label="Zoom out" onClick={() => onZoom(-0.1)}>
            <Minus className="h-4 w-4" />
          </IconButton>
        </Tooltip>
        <button
          type="button"
          onClick={() => onZoom(0, true)}
          className="min-w-12 px-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300"
          title="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <Tooltip label="Zoom in (+)" position="bottom">
          <IconButton size="icon-sm" variant="ghost" aria-label="Zoom in" onClick={() => onZoom(0.1)}>
            <Plus className="h-4 w-4" />
          </IconButton>
        </Tooltip>
      </div>
      <Tooltip label="Fit page width" position="bottom">
        <IconButton size="icon-sm" aria-label="Fit page width" onClick={onFit}>
          <Maximize2 className="h-4 w-4" />
        </IconButton>
      </Tooltip>
    </div>
  )
}

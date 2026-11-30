import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'
import { IconButton } from '../../components/Button.jsx'
import { Input } from '../../components/Input.jsx'
import { cn } from '../../lib/cn.js'

export function SearchBar({ query, onQueryChange, results, activeIndex, onNavigate, onPick, scanning, className }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white pr-1 dark:border-slate-700 dark:bg-slate-800">
        <Search className="ml-2.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <Input
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              onNavigate(1)
            }
            if (event.key === 'Escape') {
              onQueryChange('')
              setOpen(false)
              event.currentTarget.blur()
            }
          }}
          placeholder="Search text…"
          aria-label="Search text in PDF"
          className="h-8 w-40 border-0 bg-transparent px-2 shadow-none focus:ring-0 sm:w-56"
        />
        {query && (
          <>
            <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
              {scanning ? '…' : results.length ? `${activeIndex + 1}/${results.length}` : '0'}
            </span>
            <IconButton size="icon-sm" aria-label="Previous result" onClick={() => onNavigate(-1)} disabled={!results.length}>
              <ChevronUp className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton size="icon-sm" aria-label="Next result" onClick={() => onNavigate(1)} disabled={!results.length}>
              <ChevronDown className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton size="icon-sm" aria-label="Clear search" onClick={() => onQueryChange('')}>
              <X className="h-3.5 w-3.5" />
            </IconButton>
          </>
        )}
      </div>
      {open && query.trim() && (
        <div className="scrollbar-thin absolute right-0 top-full z-50 mt-1.5 max-h-72 w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800">
          {scanning ? (
            <p className="px-2.5 py-3 text-xs text-slate-500">Searching document…</p>
          ) : results.length ? (
            results.map((result, index) => (
              <button
                key={`${result.pageIndex}-${index}`}
                type="button"
                onClick={() => {
                  onPick(index)
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-700',
                  index === activeIndex && 'bg-brand-50 dark:bg-brand-900/30',
                )}
              >
                <span className="mt-0.5 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  {result.pageIndex + 1}
                </span>
                <span className="line-clamp-2 text-slate-700 dark:text-slate-200">{result.snippet}</span>
              </button>
            ))
          ) : (
            <p className="px-2.5 py-3 text-xs text-slate-500">No searchable text found for “{query}”.</p>
          )}
        </div>
      )}
    </div>
  )
}

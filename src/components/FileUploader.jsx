import React, { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'
import { cn } from '../lib/cn.js'

export function FileUploader({
  onFiles,
  accept = '.pdf,application/pdf',
  multiple = false,
  disabled,
  className,
  children,
  compact = false,
  label = 'Drag and drop your PDF here',
  hint = 'or click to browse files · stored locally in your browser',
}) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)

  const handleDrop = (event) => {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    if (disabled) return
    const files = Array.from(event.dataTransfer?.files || [])
    if (files.length) onFiles?.(files)
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={label}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !disabled) {
          event.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragEnter={(event) => {
        event.preventDefault()
        dragDepth.current += 1
        if (!disabled) setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault()
        dragDepth.current -= 1
        if (dragDepth.current <= 0) setDragging(false)
      }}
      onDrop={handleDrop}
      className={cn(
        'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all duration-200',
        compact ? 'gap-1.5 px-4 py-6' : 'gap-3 px-6 py-12 sm:py-16',
        dragging
          ? 'border-brand-500 bg-brand-50/80 dark:bg-brand-900/20'
          : 'border-slate-300 bg-white/60 hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-brand-600',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files || [])
          if (files.length) onFiles?.(files)
          event.target.value = ''
        }}
      />
      {children || (
        <>
          <div
            className={cn(
              'flex items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200 transition-transform group-hover:-translate-y-0.5 dark:bg-slate-800 dark:text-brand-400 dark:ring-slate-700',
              compact ? 'h-9 w-9' : 'h-12 w-12',
            )}
          >
            <UploadCloud className={compact ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={1.8} />
          </div>
          <div>
            <p className={cn('font-medium text-slate-700 dark:text-slate-200', compact ? 'text-sm' : 'text-base')}>{label}</p>
            <p className={cn('mt-1 text-slate-500 dark:text-slate-400', compact ? 'text-[11px]' : 'text-xs')}>{hint}</p>
          </div>
        </>
      )}
    </div>
  )
}

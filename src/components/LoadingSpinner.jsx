import React from 'react'
import { cn } from '../lib/cn.js'

export function LoadingSpinner({ size = 'md', label, className }) {
  const sizes = {
    xs: 'h-3.5 w-3.5 border-2',
    sm: 'h-4 w-4 border-2',
    md: 'h-6 w-6 border-2',
    lg: 'h-9 w-9 border-3',
  }
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400', className)} role="status">
      <span className={cn('animate-spin rounded-full border-current border-t-transparent', sizes[size])} aria-hidden="true" />
      {label && <span>{label}</span>}
      <span className="sr-only">{label || 'Loading'}</span>
    </span>
  )
}

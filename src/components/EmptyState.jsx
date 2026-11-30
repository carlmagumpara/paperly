import React from 'react'
import { cn } from '../lib/cn.js'

export function EmptyState({ icon: Icon, title, description, action, className, compact }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-14',
        className,
      )}
    >
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
          <Icon className="h-6 w-6" strokeWidth={1.6} />
        </div>
      )}
      <h3 className={cn('font-semibold text-slate-700 dark:text-slate-200', compact ? 'text-sm' : 'text-base')}>{title}</h3>
      {description && (
        <p className={cn('max-w-sm text-slate-500 dark:text-slate-400', compact ? 'text-xs' : 'text-sm')}>
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

import React from 'react'
import { cn } from '../lib/cn.js'

export function Tabs({ tabs, value, onChange, className, size = 'md' }) {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-1 border-b border-slate-200 dark:border-slate-700',
        size === 'sm' ? 'h-9' : 'h-11',
        className,
      )}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'relative flex h-full items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors',
            value === tab.id
              ? 'text-brand-700 dark:text-brand-300'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
          )}
        >
          {tab.icon && <tab.icon className="h-4 w-4" />}
          {tab.label}
          {value === tab.id && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600 dark:bg-brand-400" />
          )}
        </button>
      ))}
    </div>
  )
}

import React, { forwardRef } from 'react'
import { cn } from '../lib/cn.js'

export const Input = forwardRef(function Input({ className, invalid, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 shadow-xs transition-colors',
        'placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15 focus:outline-none',
        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
        'dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500',
        invalid ? 'border-red-400 dark:border-red-500' : 'border-slate-200 dark:border-slate-700',
        className,
      )}
      {...props}
    />
  )
})

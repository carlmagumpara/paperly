import React from 'react'
import { cn } from '../lib/cn.js'

export function Label({ className, children, htmlFor, hint, ...props }) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('block text-xs font-medium text-slate-600 dark:text-slate-300', className)}
      {...props}
    >
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">({hint})</span>}
    </label>
  )
}

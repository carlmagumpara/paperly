import React from 'react'
import { FilePenLine } from 'lucide-react'
import { cn } from '../lib/cn.js'

export function Logo({ compact = false, className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm dark:bg-brand-500 dark:text-slate-950">
        <FilePenLine className="h-5 w-5" strokeWidth={2} />
      </span>
      {!compact && (
        <span className="text-[17px] font-semibold tracking-tight text-slate-900 dark:text-white">Paperly</span>
      )}
    </div>
  )
}

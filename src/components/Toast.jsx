import React from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cn } from '../lib/cn.js'

const styles = {
  success: { icon: CheckCircle2, accent: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500' },
  error: { icon: XCircle, accent: 'text-red-600 dark:text-red-400', bar: 'bg-red-500' },
  warning: { icon: AlertTriangle, accent: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
  info: { icon: Info, accent: 'text-brand-600 dark:text-brand-400', bar: 'bg-brand-500' },
}

export function ToastViewport({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-[120] flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2 sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0"
    >
      {toasts.map((toast) => {
        const config = styles[toast.variant] || styles.info
        const Icon = config.icon
        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-800"
          >
            <span className={cn('absolute inset-y-0 left-0 w-1', config.bar)} />
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.accent)} />
            <p className="flex-1 text-sm leading-snug text-slate-700 dark:text-slate-200">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

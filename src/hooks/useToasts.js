import { useCallback, useRef, useState } from 'react'
import { uid } from '../utils/helpers.js'

export function useToasts() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const push = useCallback(
    (message, variant = 'info', duration = 4200) => {
      const id = uid('toast')
      setToasts((current) => [...current.slice(-3), { id, message, variant }])
      if (duration > 0) {
        timers.current.set(id, window.setTimeout(() => dismiss(id), duration))
      }
      return id
    },
    [dismiss],
  )

  return {
    toasts,
    push,
    dismiss,
    success: (message) => push(message, 'success'),
    error: (message) => push(message, 'error', 6000),
    warning: (message) => push(message, 'warning'),
    info: (message) => push(message, 'info'),
  }
}

import { useEffect } from 'react'

function isTypingTarget(target) {
  const tag = target?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable
}

/**
 * Register global keyboard shortcuts.
 * handlers: { 'mod+s': fn, 'escape': fn, 'shift+mod+z': fn }
 */
export function useHotkeys(handlers, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    const onKeyDown = (event) => {
      const parts = []
      if (event.metaKey || event.ctrlKey) parts.push('mod')
      if (event.shiftKey) parts.push('shift')
      if (event.altKey) parts.push('alt')
      const key = event.key.toLowerCase()
      parts.push(key === ' ' ? 'space' : key)
      const combo = parts.join('+')
      const handler = handlers[combo] || handlers[key]
      if (!handler) return
      if (isTypingTarget(event.target) && !combo.startsWith('mod+') && key !== 'escape') return
      if (handler(event, combo) !== false) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers, enabled])
}

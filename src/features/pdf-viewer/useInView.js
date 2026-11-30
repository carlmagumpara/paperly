import { useEffect, useRef, useState } from 'react'

/** Observe an element entering a scroll root, with margin for pre-rendering. */
export function useInView({ root, rootMargin = '700px 0px', once = false } = {}) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          if (once) observer.disconnect()
        } else if (!once) setInView(false)
      },
      { root: root?.current || null, rootMargin, threshold: 0.01 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [root, rootMargin, once])

  return { ref, inView }
}

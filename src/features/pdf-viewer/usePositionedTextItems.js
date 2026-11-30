import { useEffect, useState } from 'react'
import { getPositionedTextItems } from '../../lib/pdf.js'

/** Searchable text items with page-relative boxes, loaded for one page. */
export function usePositionedTextItems(pdf, pageNumber, rotation, enabled) {
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!enabled || !pdf || !pageNumber) {
      setItems([])
      return undefined
    }
    let cancelled = false
    getPositionedTextItems(pdf, pageNumber, rotation)
      .then((result) => {
        if (!cancelled) setItems(result)
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [pdf, pageNumber, rotation, enabled])

  return items
}

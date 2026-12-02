import { useEffect, useState } from 'react'
import { getPositionedTextItems } from '../../lib/pdf.js'

const EMPTY = []

/** Searchable text items with page-relative boxes, loaded for one page. */
export function usePositionedTextItems(pdf, pageNumber, rotation, enabled, extraRawItems = EMPTY) {
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!enabled || !pdf || !pageNumber) {
      setItems([])
      return undefined
    }
    let cancelled = false
    getPositionedTextItems(pdf, pageNumber, rotation, extraRawItems)
      .then((result) => {
        if (!cancelled) setItems(result)
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [pdf, pageNumber, rotation, enabled, extraRawItems])

  return items
}

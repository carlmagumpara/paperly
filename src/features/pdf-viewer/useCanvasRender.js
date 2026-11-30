import { useEffect, useRef, useState } from 'react'
import { renderPageToCanvas } from '../../lib/pdf.js'

/** Render a single PDF.js page to a canvas, cancelling stale render tasks. */
export function useCanvasRender({ pdf, pageNumber, rotation = 0, scale = 1, enabled = true }) {
  const canvasRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [viewport, setViewport] = useState(null)

  useEffect(() => {
    if (!enabled || !pdf || !pageNumber || !canvasRef.current) return undefined
    let cancelled = false
    let task = null
    setStatus('loading')
    setError(null)

    renderPageToCanvas(pdf, pageNumber, canvasRef.current, { scale, rotation })
      .then(async ({ renderTask, viewport: nextViewport }) => {
        if (cancelled) {
          renderTask.cancel()
          return
        }
        task = renderTask
        await renderTask.promise
        if (!cancelled) {
          setViewport({ width: nextViewport.width, height: nextViewport.height })
          setStatus('ready')
        }
      })
      .catch((reason) => {
        if (cancelled || reason?.name === 'RenderingCancelledException') return
        setError(reason)
        setStatus('error')
      })

    return () => {
      cancelled = true
      try {
        task?.cancel?.()
      } catch {
        // Already completed.
      }
    }
  }, [pdf, pageNumber, rotation, scale, enabled])

  return { canvasRef, status, error, viewport }
}

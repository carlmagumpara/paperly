import React, { useEffect, useRef, useState } from 'react'
import { Eraser, PenLine, Undo2 } from 'lucide-react'
import { Button } from '../../components/Button.jsx'
import { Modal } from '../../components/Modal.jsx'
import { cn } from '../../lib/cn.js'

const WIDTH = 520
const HEIGHT = 200
const SCALE = 2

export function SignatureModal({ open, onClose, onSave }) {
  const canvasRef = useRef(null)
  const strokesRef = useRef([])
  const drawingRef = useRef(false)
  const [color, setColor] = useState('#0f172a')
  const [strokeCount, setStrokeCount] = useState(0)

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    strokesRef.current.forEach((stroke) => {
      if (stroke.points.length < 2) {
        ctx.beginPath()
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2)
        ctx.fillStyle = stroke.color
        ctx.fill()
        return
      }
      ctx.beginPath()
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y)
      stroke.points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y))
      ctx.strokeStyle = stroke.color
      ctx.lineWidth = stroke.width
      ctx.stroke()
    })
  }, [open, strokeCount])

  const pointFromEvent = (event) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    }
  }

  const handlePointerDown = (event) => {
    event.preventDefault()
    canvasRef.current.setPointerCapture(event.pointerId)
    drawingRef.current = true
    strokesRef.current.push({ color, width: 2.6, points: [pointFromEvent(event)] })
    setStrokeCount((count) => count + 1)
  }

  const handlePointerMove = (event) => {
    if (!drawingRef.current) return
    const stroke = strokesRef.current[strokesRef.current.length - 1]
    stroke.points.push(pointFromEvent(event))
    // Repaint incrementally for responsiveness.
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.width
    const points = stroke.points
    ctx.beginPath()
    ctx.moveTo(points[points.length - 2].x, points[points.length - 2].y)
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y)
    ctx.stroke()
  }

  const handlePointerUp = () => {
    drawingRef.current = false
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Draw your signature"
      description="Use your mouse, trackpad, or touch screen. Your signature stays in this browser."
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!strokeCount}
            onClick={() => {
              if (!strokeCount) return
              onSave(canvasRef.current.toDataURL('image/png'))
              strokesRef.current = []
              setStrokeCount(0)
              onClose?.()
            }}
          >
            <PenLine className="h-4 w-4" /> Add to page
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Ink</span>
            {['#0f172a', '#1d4ed8', '#b91c1c'].map((option) => (
              <button
                key={option}
                type="button"
                aria-label={`Use ${option} ink`}
                onClick={() => setColor(option)}
                className={cn(
                  'h-6 w-6 rounded-full border-2 transition-transform hover:scale-105',
                  color === option ? 'border-brand-500 ring-2 ring-brand-500/30' : 'border-transparent',
                )}
                style={{ backgroundColor: option }}
              />
            ))}
          </div>
          <div className="flex gap-1">
            <Button
              size="xs"
              variant="ghost"
              disabled={!strokeCount}
              onClick={() => {
                strokesRef.current.pop()
                setStrokeCount((count) => count - 1)
              }}
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={!strokeCount}
              onClick={() => {
                strokesRef.current = []
                setStrokeCount(0)
              }}
            >
              <Eraser className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
        </div>
        <div className="checkerboard overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
          <canvas
            ref={canvasRef}
            width={WIDTH * SCALE}
            height={HEIGHT * SCALE}
            style={{ width: WIDTH, height: HEIGHT, maxWidth: '100%', touchAction: 'none' }}
            className="block cursor-crosshair"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          The signature is placed at the centre of the current page and can be moved or resized afterwards.
        </p>
      </div>
    </Modal>
  )
}

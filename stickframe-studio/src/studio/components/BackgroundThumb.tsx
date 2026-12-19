import { useEffect, useRef } from 'react'
import { drawBackground } from '../backgrounds'
import { STAGE_H, STAGE_W } from '../constants'
import type { BackgroundId } from '../types'

interface BackgroundThumbProps {
  id: BackgroundId
  className?: string
}

/** Draws a real, scaled-down render of the scene background. */
export function BackgroundThumb({ id, className = '' }: BackgroundThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.scale(canvas.width / STAGE_W, canvas.height / STAGE_H)
    drawBackground(ctx, id, 1.6)
    ctx.restore()
  }, [id])

  return <canvas ref={ref} width={240} height={135} className={`bg-thumb ${className}`} aria-hidden="true" />
}

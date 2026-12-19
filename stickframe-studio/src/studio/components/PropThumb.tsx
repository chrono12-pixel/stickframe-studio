import { useEffect, useRef } from 'react'
import { drawPropPreview } from '../props'
import type { PropId } from '../types'

interface PropThumbProps {
  id: PropId
}

/** Scaled-down drawing of a stage prop for the prop library. */
export function PropThumb({ id }: PropThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawPropPreview(ctx, id, 0, canvas.width, canvas.height)
  }, [id])

  return <canvas ref={ref} width={150} height={112} className="prop-thumb" aria-hidden="true" />
}

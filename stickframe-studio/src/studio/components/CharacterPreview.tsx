import { useEffect, useRef } from 'react'
import { drawCharacterPreview } from '../stickman'
import type { ActionId, Character } from '../types'

interface CharacterPreviewProps {
  character: Character
  action?: ActionId
  className?: string
}

/** Small animated preview used in the character editor. */
export function CharacterPreview({ character, action = 'idle', className = '' }: CharacterPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let frame = 0
    let raf = 0
    const start = performance.now()
    const loop = (now: number) => {
      frame += 1
      // 30 fps is plenty for a small preview and saves work while dragging sliders.
      if (frame % 2 === 0) drawCharacterPreview(ctx, character, action, (now - start) / 1000, canvas.width, canvas.height)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [character, action])

  return <canvas ref={ref} width={220} height={234} className={`char-preview ${className}`} aria-label={`Animated preview of ${character.name || 'character'}`} />
}

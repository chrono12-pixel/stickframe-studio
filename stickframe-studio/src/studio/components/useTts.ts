import { useEffect, useState } from 'react'
import { getTtsLoadState, subscribeTtsLoad, type TtsLoadState } from '../tts'

/** Live status of the voice model (download progress and readiness). */
export function useTtsState(): TtsLoadState {
  const [state, setState] = useState<TtsLoadState>(() => getTtsLoadState())
  useEffect(() => subscribeTtsLoad(setState), [])
  return state
}

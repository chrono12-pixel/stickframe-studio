import { getVoiceAudio } from './voiceStore'

const cache = new Map<string, number[]>()

function dataUrlToBuffer(dataUrl: string): ArrayBuffer {
  const comma = dataUrl.indexOf(',')
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

/**
 * Real waveform peaks (0..1) for a stored voice clip. The timeline draws these
 * bars on the Voiceover track, so the clip shows the shape of the audio.
 */
export async function getVoiceWaveform(assetId: string, buckets = 36): Promise<number[] | null> {
  const key = `${assetId}:${buckets}`
  const hit = cache.get(key)
  if (hit) return hit
  const dataUrl = await getVoiceAudio(assetId)
  if (!dataUrl) return null
  try {
    const probe = new OfflineAudioContext(1, 1, 48000)
    const buffer = await probe.decodeAudioData(dataUrlToBuffer(dataUrl))
    const samples = buffer.getChannelData(0)
    const size = Math.max(1, Math.floor(samples.length / buckets))
    const raw: number[] = []
    let maxPeak = 0
    for (let bucket = 0; bucket < buckets; bucket += 1) {
      const start = bucket * size
      const end = Math.min(samples.length, start + size)
      let peak = 0
      for (let index = start; index < end; index += 1) {
        const value = Math.abs(samples[index])
        if (value > peak) peak = value
      }
      raw.push(peak)
      if (peak > maxPeak) maxPeak = peak
    }
    const peaks = raw.map((peak) => (maxPeak > 0 ? Math.max(0.08, Math.min(1, peak / maxPeak)) : 0.08))
    if (cache.size > 120) cache.clear()
    cache.set(key, peaks)
    return peaks
  } catch {
    return null
  }
}

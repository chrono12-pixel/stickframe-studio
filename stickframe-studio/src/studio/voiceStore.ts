/**
 * Local storage for spoken audio (generated speech and uploaded recordings).
 * Audio is kept in IndexedDB so big WAV files never fill the project's
 * localStorage slot. The project file only stores small metadata.
 */

const DB_NAME = 'stickframe-voice'
const STORE = 'audio'
const DB_VERSION = 1

const cache = new Map<string, string>()
let dbPromise: Promise<IDBDatabase | null> | null = null

/** Resolves with the fallback when a promise takes too long, so storage can never freeze the studio. */
function withTimeout<T>(promise: Promise<T>, fallback: T, ms: number): Promise<T> {
  return new Promise<T>((resolve) => {
    let done = false
    const finish = (value: T) => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(fallback), ms)
    promise.then(finish, () => finish(fallback))
  })
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  const opening = new Promise<IDBDatabase | null>((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null)
        return
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  dbPromise = withTimeout(opening, null, 2500).then((db) => {
    // Do not remember a failed or blocked open, so a later call can try again.
    if (!db) dbPromise = null
    return db
  })
  return dbPromise
}

/** Audio that is already in memory, without waiting for IndexedDB. */
export function peekVoiceAudio(assetId: string): string | null {
  return cache.get(assetId) ?? null
}

export async function getVoiceAudio(assetId: string): Promise<string | null> {
  const hit = cache.get(assetId)
  if (hit) return hit
  const db = await openDb()
  if (!db) return null
  const dataUrl = await withTimeout(
    new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly')
        const request = tx.objectStore(STORE).get(assetId)
        request.onsuccess = () => {
          const value = request.result as { dataUrl?: string } | string | undefined
          if (typeof value === 'string') resolve(value)
          else if (value && typeof value.dataUrl === 'string') resolve(value.dataUrl)
          else resolve(null)
        }
        request.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    }),
    null,
    1500,
  )
  if (dataUrl) cache.set(assetId, dataUrl)
  return dataUrl
}

/** Stores audio on this device. Returns false when only the in-memory copy could be kept. */
export async function putVoiceAudio(assetId: string, dataUrl: string, duration: number): Promise<boolean> {
  cache.set(assetId, dataUrl)
  const db = await openDb()
  if (!db) return false
  return withTimeout(
    new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite')
        tx.objectStore(STORE).put({ dataUrl, duration, savedAt: Date.now() }, assetId)
        tx.oncomplete = () => resolve(true)
        tx.onerror = () => resolve(false)
        tx.onabort = () => resolve(false)
      } catch {
        resolve(false)
      }
    }),
    false,
    2500,
  )
}

export async function deleteVoiceAudio(assetId: string): Promise<void> {
  cache.delete(assetId)
  const db = await openDb()
  if (!db) return
  try {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(assetId)
  } catch {
    // Nothing to remove.
  }
}

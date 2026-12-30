import { useState } from 'react'

/** Like useState, but kept until the app is closed: opening a title and going back must not lose it. */
export function useSessionState<T extends string>(key: string, initial: T) {
  const storageKey = `rewatch-${key}`
  const [value, setValue] = useState<T>(() => (sessionStorage.getItem(storageKey) as T | null) ?? initial)
  const set = (next: T) => {
    sessionStorage.setItem(storageKey, next)
    setValue(next)
  }
  return [value, set] as const
}

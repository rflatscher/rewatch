/**
 * Small in-process cache for TMDB/OMDb answers that are consulted occasionally
 * and not worth persisting. Bounded: the oldest entry makes room for the new one.
 */
export class TtlCache<T> {
  private entries = new Map<string, { at: number; value: T }>()

  constructor(
    private ttlMs = 24 * 60 * 60 * 1000,
    private max = 500,
  ) {}

  get(key: string): T | undefined {
    const hit = this.entries.get(key)
    return hit && Date.now() - hit.at < this.ttlMs ? hit.value : undefined
  }

  set(key: string, value: T) {
    // Re-inserted rather than updated in place, so a refreshed entry counts as new.
    this.entries.delete(key)
    if (this.entries.size >= this.max) this.entries.delete(this.entries.keys().next().value!)
    this.entries.set(key, { at: Date.now(), value })
  }
}

/** Shared fetch init for the API backends and the feed reader.
 *
 * `reload` bypasses the browser cache when the user forces a sync; the
 * AbortSignal fallback keeps older runtimes that lack `AbortSignal.timeout`
 * working. Keep both behaviours in one place so they cannot drift.
 */
export function fetchOptions({
  reload = false,
  timeoutMs,
}: {
  reload?: boolean
  timeoutMs: number
}): RequestInit {
  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined

  return {
    cache: reload ? 'reload' : 'default',
    ...(signal ? { signal } : {}),
  }
}

/** Parses an absolute http(s) URL, with an optional base for relative hrefs. */
export function parseHttpUrl(value: string, base?: string): URL | undefined {
  try {
    const url = base === undefined ? new URL(value.trim()) : new URL(value, base)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

/**
 * Parses an http(s) YouTube URL, adding `https://` when the scheme is missing.
 * Unsafe schemes and non-YouTube hosts are rejected, so the result is safe to
 * use as an href and matches the hosts the channel parser accepts.
 */
export function parseYouTubeUrl(value: string): URL | undefined {
  const raw = value.trim()
  // A scheme-like prefix must be passed through to parseHttpUrl (which rejects
  // javascript:/data:); only schemeless hosts get the https:// prefix. The
  // exception mirrors scheme.ts so `youtube.com:8080/...` stays a host:port.
  const hasScheme =
    /^[a-z][a-z0-9+.-]*:/i.test(raw) &&
    !/^(?:localhost|(?:[a-z0-9-]+\.)+[a-z0-9-]+):\d+(?:[/?#]|$)/i.test(raw)
  const url = parseHttpUrl(hasScheme ? raw : `https://${raw}`)
  if (!url) return undefined

  const hostname = url.hostname.replace(/^(?:www|m)\./i, '')
  return /(^|\.)youtube\.com$/.test(hostname) ? url : undefined
}

/** Hostname for display, falling back to the original string when unparseable. */
export function hostnameOrUrl(value: string): string {
  try {
    return new URL(value).hostname
  } catch {
    return value
  }
}

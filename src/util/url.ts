/** Parses an absolute http(s) URL, with an optional base for relative hrefs. */
export function parseHttpUrl(value: string, base?: string): URL | undefined {
  try {
    const url = base === undefined ? new URL(value.trim()) : new URL(value, base)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

/** Hostname for display, falling back to the original string when unparseable. */
export function hostnameOrUrl(value: string): string {
  try {
    return new URL(value).hostname
  } catch {
    return value
  }
}

// Both search endpoints share the same failure surface: a body that does not
// parse or does not have the expected shape is reported the same way, so the
// palette never shows a raw JSON/TypeError message.

const UNEXPECTED_RESPONSE = 'Search returned an unexpected response'

export async function readSearchResponse(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new Error(UNEXPECTED_RESPONSE)
  }
}

export interface SearchItem {
  id?: string
  url?: string
  name?: string
  thumbnail?: string
  subscribers?: number
  author?: { name?: string; thumbnails?: any[] } | null
}

/** Piped nests channel results in `items`; the startpage worker returns them directly. */
export function asSearchArray<K extends 'id' | 'url'>(
  value: unknown,
  key: K,
): (SearchItem & Record<K, string>)[] {
  if (
    !Array.isArray(value) ||
    value.some(
      (item) =>
        !item ||
        typeof item !== 'object' ||
        Array.isArray(item) ||
        typeof item[key] !== 'string' ||
        !item[key],
    )
  )
    throw new Error(UNEXPECTED_RESPONSE)

  return value
}

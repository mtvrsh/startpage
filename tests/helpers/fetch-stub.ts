import { vi } from 'vitest'

export function stubFetch(body: unknown) {
  const mock = vi.fn(async (_input: string, _init?: RequestInit) => ({
    ok: true,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', mock)
  return mock
}

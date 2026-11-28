import { vi } from 'vitest'
import type { WorkerEnv } from '../../startpage-api/src/access'

// Must match the path each test file passes to `vi.mock`: that call is hoisted
// and resolved relative to the test file, while `doMock` below resolves from
// this helper. Both spellings point at the same module id.
const CF_WORKER = '../../startpage-api/node_modules/youtubei.js/dist/src/platform/cf-worker.js'

export const ALLOWED_ORIGINS = 'https://app.example'

export const okLimit = { limit: async () => ({ success: true }) }

export function env(
  limit: WorkerEnv['FEED_LIMIT'] = okLimit,
  allowedOrigins = ALLOWED_ORIGINS,
): WorkerEnv {
  return { ALLOWED_ORIGINS: allowedOrigins, FEED_LIMIT: limit }
}

export function request(
  path: string,
  init: { origin?: string | null; referer?: string; method?: string } = {},
) {
  const headers: Record<string, string> = {}
  if (init.origin !== null) headers.Origin = init.origin ?? ALLOWED_ORIGINS
  if (init.referer) headers.Referer = init.referer
  return new Request(`https://worker.test${path}`, { headers, method: init.method ?? 'GET' })
}

// The router caches a `getYt()` singleton, so each route test resets the
// module registry and re-mocks the client before importing the handler.
export async function withInnertube(client: Record<string, unknown>) {
  vi.resetModules()
  vi.doMock(CF_WORKER, () => ({ Innertube: { create: async () => client } }))
  return (await import('../../startpage-api/src/router')).handleRequest
}

export function resetWorkerMocks() {
  vi.restoreAllMocks()
  vi.resetModules()
}

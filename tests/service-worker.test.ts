import { afterEach, describe, expect, test, vi } from 'vitest'
import { registerServiceWorker, watchForServiceWorkerUpdates } from '../src/lib/service-worker'
import swSource from '../src/sw.js?raw'

type Listener = () => void

function stubNavigator(controller: unknown) {
  const listeners: Listener[] = []
  const register = vi.fn(async () => ({}) as ServiceWorkerRegistration)

  vi.stubGlobal('navigator', {
    serviceWorker: {
      controller,
      addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
      register,
    },
  })

  return {
    listeners,
    register,
    emit: () => listeners.forEach((listener) => listener()),
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('watchForServiceWorkerUpdates', () => {
  test('ignores the claim of a first install', () => {
    const { listeners, emit } = stubNavigator(null)
    const reload = vi.fn()

    watchForServiceWorkerUpdates(reload)
    emit()

    expect(listeners).toHaveLength(0)
    expect(reload).not.toHaveBeenCalled()
  })

  test('reloads once when a new worker takes over', () => {
    const { emit } = stubNavigator({})
    const reload = vi.fn()

    watchForServiceWorkerUpdates(reload)
    emit()
    emit()

    expect(reload).toHaveBeenCalledTimes(1)
  })
})

describe('registerServiceWorker', () => {
  test('does not register outside production', () => {
    const { register } = stubNavigator(null)

    registerServiceWorker()

    expect(register).not.toHaveBeenCalled()
  })

  test('registers at the app base in production', () => {
    vi.stubEnv('PROD', true)
    const { register } = stubNavigator(null)

    registerServiceWorker()

    expect(register).toHaveBeenCalledWith('/startpage/sw.js')
  })
})

const SW_ORIGIN = 'https://mtvrsh.github.io'

interface FakeFetchEventRequest {
  url: string
  method: string
  mode: string
}

interface FakeFetchEvent {
  request: FakeFetchEventRequest
  respondWith: (response: Promise<unknown>) => void
}

type FetchHandler = (event: FakeFetchEvent) => void

// Runs the built worker source against stubbed SW globals and returns its
// fetch handler. Only the fetch handler is exercised; install/activate are
// registered against harmless stubs.
function loadFetchHandler() {
  const listeners = new Map<string, FetchHandler>()
  const cacheMatch = vi.fn(async (_request: unknown) => undefined)
  const fetchStub = vi.fn(async (_request: unknown) => ({ ok: true }))
  const selfStub = {
    location: { origin: SW_ORIGIN },
    addEventListener: (type: string, listener: FetchHandler) => listeners.set(type, listener),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  }
  const cachesStub = {
    match: cacheMatch,
    open: vi.fn(async () => ({ put: vi.fn(async () => {}) })),
    keys: vi.fn(async () => []),
    delete: vi.fn(async () => true),
  }
  const code = swSource.replace('import.meta.env.VITE_GIT_COMMIT', "'test-version'")
  expect(code).not.toBe(swSource)

  new Function('self', 'caches', 'fetch', 'Request', code)(
    selfStub,
    cachesStub,
    fetchStub,
    class {
      constructor(
        public url: string,
        public init?: unknown,
      ) {}
    },
  )

  const handler = listeners.get('fetch')
  if (!handler) throw new Error('sw.js registered no fetch handler')

  return { handler, cacheMatch, fetchStub }
}

function dispatch(handler: FetchHandler, request: FakeFetchEventRequest) {
  let response: Promise<unknown> | undefined
  handler({
    request,
    respondWith: (value) => {
      response = value
    },
  })
  return response
}

describe('sw.js fetch handler', () => {
  test('does not intercept cross-origin thumbnails', () => {
    const { handler, cacheMatch, fetchStub } = loadFetchHandler()

    const response = dispatch(handler, {
      url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      method: 'GET',
      mode: 'no-cors',
    })

    expect(response).toBeUndefined()
    expect(cacheMatch).not.toHaveBeenCalled()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  test('does not intercept cross-origin API calls', () => {
    const { handler, cacheMatch, fetchStub } = loadFetchHandler()

    const response = dispatch(handler, {
      url: 'https://startpage-api.mtvrs.workers.dev/channels/UC123',
      method: 'GET',
      mode: 'cors',
    })

    expect(response).toBeUndefined()
    expect(cacheMatch).not.toHaveBeenCalled()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  test('serves same-origin assets from the precache, falling back to fetch', async () => {
    const { handler, cacheMatch, fetchStub } = loadFetchHandler()
    const request = {
      url: `${SW_ORIGIN}/startpage/assets/index.js`,
      method: 'GET',
      mode: 'cors',
    }

    const response = dispatch(handler, request)

    expect(response).toBeDefined()
    await expect(response).resolves.toEqual({ ok: true })
    expect(cacheMatch).toHaveBeenCalledWith(request)
    expect(fetchStub).toHaveBeenCalledWith(request)
  })

  test('serves navigations from the precached index.html', async () => {
    const { handler, cacheMatch } = loadFetchHandler()

    const response = dispatch(handler, {
      url: `${SW_ORIGIN}/startpage/settings`,
      method: 'GET',
      mode: 'navigate',
    })

    expect(response).toBeDefined()
    await expect(response).resolves.toEqual({ ok: true })
    expect(cacheMatch).toHaveBeenCalledWith('index.html')
  })

  test('ignores non-GET requests', () => {
    const { handler } = loadFetchHandler()

    const response = dispatch(handler, {
      url: `${SW_ORIGIN}/startpage/assets/index.js`,
      method: 'POST',
      mode: 'cors',
    })

    expect(response).toBeUndefined()
  })
})

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { tick } from 'svelte'
import SearchPalette from '../src/lib/SearchPalette.svelte'
import { app } from '../src/lib/state/app.svelte'
import { Channels } from '../src/share/channels'
import { config, defaults } from '../src/share/config'
import strings from '../src/share/strings'
import { mountFixture } from './helpers/component-fixture'

const CHANNEL_URL = 'https://www.youtube.com/@AsmonTV/'

let target: HTMLDivElement
let cleanup: () => void

beforeEach(() => {
  // The palette debounces typing; fake timers keep the pending timer from
  // firing after the test and hitting a real network.
  vi.useFakeTimers()
  config.set({ ...structuredClone(defaults), instanceType: 'startpage' })
  app.searchOpen = false
  const fixture = mountFixture(SearchPalette)
  target = fixture.target
  cleanup = fixture.cleanup
})

afterEach(() => {
  cleanup()
  app.searchOpen = false
  Channels.restore([])
  config.set(structuredClone(defaults))
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function openAndType(value: string) {
  app.searchOpen = true
  await tick()

  let input = target.querySelector<HTMLInputElement>('.palette__input')

  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  await tick()
}

async function flush() {
  // Drain the fetch promise chain without moving the debounce clock.
  await vi.advanceTimersByTimeAsync(0)
  await tick()
}

async function submit() {
  target
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))

  await flush()
}

describe('SearchPalette feedback', () => {
  test('shows the backend error when the search request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404, json: async () => ({ error: 'not found' }) })),
    )

    await openAndType('query')
    await submit()

    expect(target.querySelector('.palette__error')?.textContent).toBe('Search failed (HTTP 404)')
  })

  test('clears the error when a retry of the same query succeeds', async () => {
    let failing = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        failing
          ? { ok: false, status: 500, json: async () => ({}) }
          : { ok: true, status: 200, json: async () => [] },
      ),
    )

    await openAndType('query')
    await submit()
    expect(target.querySelector('.palette__error')?.textContent).toBe('Search failed (HTTP 500)')

    // Enter again without editing: the retry replaces both the error and the
    // stale empty state with the new outcome.
    failing = false
    await submit()

    expect(target.querySelector('.palette__error')).toBeNull()
    expect(target.querySelector('.palette__empty')?.textContent).toBe(strings.noChannelsFound)
  })

  test('submitting cancels the pending debounced search', async () => {
    let fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }))
    vi.stubGlobal('fetch', fetchMock)

    await openAndType('query')
    await submit()
    await vi.advanceTimersByTimeAsync(300)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('joins an in-flight request when the same query is submitted again', async () => {
    let resolveFirst: () => void = () => {}
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFirst = () => resolve({ ok: true, status: 200, json: async () => [] })
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await openAndType('query')
    await vi.advanceTimersByTimeAsync(300)

    // Enter while the debounced request is pending must not spend a second one.
    await submit()

    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveFirst()
    await flush()

    expect(target.querySelector('.palette__error')).toBeNull()
    expect(target.querySelector('.palette__empty')?.textContent).toBe(strings.noChannelsFound)
  })

  test('shows a no-results message for a successful search with no channels', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
    )

    await openAndType('query')
    await submit()

    expect(target.querySelector('.palette__error')).toBeNull()
    expect(target.querySelector('.palette__empty')?.textContent).toBe(strings.noChannelsFound)
  })

  test('does not show a stale no-results message after reopening', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
    )

    await openAndType('query')
    await submit()
    expect(target.querySelector('.palette__empty')).not.toBeNull()

    app.searchOpen = false
    await tick()
    await openAndType('query')

    // The reopened palette knows nothing about the previous session's result:
    // the empty state must wait for this search, not reuse the old marker.
    expect(target.querySelector('.palette__empty')).toBeNull()
  })

  test('navigates with ArrowDown after reopening', async () => {
    await openAndType(CHANNEL_URL)

    target
      .querySelector<HTMLElement>('.palette__panel')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    await tick()
    expect(app.searchOpen).toBe(false)

    await openAndType(CHANNEL_URL)

    target
      .querySelector<HTMLElement>('.palette__panel')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      )
    await tick()

    expect(document.activeElement).toBe(target.querySelector('.palette__link'))

    target
      .querySelector<HTMLElement>('.palette__panel')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
    await tick()

    expect(document.activeElement).toBe(target.querySelector('.palette__input'))
  })

  test('does not close while typing a plain-character close key', async () => {
    config.set({
      ...structuredClone(defaults),
      instanceType: 'startpage',
      keybind: { ...structuredClone(defaults.keybind), close: 'q' },
    })

    await openAndType('query')
    target
      .querySelector<HTMLInputElement>('.palette__input')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true, cancelable: true }))
    await tick()

    expect(app.searchOpen).toBe(true)

    // The same key still closes when the focus is not in a text field.
    target
      .querySelector<HTMLElement>('.palette__panel')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true, cancelable: true }))
    await tick()
    expect(app.searchOpen).toBe(false)
  })

  test('shows a failed channel add in the same error area', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('NetworkError when attempting to fetch resource.')
      }),
    )

    await openAndType(CHANNEL_URL)
    await submit()

    expect(target.querySelector('.palette__error')?.textContent).toBe(
      'NetworkError when attempting to fetch resource.',
    )
  })
})

describe('SearchPalette URL detection', () => {
  test('renders a safe absolute href for a schemeless channel URL', async () => {
    await openAndType('youtube.com/@foo')

    expect(target.querySelector<HTMLAnchorElement>('.palette__link')?.getAttribute('href')).toBe(
      'https://youtube.com/@foo',
    )
  })

  test('searches text that merely mentions youtube.com', async () => {
    await openAndType('how to find youtube.com channels')

    expect(target.querySelector('.palette__link')).toBeNull()
  })

  test('does not treat an unsafe scheme mentioning youtube.com as a URL', async () => {
    await openAndType('javascript:alert(1)//youtube.com')

    expect(target.querySelector('.palette__link')).toBeNull()
  })
})

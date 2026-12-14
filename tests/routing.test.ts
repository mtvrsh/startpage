import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { tick } from 'svelte'
import App from '../src/App.svelte'
import { mountFixture } from './helpers/component-fixture'

let target: HTMLDivElement
let cleanup: () => void

let settingsButton = () => target.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')!

let hasSettings = () => target.querySelector('[role="dialog"]') !== null

let historyGo = async (direction: 'back' | 'forward', path: string) => {
  history[direction]()
  await vi.waitFor(() => expect(location.pathname).toBe(path))
  await tick()
}

beforeEach(async () => {
  history.replaceState(null, '', '/startpage/')

  const fixture = mountFixture(App)
  target = fixture.target
  cleanup = fixture.cleanup
  await tick()
})

afterEach(() => cleanup())

// One `App` per file: `navaid` registers global history listeners on `listen()`
// and never removes them, so a second mount would double-handle navigation.
describe('App routing', () => {
  test('keeps route state in sync with browser navigation', async () => {
    settingsButton().click()
    await tick()

    expect(location.pathname).toBe('/startpage/settings')
    expect(hasSettings()).toBe(true)

    await historyGo('back', '/startpage/')
    expect(hasSettings()).toBe(false)

    await historyGo('forward', '/startpage/settings')
    expect(hasSettings()).toBe(true)

    await historyGo('back', '/startpage/')
    settingsButton().click()
    await tick()

    expect(location.pathname).toBe('/startpage/settings')
    expect(hasSettings()).toBe(true)
  })

  test('renders the legacy settings tabs as not found', async () => {
    history.pushState(null, '', '/startpage/settings/channels')
    await tick()

    expect(location.pathname).toBe('/startpage/settings/channels')
    expect(hasSettings()).toBe(false)
    expect(target.textContent).toContain('Page not found')
  })
})

import { afterEach, describe, expect, test } from 'vitest'
import { tick } from 'svelte'
import Host from './fixtures/InputNumberHost.svelte'
import { mountFixture } from './helpers/component-fixture'

let target: HTMLDivElement
let cleanup: () => void

function render() {
  const fixture = mountFixture(Host)
  target = fixture.target
  cleanup = fixture.cleanup
}

function input() {
  return target.querySelector('input')!
}

function boundValue() {
  return target.querySelector('output')!.textContent
}

function type(value: string) {
  input().value = value
  input().dispatchEvent(new Event('input', { bubbles: true }))
}

function blur() {
  input().dispatchEvent(new Event('blur', { bubbles: true }))
}

afterEach(() => cleanup())

describe('InputNumber', () => {
  test('writes integer input immediately', async () => {
    render()
    await tick()

    type('7')
    await tick()

    expect(boundValue()).toBe('7')
    expect(input().value).toBe('7')
  })

  test('spinner press keeps focus and the pending fraction', async () => {
    render()
    await tick()

    type('1.5')
    await tick()

    const up = target.querySelector<HTMLButtonElement>('.input-number__spinner--up')!
    const pointerdown = new Event('pointerdown', { bubbles: true, cancelable: true })
    const mousedown = new Event('mousedown', { bubbles: true, cancelable: true })
    up.dispatchEvent(pointerdown)
    up.dispatchEvent(mousedown)
    await tick()

    expect(pointerdown.defaultPrevented).toBe(true)
    expect(mousedown.defaultPrevented).toBe(true)
    expect(boundValue()).toBe('5')
    expect(input().value).toBe('1.5')

    up.click()
    await tick()

    expect(boundValue()).toBe('6')
    expect(input().value).toBe('6')
  })

  test('steps from the committed value while a fraction is displayed', async () => {
    render()
    await tick()

    type('1.5')
    await tick()

    target.querySelector<HTMLButtonElement>('.input-number__spinner--up')!.click()
    await tick()

    expect(boundValue()).toBe('6')
    expect(input().value).toBe('6')
  })

  test('keeps fractions out of the store and rounds them on blur', async () => {
    render()
    await tick()

    type('1.5')
    await tick()

    expect(boundValue()).toBe('5')
    expect(input().value).toBe('1.5')

    blur()
    await tick()

    expect(boundValue()).toBe('2')
    expect(input().value).toBe('2')
  })

  test('normalizes a fraction that rounds to the committed value on blur', async () => {
    render()
    await tick()

    type('5.4')
    await tick()

    expect(boundValue()).toBe('5')
    expect(input().value).toBe('5.4')

    blur()
    await tick()

    expect(boundValue()).toBe('5')
    expect(input().value).toBe('5')
  })
})

import { afterEach, describe, expect, test } from 'vitest'
import { compile, compileString } from 'sass-embedded'
import { MODES, PALETTES, applyTheme, isMode, isPalette } from '../src/lib/theme'

const tokens = [
  '--color-bg',
  '--color-fg',
  '--color-fg-inactive',
  '--color-surface',
  '--color-surface-light',
  '--color-accent',
  '--color-accent-text',
  '--color-accent-light',
  '--color-on-accent',
  '--color-on-accent-light',
  '--color-error',
  '--color-error-text',
  '--color-on-error',
  '--color-visited',
  '--theme-color-overlay',
]

describe('theme identifiers', () => {
  test('recognizes only known palettes and modes', () => {
    for (const palette of PALETTES) expect(isPalette(palette)).toBe(true)
    for (const mode of MODES) expect(isMode(mode)).toBe(true)

    expect(isPalette('solarized')).toBe(false)
    expect(isPalette(42)).toBe(false)
    expect(isMode('auto')).toBe(false)
    expect(isMode(undefined)).toBe(false)
  })
})

describe('applyTheme', () => {
  afterEach(() => applyTheme('gruvbox', 'system'))

  test('sets palette and mode on the document root', () => {
    applyTheme('catppuccin', 'dark')

    expect(document.documentElement.dataset.palette).toBe('catppuccin')
    expect(document.documentElement.dataset.mode).toBe('dark')
  })
})

describe('palette definitions', () => {
  test('every palette/mode pair has the full token set', () => {
    // Exercise the same mixin app.scss uses, so a role missing from a palette
    // map cannot silently fall back to an undefined custom property.
    const { css } = compileString(
      `@use 'lib/scss/themes' as *;
       @each $palette, $modes in $palettes {
         @each $mode, $colors in $modes {
           .#{$palette}-#{$mode} { @include theme-tokens($colors); }
         }
       }`,
      { loadPaths: ['src'] },
    )

    for (const palette of PALETTES)
      for (const mode of ['light', 'dark']) {
        const selector = `.${palette}-${mode} {`
        const start = css.indexOf(selector)
        expect(start, selector).toBeGreaterThan(-1)

        const block = css.slice(start, css.indexOf('}', start))
        for (const token of tokens) expect(block, `${selector} ${token}`).toContain(token)
      }
  })

  test('app.scss defines a selector for every palette and mode', () => {
    const { css } = compile('src/app.scss')

    // Sass unquotes interpolated attribute values in the emitted CSS.
    for (const palette of PALETTES)
      for (const mode of MODES)
        expect(css).toContain(`[data-palette=${palette}][data-mode=${mode}]`)
  })
})

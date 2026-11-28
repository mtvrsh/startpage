// Leaf module: theme identifiers live here so config validation can check them
// without importing stores or components (see backend-types.ts for the same
// pattern). The palette keys must have a matching entry in scss/_themes.scss.
export const PALETTES = ['gruvbox', 'catppuccin', 'opencode'] as const

export type Palette = (typeof PALETTES)[number]

export const isPalette = (value: unknown): value is Palette =>
  typeof value === 'string' && (PALETTES as readonly string[]).includes(value)

export const MODES = ['system', 'light', 'dark'] as const

export type Mode = (typeof MODES)[number]

export const isMode = (value: unknown): value is Mode =>
  typeof value === 'string' && (MODES as readonly string[]).includes(value)

/** Applies the stored theme through attributes so CSP never sees inline styles. */
export function applyTheme(palette: Palette, mode: Mode) {
  const root = document.documentElement.dataset
  root.palette = palette
  root.mode = mode
}

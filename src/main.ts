import { mount } from 'svelte'
import { get } from 'svelte/store'
import './app.scss'
import App from './App.svelte'
import { applyTheme } from './lib/theme'
import { config } from './share/config'

// Apply the stored theme before mounting so the first paint uses it; App.svelte
// keeps it in sync with later changes made in settings.
const { themePalette, themeMode } = get(config)
applyTheme(themePalette, themeMode)

export default mount(App, {
  target: document.getElementById('app')!,
})

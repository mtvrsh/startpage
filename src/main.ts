import { mount } from 'svelte'
import { get } from 'svelte/store'
import './app.scss'
import App from './App.svelte'
import { applyTheme } from './lib/theme'
import { registerServiceWorker } from './lib/service-worker'
import bookmarks from './share/bookmarks'
import { Channels } from './share/channels'
import { Config, config } from './share/config'
import { Feeds } from './share/feeds'
import { Status } from './share/status'

// Persist store changes for the whole session, before the first render can
// change anything.
Status.saveOnUpdate()
Config.saveOnUpdate()
Channels.saveOnUpdate()
Feeds.saveOnUpdate()
bookmarks.subscribeToLocalStorage()

// Apply the stored theme before mounting so the first paint uses it; App.svelte
// keeps it in sync with later changes made in settings.
const { themePalette, themeMode } = get(config)
applyTheme(themePalette, themeMode)

registerServiceWorker()

// Boot the feeds once, independently of which route renders first. Both calls
// are single-flight and cached, so a later manual sync joins or bypasses them.
Channels.refetch()
Feeds.refetch()

export default mount(App, {
  target: document.getElementById('app')!,
})

<script lang="ts">
  import navaid from 'navaid'
  import config from './config'
  import strings from './share/strings'
  import bookmarks from './share/bookmarks'
  import { app } from './lib/state/app.svelte'
  import { routes } from './routes'
  import { Channels } from './share/channels'
  import { Feeds } from './share/feeds'
  import { Config, config as userConfig } from './share/config'
  import { Status } from './share/status'
  import { isKeybindKey } from './util/keyboard'
  import { applyTheme } from './lib/theme'
  import { registerServiceWorker } from './lib/service-worker'
  import Dock from './lib/Dock.svelte'
  import FetchProgress from './lib/FetchProgress.svelte'
  import Home from './lib/Home.svelte'
  import SearchPalette from './lib/SearchPalette.svelte'

  registerServiceWorker()

  let main = $state(routes.home)
  let router = navaid(config.base, (uri) => {
    main = routes.notFound
    app.route.path = uri
  })

  for (let [_, route] of Object.entries(routes))
    router.on(route.path, (args) => {
      main = { ...route, args: { ...route.args, ...args } }
      app.route.path = route.path
    })

  // Legacy settings tabs: channel/bookmark management now lives in the columns.
  router.on(strings.paths.channels, () => (app.route.path = strings.paths.settings))
  router.on(strings.paths.bookmarks, () => (app.route.path = strings.paths.settings))

  // Render the requested route right away. Listening on the current URL would
  // let the route callbacks overwrite the redirect path stored by `404.html`.
  router.listen(config.base + app.route.path)

  $effect(() => {
    let path = app.route.path

    // `router.route` always pushes when a base is configured, so skip when the
    // location already matches; otherwise back/forward would truncate history.
    if (router.format(location.pathname) !== path) router.route(path)
  })

  let title = $derived(
    main.name ? main.name.replace(/%(\w)+%/g, (arg) => main.args[arg.slice(1, -1)]) : config.name,
  )

  let isHome = $derived(main.path === strings.paths.home)
  let isSettings = $derived(main.path === strings.paths.settings)
  // The page behind a modal must not be tabbable; `inert` does that without a
  // hand-rolled focus trap on each overlay.
  let modalOpen = $derived(isSettings || app.searchOpen)

  let closeSettings = () => (app.route.path = strings.paths.home)

  let previousFocus: HTMLElement | null = null
  let wasSettings = false

  // Primitive deriveds: unrelated config edits must not re-run the effect
  // below, which also samples token colors and forces a style recalculation.
  let themePalette = $derived($userConfig.themePalette)
  let themeMode = $derived($userConfig.themeMode)

  $effect(() => {
    // Read the theme here too: this effect samples the token colors below, so
    // it must re-run (after applying the new theme) when settings change one.
    applyTheme(themePalette, themeMode)

    if (isSettings && !wasSettings) previousFocus = document.activeElement as HTMLElement | null

    if (!isSettings && wasSettings) previousFocus?.focus?.()

    wasSettings = isSettings

    document.body.style.overflow = modalOpen ? 'hidden' : ''

    // Extensions that read <meta name="theme-color"> re-sample on user events
    // and on changes to this tag, so update it when an overlay opens or closes.
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta)
      meta.content = getComputedStyle(document.documentElement)
        .getPropertyValue(modalOpen ? '--theme-color-overlay' : '--color-bg')
        .trim()
  })

  let handleGlobalKeydown = (event: KeyboardEvent) => {
    if (!isSettings) return

    // A close key that is a plain character (a custom keybind like `q`) must
    // not close settings while that character is being typed into a field.
    // Named keys such as Escape still close from anywhere.
    if (!isKeybindKey(event, $userConfig.keybind.close)) return

    event.preventDefault()
    closeSettings()
  }

  Status.saveOnUpdate()
  Config.saveOnUpdate()
  Channels.saveOnUpdate()
  Feeds.saveOnUpdate()
  bookmarks.subscribeToLocalStorage()
</script>

<svelte:document onkeydown={handleGlobalKeydown} />

<svelte:head>
  <title>{title}</title>
</svelte:head>

<div class="app">
  <FetchProgress />

  <div class="app__background" inert={modalOpen}>
    {#if isHome || isSettings}
      <Home />
    {/if}

    {#if !isHome && !isSettings}
      <main.view {...main.args} />
    {/if}

    <Dock />
  </div>

  {#if isSettings}
    <div class="overlay">
      <button
        class="overlay__backdrop"
        type="button"
        tabindex="-1"
        aria-label={strings.close}
        onclick={closeSettings}
      ></button>

      <div class="overlay__panel" role="dialog" aria-modal="true" aria-label={strings.settings}>
        <main.view {...main.args} />
      </div>
    </div>
  {/if}

  <SearchPalette />
</div>

<style lang="scss">
  @use 'lib/scss/variables' as *;
  @use 'lib/scss/mixins' as *;

  .app {
    display: grid;
    grid-template-rows: 1fr;
    height: 100dvh;
    min-height: 0;
  }

  .app__background {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }

  .overlay {
    position: fixed;
    inset: 0;
    z-index: $overlay-z-index;
    display: grid;
    place-items: center;
    padding: var(--gap-2);

    &__backdrop {
      @include backdrop-button;
    }

    &__panel {
      @include overlay-panel;
      width: min(100%, 52rem);
      height: min(100%, 90dvh);
    }
  }
</style>

<script lang="ts">
  import global from '../config'
  import strings from '../share/strings'
  import { Channels } from '../share/channels'
  import { Config, config } from '../share/config'
  import { app } from './state/app.svelte'
  import { backend } from '../lib/api/backend'
  import { FocusNavigator } from '../util/focus.svelte'
  import { isKeybindKey, isTypedCharacter } from '../util/keyboard'
  import { parseYouTubeUrl } from '../util/url'
  import { errorMessage as errorText } from '../util/errors'
  import Image from './Image.svelte'
  import IconSearch from './icons/Search.svelte'
  import type { SearchChannelsResult } from '../lib/api/backend'
  import { getDirectThumbnail } from '../util/youtube'

  let focus = new FocusNavigator()
  // Replaced wholesale with each response and read through a copied sort, so the
  // per-item proxies of $state buy nothing here.
  let suggestions = $state.raw<SearchChannelsResult[]>([])
  let query = $state('')
  let errorMessage = $state('')
  // The query the latest response belongs to; keeps "no results" from showing
  // while a debounced search for the current query is still in flight.
  let completedQuery = $state('')
  let timeout = 0
  // Identifies the latest search, so a superseded request (e.g. Enter while the
  // debounced search is still in flight) cannot overwrite its outcome.
  let searchId = 0
  // The request for the current query, shared by the debounced run and any
  // submit that happens while it is still in flight.
  let inFlight: { query: string; promise: Promise<SearchChannelsResult[]> } | null = null

  let focusKeybind = $derived(Config.getUsedKeybind($config.keybind.focusSearch))
  let closeKeybind = $derived($config.keybind.close)

  let youTubeUrl = $derived(parseYouTubeUrl(query))
  let isUrl = $derived(!!youTubeUrl)

  let visibleSuggestions = $derived(
    [...suggestions]
      .sort((channelA, channelB) => channelB.subscribers - channelA.subscribers)
      .slice(0, global.search.max),
  )

  let showNoResults = $derived(
    !!query && completedQuery === query && !suggestions.length && !errorMessage,
  )

  let open = () => (app.searchOpen = true)

  let close = () => {
    if (timeout) clearTimeout(timeout)
    timeout = 0
    focus.reset()

    app.searchOpen = false
  }

  let clearSuggestions = () => (suggestions = [])

  let showError = (error: unknown) => {
    errorMessage = errorText(error) || strings.requestFailed
  }

  let search = () => {
    // Submit or a retry replaces the debounced run that has not started yet.
    if (timeout) clearTimeout(timeout)
    timeout = 0

    const currentQuery = query

    if (!currentQuery) {
      completedQuery = ''
      clearSuggestions()
      return
    }

    completedQuery = ''
    // A retry (Enter without editing the query) must not leave the previous
    // failure on screen once this request succeeds.
    errorMessage = ''

    const requestId = ++searchId

    // A submit during an identical pending request joins it instead of
    // spending another worker request. Once it settles, Enter is a real retry.
    const reuse = inFlight?.query === currentQuery
    const promise = reuse ? inFlight!.promise : $backend.search(currentQuery)
    if (!reuse) inFlight = { query: currentQuery, promise }

    promise
      .then((channelResults) => {
        if (requestId !== searchId || query !== currentQuery) return
        suggestions = channelResults
        completedQuery = currentQuery
      })
      .catch((error) => {
        if (requestId !== searchId || query !== currentQuery) return
        clearSuggestions()
        showError(error)
      })
      .finally(() => {
        if (inFlight?.promise === promise) inFlight = null
      })
  }

  let searchDelayed = () => {
    if (timeout) clearTimeout(timeout)

    timeout = 0
    if (!isUrl) timeout = window.setTimeout(search, global.search.delayInMs)
  }

  let addChannel = (url: string) => {
    Channels.add(url).then(close).catch(showError)
  }

  let handleSubmit = (event: Event) => {
    event.preventDefault()

    if (!query) {
      clearSuggestions()
      return
    }

    if (isUrl) {
      addChannel(query)
      return
    }

    search()
  }

  let handleInput = () => {
    // Any edit invalidates the completed marker: retyping a query that was
    // searched before (e.g. in a previous palette session) must not show a
    // stale "no results" state while the debounced search is pending.
    completedQuery = ''
    errorMessage = ''
    focus.index = 0
    searchDelayed()
  }

  let handleGlobalKeybinds = (event: KeyboardEvent) => {
    if (app.searchOpen && isKeybindKey(event, closeKeybind)) {
      event.preventDefault()
      close()
      return
    }

    if (!isKeybindKey(event, focusKeybind)) return

    event.preventDefault()

    if (app.searchOpen) close()
    else open()
  }

  let handlePanelKeybinds = (event: KeyboardEvent) => {
    // A plain-character close key (e.g. `q`) must not close the palette while
    // that character is being typed into the search field.
    if (isTypedCharacter(event)) return

    event.stopPropagation()

    if (isKeybindKey(event, closeKeybind)) {
      event.preventDefault()
      close()
      return
    }

    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault()
        if (focus.items.length) focus.prev()
        break
      case 'ArrowDown':
        event.preventDefault()
        if (focus.items.length) focus.next()
        break
    }
  }

  // The palette panel exists only while open, so mounting it starts a fresh
  // session: stale query/results cannot leak in from the previous one. Restoring
  // focus in the cleanup covers every close path (keybind, backdrop, add).
  let startSession = () => {
    const previousFocus = document.activeElement as HTMLElement | null

    query = ''
    errorMessage = ''
    clearSuggestions()
    focus.index = 0

    return () => previousFocus?.focus?.()
  }

  let focusOnMount = (node: HTMLInputElement) => {
    node.focus()
  }

  // A pending debounced search must not fire after the palette is gone.
  $effect(() => () => clearTimeout(timeout))
</script>

<svelte:document onkeydown={handleGlobalKeybinds} />

{#if app.searchOpen}
  <div class="palette" {@attach startSession}>
    <button
      class="palette__backdrop"
      type="button"
      tabindex="-1"
      aria-label={strings.close}
      onclick={close}
    ></button>

    <div
      class="palette__panel"
      role="dialog"
      aria-modal="true"
      aria-label={strings.searchForChannel}
      tabindex="-1"
      onkeydown={handlePanelKeybinds}
    >
      <form class="palette__form" onsubmit={handleSubmit}>
        <span class="palette__icon">
          <IconSearch />
        </span>

        <input
          class="palette__input"
          type="search"
          placeholder={strings.searchForChannel}
          aria-label={strings.searchForChannel}
          autocomplete="off"
          spellcheck="false"
          oninput={handleInput}
          bind:value={query}
          bind:this={focus.items[0]}
          {@attach focusOnMount}
        />
      </form>

      {#if errorMessage}
        <p class="palette__error">{errorMessage}</p>
      {/if}

      {#if isUrl}
        <ul class="palette__list">
          <li>
            <a
              class="palette__link"
              href={youTubeUrl?.href}
              onclick={(event) => {
                event.preventDefault()
                addChannel(query)
              }}
              bind:this={focus.items[1]}
              tabindex="-1"
            >
              <p class="palette__name">{strings.add} {query}</p>
            </a>
          </li>
        </ul>
      {:else if visibleSuggestions.length}
        <ul class="palette__list">
          {#each visibleSuggestions as { url, name, thumbnail }, index (url)}
            <li>
              <a
                class="palette__link"
                href={url}
                onclick={(event) => {
                  event.preventDefault()
                  addChannel(url)
                }}
                bind:this={focus.items[index + 1]}
                tabindex="-1"
              >
                <div class="palette__thumbnail">
                  <!-- No crossorigin: proxied thumbnail hosts may not send CORS headers. -->
                  <Image
                    src={$config.useDirectThumbnails ? getDirectThumbnail(thumbnail) : thumbnail}
                    alt={strings.thumbnail}
                    referrerpolicy="no-referrer"
                  />
                </div>
                <p class="palette__name" title={name}>{name}</p>
              </a>
            </li>
          {/each}
        </ul>
      {:else if showNoResults}
        <p class="palette__empty">{strings.noChannelsFound}</p>
      {/if}
    </div>
  </div>
{/if}

<style lang="scss">
  @use 'scss/variables' as *;
  @use 'scss/mixins' as *;

  .palette {
    position: fixed;
    inset: 0;
    z-index: $overlay-z-index;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 12vh var(--gap-2) var(--gap-2);
    font-size: $font-size-ui;

    &__backdrop {
      @include backdrop-button;
    }

    &__panel {
      @include overlay-panel;
      flex-direction: column;
      width: min(100%, 40rem);
      max-height: min(70vh, 36rem);
    }

    &__form {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: var(--gap-1);
      padding: var(--gap-1);
      border-bottom: $border var(--color-surface);
    }

    &__icon {
      flex-shrink: 0;
      color: var(--color-fg-inactive);
    }

    &__input {
      flex: 1;
      min-width: 0;
      @include input-base;

      // Hide X button in searchbox in Chromium
      &::-webkit-search-cancel-button {
        display: none;
      }
    }

    &__error {
      padding: var(--gap-1);
      font-size: $font-size-body;
      color: var(--color-error-text);
      border-bottom: $border var(--color-surface);
    }

    &__empty {
      padding: var(--gap-1);
      font-size: $font-size-body;
      color: var(--color-fg-inactive);
    }

    &__list {
      overflow-y: auto;
    }

    &__link {
      display: flex;
      align-items: center;
      gap: var(--gap-1);
      padding: var(--gap-0) var(--gap-1);
      color: var(--color-accent-text);
      text-decoration: none;

      // Same hover fill as the bottom tabs and the dropdown rows.
      @include hover-tint('.palette__name');
    }

    &__thumbnail {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: $search-thumbnail-height;
      height: $search-thumbnail-height;
      // Fill the circle's content box without overflowing its padding.
      --icon-size: calc(#{$search-thumbnail-height} - 2 * #{$gap-1});
      padding: $gap-1 $gap-0;
      border-radius: 50%;
    }

    &__name {
      min-width: 0;
      @include ellipsis;
      font-size: $font-size-ui;
    }
  }
</style>

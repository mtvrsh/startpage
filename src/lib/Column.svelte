<script lang="ts">
  import type { Snippet } from 'svelte'
  import { config } from '../share/config'
  import strings from '../share/strings'
  import { isKeybindKey } from '../util/keyboard'

  let {
    title,
    addTitle = strings.add,
    adding = $bindable(false),
    form,
    actions,
    children,
  }: {
    title: string
    addTitle?: string
    adding?: boolean
    form?: Snippet
    actions?: Snippet
    children: Snippet
  } = $props()

  let formContainer = $state<HTMLElement>()
  let addButton = $state<HTMLButtonElement>()

  let closeFormIfPressedCloseKey = (event: KeyboardEvent) => {
    // isKeybindKey keeps a plain-character close key from closing the form
    // (and losing the text being typed) while that character is entered.
    if (!adding || !isKeybindKey(event, $config.keybind.close)) return

    event.preventDefault()
    adding = false
  }

  let closeFormIfClickedOutside = (event: MouseEvent) => {
    if (!adding) return

    let target = event.target as Node

    if (formContainer?.contains(target) || addButton?.contains(target)) return

    adding = false
  }
</script>

<svelte:window onkeyup={closeFormIfPressedCloseKey} onclick={closeFormIfClickedOutside} />

<section class="column">
  <header class="column__header">
    <h2 class="column__title">{title}</h2>

    <div class="column__actions">
      {@render actions?.()}

      {#if form}
        <button
          bind:this={addButton}
          class="column__action column__add"
          class:active={adding}
          type="button"
          title={addTitle}
          aria-label={addTitle}
          aria-expanded={adding}
          onclick={() => (adding = !adding)}>{adding ? '−' : '+'}</button
        >
      {/if}
    </div>
  </header>

  {#if adding && form}
    <div class="column__form" bind:this={formContainer}>
      {@render form()}
    </div>
  {/if}

  <div class="column__body">
    {@render children()}
  </div>
</section>

<style lang="scss">
  @use 'scss/variables' as *;
  @use 'scss/mixins' as *;

  .column {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;

    &__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $gap-1;
      padding: $gap-1;
      border-bottom: $border var(--color-surface);
    }

    &__title {
      min-width: 0;
      overflow: hidden;
      font-size: $font-size-ui;
      color: var(--color-fg-inactive);
      white-space: nowrap;
      text-overflow: ellipsis;
      user-select: none;
    }

    &__actions {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: $gap-0;
    }

    &__add {
      width: $icon-button-size;
      padding: 0;
      justify-content: center;
      font-size: $font-size-icon;

      &.active {
        @include active-tint;
      }
    }

    &__form {
      padding: $gap-1;
      border-bottom: $border var(--color-surface);
    }

    &__body {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-height: 0;
      overflow-y: auto;
    }
  }
</style>

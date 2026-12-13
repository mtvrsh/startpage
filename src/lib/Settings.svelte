<script lang="ts">
  import strings from '../share/strings'
  import { app } from './state/app.svelte'
  import SettingsGeneral from './SettingsGeneral.svelte'

  let close = () => (app.route.path = strings.paths.home)

  // Focus the close button as the overlay opens so keyboard users land inside
  // the dialog (Escape/backdrop still close it).
  let focusOnMount = (node: HTMLButtonElement) => node.focus()

  // Restore the element that opened the overlay when it closes. The root
  // element mounts before its children, so this captures the trigger before
  // the close button takes focus.
  let keepFocus = () => {
    const previousFocus = document.activeElement as HTMLElement | null

    return () => previousFocus?.focus?.()
  }
</script>

<div class="settings" {@attach keepFocus}>
  <header class="settings__header">
    <h1 class="settings__title">{strings.settings}</h1>

    <button
      class="settings__close"
      type="button"
      title={strings.close}
      aria-label={strings.close}
      {@attach focusOnMount}
      onclick={close}
    >
      ×
    </button>
  </header>

  <div class="settings__list">
    <SettingsGeneral />
  </div>
</div>

<style lang="scss">
  @use 'scss/variables' as *;
  @use 'scss/mixins' as *;

  .settings {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
    background: var(--color-bg);

    &__header {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: space-between;
      gap: $gap-1;
      padding: $gap-1;
      border-bottom: $border var(--color-surface);
    }

    &__title {
      @include ellipsis;
      font-size: $font-size-ui;
      color: var(--color-fg-inactive);
      user-select: none;
    }

    &__close {
      // Same geometry as the row delete, but keep a visible resting square in
      // the header instead of a bare "×" on the page background.
      @include icon-button-danger($icon-button-size, var(--color-surface));
    }

    &__list {
      flex: 1;
      min-height: 0;
      padding: $gap-2;
      overflow-y: auto;
    }
  }
</style>

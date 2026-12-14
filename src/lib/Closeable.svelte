<script lang="ts">
  import type { Snippet } from 'svelte'
  import { config } from '../share/config'
  import { isKeybindKey } from '../util/keyboard'

  let {
    children,
    open = $bindable(),
  }: {
    children: Snippet
    open: boolean
  } = $props()

  let container: HTMLElement

  let close = () => (open = false)

  let closeIfPressedCloseKey = (e: KeyboardEvent) => {
    // A character being typed into a field (e.g. inline rename) must not
    // close the dropdown; named keys like Escape still work.
    if (isKeybindKey(e, $config.keybind.close)) close()
  }

  let closeIfClickedElementNotInContainer = (e: MouseEvent) =>
    container.contains(e.target as HTMLElement) || close()
</script>

<svelte:window onkeyup={closeIfPressedCloseKey} onclick={closeIfClickedElementNotInContainer} />

<div bind:this={container}>
  {@render children()}
</div>

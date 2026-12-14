<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'

  let { value = $bindable(), class: className = '', ...args }: HTMLInputAttributes = $props()
</script>

<input class={['text', className]} bind:value {...args} />

<style lang="scss">
  @use '../scss/mixins' as *;

  .text {
    @include input-base;
    // Width belongs to the context: callers that need a fixed field set
    // --input-width (passed to this component) instead of reaching in
    // with a scoped-:global override.
    width: var(--input-width, auto);
  }
</style>

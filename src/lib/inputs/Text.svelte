<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'

  let { value = $bindable(), class: className = '', ...args }: HTMLInputAttributes = $props()
</script>

<input class={['text', className]} bind:value {...args} />

<style lang="scss">
  @use '../scss/mixins' as *;

  .text {
    @include input-base;
  }
</style>

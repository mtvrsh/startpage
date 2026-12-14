<script lang="ts" generics="T extends string">
  interface SelectOption {
    value: T
    label: string
  }

  let {
    id,
    label,
    selected = $bindable(),
    options,
    disabled = false,
    onchange = undefined,
  }: {
    id: string
    label: string
    selected: SelectOption
    options: SelectOption[]
    disabled?: boolean
    onchange?: () => void
  } = $props()

  let setSelected = (e: Event) => {
    const target = e.target as HTMLSelectElement
    const option = target.options[target.selectedIndex]

    selected = {
      value: option.value as T,
      label: option.label,
    }
  }

  let hasOption = (value: string) => options.some((option) => option.value === value)
</script>

{#snippet option(value: string, label: string)}
  <option {value}>{label}</option>
{/snippet}

<label for={id}>{label}</label>

<div class={['select', { disabled }]}>
  <select
    value={selected.value}
    onchange={(event) => {
      setSelected(event)
      onchange?.()
    }}
    {id}
    {disabled}
  >
    {#each options as { value, label } (value)}
      {@render option(value, label)}
    {/each}

    <!-- A value no longer present in `options` still needs to show in the
         closed control, so append it rather than re-ordering the whole list. -->
    {#if !hasOption(selected.value)}
      {@render option(selected.value, selected.label)}
    {/if}
  </select>
</div>

<style lang="scss">
  @use 'scss/variables' as *;
  @use 'scss/mixins' as *;

  label {
    user-select: none;
  }

  .select {
    position: relative;
    display: inline-flex;

    select {
      @include input-base;
      // Room for the replacement chevron plus a small gap so long labels
      // never touch it.
      padding-right: $gap-4;
      cursor: pointer;
    }

    // The native arrow is hidden by input-base's `appearance: none`. A CSS
    // triangle follows the field's color in both themes and ignores pointer
    // events so clicks still open the native dropdown.
    &::after {
      position: absolute;
      top: 50%;
      right: $gap-1;
      width: 0;
      height: 0;
      border-top: $gap-0 solid currentColor;
      border-right: $gap-0 solid transparent;
      border-left: $gap-0 solid transparent;
      content: '';
      transform: translateY(-50%);
      pointer-events: none;
    }

    &.disabled::after {
      color: var(--color-fg-inactive);
    }
  }
</style>

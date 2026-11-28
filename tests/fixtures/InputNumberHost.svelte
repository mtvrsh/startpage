<script lang="ts">
  import InputNumber from '../../src/lib/InputNumber.svelte'

  let value = $state(5)
</script>

<InputNumber id="limit" label="Limit" bind:value />
<output>{value}</output>

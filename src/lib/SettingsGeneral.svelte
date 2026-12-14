<script lang="ts">
  import appConfig from '../config'
  import strings from '../share/strings'
  import { Config, parseConfig, config, defaults } from '../share/config'
  import { BACKEND_TYPES, isInstanceType, type InstanceType } from '../lib/api/backend'
  import Bookmarks, { parseBookmarks } from '../share/bookmarks'
  import { Channels } from '../share/channels'
  import { Feeds } from '../share/feeds'
  import { isRecord } from '../util/validate'
  import { buildConfigFile } from '../share/config-file'
  import { MODES, PALETTES, isMode, isPalette, type Mode, type Palette } from '../lib/theme'
  import InputNumber from './InputNumber.svelte'
  import InputSelect from './InputSelect.svelte'
  import Text from './inputs/Text.svelte'
  import ToggleSwitch from './inputs/ToggleSwitch.svelte'

  let importError = $state('')

  const backendLabel: Record<InstanceType, string> = {
    piped: strings.piped,
    startpage: strings.startpageBackend,
  }

  const useBackend = (instanceType: InstanceType) => {
    backendUse = { value: instanceType, label: backendLabel[instanceType] }
  }

  const initialBackend: InstanceType = isInstanceType($config.instanceType)
    ? $config.instanceType
    : defaults.instanceType
  let backendUse = $state({
    value: initialBackend,
    label: backendLabel[initialBackend],
  })

  const paletteLabel: Record<Palette, string> = {
    gruvbox: strings.themeGruvbox,
    catppuccin: strings.themeCatppuccin,
    opencode: strings.themeOpenCode,
  }

  const modeLabel: Record<Mode, string> = {
    system: strings.themeSystem,
    light: strings.themeLight,
    dark: strings.themeDark,
  }

  const initialPalette = isPalette($config.themePalette)
    ? $config.themePalette
    : defaults.themePalette
  let paletteUse = $state({ value: initialPalette, label: paletteLabel[initialPalette] })

  const initialMode = isMode($config.themeMode) ? $config.themeMode : defaults.themeMode
  let modeUse = $state({ value: initialMode, label: modeLabel[initialMode] })

  let importInput: HTMLInputElement

  let exportConfig = () => {
    const data = buildConfigFile()
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'startpage-config.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  let importConfig = () => {
    importError = ''
    const file = importInput.files?.[0]
    if (!file) return

    file
      .text()
      .then((text) => JSON.parse(text))
      .then((imported: unknown) => {
        const payload = isRecord(imported) ? imported : {}
        const issues: string[] = []

        // Strict import: validate and normalize every section first, collecting
        // all problems. A single malformed entry rejects the whole payload, so
        // no store is ever left half-applied. Sections that are absent are left
        // untouched.
        const nextConfig =
          payload.config === undefined ? undefined : parseConfig(payload.config, issues)
        const nextBookmarks =
          payload.bookmarks === undefined ? undefined : parseBookmarks(payload.bookmarks, issues)
        const nextChannels =
          payload.channels === undefined
            ? undefined
            : Channels.parseStored(payload.channels, issues)
        const nextFeeds =
          payload.feeds === undefined ? undefined : Feeds.parseStored(payload.feeds, issues)

        if (issues.length) {
          console.error('Config import rejected', issues)
          importError =
            issues.length === 1
              ? `${strings.importFailed}: ${issues[0]}`
              : `${strings.importFailed}: ${issues[0]} (+${issues.length - 1} more)`
          return
        }

        if (nextConfig) {
          config.set(nextConfig)
          useBackend(nextConfig.instanceType)
          paletteUse = {
            value: nextConfig.themePalette,
            label: paletteLabel[nextConfig.themePalette],
          }
          modeUse = { value: nextConfig.themeMode, label: modeLabel[nextConfig.themeMode] }
        }
        if (nextBookmarks) Bookmarks.restore(nextBookmarks)
        if (nextChannels) {
          Channels.restore(nextChannels)
          // Imported channels carry no videos (exports never include them) and
          // Channels.svelte is already mounted behind this overlay, so its
          // mount-time refetch won't fire again. Reload so the feed fills.
          Channels.refetch({ reload: true })
        }
        if (nextFeeds) {
          Feeds.restore(nextFeeds)
          Feeds.refetch({ reload: true })
        }
      })
      .catch((error) => {
        console.error('Config import failed', error)
        importError = strings.importFailed
      })
      .finally(() => {
        importInput.value = ''
      })
  }
</script>

{#snippet separator(title: string)}
  <div class="general__group-separator">
    <h2 class="general__group-separator-title">{title}</h2>
  </div>
{/snippet}

<ul class="general">
  <li class="general__group">
    {@render separator(strings.backend)}

    <ul class="general__group-list">
      <li class="general__group-list-item">
        <InputSelect
          id="settings-instance-type"
          label={strings.backendType}
          bind:use={backendUse}
          options={BACKEND_TYPES.map((t) => ({ value: t, label: backendLabel[t] }))}
          onchange={() => Config.update('instanceType', backendUse.value)}
        />
      </li>

      {#if $config.instanceType === 'startpage'}
        <li class="general__group-list-item">
          <label for="settings-backend-url">{strings.backendUrl}</label>
          <Text
            id="settings-backend-url"
            class="general__url-input"
            bind:value={() => $config.backendUrl, (v) => Config.update('backendUrl', v)}
          />
        </li>
      {:else}
        <li class="general__group-list-item">
          <InputSelect
            id="settings-instance"
            label={strings.instance}
            bind:use={() => $config.instance, (v) => Config.update('instance', v)}
            options={$config.instances}
          />
        </li>
      {/if}
    </ul>
  </li>

  <li class="general__group">
    {@render separator(strings.videoFeed)}

    <ul class="general__group-list">
      <li>
        <label class="general__group-list-item">
          {strings.feedThumbnailThemed}
          <ToggleSwitch
            bind:checked={
              () => $config.feedThumbnailThemed, (v) => Config.update('feedThumbnailThemed', v)
            }
          />
        </label>
      </li>

      <li>
        <label class="general__group-list-item">
          {strings.directThumbnails}
          <ToggleSwitch
            bind:checked={
              () => $config.useDirectThumbnails, (v) => Config.update('useDirectThumbnails', v)
            }
          />
        </label>
      </li>

      <li>
        <label class="general__group-list-item">
          {strings.feedFetchAll}
          <ToggleSwitch
            bind:checked={() => $config.feedFetchAll, (v) => Config.update('feedFetchAll', v)}
          />
        </label>
      </li>

      <li class="general__group-list-item">
        <InputNumber
          id={strings.feedCacheKebabCase}
          label={strings.feedCache}
          min={0}
          fallback={defaults.cacheLifetimeInMinutes}
          bind:value={
            () => $config.cacheLifetimeInMinutes, (v) => Config.update('cacheLifetimeInMinutes', v)
          }
        />
      </li>

      <li class="general__group-list-item">
        <InputNumber
          id={strings.feedLimitKebabCase}
          label={strings.feedLimit}
          min={1}
          fallback={defaults.feedLimit}
          bind:value={() => $config.feedLimit, (v) => Config.update('feedLimit', v)}
        />
      </li>

      {@render separator(strings.customProtocol)}

      <li>
        <label class="general__group-list-item">
          {strings.openVideosInApp}
          <ToggleSwitch
            bind:checked={
              () => $config.feedProtocolEnabledForVideos,
              (v) => Config.update('feedProtocolEnabledForVideos', v)
            }
          />
        </label>
      </li>

      <li>
        <label
          class={['general__group-list-item', { disabled: !$config.feedProtocolEnabledForVideos }]}
        >
          {strings.useInTitles}
          <ToggleSwitch
            bind:checked={
              () => $config.feedProtocolEnabledForVideosInTitles,
              (v) => Config.update('feedProtocolEnabledForVideosInTitles', v)
            }
            disabled={!$config.feedProtocolEnabledForVideos}
          />
        </label>
      </li>

      <li>
        <label
          class={['general__group-list-item', { disabled: !$config.feedProtocolEnabledForVideos }]}
        >
          {strings.customProtocolName}
          <Text
            bind:value={() => $config.feedProtocolName, (v) => Config.update('feedProtocolName', v)}
            disabled={!$config.feedProtocolEnabledForVideos}
          />
        </label>
      </li>
    </ul>
  </li>

  <li class="general__group">
    {@render separator(strings.readerFeed)}

    <ul class="general__group-list">
      <li>
        <label class="general__group-list-item">
          {strings.feedShowSummary}
          <ToggleSwitch
            bind:checked={() => $config.feedShowSummary, (v) => Config.update('feedShowSummary', v)}
          />
        </label>
      </li>

      <li class="general__group-list-item">
        <InputNumber
          id="reader-limit"
          label={strings.readerLimit}
          min={1}
          fallback={defaults.readerLimit}
          bind:value={() => $config.readerLimit, (v) => Config.update('readerLimit', v)}
        />
      </li>

      <li class="general__group-list-item">
        <label for="settings-feed-proxy-url">{strings.feedProxyUrl}</label>
        <Text
          id="settings-feed-proxy-url"
          class="general__url-input"
          bind:value={() => $config.feedProxyUrl, (v) => Config.update('feedProxyUrl', v)}
        />
      </li>
    </ul>
  </li>

  <li class="general__group">
    {@render separator(strings.appearance)}

    <ul class="general__group-list">
      <li class="general__group-list-item">
        <InputSelect
          id="settings-theme-palette"
          label={strings.themePalette}
          bind:use={paletteUse}
          options={PALETTES.map((palette) => ({ value: palette, label: paletteLabel[palette] }))}
          onchange={() => Config.update('themePalette', paletteUse.value)}
        />
      </li>

      <li class="general__group-list-item">
        <InputSelect
          id="settings-theme-mode"
          label={strings.themeMode}
          bind:use={modeUse}
          options={MODES.map((mode) => ({ value: mode, label: modeLabel[mode] }))}
          onchange={() => Config.update('themeMode', modeUse.value)}
        />
      </li>
    </ul>
  </li>

  <li class="general__group">
    {@render separator(strings.configManagement)}

    <ul class="general__group-list">
      <li class="general__group-list-item">
        <span class="general__version">{strings.version}: {appConfig.version}</span>
        <div class="general__group-list-item general__group-list-item--buttons">
          <button class="button" onclick={exportConfig}>
            {strings.exportConfig}
          </button>
          <button class="button" onclick={() => importInput.click()}>
            {strings.importConfig}
          </button>
          <input
            type="file"
            accept=".json"
            bind:this={importInput}
            onchange={importConfig}
            class="general__hidden-input"
          />
        </div>
      </li>
      {#if importError}
        <li class="general__group-list-item general__error">
          {importError}
        </li>
      {/if}
    </ul>
  </li>
</ul>

<style lang="scss">
  @use 'scss/variables' as *;
  @use 'scss/mixins' as *;

  .general {
    display: flex;
    flex-direction: column;
    gap: $gap-4;
    font-size: $font-size-ui;

    &__group {
      &-list {
        &-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: $gap-2 $gap-1;
          user-select: none;

          &.disabled {
            @include disabled-control;
          }

          &--buttons {
            justify-content: flex-end;
            gap: $gap-2;
            padding: 0;
          }
        }
      }

      &-separator {
        position: relative;
        height: $border-size;
        margin: $gap-4 $gap-1;
        background: var(--color-accent);

        &-title {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          padding-right: $gap-2;
          font-size: $font-size-ui;
          color: var(--color-accent-text);
          background: var(--color-bg);
          user-select: none;
        }
      }
    }

    &__hidden-input {
      display: none;
    }

    &__error {
      font-size: $font-size-body;
      color: var(--color-error-text);
    }
  }

  // The input lives inside Text.svelte, so Svelte's scoped selector cannot
  // reach it; only these two URL fields get the wider size.
  :global(.general__url-input) {
    width: 18rem;
  }
</style>

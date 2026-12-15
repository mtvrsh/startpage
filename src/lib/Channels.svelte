<script lang="ts">
  import strings from '../share/strings'
  import { Channels, channels, channelStates } from '../share/channels'
  import { config } from '../share/config'
  import { app } from './state/app.svelte'
  import { createAddForm, type AddFormFields } from './state/add-form.svelte'
  import ChannelsFilter from './ChannelsFilter.svelte'
  import ChannelsSync from './ChannelsSync.svelte'
  import { isSafeProtocolName, safeHref } from '../util/scheme'
  import Column from './Column.svelte'
  import Empty from './Empty.svelte'
  import Image from './Image.svelte'

  let adding = $state(false)
  let addForm = $state<AddFormFields>({ url: '', name: '', error: false, errorMessage: '' })
  let submit = createAddForm(
    addForm,
    (url) => Channels.add(url),
    () => (adding = false),
  )

  let selected = $derived($channels.get(app.filter))

  let selectedError = $derived(
    app.filter === strings.allKebabCase ? undefined : $channelStates.get(app.filter)?.error,
  )

  let feed = $derived(
    Channels.toArray(selected === undefined ? $channels : [app.filter, selected])
      // Stable sort: uploaded desc, then channel display name asc.
      .sort((a, b) => Channels.BY_UPLOADED(a, b) || Channels.BY_CHANNEL_DISPLAY_NAME(a, b))
      .slice(0, $config.feedLimit),
  )
</script>

<Column title={strings.channels} bind:adding addTitle={strings.addChannel}>
  {#snippet actions()}
    <ChannelsFilter />
    <ChannelsSync />
  {/snippet}

  {#snippet form()}
    <form onsubmit={submit}>
      <input
        class={['column__input', { error: addForm.error }]}
        bind:value={addForm.url}
        placeholder={strings.youtubeChannelOrPlaylist}
        aria-label={strings.youtubeChannelOrPlaylist}
        aria-invalid={addForm.error}
      />
      <button class="column__submit" type="submit">{strings.add}</button>
      {#if addForm.errorMessage}
        <p class="column__error">{addForm.errorMessage}</p>
      {/if}
    </form>
  {/snippet}

  {#if feed.length}
    <ul class="feed">
      <!-- Composite key: the same video can arrive via two subscriptions
           (e.g. a channel and a playlist containing it), so url alone
           would duplicate. -->
      {#each feed as video (video.channelUrl + '\u0000' + video.url)}
        {@const name = video.channelDisplayName || video.channelName}
        {@const protocol =
          $config.feedProtocolEnabledForVideos && isSafeProtocolName($config.feedProtocolName)
            ? $config.feedProtocolName
            : ''}
        {@const protocolUrl = protocol && video.url.trim() ? `${protocol}:${video.url}` : ''}
        {@const safeVideoUrl = safeHref(video.url)}
        {@const thumbnailHref = protocolUrl || safeVideoUrl}
        {@const titleHref = $config.feedProtocolEnabledForVideosInTitles
          ? protocolUrl || safeVideoUrl
          : safeVideoUrl}

        <li class="feed__item">
          <a
            class={['feed__item-thumbnail', { themed: $config.feedThumbnailThemed }]}
            href={thumbnailHref}
            tabindex="-1"
          >
            <div class="feed__item-thumbnail-img">
              <!-- Explicit eager, not omitted: Firefox still defers below-fold
                   auto images (~500ms batch in HAR); lazy defers ~1s. -->
              <Image src={video.thumbnail} alt={strings.thumbnail} loading="eager" />
            </div>
          </a>

          <h3 class="feed__item-name">
            <a class="feed__item-name-url" href={titleHref} title={video.title}>
              {video.title}
            </a>
          </h3>

          <p class="feed__item-duration ellipsis">
            {video.duration}
          </p>

          <p class="feed__item-user ellipsis">
            <a href={safeHref(video.channelUrl)} title={name}>
              {name}
            </a>
          </p>

          <p class="feed__item-date ellipsis">
            {video.uploadedDate}
          </p>
        </li>
      {/each}
    </ul>
  {:else if selectedError}
    <Empty message={`${strings.feedLoadFailed}: ${selectedError}`} error />
  {:else}
    <Empty message={strings.noVideosFound} />
  {/if}
</Column>

<style lang="scss">
  @use 'scss/mixins' as *;
  @use 'scss/variables' as *;

  .feed {
    display: grid;
    gap: $gap-1;
    padding: $gap-1;

    &__item {
      min-height: 5.875rem;
      display: grid;
      gap: $gap-1;
      // The title row absorbs the leftover height, so the duration + channel
      // row cluster sits at the bottom of the thumbnail. `3lh` used to resolve
      // against the item's own (metadata) line box, which is shorter than the
      // larger title line box and clipped the third line mid-glyph, so the
      // title row is `1fr` and grows with its clamped lines.
      grid-template-rows: 1fr auto auto;
      grid-template-columns: 10.5rem 1fr auto;
      grid-template-areas:
        't n n'
        't r r'
        't u d';

      &-thumbnail {
        grid-area: t;

        &-img {
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          --icon-size: #{$font-size-large};
        }

        &.themed {
          position: relative;

          &::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: var(--color-accent);
            opacity: 25%;
          }

          &:visited::after {
            background: var(--color-visited);
          }
        }

        &.themed &-img {
          filter: saturate(0);
        }
      }

      &-name {
        grid-area: n;
        font-size: $font-size-ui;
        // Single-line fallback where -webkit-line-clamp is unsupported; the
        // mixin overrides white-space where it is supported.
        @include ellipsis;
        @include line-clamp(3);

        &-url:visited {
          color: var(--color-visited);
        }
      }

      &-user,
      &-date,
      &-duration {
        font-size: $font-size-body;
        color: var(--color-fg-inactive);
      }

      &-user {
        grid-area: u;
      }

      &-date {
        grid-area: d;
      }

      &-duration {
        grid-area: r;
      }
    }
  }
</style>

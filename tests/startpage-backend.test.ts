import { afterEach, describe, expect, test, vi } from 'vitest'
import { StartpageBackend } from '../src/lib/api/startpage-backend'
import { config, defaults } from '../src/share/config'
import { stubFetch } from './helpers/fetch-stub'

const CHANNEL_ID = 'UC1234567890abcdefghijkl'

const VIDEO = {
  video_id: 'vid12345678',
  title: { text: 'Video' },
  thumbnails: [{ url: 'https://i.ytimg.com/vi/vid12345678/hqdefault.jpg' }],
  author: { id: CHANNEL_ID, name: 'Channel', thumbnails: [] },
  published: { text: '1 day ago' },
  uploaded: 1,
  duration: { seconds: '90' },
  is_live: false,
}

afterEach(() => {
  vi.unstubAllGlobals()
  config.set(structuredClone(defaults))
})

// Only startpage-specific concerns live here: the browser-cache contract on
// the worker's `private, max-age=600` listings. Mapped output, failures and
// feedFetchAll routing are covered in backend-contract.test.ts.
describe('search failures', () => {
  test('rejects when the body is not a channel array', async () => {
    stubFetch({ error: 'not found' })

    await expect(new StartpageBackend().search('q')).rejects.toThrow(
      'Search returned an unexpected response',
    )
  })

  test('rejects when the body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token <')
        },
      })),
    )

    await expect(new StartpageBackend().search('q')).rejects.toThrow(
      'Search returned an unexpected response',
    )
  })
})

describe('feed thumbnail size', () => {
  async function feedThumbnail(thumbnails: unknown[]) {
    stubFetch([{ ...VIDEO, thumbnails }])
    const channel = await new StartpageBackend().fetchChannel(CHANNEL_ID)
    return channel.videos[0].thumbnail
  }

  async function playlistThumbnail(thumbnails: unknown[]) {
    stubFetch({
      items: [{ ...VIDEO, id: 'vid12345678', thumbnails }],
      name: 'Playlist',
      author: VIDEO.author,
    })
    const playlist = await new StartpageBackend().fetchPlaylist('PL1234567890abcdefghijklmno1')
    return playlist.videos[0].thumbnail
  }

  const sized = (width: number, height: number) => ({
    url: `https://i.ytimg.com/vi/vid12345678/${width}x${height}.jpg`,
    width,
    height,
  })

  // Observed descending shapes: channel [(720,404),(360,202)], playlist
  // [(336,188),(246,138),(196,110),(168,94)] — picks 360 / 336 under ≤480.
  const channelShape = [sized(720, 404), sized(360, 202)]
  const playlistShape = [sized(336, 188), sized(246, 138), sized(196, 110), sized(168, 94)]

  test('channel endpoint: picks 360px, the largest entry within 480px', async () => {
    await expect(feedThumbnail(channelShape)).resolves.toBe(
      'https://i.ytimg.com/vi/vid12345678/360x202.jpg',
    )
  })

  test('playlist: picks 336px under the same ≤480px rule', async () => {
    await expect(playlistThumbnail(playlistShape)).resolves.toBe(
      'https://i.ytimg.com/vi/vid12345678/336x188.jpg',
    )
  })

  test('feedFetchAll channel: playlist shape also picks 336px', async () => {
    config.set({ ...structuredClone(defaults), feedFetchAll: true })
    stubFetch({ items: [{ ...VIDEO, thumbnails: playlistShape }], author: VIDEO.author })
    const channel = await new StartpageBackend().fetchChannel(CHANNEL_ID)
    expect(channel.videos[0].thumbnail).toBe('https://i.ytimg.com/vi/vid12345678/336x188.jpg')
  })

  test('picks the smallest thumbnail when every entry exceeds 480px', async () => {
    await expect(feedThumbnail([sized(1280, 720), sized(640, 360)])).resolves.toBe(
      'https://i.ytimg.com/vi/vid12345678/640x360.jpg',
    )
  })

  test('ignores widthless entries when sized entries exist', async () => {
    await expect(
      feedThumbnail([
        sized(720, 404),
        sized(360, 202),
        { url: 'https://i.ytimg.com/vi/vid12345678/widthless.jpg' },
      ]),
    ).resolves.toBe('https://i.ytimg.com/vi/vid12345678/360x202.jpg')
  })

  test('falls back to the last entry when widths are missing', async () => {
    await expect(
      feedThumbnail([
        { url: 'https://i.ytimg.com/vi/vid12345678/default.jpg' },
        { url: '//i.ytimg.com/vi/vid12345678/hqdefault.jpg' },
      ]),
    ).resolves.toBe('https://i.ytimg.com/vi/vid12345678/hqdefault.jpg')
  })
})

describe('browser cache mode', () => {
  test('lets the browser cache channel listings on a normal refetch', async () => {
    const mock = stubFetch([VIDEO])
    await new StartpageBackend().fetchChannel(CHANNEL_ID)

    expect(mock.mock.calls[0][1]?.cache).toBe('default')
  })

  test('forces a network reload for channels when asked', async () => {
    const mock = stubFetch([VIDEO])
    await new StartpageBackend().fetchChannel(CHANNEL_ID, true)

    expect(mock.mock.calls[0][1]?.cache).toBe('reload')
  })

  test('applies the same cache mode to playlists', async () => {
    const backend = new StartpageBackend()
    const mock = stubFetch({ items: [VIDEO], name: 'Playlist', author: VIDEO.author })

    await backend.fetchPlaylist('PL1234567890abcdefghijklmno1')
    await backend.fetchPlaylist('PL1234567890abcdefghijklmno1', true)

    expect(mock.mock.calls[0][1]?.cache).toBe('default')
    expect(mock.mock.calls[1][1]?.cache).toBe('reload')
  })
})

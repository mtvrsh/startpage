import { afterEach, describe, expect, test } from 'vitest'
import ChannelsColumn from '../src/lib/Channels.svelte'
import { Channels } from '../src/share/channels'
import { config, defaults } from '../src/share/config'
import { mountFixture } from './helpers/component-fixture'

const VIDEO_URL = 'https://youtube.com/watch?v=vid12345678'

let target: HTMLDivElement
let cleanup: () => void

function mountColumn() {
  const fixture = mountFixture(ChannelsColumn)
  target = fixture.target
  cleanup = fixture.cleanup
}

afterEach(() => {
  cleanup()
  Channels.restore([])
  config.set(structuredClone(defaults))
})

function titleHref(settings: { videos: boolean; titles: boolean }) {
  config.set({
    ...structuredClone(defaults),
    feedProtocolEnabledForVideos: settings.videos,
    feedProtocolEnabledForVideosInTitles: settings.titles,
    feedProtocolName: 'mpv',
  })
  Channels.restore([
    [
      'UC1234567890abcdefghijkl',
      {
        url: 'https://youtube.com/channel/UC1234567890abcdefghijkl',
        name: 'Channel',
        displayName: 'Channel',
        videos: [
          {
            url: VIDEO_URL,
            title: 'Video',
            thumbnail: '',
            duration: '',
            uploaded: 1,
            uploadedDate: 'now',
          },
        ],
      },
    ],
  ])

  mountColumn()

  return target.querySelector<HTMLAnchorElement>('.feed__item-name-url')
}

describe('thumbnail loading', () => {
  // Explicit eager, not omitted: Firefox defers below-fold auto images
  // (~500ms batch in HAR) and lazy ones (~1s), so both still spinner.
  test('loads every thumbnail eagerly', () => {
    config.set(structuredClone(defaults))
    Channels.restore([
      [
        'UC1234567890abcdefghijkl',
        {
          url: 'https://youtube.com/channel/UC1234567890abcdefghijkl',
          name: 'Channel',
          displayName: 'Channel',
          videos: Array.from({ length: 12 }, (_, i) => ({
            url: `https://youtube.com/watch?v=vid${i}1234567`,
            title: `Video ${i}`,
            thumbnail: `https://i.ytimg.com/vi/vid${i}1234567/hqdefault.jpg`,
            duration: '',
            uploaded: 100 - i,
            uploadedDate: 'now',
          })),
        },
      ],
    ])

    mountColumn()

    const images = [...target.querySelectorAll<HTMLImageElement>('.feed__item img')]
    expect(images).toHaveLength(12)
    expect(images.every((img) => img.getAttribute('loading') === 'eager')).toBe(true)
  })
})

describe('video link protocol', () => {
  test('uses the custom protocol for titles when both toggles are on', () => {
    expect(titleHref({ videos: true, titles: true })?.getAttribute('href')).toBe(`mpv:${VIDEO_URL}`)
  })

  test('keeps the plain video url for titles when the title toggle is off', () => {
    expect(titleHref({ videos: true, titles: false })?.getAttribute('href')).toBe(VIDEO_URL)
  })

  test('still checks the url scheme when the title toggle is off', () => {
    const unsafe = 'javascript:alert(1)'
    config.set({
      ...structuredClone(defaults),
      feedProtocolEnabledForVideos: true,
      feedProtocolEnabledForVideosInTitles: false,
      feedProtocolName: 'mpv',
    })
    Channels.restore([
      [
        'UC1234567890abcdefghijkl',
        {
          url: 'https://youtube.com/channel/UC1234567890abcdefghijkl',
          name: 'Channel',
          displayName: 'Channel',
          videos: [
            {
              url: unsafe,
              title: 'Video',
              thumbnail: '',
              duration: '',
              uploaded: 1,
              uploadedDate: 'now',
            },
          ],
        },
      ],
    ])

    mountColumn()

    expect(
      target.querySelector<HTMLAnchorElement>('.feed__item-name-url')?.getAttribute('href'),
    ).toBeNull()
  })
})

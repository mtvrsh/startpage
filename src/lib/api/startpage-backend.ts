import { get } from 'svelte/store'
import { config } from '../../share/config'
import { fetchOptions } from '../../util/fetch-options'
import type { Backend } from './backend'
import type { Channel } from '../../share/channels'
import type { SearchChannelsResult } from '../../util/piped'
import { asSearchArray, readSearchResponse } from './search-response'
import {
  backendMessages,
  formatDurationSeconds,
  playlistUrl,
  uploadsPlaylistId,
} from './backend-shared'

function getText(obj: any): string {
  if (!obj) return ''
  if (typeof obj === 'string') return obj
  return obj.text || obj.runs?.map((run: any) => run.text).join('') || ''
}

// Slot is ~168 CSS px: largest entry ≤480px, else smallest. Worker arrays
// descend, so the old last-entry pick was smallest (336 on playlists is DPR 2).
const FEED_THUMBNAIL_MAX_WIDTH = 480

function bestThumbnail(thumbnails?: any[], maxWidth = Infinity): string {
  if (!thumbnails?.length) return ''
  const usable = thumbnails.filter((thumb) => typeof thumb?.url === 'string')
  if (!usable.length) return ''

  let chosen = usable.at(-1)
  if (Number.isFinite(maxWidth)) {
    let bestWithin: any
    let smallest: any
    for (const thumb of usable) {
      const width = thumb.width
      if (!Number.isFinite(width) || width <= 0) continue
      if (!smallest || width < smallest.width) smallest = thumb
      if (width <= maxWidth && (!bestWithin || width > bestWithin.width)) bestWithin = thumb
    }
    // Widthless fallback only when no sized entry exists.
    chosen = bestWithin ?? smallest ?? chosen
  }

  const url = chosen.url
  // YouTube.js returns protocol-relative URLs. On an http:// dev host they
  // resolve to http:// and the image loads are rejected; pin them to https.
  return url.startsWith('//') ? `https:${url}` : url
}

export class StartpageBackend implements Backend {
  static name = 'startpage' as const

  async search(query: string): Promise<SearchChannelsResult[]> {
    const { backendUrl, timeoutInSeconds } = get(config)
    const response = await fetch(
      `${backendUrl}/search/channels?q=${encodeURIComponent(query)}`,
      fetchOptions({ timeoutMs: timeoutInSeconds * 1000 }),
    )
    if (!response.ok) throw new Error(backendMessages.searchFailed(response.status))

    const channels = asSearchArray(await readSearchResponse(response), 'id')

    return channels.map((channel) => ({
      url: `https://youtube.com/channel/${channel.id}`,
      name: channel.author?.name || '',
      thumbnail: bestThumbnail(channel.author?.thumbnails) || '',
      subscribers: channel.subscribers ?? 0,
    }))
  }

  async fetchChannel(id: string, reload = false): Promise<Channel> {
    const { backendUrl, feedFetchAll } = get(config)
    // Handles and legacy keys have no uploads playlist, so they go through the
    // channel endpoint instead.
    const uploads = uploadsPlaylistId(id)
    const fetchAll = feedFetchAll && uploads
    const response = await this.request(
      fetchAll ? `${backendUrl}/playlists/${fetchAll}` : `${backendUrl}/channels/${id}`,
      reload,
    )
    if (!response.ok) throw new Error(backendMessages.fetchFailed('channel', id))

    const data: any = await response.json()
    const feedItems: any[] = fetchAll ? data.items : data
    if (!feedItems?.length) throw new Error(backendMessages.noVideos(id))

    const author = fetchAll ? data.author : feedItems[0].author

    const videos = this.mapVideos(feedItems, (video) => video.video_id || video.id)

    return {
      url: `https://youtube.com/channel/${author?.id || id}`,
      name: author?.name || '',
      displayName: author?.name || '',
      videos,
    }
  }

  async fetchPlaylist(id: string, reload = false): Promise<Channel> {
    const { backendUrl } = get(config)
    const response = await this.request(`${backendUrl}/playlists/${id}`, reload)
    if (!response.ok) throw new Error(backendMessages.fetchFailed('playlist', id))

    const data: any = await response.json()
    const feedItems: any[] = data.items || []
    if (!feedItems?.length) throw new Error(backendMessages.noVideosPlaylist(id))

    const author = data.author || feedItems[0].author

    const videos = this.mapVideos(feedItems, (video) => video.id)

    return {
      url: playlistUrl(id),
      name: data.name || author?.name || '',
      displayName: data.name || author?.name || '',
      videos,
    }
  }

  private request(url: string, reload: boolean): Promise<Response> {
    // The worker marks listings `private, max-age=…`, so a normal refetch
    // reuses the browser cache. fetchOptions' reload forces the network for
    // the sync button and expired local cache lifetimes.
    return fetch(url, fetchOptions({ reload, timeoutMs: get(config).timeoutInSeconds * 1000 }))
  }

  private mapVideos(feedItems: any[], videoId: (video: any) => string) {
    return feedItems.map((video) => {
      const duration = this.formatDuration(video.duration, video.is_live)
      const uploaded = this.getUploaded(video)
      const uploadedDate = getText(video.published)
      const thumbnailUrl = bestThumbnail(video.thumbnails, FEED_THUMBNAIL_MAX_WIDTH) || ''

      return {
        url: `https://youtube.com/watch?v=${videoId(video)}`,
        title: getText(video.title),
        thumbnail: thumbnailUrl,
        duration,
        uploaded,
        uploadedDate,
      }
    })
  }

  private formatDuration(duration: any, isLive: boolean): string {
    if (isLive) return 'live'
    if (!duration?.seconds || duration.seconds === '0') return ''
    return formatDurationSeconds(Number(duration.seconds))
  }

  private getUploaded(video: any): number {
    if (video.is_live) return -1
    if (video.is_upcoming && video.upcoming) {
      const date = new Date(video.upcoming).getTime()
      if (date) return date
    }
    return video.uploaded ?? 0
  }
}

import humanizeDuration from 'humanize-duration'
import { isChannelId } from '../../util/youtube'

// User-visible strings and canonical URL shapes must agree across backends.
export const backendMessages = {
  searchFailed: (status: number) => `Search failed (HTTP ${status})`,
  fetchFailed: (kind: 'channel' | 'playlist', id: string) => `Failed to fetch ${kind} ${id}`,
  noVideos: (id: string) => `No videos found for ${id}`,
  noVideosPlaylist: (id: string) => `No videos found for playlist ${id}`,
}

/** The uploads playlist only exists for canonical `UC…` channel ids. */
export function uploadsPlaylistId(id: string): string | undefined {
  return isChannelId(id) ? `UU${id.slice(2)}` : undefined
}

export function playlistUrl(id: string): string {
  return `https://youtube.com/playlist?list=${id}`
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  return humanizeDuration(seconds * 1000, {
    round: true,
    units: seconds >= 60 ? ['h', 'm'] : ['s'],
  })
}

#!/usr/bin/env -S node

import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'

const TIMEOUT = 5_000
const PLAYLIST_ID = 'UUWTA5Yd0rAkQt5-9etIFoBA'

async function fetchWithTimeout<T>(
  url: string,
  parse: (response: Response) => Promise<T>,
): Promise<T | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT)
  try {
    const response = await fetch(url, { signal: ctrl.signal })
    if (!response.ok) return null
    return await parse(response)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const fetchText = (url: string) =>
  fetchWithTimeout(url, (response) => response.text()).then((text) => text ?? '')

const fetchJson = <T>(url: string) => fetchWithTimeout<T>(url, (response) => response.json())

async function checkPiped() {
  const text = await readFile(new URL('./instances.json', import.meta.url), 'utf8')
  const raw: { piped: { instances: string[] } } = JSON.parse(text)

  for (const uri of raw.piped.instances) {
    const [healthcheck, version, playlist] = await Promise.all([
      fetchText(`${uri}/healthcheck`),
      fetchText(`${uri}/version`),
      fetchJson<{ name?: string; relatedStreams?: { url?: string }[] }>(
        `${uri}/playlists/${PLAYLIST_ID}`,
      ),
    ])

    if (!playlist?.name || !playlist.relatedStreams?.length) continue

    console.log(
      `${uri}\t${healthcheck.trim()}\t${version.trim()}\t${playlist.relatedStreams.length}`,
    )
  }
}

async function checkInvidious() {
  const raw = await fetchJson<[string, { type: string; uri: string } | null][]>(
    'https://api.invidious.io/instances.json',
  )
  if (!raw) return

  for (const [hostname, info] of raw) {
    if (!info || info.type !== 'https') continue
    const uri = info.uri

    const [version, playlist] = await Promise.all([
      fetchJson<{ software?: { version?: string } }>(`${uri}/api/v1/stats`).then(
        (s) => s?.software?.version ?? '',
      ),
      fetchJson<{ title?: string; videos?: { videoId: string }[] }>(
        `${uri}/api/v1/playlists/${PLAYLIST_ID}`,
      ),
    ])

    if (!playlist?.title || !playlist.videos?.length) continue

    console.log(`${uri}\t${version}\t${playlist.videos.length}`)
  }
}

const args = process.argv.slice(2)
const flags = parseArgs({
  args,
  options: {
    piped: { type: 'boolean' },
    invidious: { type: 'boolean' },
  },
}).values

if (flags.piped) await checkPiped()
if (flags.invidious) await checkInvidious()
if (args.length === 0) {
  await checkPiped()
  await checkInvidious()
}

import type { Song } from '../types/music'

export function assetUrl(path: string) {
  return `${import.meta.env.BASE_URL}${path}`
}

export function formatTime(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '–:––'
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export async function loadMusic(signal: AbortSignal): Promise<Song[]> {
  const response = await fetch(assetUrl('music-manifest.json'), { signal, cache: 'no-cache' })
  if (!response.ok) throw new Error('MR 목록을 불러올 수 없습니다.')
  const songs: unknown = await response.json()
  if (!Array.isArray(songs)) throw new Error('MR 목록 형식이 올바르지 않습니다.')
  return songs
}

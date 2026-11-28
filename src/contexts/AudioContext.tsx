import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { assetUrl } from '../lib/music'
import type { Song } from '../types/music'

function mediaMessage(code?: number) {
  switch (code) {
    case 2: return '음원을 불러오는 중 연결이 끊겼습니다. 인터넷 연결을 확인해 주세요.'
    case 3: return '음원 파일을 읽을 수 없습니다. 관리자에게 알려 주세요.'
    case 4: return '음원 파일이 없거나 이 브라우저에서 지원하지 않는 형식입니다.'
    default: return '음원을 재생하지 못했습니다. 다시 시도해 주세요.'
  }
}

interface AudioPlayer {
  song: Song | null
  playing: boolean
  loading: boolean
  currentTime: number
  duration: number | null
  durations: Readonly<Record<string, number>>
  volume: number
  error: string
  volumeNotice: string
  toggle: (song: Song) => void
  seek: (seconds: number) => void
  setVolume: (value: number) => void
}

const Context = createContext<AudioPlayer | null>(null)

export function AudioProvider({ children }: { children: ReactNode }) {
  const element = useRef<HTMLAudioElement>(null)
  const selected = useRef<Song | null>(null)
  const intent = useRef(0)
  const [song, setSong] = useState<Song | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [durations, setDurations] = useState<Record<string, number>>({})
  const [volume, updateVolume] = useState(1)
  const [error, setError] = useState('')
  const [volumeNotice, setVolumeNotice] = useState('')

  const duration = song ? (durations[song.id] ?? song.duration) : null

  function toggle(next: Song) {
    const audio = element.current
    if (!audio) return
    const request = ++intent.current
    const sameSong = selected.current?.id === next.id
    if (sameSong && !audio.paused) {
      audio.pause()
      setLoading(false)
      return
    }

    if (!sameSong || audio.error) {
      audio.pause()
      selected.current = next
      setSong(next)
      setPlaying(false)
      setCurrentTime(0)
      audio.src = assetUrl(next.path)
    }
    setError('')
    setLoading(true)
    void audio.play().catch((reason: unknown) => {
      if (intent.current !== request) return
      setPlaying(false)
      setLoading(false)
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setError(reason instanceof DOMException && reason.name === 'NotAllowedError'
        ? '브라우저가 재생을 차단했습니다. 재생 버튼을 다시 눌러 주세요.'
        : mediaMessage(audio.error?.code))
    })
  }

  function readDuration() {
    const id = selected.current?.id
    const value = element.current?.duration
    if (!id || value === undefined || !Number.isFinite(value) || value <= 0) return
    setDurations((previous) => previous[id] === value ? previous : { ...previous, [id]: value })
  }

  function seek(seconds: number) {
    const audio = element.current
    if (!audio || !Number.isFinite(audio.duration)) return
    audio.currentTime = Math.min(Math.max(seconds, 0), audio.duration)
    setCurrentTime(audio.currentTime)
  }

  function setVolume(value: number) {
    const audio = element.current
    if (!audio) return
    audio.volume = value
    updateVolume(audio.volume)
    setVolumeNotice(audio.volume === value ? '' : '이 기기의 음량 버튼으로 조절해 주세요.')
  }

  return (
    <Context.Provider value={{ song, playing, loading, currentTime, duration, durations, volume, error, volumeNotice, toggle, seek, setVolume }}>
      {children}
      <audio
        ref={element}
        preload="none"
        onPlaying={() => { setPlaying(true); setLoading(false); setError('') }}
        onPause={(event) => { if (event.currentTarget.paused) { setPlaying(false); setLoading(false) } }}
        onWaiting={(event) => { if (!event.currentTarget.paused) setLoading(true) }}
        onEnded={() => { setPlaying(false); setLoading(false) }}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onDurationChange={readDuration}
        onLoadedMetadata={readDuration}
        onError={(event) => {
          const audioError = event.currentTarget.error
          if (!audioError) return
          setPlaying(false)
          setLoading(false)
          setError(mediaMessage(audioError.code))
        }}
      />
    </Context.Provider>
  )
}

export function useAudio() {
  const audio = useContext(Context)
  if (!audio) throw new Error('AudioProvider가 필요합니다.')
  return audio
}

import { LoaderCircle, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useAudio } from '../contexts/AudioContext'
import { formatTime } from '../lib/music'

export function Player() {
  const { song, playing, loading, currentTime, duration, volume, volumeNotice, error, toggle, seek, setVolume } = useAudio()
  const active = playing || loading
  const Playback = loading ? LoaderCircle : playing ? Pause : Play
  const Volume = volume === 0 ? VolumeX : Volume2

  return (
    <footer className="player" aria-label="오디오 플레이어">
      {error && <p className="shell player-notice" role="alert">{error}</p>}
      {volumeNotice && <p className="shell player-notice" role="status">{volumeNotice}</p>}
      <div className="shell player-inner">
        <div className="min-w-0">
          {song && (
            <>
              <p className="truncate text-sm font-bold" title={song.title}>{song.title}</p>
              <p className="truncate text-xs muted mt-1">{song.artist ?? (loading ? '불러오는 중' : playing ? '재생 중' : '일시정지')}</p>
            </>
          )}
        </div>
        <div className="timeline">
          <button className="player-play icon-button" type="button" disabled={!song} onClick={() => song && toggle(song)} aria-label={active ? '일시정지' : '재생'}>
            <Playback size={17} className={loading ? 'spin' : 'filled'} aria-hidden="true" />
          </button>
          <span className="player-time">{formatTime(currentTime)}</span>
          <input className="range" type="range" aria-label="재생 위치" aria-valuetext={formatTime(currentTime)} min={0} max={duration ?? 0} step={0.1} value={Math.min(currentTime, duration ?? 0)} disabled={!song || !duration} onChange={(event) => seek(event.currentTarget.valueAsNumber)} />
          <span className="player-time">{formatTime(duration)}</span>
        </div>
        <div className="volume flex items-center gap-2">
          <button className="icon-button volume-button" type="button" onClick={() => setVolume(volume === 0 ? 1 : 0)} aria-label={volume === 0 ? '음소거 해제' : '음소거'}><Volume size={17} aria-hidden="true" /></button>
          <input className="range" type="range" aria-label="음량" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(event.currentTarget.valueAsNumber)} />
        </div>
      </div>
    </footer>
  )
}

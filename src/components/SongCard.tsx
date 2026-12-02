import { AudioLines, Clock3, Download, LoaderCircle, Pause, Play, Plus, UsersRound, X } from 'lucide-react'
import { useAudio } from '../contexts/AudioContext'
import { assetUrl, formatTime } from '../lib/music'
import type { Song } from '../types/music'

interface Props {
  song: Song
  names: readonly string[]
  rosterLabel: string
  editable: boolean
  onAdd: () => void
  onRemove: (name: string) => void
}

export function SongCard({ song, names, rosterLabel, editable, onAdd, onRemove }: Props) {
  const { song: selected, playing, loading, durations, toggle } = useAudio()
  const current = selected?.id === song.id
  const active = current && (playing || loading)
  const Playback = current && loading ? LoaderCircle : active ? Pause : Play

  return (
    <article className={`song-card ${current ? 'current' : ''}`} aria-label={song.title}>
      <div className="song-info">
        <button className="song-play icon-button" type="button" onClick={() => toggle(song)} aria-label={`${song.title} ${active ? '일시정지' : '재생'}`}>
          <Playback size={18} className={current && loading ? 'spin' : 'filled'} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h2 className="song-title">{song.title}</h2>
          {song.artist && <p className="song-artist">{song.artist}</p>}
        </div>
        <div className="flex items-center gap-2">
          {current && <AudioLines className="current-icon" size={17} role="img" aria-label="현재 선택한 곡" />}
          <a className="song-download icon-button" href={assetUrl(song.path)} download={song.filename} aria-label={`${song.title} MP3 다운로드`} title="MP3 다운로드">
            <Download size={19} aria-hidden="true" />
          </a>
        </div>
      </div>
      <div className="song-meta flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex items-center gap-1.5" aria-label={`전체 재생 시간 ${formatTime(durations[song.id] ?? song.duration)}`}><Clock3 size={14} aria-hidden="true" /> {formatTime(durations[song.id] ?? song.duration)}</span>
        <span className="flex items-center gap-1.5 text-base"><UsersRound size={15} aria-hidden="true" /> {rosterLabel}</span>
      </div>
      <div className="song-roster">
        {names.length > 0 && (
          <ul className="name-list" aria-label="참여자 명단">
            {[...new Set(names)].map((name) => (
              <li className="name-tag" key={name}>
                <span className="font-bold">{name}</span>
                <button className="tag-remove icon-button" type="button" disabled={!editable} aria-label={`${song.title}에서 ${name} 삭제`} onClick={() => onRemove(name)}><X size={16} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
        <button className="add-button" type="button" disabled={!editable} onClick={onAdd}><Plus size={16} aria-hidden="true" /> 참여자 추가</button>
      </div>
    </article>
  )
}

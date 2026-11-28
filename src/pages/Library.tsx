import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AlertCircle, ChevronDown, Disc3, ListFilter, LoaderCircle, Search, Undo2, X } from 'lucide-react'
import { NameDialog } from '../components/NameDialog'
import { SongCard } from '../components/SongCard'
import { useRosters } from '../hooks/useRosters'
import { firestoreState } from '../lib/firebase'
import { loadMusic } from '../lib/music'
import { changeParticipant, participantError } from '../lib/participants'
import type { Song } from '../types/music'

const sorts = {
  default: '기본 순서', titleAsc: '곡명 오름차순', titleDesc: '곡명 내림차순',
  namesDesc: '참여자 많은 순', namesAsc: '참여자 적은 순',
} as const
const filters = { all: '전체 곡', with: '참여자 있음', without: '참여자 없음' } as const
type Sort = keyof typeof sorts
type Filter = keyof typeof filters
type Manifest = { songs: Song[]; status: 'loading' | 'ready' | 'error' }
type Removal = { key: string; song: Song; name: string; token: number }
const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' })
const normalize = (value: string) => value.normalize('NFC').toLocaleLowerCase('ko')
const noNames: readonly string[] = []

function UndoNotice({ removal, onDismiss, onUndo }: { removal: Removal; onDismiss: () => void; onUndo: () => Promise<void> }) {
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss

  useEffect(() => {
    if (pending) return
    const timer = window.setTimeout(() => dismiss.current(), 8000)
    return () => window.clearTimeout(timer)
  }, [pending])

  async function undo() {
    if (locked.current) return
    locked.current = true
    setPending(true)
    try {
      await onUndo()
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  return (
    <div className="notice">
      <p role="status"><strong>{removal.name}</strong> 님을 삭제했습니다.</p>
      <button type="button" className="undo-button" onClick={() => void undo()} disabled={pending}><Undo2 size={16} aria-hidden="true" /> 실행 취소</button>
      <button type="button" className="icon-button notice-close" aria-label="알림 닫기" onClick={onDismiss} disabled={pending}><X size={16} aria-hidden="true" /></button>
    </div>
  )
}

export function Library() {
  const [manifest, setManifest] = useState<Manifest>({ songs: [], status: 'loading' })
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('default')
  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<{ song: Song } | null>(null)
  const [hidden, setHidden] = useState<Removal[]>([])
  const [undo, setUndo] = useState<Removal[]>([])
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const removalsInProgress = useRef(new Set<string>())
  const timers = useRef(new Set<number>())
  const search = useRef<HTMLInputElement>(null)
  const roster = useRosters(manifest.songs.length > 0)
  const editable = roster.connection === 'ready'
  const db = firestoreState.db

  useEffect(() => {
    const controller = new AbortController()
    void loadMusic(controller.signal).then((songs) => {
      setManifest({ songs, status: 'ready' })
    }).catch(() => {
      if (!controller.signal.aborted) setManifest({ songs: [], status: 'error' })
    })
    return () => controller.abort()
  }, [reload])

  useEffect(() => {
    const active = timers.current
    return () => active.forEach((timer) => window.clearTimeout(timer))
  }, [])

  useEffect(() => {
    setHidden((previous) => {
      const remaining = previous.filter(({ song, name }) => roster.rosters[song.id]?.includes(name))
      return remaining.length === previous.length ? previous : remaining
    })
  }, [roster.rosters])

  const entries = manifest.songs.map((song) => ({
    song,
    names: (roster.rosters[song.id] ?? noNames).filter((name) => !hidden.some((entry) => entry.song.id === song.id && entry.name === name)),
  }))
  const counts = entries.reduce((total, entry) => total + Number(entry.names.length > 0), 0)
  const needle = normalize(query.trim())
  const visible = entries.filter(({ song, names }) => {
    if (filter !== 'all' && (!roster.confirmed || (filter === 'with') !== (names.length > 0))) return false
    return !needle || [song.title, song.artist ?? '', ...names].some((value) => normalize(value).includes(needle))
  })

  if (sort !== 'default') {
    visible.sort((a, b) => {
      if (sort === 'titleAsc') return collator.compare(a.song.title, b.song.title)
      if (sort === 'titleDesc') return collator.compare(b.song.title, a.song.title)
      if (sort === 'namesDesc') return b.names.length - a.names.length
      return a.names.length - b.names.length
    })
  }

  function showName(removal: Removal) {
    setHidden((previous) => previous.filter((entry) => entry.token !== removal.token))
  }

  function dismissUndo(removal: Removal) {
    setUndo((previous) => previous.filter((entry) => entry.token !== removal.token))
  }

  async function removeName(song: Song, name: string) {
    const key = JSON.stringify([song.id, name])
    if (!db || !editable || removalsInProgress.current.has(key)) return
    removalsInProgress.current.add(key)
    const removal = { key, song, name, token: ++sequence.current }
    setHidden((previous) => [...previous, removal])
    setError('')
    try {
      if (await changeParticipant(db, song.id, name, 'remove')) {
        setUndo((previous) => [...previous.filter((entry) => entry.key !== key), removal])
      }
      const timer = window.setTimeout(() => { timers.current.delete(timer); showName(removal) }, 3000)
      timers.current.add(timer)
    } catch (reason) {
      showName(removal)
      setError(participantError(reason, '참여자를 삭제하지 못했습니다. 다시 시도해 주세요.'))
    } finally {
      removalsInProgress.current.delete(key)
    }
  }

  async function restoreName(removal: Removal) {
    if (!db) return
    setError('')
    try {
      await changeParticipant(db, removal.song.id, removal.name, 'restore')
      showName(removal)
      dismissUndo(removal)
    } catch (reason) {
      setError(participantError(reason, '삭제를 취소하지 못했습니다. 다시 시도해 주세요.'))
    }
  }

  return (
    <>
      <main className="shell library">
        <div className="library-heading">
          <div className="flex items-center flex-wrap gap-x-3 gap-y-2"><h1>공연 MR 라이브러리</h1>{manifest.status === 'ready' && <span className="total-badge">총 {manifest.songs.length}곡</span>}</div>
        </div>

        <div className="toolbar">
          <div className="search-field">
            <Search size={19} aria-hidden="true" />
            <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} aria-label="곡명, 아티스트, 참여자 검색" placeholder="곡명·가수·참여자" />
            {query && <button className="icon-button clear-search" type="button" aria-label="검색어 지우기" onClick={() => { setQuery(''); search.current?.focus() }}><X size={16} aria-hidden="true" /></button>}
          </div>
          <div className="sort-field">
            <ListFilter size={17} aria-hidden="true" />
            <select aria-label="곡 정렬" value={sort} onChange={(event) => setSort(event.currentTarget.value as Sort)}>
              {Object.entries(sorts).map(([key, label]) => <option key={key} value={key} disabled={!roster.confirmed && key.startsWith('names')}>{label}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
        </div>

        <div className="filter-row">
          <div className="filters" role="group" aria-label="참여 여부 필터">
            {(Object.entries(filters) as [Filter, string][]).map(([key, label]) => (
              <button className="filter" type="button" key={key} aria-pressed={filter === key} disabled={key !== 'all' && !roster.confirmed} onClick={() => setFilter(key)}>{label}{(key === 'all' ? manifest.status === 'ready' : roster.confirmed) && <span>{key === 'all' ? entries.length : key === 'with' ? counts : entries.length - counts}</span>}</button>
            ))}
          </div>
          {manifest.status === 'ready' && entries.length > 0 && <span className="result-count" role="status">{visible.length}곡 표시</span>}
        </div>

        {entries.length > 0 && roster.connection !== 'ready' && (
          <div className="connection" role="status">
            {roster.connection === 'loading' ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <AlertCircle size={17} aria-hidden="true" />}
            <p>{roster.connection === 'loading' ? '참여자 명단을 불러오는 중입니다.' : roster.message}{roster.confirmed && ' 마지막으로 동기화된 명단을 표시합니다.'}</p>
            {roster.connection === 'error' && <button type="button" className="text-button" onClick={roster.retry}>다시 시도</button>}
          </div>
        )}

        {manifest.status === 'loading' ? <Empty icon={LoaderCircle} title="MR 목록을 불러오는 중" spinning />
          : manifest.status === 'error' ? <Empty icon={AlertCircle} title="MR 목록을 불러오지 못했습니다" description="인터넷 연결을 확인하고 다시 시도해 주세요." action={() => { setManifest({ songs: [], status: 'loading' }); setReload((value) => value + 1) }} actionLabel="다시 시도" />
          : !entries.length ? <Empty icon={Disc3} title="아직 등록된 MR이 없어요" description="관리자가 음원을 추가하면 여기에 표시됩니다." />
          : !visible.length ? <Empty icon={Search} title="조건에 맞는 MR이 없어요" description="다른 검색어를 입력하거나 참여 여부를 변경해 보세요." action={() => { setQuery(''); setFilter('all') }} actionLabel="검색 및 필터 초기화" />
          : <div className="song-grid" aria-label="MR 목록">
            {visible.map(({ song, names }) => <SongCard key={song.id} song={song} names={names} rosterLabel={roster.confirmed ? `참여자 ${names.length}명` : '명단 확인 중'} editable={editable} onAdd={() => flushSync(() => setDialog({ song }))} onRemove={(name) => void removeName(song, name)} />)}
          </div>}
      </main>

      <div className="notices">
        {error && <div className="notice error-notice"><AlertCircle size={17} aria-hidden="true" /><p role="alert">{error}</p><button type="button" className="icon-button notice-close" aria-label="오류 알림 닫기" onClick={() => setError('')}><X size={16} aria-hidden="true" /></button></div>}
        {undo.map((item) => <UndoNotice key={item.token} removal={item} onDismiss={() => dismissUndo(item)} onUndo={() => restoreName(item)} />)}
      </div>
      {dialog && db && <NameDialog song={dialog.song} close={() => setDialog((open) => open === dialog ? null : open)} submit={(name) => changeParticipant(db, dialog.song.id, name, 'add')} />}
    </>
  )
}

function Empty({ icon: Icon, title, description, action, actionLabel, spinning = false }: {
  icon: typeof Disc3; title: string; description?: string; action?: () => void; actionLabel?: string; spinning?: boolean
}) {
  return (
    <section className="empty-panel" aria-label={title} role={spinning ? 'status' : undefined}>
      <span className="empty-icon"><Icon size={31} strokeWidth={1.55} className={spinning ? 'spin' : ''} aria-hidden="true" /></span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action && <button type="button" className="secondary-button mt-4" onClick={action}>{actionLabel}</button>}
    </section>
  )
}

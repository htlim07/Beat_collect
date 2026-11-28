import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { LoaderCircle, UserRoundPlus, X } from 'lucide-react'
import { participantError } from '../lib/participants'
import type { Song } from '../types/music'

interface Props {
  song: Song
  close: () => void
  submit: (name: string) => Promise<unknown>
}

export function NameDialog({ song, close, submit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    const previous = document.activeElement
    const viewport = window.visualViewport
    const resize = () => element.style.setProperty('--dialog-max-height', `${Math.max(120, (viewport?.height ?? window.innerHeight) - element.offsetTop - 14)}px`)
    element.showModal()
    input.current?.focus()
    resize()
    viewport?.addEventListener('resize', resize)
    return () => {
      viewport?.removeEventListener('resize', resize)
      element.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      await submit(name)
      close()
    } catch (reason) {
      setError(participantError(reason, '참여자를 추가하지 못했습니다. 다시 시도해 주세요.'))
      input.current?.focus()
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <dialog className="name-dialog" ref={dialog} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close() }}>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <div className="flex items-start justify-between gap-3">
          <span className="dialog-icon"><UserRoundPlus size={21} aria-hidden="true" /></span>
          <button className="icon-button dialog-close" type="button" onClick={close} aria-label="닫기"><X size={20} aria-hidden="true" /></button>
        </div>
        <h2 id="dialog-title" className="text-xl font-bold mt-4">참여자 추가</h2>
        <p className="muted text-sm mt-1 break-all">{song.title}</p>
        <label className="field-label" htmlFor="participant-name">이름</label>
        <input id="participant-name" className="name-input" ref={input} value={name} placeholder="이름을 입력하세요" autoComplete="off" enterKeyHint="done" onChange={(event) => { setName(event.currentTarget.value); setError('') }} aria-invalid={!!error} aria-describedby={error ? 'name-error' : 'name-hint'} />
        {error ? <p className="form-error" role="alert" id="name-error">{error}</p> : <p className="field-hint" id="name-hint">최대 20자</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button className="secondary-button" type="button" onClick={close}>취소</button>
          <button className="primary-button" type="submit" disabled={pending}>{pending && <LoaderCircle size={15} className="spin" aria-hidden="true" />} 추가</button>
        </div>
      </form>
    </dialog>
  )
}

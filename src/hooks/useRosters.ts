import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { firestoreState } from '../lib/firebase'
import { nameList, participantError } from '../lib/participants'
import type { Rosters } from '../types/music'

type Connection = 'loading' | 'ready' | 'offline' | 'error' | 'unconfigured'
export interface RosterState {
  connection: Connection
  rosters: Rosters
  confirmed: boolean
  message: string
}

const offlineMessage = '참여자 명단에 연결할 수 없습니다. 연결이 복구되면 다시 동기화합니다.'
const emptyRosters: Rosters = Object.create(null)

export function useRosters(enabled: boolean) {
  const { db, message } = firestoreState
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState<RosterState>(() => ({
    connection: db ? 'loading' : 'unconfigured', rosters: emptyRosters, confirmed: false, message,
  }))

  useEffect(() => {
    if (!db || !enabled) return
    let receivedServer = false
    let timer = window.setTimeout(() => {
      setState((previous) => ({ ...previous, connection: 'offline', message: offlineMessage }))
    }, 8000)
    const unsubscribe = onSnapshot(collection(db, 'songs'), { includeMetadataChanges: true }, (snapshot) => {
      const rosters: Record<string, string[]> = Object.create(null)
      snapshot.forEach((record) => { rosters[record.id] = nameList(record.data().participants) })
      if (!snapshot.metadata.fromCache) {
        receivedServer = true
        window.clearTimeout(timer)
        timer = 0
        setState({ connection: 'ready', rosters, confirmed: true, message: '' })
        return
      }
      if (receivedServer || !navigator.onLine) {
        window.clearTimeout(timer)
        setState((previous) => ({ connection: 'offline', rosters, confirmed: previous.confirmed, message: offlineMessage }))
      }
    }, (error) => {
      window.clearTimeout(timer)
      setState((previous) => ({
        ...previous, connection: 'error', message: participantError(error, '참여자 명단을 불러오지 못했습니다.'),
      }))
    })
    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [db, enabled, retry])

  return {
    ...state,
    retry: () => {
      setState((previous) => ({ ...previous, connection: 'loading', message: '' }))
      setRetry((previous) => previous + 1)
    },
  }
}

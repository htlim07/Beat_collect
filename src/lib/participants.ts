import {
  arrayRemove, arrayUnion, doc, runTransaction, serverTimestamp,
  type Firestore,
} from 'firebase/firestore'

export const MAX_NAME_LENGTH = 20
export const MAX_PARTICIPANTS = 100

class RosterError extends Error {}

export function participantError(error: unknown, fallback: string) {
  if (error instanceof RosterError) return error.message
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : ''
  switch (code) {
    case 'resource-exhausted': return '참여자 명단의 무료 사용 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.'
    case 'permission-denied':
    case 'unauthenticated': return '참여자 명단에 접근할 수 없습니다. 관리자에게 알려 주세요.'
    case 'unavailable':
    case 'deadline-exceeded':
    case 'failed-precondition': return '참여자 명단에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'
    case 'aborted': return '다른 사람이 동시에 명단을 수정했습니다. 다시 시도해 주세요.'
    default: return fallback
  }
}

export function validName(raw: string) {
  const name = raw.trim().normalize('NFC')
  if (!name) throw new RosterError('이름을 입력해 주세요.')
  if (Array.from(name).length > MAX_NAME_LENGTH) throw new RosterError('이름은 20자까지 입력할 수 있습니다.')
  return name
}

export function nameList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : []
}

export async function changeParticipant(
  db: Firestore, songId: string, raw: string, action: 'add' | 'remove' | 'restore',
) {
  const name = action === 'add' ? validName(raw) : raw
  const ref = doc(db, 'songs', songId)

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    const participants = nameList(snapshot.data()?.participants)
    if (action === 'remove') {
      if (!participants.includes(name)) return false
      transaction.update(ref, { participants: arrayRemove(name), updatedAt: serverTimestamp() })
      return true
    }

    if (participants.some((existing) => existing.trim().normalize('NFC') === name.trim().normalize('NFC'))) {
      if (action === 'restore') return false
      throw new RosterError('이 곡에 이미 등록된 이름입니다.')
    }
    if (participants.length >= MAX_PARTICIPANTS) throw new RosterError('이 곡의 참여자는 최대 100명까지 추가할 수 있습니다.')
    transaction.set(ref, { participants: arrayUnion(name), updatedAt: serverTimestamp() }, { merge: true })
    return true
  })
}

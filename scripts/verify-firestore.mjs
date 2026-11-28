import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer,
  getFirestore, onSnapshot, setDoc, Timestamp,
} from 'firebase/firestore'
import { createServer } from 'vite'
import { generateMusic } from './generate-music.mjs'

const vite = await createServer({ configFile: false, cacheDir: 'node_modules/.vite-firestore-test', server: { middlewareMode: true, watch: null, hmr: false } })
const clients = []
const id = `test-${randomUUID()}`

function client() {
  const app = initializeApp({ projectId: 'demo-beat-collect' }, randomUUID())
  clients.push(app)
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  return db
}

function observe(db, expected) {
  return new Promise((resolve, reject) => {
    function finish(error) {
      clearTimeout(timer)
      unsubscribe()
      if (error) reject(error)
      else resolve()
    }
    const timer = setTimeout(() => finish(new Error('실시간 명단을 기다리는 시간이 초과되었습니다.')), 8000)
    const unsubscribe = onSnapshot(collection(db, 'songs'), (snapshot) => {
      if (snapshot.metadata.fromCache) return
      const song = snapshot.docs.find((item) => item.id === id)
      const names = song?.data().participants ?? []
      if (Array.isArray(names) && names.toSorted().join('|') === expected.toSorted().join('|')) finish()
    }, finish)
  })
}

try {
  const { changeParticipant } = await vite.ssrLoadModule('/src/lib/participants.ts')
  const first = client()
  const second = client()
  await assert.rejects(changeParticipant(first, id, '   ', 'add'), /이름을 입력/)
  await assert.rejects(changeParticipant(first, id, '가'.repeat(21), 'add'), /20자/)
  await observe(second, [])

  const initial = observe(second, ['민지', '지우'])
  await Promise.all([changeParticipant(first, id, ' 민지 ', 'add'), changeParticipant(second, id, '지우', 'add'), initial])
  const duplicate = await Promise.allSettled([changeParticipant(first, id, '서연', 'add'), changeParticipant(second, id, '서연', 'add')])
  assert.equal(duplicate.filter(({ status }) => status === 'fulfilled').length, 1)
  assert.match(duplicate.find(({ status }) => status === 'rejected').reason.message, /이미 등록/)

  const edited = observe(second, ['지우', '서연', '하윤'])
  await Promise.all([changeParticipant(first, id, '민지', 'remove'), changeParticipant(second, id, '하윤', 'add'), edited])
  assert.equal(await changeParticipant(first, id, '민지', 'remove'), false)
  await changeParticipant(first, id, '민지', 'restore')

  const root = await mkdtemp(join(tmpdir(), 'beat-roster-'))
  try {
    const music = join(root, 'public', 'music')
    await mkdir(music, { recursive: true })
    await writeFile(join(music, '처음.mp3'), '')
    const metadata = join(root, 'music.metadata.json')
    await writeFile(metadata, JSON.stringify({ '처음.mp3': { id } }))
    assert.equal((await generateMusic(root, () => {}))[0].id, id)
    await rename(join(music, '처음.mp3'), join(music, '교체.mp3'))
    await writeFile(metadata, JSON.stringify({ '교체.mp3': { id } }))
    const [replacement] = await generateMusic(root, () => {})
    const refreshed = doc(client(), 'songs', replacement.id)
    assert.deepEqual((await getDocFromServer(refreshed)).data().participants.toSorted(), ['민지', '서연', '지우', '하윤'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
  const refreshed = doc(first, 'songs', id)
  await assert.rejects(deleteDoc(refreshed), { code: 'permission-denied' })
  await assert.rejects(setDoc(refreshed, { participants: '이름' }), { code: 'permission-denied' })
  await assert.rejects(setDoc(refreshed, { participants: ['이름', '이름'] }), { code: 'permission-denied' })
  await assert.rejects(setDoc(refreshed, { participants: [], extra: true }), { code: 'permission-denied' })
  await assert.rejects(setDoc(refreshed, { participants: [], updatedAt: Timestamp.fromMillis(0) }), { code: 'permission-denied' })
  await assert.rejects(setDoc(doc(first, 'users', id), { participants: [] }), { code: 'permission-denied' })
  const full = Array.from({ length: 100 }, (_, index) => `이름 ${index}`)
  const fullRef = doc(first, 'songs', `${id}-full`)
  await setDoc(fullRef, { participants: full })
  await assert.rejects(changeParticipant(first, fullRef.id, '추가', 'add'), /최대 100명/)
  await assert.rejects(setDoc(fullRef, { participants: [...full, '추가'] }), { code: 'permission-denied' })
  console.log('Firestore 에뮬레이터 검증 통과: 최초 등록, 중복 차단, 동시 편집, 실시간 반영, 삭제 취소, 곡 파일명 변경 후 새 세션, 보안 규칙')
} finally {
  await Promise.allSettled(clients.map((app) => deleteApp(app)))
  await vite.close()
}

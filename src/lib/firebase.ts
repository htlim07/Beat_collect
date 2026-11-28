import { getApp, getApps, initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

const env = import.meta.env
const emulator = env.DEV ? env.VITE_FIRESTORE_EMULATOR?.trim() : undefined
const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim()
const apiKey = env.VITE_FIREBASE_API_KEY?.trim()
const appId = env.VITE_FIREBASE_APP_ID?.trim()

function configureFirestore() {
  const existing = getApps().some((app) => app.name === '[DEFAULT]')
  const app = existing ? getApp() : initializeApp({
    projectId: projectId || 'demo-beat-collect',
    apiKey: apiKey || 'emulator-key',
    appId: appId || '1:123:web:local',
  })
  const siteKey = env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim()
  if (!existing && !emulator && siteKey) {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true })
  }
  const db = getFirestore(app)
  if (emulator && !existing) {
    const address = new URL(`http://${emulator}`)
    if (!address.port) throw new Error('Firestore 에뮬레이터 포트가 필요합니다.')
    connectFirestoreEmulator(db, address.hostname, Number(address.port))
  }
  return db
}

export const firestoreState = (() => {
  if (!emulator && !(projectId && apiKey && appId)) return { db: null, message: '참여자 명단을 사용하려면 Firebase 연결 설정이 필요합니다.' }
  try {
    return { db: configureFirestore(), message: '' }
  } catch {
    return { db: null, message: '참여자 명단 서비스 설정을 확인해 주세요.' }
  }
})()

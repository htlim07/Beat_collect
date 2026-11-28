import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFile } from 'music-metadata'

export const MAX_BYTES = 25 * 1024 * 1024
const collator = new Intl.Collator('ko', { numeric: true })
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/

async function readMetadata(path) {
  let contents
  try {
    contents = await readFile(path, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return {}
    throw error
  }
  const metadata = JSON.parse(contents.replace(/^\uFEFF/, ''))
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('music.metadata.json은 파일명을 키로 하는 객체여야 합니다.')
  }
  return metadata
}

export async function generateMusic(root, warn = console.warn) {
  const musicDir = join(root, 'public', 'music')
  const output = join(root, '.generated-public')
  const assets = join(output, 'music')
  const metadata = await readMetadata(join(root, 'music.metadata.json'))
  const entries = await readdir(musicDir, { withFileTypes: true })
  const filenames = entries.filter((entry) => entry.isFile() && extname(entry.name).toLowerCase() === '.mp3')
    .map((entry) => entry.name)
    .sort((a, b) => collator.compare(a, b) || (a < b ? -1 : 1))
  const ids = new Map()
  const songs = []

  for (const [index, filename] of filenames.entries()) {
    const file = join(musicDir, filename)
    const { size } = await stat(file)
    if (size > MAX_BYTES) throw new Error(`${filename} — ${size}바이트로 최대 크기 25 MiB를 초과합니다.`)

    const override = Object.hasOwn(metadata, filename) ? metadata[filename] : {}
    if (!override || typeof override !== 'object' || Array.isArray(override)) {
      throw new Error(`${filename} — 메타데이터는 객체여야 합니다.`)
    }
    for (const key of ['title', 'artist']) {
      if (key in override && (typeof override[key] !== 'string' || !override[key].trim())) {
        throw new Error(`${filename} — ${key}에 비어 있지 않은 문자열을 입력하세요.`)
      }
    }
    if ('order' in override && !Number.isSafeInteger(override.order)) {
      throw new Error(`${filename} — order에 정수를 입력하세요.`)
    }
    const filenameHash = createHash('sha256').update(filename).digest('hex')
    const id = 'id' in override ? override.id : `mr-${filenameHash.slice(0, 24)}`
    if (typeof id !== 'string' || !idPattern.test(id)) {
      throw new Error(`${filename} — 곡 ID는 영문 또는 숫자로 시작하며 영문, 숫자, _, -로 이루어진 최대 128자여야 합니다.`)
    }
    if (ids.has(id)) throw new Error(`${filename} 및 ${ids.get(id)} — 곡 ID가 중복됩니다 (${id}).`)
    ids.set(id, filename)

    let duration = null
    try {
      const { format } = await parseFile(file, { duration: true, skipCovers: true })
      if (Number.isFinite(format.duration) && format.duration > 0) duration = format.duration
      else warn(`${filename} — 재생 시간을 읽을 수 없어 재생 시 표시합니다.`)
    } catch {
      warn(`${filename} — MP3 메타데이터를 읽을 수 없습니다. 음원 형식과 파일 상태를 확인하세요.`)
    }
    songs.push({
      id,
      title: override.title?.trim() ?? filename.slice(0, -extname(filename).length),
      artist: override.artist?.trim() ?? null,
      filename,
      path: `music/${filenameHash}.mp3`,
      order: override.order ?? index,
      duration,
    })
  }

  songs.sort((a, b) => a.order - b.order || collator.compare(a.filename, b.filename) || a.id.localeCompare(b.id))
  await mkdir(assets, { recursive: true })
  const generated = new Set()
  for (const { filename, path } of songs) {
    await copyFile(join(musicDir, filename), join(output, path))
    generated.add(path.slice('music/'.length))
  }
  await writeFile(join(output, 'music-manifest.json'), `${JSON.stringify(songs, null, 2)}\n`)
  for (const entry of await readdir(assets, { withFileTypes: true })) {
    if (entry.isFile() && /^[a-f0-9]{64}\.mp3$/.test(entry.name) && !generated.has(entry.name)) {
      await unlink(join(assets, entry.name))
    }
  }
  return songs
}

const script = fileURLToPath(import.meta.url)
if (process.argv[1] && resolve(process.argv[1]) === script) {
  try {
    const songs = await generateMusic(resolve(dirname(script), '..'))
    console.log(`MR 목록을 생성했습니다 (${songs.length}곡).`)
  } catch (error) {
    console.error(`MR 목록 생성 실패 — ${error.message}`)
    process.exitCode = 1
  }
}

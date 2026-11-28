import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rename, rm, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { generateMusic, MAX_BYTES } from '../scripts/generate-music.mjs'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'beat-music-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const music = join(root, 'public', 'music')
  await mkdir(music, { recursive: true })
  return { root, music, override: join(root, 'music.metadata.json') }
}

// MPEG-1 Layer III frames with silent payload, generated for testing.
function silentMp3(frames = 120) {
  const frame = Buffer.alloc(417)
  Buffer.from([0xff, 0xfb, 0x90, 0x64]).copy(frame)
  return Buffer.concat(Array.from({ length: frames }, () => frame))
}

test('빈 목록을 생성하고 MP3만 포함하며 특수문자 경로와 길이를 기록한다', async (t) => {
  const { root, music } = await fixture(t)
  assert.deepEqual(await generateMusic(root), [])
  const filename = '한글 MR 1 # & %.MP3'
  await writeFile(join(music, filename), silentMp3())
  await writeFile(join(music, '원본.wav'), '')
  const [song] = await generateMusic(root)
  assert.equal(song.title, '한글 MR 1 # & %')
  assert.equal(song.filename, filename)
  assert.match(song.path, /^music\/[a-f0-9]{64}\.mp3$/)
  assert.deepEqual(await readFile(join(root, '.generated-public', song.path)), silentMp3())
  assert.ok(song.duration > 3 && song.duration < 4)
  assert.deepEqual(JSON.parse(await readFile(join(root, '.generated-public', 'music-manifest.json'), 'utf8')), [song])
})

test('재생성, 같은 이름의 교체, ID를 지정한 파일명 변경에서 곡 ID를 유지한다', async (t) => {
  const { root, music, override } = await fixture(t)
  await writeFile(join(music, '처음.mp3'), silentMp3())
  const [first] = await generateMusic(root)
  assert.equal((await generateMusic(root))[0].id, first.id)
  await writeFile(join(music, '처음.mp3'), silentMp3(240))
  const [replacement] = await generateMusic(root)
  assert.equal(replacement.id, first.id)
  assert.ok(replacement.duration > first.duration)
  await rename(join(music, '처음.mp3'), join(music, '교체.mp3'))
  await writeFile(override, JSON.stringify({ '교체.mp3': { id: first.id, title: '새 곡명', artist: '밴드', order: -10 } }))
  const [renamed] = await generateMusic(root)
  assert.equal(renamed.id, first.id)
  assert.equal(renamed.title, '새 곡명')
  assert.equal(renamed.artist, '밴드')
  assert.equal(renamed.order, -10)
  await rm(join(music, '교체.mp3'))
  assert.deepEqual(await generateMusic(root), [])
  await assert.rejects(readFile(join(root, '.generated-public', renamed.path)), { code: 'ENOENT' })
})

test('중복 ID와 25 MiB 초과 파일을 거부한다', async (t) => {
  const { root, music, override } = await fixture(t)
  await writeFile(join(music, 'a.mp3'), silentMp3())
  await writeFile(join(music, 'b.mp3'), silentMp3())
  await writeFile(override, JSON.stringify({ 'a.mp3': { id: 'same' }, 'b.mp3': { id: 'same' } }))
  await assert.rejects(generateMusic(root), /a\.mp3.*b\.mp3|b\.mp3.*a\.mp3/)
  await truncate(join(music, 'a.mp3'), MAX_BYTES + 1)
  await assert.rejects(generateMusic(root), /a\.mp3.*25 MiB/)
})

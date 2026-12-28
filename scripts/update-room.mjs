// Copies the room from the muse-room repo, which has the original. It takes what was last committed
// there, from a folder beside this one or the path you give, or from GitHub if there is neither.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ORIGINAL = 'https://github.com/paulobrien/muse-room.git'
const root = path.join(import.meta.dirname, '..')
export const COPY = path.join(root, 'src', 'modules', 'room', 'muse-room')
/** Which commit the copy came from, and the hash that Git gives the folder. */
export const RECORD = `${COPY}.json`

const hash = (kind, content) =>
  createHash('sha1').update(`${kind} ${content.length}\0`).update(content).digest()

/** The hash that Git gives a folder. It changes if anything in the folder does. */
export function treeHash(folder) {
  const entries = readdirSync(folder, { withFileTypes: true }).map((entry) => {
    const place = path.join(folder, entry.name)
    return entry.isDirectory()
      ? { order: `${entry.name}/`, mode: '40000', name: entry.name, id: treeHash(place) }
      : {
          order: entry.name,
          mode: '100644',
          name: entry.name,
          // Git may check files out with different line endings.
          id: hash('blob', Buffer.from(readFileSync(place, 'utf8').replaceAll('\r\n', '\n'))),
        }
  })
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.order), Buffer.from(b.order)))
  return hash(
    'tree',
    Buffer.concat(entries.flatMap(({ mode, name, id }) => [Buffer.from(`${mode} ${name}\0`), id])),
  )
}

function update(from) {
  const git = (...args) =>
    execFileSync('git', ['-C', from, ...args], { encoding: 'utf8', maxBuffer: 1e8 })
  if (git('status', '--porcelain', '--', 'src/room').trim()) {
    throw new Error('muse-room has changes to src/room that are not committed. Commit them first.')
  }
  const threeOf = (text) => JSON.parse(text).dependencies.three
  const three = threeOf(git('show', 'HEAD:package.json'))
  if (three !== threeOf(readFileSync(path.join(root, 'package.json'), 'utf8'))) {
    throw new Error(`muse-room uses three ${three}. Run "npm install -E three@${three}" first.`)
  }
  const files = git('ls-tree', '-r', '--name-only', 'HEAD:src/room')
    .trim()
    .split('\n')
    .map((file) => ({ place: path.join(COPY, file), text: git('show', `HEAD:src/room/${file}`) }))
  // Only once everything has been read, so that a problem leaves the old copy as it was.
  rmSync(COPY, { recursive: true, force: true })
  for (const { place, text } of files) {
    mkdirSync(path.dirname(place), { recursive: true })
    writeFileSync(place, text)
  }
  const record = {
    commit: git('rev-parse', 'HEAD').trim(),
    tree: git('rev-parse', 'HEAD:src/room').trim(),
    three,
  }
  writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`)
  console.log(`The room is now the one from muse-room ${record.commit.slice(0, 7)}.`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const beside = process.argv[2] ?? path.join(root, '..', 'muse-room')
  if (existsSync(beside)) {
    update(beside)
  } else {
    const temporary = mkdtempSync(path.join(tmpdir(), 'muse-room-'))
    try {
      execFileSync('git', ['clone', '--quiet', '--depth', '1', ORIGINAL, temporary])
      update(temporary)
    } finally {
      rmSync(temporary, { recursive: true, force: true })
    }
  }
}

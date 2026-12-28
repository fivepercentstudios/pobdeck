import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { PARTS } from '../src/shared/icon-parts.ts'
import { LUCIDE_NAMES } from '../src/worker/commands/icon-names.ts'
import { iconData, readIcons } from './icons.ts'

const { dependencies, devDependencies } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '..', 'package.json'), 'utf8'),
)
const listed = LUCIDE_NAMES.split('\n')

test('the two Lucide packages are the same version', () => {
  assert.equal(devDependencies['lucide-static'], dependencies['lucide-react'])
})

test('every icon is in the list. If not, run npm run icons', () => {
  const { drawings, aliases } = readIcons()
  const names = new Set(listed)
  assert.deepEqual(
    [...Object.keys(drawings), ...Object.keys(aliases)].filter((name) => !names.has(name)),
    [],
  )
})

test('every name in the list can be drawn, by itself', () => {
  const plugin = iconData()
  const read = (id) => {
    const code = plugin.load(plugin.resolveId(id))
    return new Function(code.replace('export default', 'return'))()
  }
  const parts = Array.from({ length: PARTS }, (_, part) => read(`virtual:icon-drawings/${part}`))
  const drawn = parts.flatMap(Object.keys)
  assert.deepEqual(drawn.sort(), listed.toSorted())
  assert.ok(read('virtual:icon-words').cat.includes('kitten'))
})

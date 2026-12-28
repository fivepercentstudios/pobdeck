import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { COPY, RECORD, treeHash } from './update-room.mjs'

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const record = readJson(RECORD)

test('the copy of the room is as muse-room has it. Change it there, then run room:update', () => {
  assert.equal(treeHash(COPY).toString('hex'), record.tree)
})

test('it uses the version of Three.js that it was made with', () => {
  const { dependencies } = readJson(path.join(import.meta.dirname, '..', 'package.json'))
  assert.equal(dependencies.three, record.three)
})

// Adds the names of new Lucide icons to the list that the Worker checks against. None are taken
// out, because decks may be using them. Run it after updating Lucide. A test says when to.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { LUCIDE_NAMES } from '../src/worker/commands/icon-names.ts'
import { readIcons } from './icons.ts'

const { drawings, aliases } = readIcons()
const names = new Set([
  ...LUCIDE_NAMES.split('\n').filter(Boolean),
  ...Object.keys(drawings),
  ...Object.keys(aliases),
])
writeFileSync(
  path.join(import.meta.dirname, '..', 'src', 'worker', 'commands', 'icon-names.ts'),
  `/** Every Lucide icon, with the earlier names of some. Made by \`npm run icons\`. */
export const LUCIDE_NAMES = \`${[...names].sort().join('\n')}\`
`,
)
console.log(`${names.size} names.`)

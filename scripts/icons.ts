// Makes the drawings and search words of every Lucide icon into parts that the page can load as
// it needs them. lucide-react has the other names that icons go by, and lucide-static the words.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { partOf, PARTS } from '../src/shared/icon-parts.ts'

type Drawing = [tag: string, attributes: Record<string, string>][]

const packages = path.join(import.meta.dirname, '..', 'node_modules')
const readJson = (file: string) =>
  JSON.parse(readFileSync(path.join(packages, 'lucide-static', file), 'utf8'))

export function readIcons() {
  const drawings: Record<string, Drawing> = readJson('icon-nodes.json')
  const words: Record<string, string[]> = readJson('tags.json')
  const folder = path.join(packages, 'lucide-react', 'dist', 'esm', 'icons')
  /** Earlier names, which still work, with the present name of each. */
  const aliases: Record<string, string> = {}
  for (const file of readdirSync(folder)) {
    const name = file.replace(/\.mjs$/, '')
    if (name === file || name in drawings) continue
    const [, present] =
      /from '\.\/([\w-]+)\.mjs'/.exec(readFileSync(path.join(folder, file), 'utf8')) ?? []
    if (present && present in drawings) aliases[name] = present
  }
  return { drawings, words, aliases }
}

const NAMES = 'virtual:icon-words'
const DRAWINGS = 'virtual:icon-drawings'

export function iconData() {
  let icons: ReturnType<typeof readIcons> | undefined
  const make = (id: string) => {
    const { drawings, words, aliases } = (icons ??= readIcons())
    if (id === NAMES) {
      const others = Map.groupBy(Object.keys(aliases), (alias) => aliases[alias]!)
      return Object.fromEntries(
        Object.keys(drawings).map((name) => [
          name,
          [...(words[name] ?? []), ...(others.get(name) ?? [])].join(' '),
        ]),
      )
    }
    const part = Number(id.slice(DRAWINGS.length + 1))
    const all = [...Object.keys(drawings), ...Object.keys(aliases)]
    return Object.fromEntries(
      all
        .filter((name) => partOf(name) === part)
        .map((name) => [name, drawings[aliases[name] ?? name]]),
    )
  }
  return {
    name: 'icon-data',
    resolveId: (id: string) =>
      id === NAMES || id === DRAWINGS || id.startsWith(`${DRAWINGS}/`) ? `\0${id}` : undefined,
    load(id: string) {
      if (!id.startsWith('\0virtual:icon-')) return
      const name = id.slice(1)
      if (name === DRAWINGS) {
        const parts = Array.from(
          { length: PARTS },
          (_, part) => `() => import('${DRAWINGS}/${part}')`,
        )
        return `export default [${parts.join(', ')}]`
      }
      // The browser reads this faster than the same thing written as code.
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(make(name)))})`
    },
  }
}

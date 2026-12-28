import { z } from 'zod'
import { isCommonIcon, isEmoji, MAX_ICON } from '../../shared/page-icons.js'
import { LUCIDE_NAMES } from './icon-names.js'
import { ICON_NAMES } from '../../shared/icons.js'

const lucide = new Set(LUCIDE_NAMES.split('\n'))
const isKnown = (name: string) => isCommonIcon(name) || lucide.has(name)

/** How many letters have to change to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (const [i, letter] of [...a].entries()) {
    const next = [i + 1]
    for (let j = 0; j < b.length; j++) {
      next.push(Math.min(row[j + 1]! + 1, next[j]! + 1, row[j]! + Number(letter !== b[j])))
    }
    row = next
  }
  return row[b.length]!
}

/** Icons with a name like this one, nearest first. */
export function similarIcons(name: string, most = 6): string[] {
  const wanted = name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
  const wrongness = (icon: string) =>
    wanted.reduce((sum, word) => {
      const parts = icon.split('-')
      return sum + Math.min(...parts.map((part) => distance(word, part) / Math.max(word.length, 3)))
    }, 0) / wanted.length
  if (wanted.length === 0) return []
  return [...new Set([...ICON_NAMES, ...lucide])]
    .map((icon) => ({ icon, wrong: wrongness(icon) }))
    .filter(({ wrong }) => wrong <= 0.4)
    .sort((a, b) => a.wrong - b.wrong || a.icon.length - b.icon.length)
    .slice(0, most)
    .map(({ icon }) => icon)
}

function problem(name: string): string {
  const similar = similarIcons(name)
  return `There is no icon called “${name}”. ${
    similar.length ? `Similar: ${similar.join(', ')}.` : 'Use the name of a Lucide icon.'
  }`
}

/**
 * One of the deck's own names, or that of any other Lucide icon. A long one is refused at once, as
 * looking for similar names would take too much time.
 */
export const iconName = z
  .string()
  .max(MAX_ICON, { abort: true })
  .superRefine((name, context) => {
    if (!isKnown(name)) context.addIssue({ code: 'custom', message: problem(name) })
  })

/** The same, or an emoji, or nothing. */
export const pageIcon = z
  .string()
  .trim()
  .max(MAX_ICON, { abort: true })
  .superRefine((icon, context) => {
    if (icon === '' || isEmoji(icon) || isKnown(icon)) return
    context.addIssue({ code: 'custom', message: problem(icon) })
  })

/** As saved. One that a later version of Lucide leaves out must not stop a record being read. */
export const savedIcon = z.string().max(MAX_ICON)

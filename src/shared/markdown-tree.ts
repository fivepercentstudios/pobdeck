import type { Root } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import { highlight, highlightFromMarkdown } from './highlight.js'

/**
 * Left out of the language. HTML stays as the text it is. The others are easy to set off by accident
 * in ordinary text: spaces at the start of a line, or a row of dashes under one.
 */
const NEVER = ['htmlFlow', 'htmlText', 'codeIndented', 'setextUnderline']
const BLOCKS = [
  'headingAtx',
  'list',
  'blockQuote',
  'thematicBreak',
  'codeFenced',
  'definition',
  'table',
]
/** Lists or quotes opened inside each other on one line. Thousands take seconds to read. */
const NESTED_ON_LINE = /^(?:[ \t]*(?:>|[-*+][ \t]|\d{1,9}[.)][ \t])){17}/m

/** Lists inside each other, each on a line of its own, move further in every time. */
const FAR_IN = /^(?:\t| {4}| {1,3}\t){20}[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]/m
/** Marks for bold and so on in one paragraph. Each can be compared with all of the others. */
const MAX_MARKS = 2000

/** True for text that would take seconds to read as Markdown. No real note comes near these. */
export function isTooHard(text: string): boolean {
  if (NESTED_ON_LINE.test(text) || FAR_IN.test(text)) return true
  let marks = 0
  for (const line of text.split('\n')) {
    marks = line.trim() === '' ? 0 : marks + (line.match(/[*_~=]+/g)?.length ?? 0)
    if (marks > MAX_MARKS) return true
  }
  return false
}

/** Reads the deck's kind of Markdown. `inline` allows only formatting inside a line. */
export const readMarkdown = (text: string, inline = false): Root =>
  fromMarkdown(text, {
    extensions: [
      gfm({ singleTilde: false }),
      highlight,
      { disable: { null: inline ? [...NEVER, ...BLOCKS] : NEVER } },
    ],
    mdastExtensions: [gfmFromMarkdown(), highlightFromMarkdown],
  })

/** The text of each paragraph, heading, list and so on. */
export function splitBlocks(markdown: string): string[] {
  const nodes = isTooHard(markdown) ? [] : readMarkdown(markdown).children
  const starts = nodes.map((node) => node.position!.start.offset!)
  const texts = nodes.length
    ? starts.map((start, index) => markdown.slice(index === 0 ? 0 : start, starts[index + 1]))
    : [markdown]
  return texts.map((text) => text.trim()).filter(Boolean)
}

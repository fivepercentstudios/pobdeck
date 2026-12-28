import { MAX_TITLE } from './limits.js'

/** Shortens text without cutting a character such as an emoji in half. */
export function cut(text: string, length: number): string {
  if (text.length <= length) return text
  const end = /[\uD800-\uDBFF]/.test(text[length - 1]!) ? length - 1 : length
  return text.slice(0, end)
}

/** Takes off marks that close a heading, as in `# Title #`. */
function withoutClosing(heading: string): string {
  let end = heading.length
  while (heading[end - 1] === '#') end--
  return end < heading.length && heading[end - 1] === ' '
    ? heading.slice(0, end).trimEnd()
    : heading
}

/** Splits a Markdown file into a title and text. A file without a heading is named after itself. */
export function readFile(name: string, content: string) {
  const text = content
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trim()
  const end = text.indexOf('\n')
  const line = end < 0 ? text : text.slice(0, end)
  const heading = /^# +\S/.test(line) ? withoutClosing(line.slice(1).trim()) : ''
  if (!heading) return { title: cut(name.replace(/\.[^.]*$/, ''), MAX_TITLE), text }
  // A longer one stays in the text too, so that none of it is lost.
  const isLong = heading.length > MAX_TITLE
  return {
    title: cut(heading, MAX_TITLE),
    text: isLong ? text : text.slice(line.length).trim(),
  }
}

/** The opposite of `readFile`. */
export const writeFile = ({ title, text }: { title: string; text: string }) =>
  `${[title && `# ${title}`, text].filter(Boolean).join('\n\n')}\n`

export const fileName = (title: string) =>
  `${
    cut(
      title
        .slice(0, 1000)
        .replace(/[\\/:*?"<>|\p{Cc}\s]+/gu, ' ')
        .replace(/^[. ]+|[. ]+$/g, ''),
      80,
    ).trim() || 'Note'
  }.md`

/** Writes a character file with one part on each line, so that it is short and easy to compare. */
export function writeCharacter(c) {
  const line = (v) =>
    JSON.stringify(v)
      .replace(/,"/g, ', "')
      .replace(/":/g, '": ')
      .replace(/^\{/, '{ ')
      .replace(/\}$/, ' }')
  const block = (rows, [open, close]) =>
    `${open}\n${rows.map((r) => `    ${r}`).join(',\n')}\n  ${close}`
  const rows = Object.entries(c).map(([key, value]) => {
    if (key === 'parts') return `"parts": ${block(value.map(line), '[]')}`
    if (['materials', 'face'].includes(key))
      return `"${key}": ${block(
        Object.entries(value).map(
          ([k, v]) =>
            `${JSON.stringify(k)}: ${v && typeof v === 'object' ? line(v) : JSON.stringify(v)}`,
        ),
        '{}',
      )}`
    return `${JSON.stringify(key)}: ${typeof value === 'object' ? line(value) : JSON.stringify(value)}`
  })
  return `{\n${rows.map((r) => `  ${r}`).join(',\n')}\n}\n`
}

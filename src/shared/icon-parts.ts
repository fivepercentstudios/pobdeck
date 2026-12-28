/** Drawings are loaded in this many parts, so that showing one icon does not load them all. */
export const PARTS = 24
export const partOf = (name: string) => {
  let sum = 0
  for (const letter of name) sum = (sum * 31 + letter.codePointAt(0)!) % 65_521
  return sum % PARTS
}

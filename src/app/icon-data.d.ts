/** Made by scripts/icons.ts when the page is built. */
declare module 'virtual:icon-drawings' {
  type Drawing = [tag: string, attributes: Record<string, string>][]
  const parts: (() => Promise<{ default: Record<string, Drawing> }>)[]
  export default parts
}
declare module 'virtual:icon-words' {
  const words: Record<string, string>
  export default words
}

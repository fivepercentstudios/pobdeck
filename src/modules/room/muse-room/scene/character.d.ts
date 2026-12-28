export interface Character {
  name: string
}
export const LIMITS: { parts: number; bytes: number }
/** Checks a file's structure. It is quick, and does not say how the character will look. */
export function readCharacter(file: unknown): { character: Character | null; problems: string[] }
export function toFile(character: Character): object

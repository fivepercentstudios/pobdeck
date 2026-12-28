import { useRef, useState, type ChangeEvent } from 'react'
import { ErrorMessage } from '../../app/action.js'
import type { SettingEditor } from '../../app/deck.js'
import { t } from '../../app/language.js'

const nameOf = (value: string): string => {
  try {
    return value === '' ? 'Jolly' : String(JSON.parse(value).name)
  } catch {
    return '?'
  }
}

/** Chooses a character file. */
export const CharacterInput: SettingEditor = ({ id, value, onChange }) => {
  const file = useRef<HTMLInputElement>(null)
  const [problems, setProblems] = useState<string[]>([])

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const [chosen] = input.files ?? []
    if (!chosen) return
    const { LIMITS, readCharacter, toFile } = await import('./muse-room/scene/character.js')
    let found: string[]
    try {
      // One laid out to be read is longer than what is kept.
      if (chosen.size > LIMITS.bytes * 4) throw new Error('Too large')
      const { character, problems } = readCharacter(JSON.parse(await chosen.text()))
      found = problems
      if (character && !problems.length) onChange(JSON.stringify(toFile(character)))
    } catch {
      found = [
        t(
          'That is not a character file. Your agent can make one from a picture, but not this form.',
        ),
      ]
    }
    setProblems(found)
    input.value = ''
  }

  return (
    <div className="grid justify-items-start gap-2">
      <p>{nameOf(value)}</p>
      <div className="flex flex-wrap gap-2">
        <button
          id={id}
          type="button"
          className="pds-button pds-button-sm"
          onClick={() => file.current?.click()}
        >
          {t('Choose a file')}
        </button>
        {value !== '' && (
          <button
            type="button"
            className="pds-button pds-button-sm"
            onClick={() => {
              setProblems([])
              onChange('')
            }}
          >
            {t('Go back to Jolly')}
          </button>
        )}
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={open} />
      <ErrorMessage error={problems.slice(0, 5).join(' ') || null} />
    </div>
  )
}

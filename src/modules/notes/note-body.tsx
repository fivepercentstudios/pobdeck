import { Markdown } from '../../app/markdown.js'
import { PageIcon } from '../../app/page-icon.js'
import { pictureAddress, pictureId } from '../../shared/pictures.js'
import type { Note } from './notes.js'

/** Only a picture of the deck's own, as an agent could have saved any text as its id. */
export function Cover({ id }: { id: string | null }) {
  const address = pictureAddress(id ?? '')
  return pictureId(address) && <img className="deck-cover" src={address} alt="" />
}

/** A note as it is read: its cover, name and text. */
export function NoteBody({ note }: { note: Note }) {
  return (
    <>
      <Cover id={note.cover} />
      {(note.title || note.icon) && (
        <h2 className="pds-dialog-title deck-note-title">
          <PageIcon icon={note.icon} />
          {note.title}
        </h2>
      )}
      {note.text && <Markdown text={note.text} />}
    </>
  )
}

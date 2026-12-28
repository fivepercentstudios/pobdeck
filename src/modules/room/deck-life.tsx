import { useEffect, useState, type RefObject } from 'react'
import { runCommand, type Activity, type ChangeDetail } from '../../app/api.js'
import { useCommand, useDeck } from '../../app/deck.js'
import { isModuleOff, moduleOfRecord, resultTypes } from '../../app/modules.js'
import { useRemembered } from '../../app/remembered.js'
import type { Room } from './muse-room/scene/room.js'

/** As many as the noticeboard holds. */
const CARDS = 8
/** An agent makes several changes in a row, with some thought between them. */
const BUSY_MS = 2 * 60_000
const NOTE_MS = 24 * 60 * 60_000

/** Opens what the agent has answered on, when the note is touched. */
export type NotePress = () => void

interface Props {
  id: string
  room: Room
}

interface NoteProps {
  readNote: RefObject<NotePress>
  /** Says whether there is one to read. */
  onNote: (there: boolean) => void
}

/** Shows in the room what goes on in the deck. */
export function DeckLife({
  settings,
  readNote,
  onNote,
  ...props
}: Props & NoteProps & { settings: { tasks: boolean; agent: boolean } }) {
  return (
    <>
      {settings.tasks && !isModuleOff('tasks') && <Tasks {...props} />}
      {settings.agent && <Agent {...props} readNote={readNote} onNote={onNote} />}
    </>
  )
}

/** Puts the open tasks on the noticeboard, and is glad when one is done. */
function Tasks({ id, room }: Props) {
  const { data } = useCommand<{
    today: string
    counts: { doneToday: number }
    tasks: { title: string }[]
  }>('tasks_list', { limit: CARDS })
  const [seen, setSeen] = useRemembered<{ today: string; done: number } | null>(
    `room-done:${id}`,
    null,
  )
  useEffect(() => {
    if (data) room.pinUp(data.tasks.map(({ title }) => title))
  }, [room, data])
  useEffect(() => () => room.pinUp(null), [room])
  useEffect(() => {
    if (!data) return
    const { today } = data
    const done = data.counts.doneToday
    if (seen?.today === today && seen.done === done) return
    // On a new day it counts from none. The first time, it only looks.
    if (seen && done > (seen.today === today ? seen.done : 0)) room.cheer()
    setSeen({ today, done })
  }, [room, data])
  return null
}

type Entry = Omit<Activity, 'changes'> & {
  changes: { type: string; id: string; version: number }[]
}

/** Works at the desk while an agent changes the deck, and holds up a note when it has answered. */
function Agent({ id, room, readNote, onNote }: Props & NoteProps) {
  const { settings } = useDeck()
  const { data } = useCommand<{ activity: Entry[] }>('activity_list', { by: 'agents' })
  const [read, setRead] = useRemembered(`room-note:${id}`, '')
  const [open, setOpen] = useState<{ type: string; item: string } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const activity = data?.activity ?? []

  const busyUntil = activity[0] ? Date.parse(activity[0].at) + BUSY_MS : 0
  const busy = now < busyUntil
  useEffect(() => {
    setNow(Date.now())
    const left = busyUntil - Date.now()
    if (left <= 0) return
    const timer = setTimeout(() => setNow(Date.now()), left)
    return () => clearTimeout(timer)
  }, [busyUntil])
  useEffect(() => room.setBusy(busy), [room, busy])
  useEffect(() => () => room.setBusy(false), [room])

  // The first version of a comment is a new one.
  const answer = settings?.comments
    ? activity.find(({ changes }) =>
        changes.some(({ type, version }) => type === 'comment' && version === 1),
      )
    : undefined
  const note =
    answer && answer.id !== read && now - Date.parse(answer.at) < NOTE_MS ? answer.id : null
  useEffect(() => {
    room.setNote(note !== null)
    onNote(note !== null)
  }, [room, note])
  useEffect(
    () => () => {
      room.setNote(false)
      onNote(false)
    },
    [room],
  )

  readNote.current = () => {
    if (!note) return
    runCommand<{ activity: { changes: (ChangeDetail & { type: string })[] }[] }>('activity_list', {
      id: note,
    }).then(
      (found) => {
        const comment = found.activity[0]?.changes.find(({ type }) => type === 'comment')
        const { type, item } = (comment?.after.data ?? {}) as { type: string; item: string }
        setRead(note)
        const kind = resultTypes[type]
        if (!kind || isModuleOff(moduleOfRecord(type))) return
        if (kind.address) window.location.hash = kind.address(item)
        else setOpen({ type, item })
      },
      // It keeps the note, to be tried again.
      () => {},
    )
  }

  const Dialog = open && resultTypes[open.type]?.dialog
  return Dialog ? <Dialog id={open.item} onClose={() => setOpen(null)} /> : null
}

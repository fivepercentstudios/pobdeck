import { Ellipsis, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react'
import type { Widget } from '../../app/api.js'
import { useDeck } from '../../app/deck.js'
import { t, type Message } from '../../app/language.js'
import { Menu, type MenuItem } from '../../app/menu.js'
import { isModuleOff, useSky } from '../../app/modules.js'
import { useRemembered } from '../../app/remembered.js'
import { fileName, saveFile } from '../../app/save-file.js'
import { useMedia } from '../../app/window.js'
import { DeckLife, type NotePress } from './deck-life.js'
import type { Decor, Doing, Room, Saying, Season, View } from './muse-room/scene/room.js'

export interface RoomSettings extends Decor {
  character: string
  time: 'clock' | 'day' | 'evening' | 'night'
  doing: Doing
  outside: 'now' | Season
  tasks: boolean
  agent: boolean
}

const DOING: Record<Doing, Message> = {
  routine: 'By the time of day',
  work: 'Work',
  sleep: 'Sleep',
  dance: 'Dance',
}
const SAYINGS: Record<Saying, Message[]> = {
  hello: ['Hello!', 'Lovely to see you', 'Ooh, that tickles', 'Shall we dance?'],
  work: ['Nearly finished this bit'],
  sleep: ['Five more minutes…'],
  busy: ['Just changing something for you'],
  note: ['I’ve answered you'],
  cheer: ['Hooray!', 'Another one done!'],
}
/** How long it does what it was asked to in the menu, before going back to what it was set up to do. */
const ASKED_MS = 60_000
/** How long a tap shows the buttons for, on a screen with no pointer to rest on them. */
const SHOWN_MS = 5000

// Only one room on a page moves: the first, until another is used.
let active: string | null = null
const watchers = new Set<() => void>()
const setActive = (id: string | null) => {
  if (id === active) return
  active = id
  for (const notify of watchers) notify()
}
const watchActive = (notify: () => void) => {
  watchers.add(notify)
  return () => void watchers.delete(notify)
}

/** Whether somebody can see the element, and the dashboard around it is not being arranged. */
function useInUse(element: HTMLElement | null): boolean {
  const [seen, setSeen] = useState(false)
  const [arranging, setArranging] = useState(false)
  useEffect(() => {
    if (!element) return
    const sight = new IntersectionObserver((entries) => setSeen(entries.at(-1)!.isIntersecting))
    sight.observe(element)
    const grid = element.closest<HTMLElement>('.deck-grid')
    const look = () => setArranging(grid?.dataset.editing !== undefined)
    look()
    const change = new MutationObserver(look)
    if (grid) change.observe(grid, { attributeFilter: ['data-editing'] })
    return () => {
      sight.disconnect()
      change.disconnect()
    }
  }, [element])
  return seen && !arranging
}

const read = (character: string): { name: string } | null =>
  character === '' ? null : JSON.parse(character)

export function RoomWidget({ widget }: { widget: Widget<RoomSettings> }) {
  const { id, settings } = widget
  // One in the gallery is only a picture.
  const isPicture = id.startsWith('picture-')
  const zone = useDeck().settings?.timeZone
  const wantsStill = useMedia('(prefers-reduced-motion: reduce)')
  const [chosen, setChosen] = useRemembered<boolean | null>(`room-paused:${id}`, null)
  const [asked, setAsked] = useState<{ doing: Doing } | null>(null)
  const [sound, setSound] = useRemembered(`room-music:${id}`, false)
  const [close, setClose] = useRemembered(`room-close:${id}`, false)
  const [view, setView] = useRemembered<View | null>(`room-view:${id}`, null)
  const [shown, setShown] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [holder, setHolder] = useState<HTMLDivElement | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [trouble, setTrouble] = useState<'no-3d' | 'lost' | 'offline' | null>(null)
  const [problem, setProblem] = useState(false)
  const [tries, setTries] = useState(0)
  const [drawn, setDrawn] = useState(false)
  const bubble = useRef<HTMLParagraphElement>(null)
  const inUse = useInUse(holder)
  const current = useSyncExternalStore(watchActive, () => active)
  const paused = isPicture || (chosen ?? wantsStill) || (current !== null && current !== id)
  const doing = asked?.doing ?? settings.doing
  useEffect(() => {
    if (!asked) return
    const timer = setTimeout(() => setAsked(null), ASKED_MS)
    return () => clearTimeout(timer)
  }, [asked])
  const name = read(settings.character)?.name ?? 'Jolly'

  const clock = useRef(() => ({ hours: 0, minutes: 0, month: 1 }))
  clock.current = () => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      minute: 'numeric',
      month: 'numeric',
      hourCycle: 'h23',
      timeZone: zone,
    }).formatToParts()
    const part = (type: string) => Number(parts.find((each) => each.type === type)?.value ?? 0)
    return { hours: part('hour'), minutes: part('minute'), month: part('month') }
  }

  const readNote = useRef<NotePress>(() => {})
  const [hasNote, setHasNote] = useState(false)
  const hasTasks = settings.tasks && !isModuleOff('tasks')
  const pressed = useRef((_thing: 'record' | 'board' | 'note') => {})
  pressed.current = (thing) => {
    if (isPicture) return
    if (thing === 'note') return readNote.current()
    if (thing === 'board') {
      if (hasTasks) window.location.hash = '/tasks'
      return
    }
    // The record player starts the music and a dance, and stops both.
    const on = !(sound && doing === 'dance')
    setSound(on)
    setAsked(on ? { doing: 'dance' } : null)
    if (on) play(true)
  }

  useEffect(() => {
    if (!holder) return
    let gone = false
    let made: Room | undefined
    let said = 0
    setTrouble(null)
    import('./muse-room/scene/room.js').then(
      ({ makeRoom }) => {
        if (gone) return
        try {
          made = makeRoom(holder, {
            clock: () => clock.current(),
            bubble: bubble.current!,
            words: (what) => t(SAYINGS[what][said++ % SAYINGS[what].length]!),
            view: isPicture ? null : view,
            viewed: setView,
            drawn: () => setDrawn(true),
            pressed: (thing) => pressed.current(thing),
            lost: () => {
              made = undefined
              setRoom(null)
              setTrouble('lost')
            },
          })
          setRoom(made)
        } catch (error) {
          console.error('The room could not be drawn', error)
          setTrouble('no-3d')
        }
      },
      () => !gone && setTrouble('offline'),
    )
    return () => {
      gone = true
      setRoom(null)
      setDrawn(false)
      made?.dispose()
    }
  }, [holder, tries])

  useEffect(() => {
    if (isPicture) return
    if (active === null) setActive(id)
    return () => {
      if (active === id) setActive(null)
    }
  }, [id, isPicture, current])

  useEffect(() => {
    if (room) setProblem(room.wear(read(settings.character)).length > 0)
  }, [room, settings.character])
  useEffect(() => room?.setTime(settings.time), [room, settings.time])
  const { walls, rug, poster, pet, outside } = settings
  useEffect(() => room?.decorate({ walls, rug, poster, pet }), [room, walls, rug, poster, pet])
  const sky = useSky(!isPicture && outside === 'now')
  const { weather = null, south = false } = sky ?? {}
  useEffect(() => {
    const season = outside === 'now' ? undefined : outside
    room?.setOutside({ season, weather, south })
  }, [room, outside, weather, south])
  useEffect(() => room?.ask(doing), [room, doing])
  useEffect(() => room?.sound(sound), [room, sound])
  useEffect(() => room?.closeUp(close), [room, close])
  // Last, so that it starts with everything in its place.
  useEffect(() => room?.play(!paused && inUse), [room, paused, inUse])

  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => setShown(false), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [shown])

  function play(on: boolean) {
    setChosen(!on)
    if (on) setActive(id)
  }
  // Read as the menu opens, because a click in the room changes these too.
  const { lamp, curtains } = room?.state() ?? {}
  const things = t('Things in the room')
  const items: MenuItem[] = [
    ...(hasNote ? [{ label: t('Read the note'), run: () => room?.touch('note') }] : []),
    ...(Object.keys(DOING) as Doing[]).map((each) => ({
      label: t(DOING[each]),
      group: t('What it does'),
      checked: each === doing,
      run: () => {
        setAsked({ doing: each })
        play(true)
      },
    })),
    {
      label: sound ? t('Turn the music off') : t('Turn the music on'),
      hint: t('for dancing'),
      run: () => setSound(!sound),
    },
    {
      label: lamp ? t('Turn the lamp off') : t('Turn the lamp on'),
      group: things,
      run: () => room?.touch('lamp'),
    },
    {
      label: curtains ? t('Open the curtains') : t('Close the curtains'),
      group: things,
      run: () => room?.touch('curtains'),
    },
    ...(hasTasks
      ? [{ label: t('Open the noticeboard'), group: things, run: () => room?.touch('board') }]
      : []),
    {
      label: t('Save picture sheet'),
      hint: t('for your agent'),
      run: () =>
        room?.picture().toBlob((blob) => {
          if (blob) saveFile(`${fileName(name) || 'character'}.png`, blob)
        }),
    },
  ]

  if (trouble) {
    return (
      <div className="grid justify-items-start gap-2">
        <p className="pds-hint">
          {trouble === 'no-3d'
            ? t('This browser cannot show 3D, which the room needs.')
            : t('The room could not be shown.')}
        </p>
        {trouble !== 'no-3d' && (
          <button
            type="button"
            className="pds-button pds-button-sm"
            onClick={() => setTries((count) => count + 1)}
          >
            {t('Try again')}
          </button>
        )}
      </div>
    )
  }
  return (
    <div
      className="deck-room"
      data-shown={shown || menuOpen || undefined}
      onPointerDown={(event: PointerEvent) => {
        if (!paused || current === null) setActive(id)
        if (event.pointerType !== 'mouse') setShown(true)
      }}
    >
      <div
        ref={setHolder}
        className="deck-room-view"
        role="img"
        aria-label={t('A small room where {name} lives', { name })}
      />
      {!drawn && (
        <p className="deck-room-loading pds-hint" role="status">
          {t('Loading…')}
        </p>
      )}
      <p ref={bubble} className="deck-room-bubble" role="status" hidden />
      {problem && (
        <p className="deck-room-problem pds-hint" role="status">
          {t('The character file could not be drawn, so the one before it is still here.')}
        </p>
      )}
      {room && !isPicture && (
        <DeckLife id={id} room={room} settings={settings} readNote={readNote} onNote={setHasNote} />
      )}
      {room && !isPicture && (
        <div className="deck-room-tools" role="group" aria-label={t('Room')}>
          <button
            type="button"
            className="deck-handle"
            data-always={paused || undefined}
            aria-label={paused ? t('Play') : t('Pause')}
            title={paused ? t('Play') : t('Pause')}
            onClick={() => play(paused)}
          >
            {paused ? (
              <Play aria-hidden="true" className="deck-button-icon" />
            ) : (
              <Pause aria-hidden="true" className="deck-button-icon" />
            )}
          </button>
          <button
            type="button"
            className="deck-handle"
            aria-label={close ? t('See the whole room') : t('Close-up')}
            title={close ? t('See the whole room') : t('Close-up')}
            onClick={() => setClose(!close)}
          >
            {close ? (
              <ZoomOut aria-hidden="true" className="deck-button-icon" />
            ) : (
              <ZoomIn aria-hidden="true" className="deck-button-icon" />
            )}
          </button>
          <Menu label={t('More')} className="deck-handle" items={items} onToggle={setMenuOpen}>
            <Ellipsis aria-hidden="true" className="deck-button-icon" />
          </Menu>
        </div>
      )}
    </div>
  )
}

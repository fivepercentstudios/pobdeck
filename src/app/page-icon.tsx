import { currentLanguage, plural, t, type Message } from './language.js'
import { ICON_NAMES, type IconName } from '../shared/icons.js'
import { isCommonIcon, isEmoji, isIconName, MAX_EMOJI } from '../shared/page-icons.js'
import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icon, isCommonDrawing } from './icons.js'
import { placeBeside } from './menu.js'

const ICON_LABELS: Record<IconName, Message> = {
  home: 'Home|icon',
  family: 'Family|icon',
  work: 'Work|icon',
  money: 'Money|icon',
  fun: 'Fun|icon',
  health: 'Health|icon',
  fitness: 'Fitness|icon',
  food: 'Food|icon',
  travel: 'Travel|icon',
  car: 'Car|icon',
  shopping: 'Shopping|icon',
  parcel: 'Parcel|icon',
  pet: 'Pet|icon',
  garden: 'Garden|icon',
  gift: 'Gift|icon',
  music: 'Music|icon',
  book: 'Book|icon',
  game: 'Game|icon',
  trophy: 'Trophy|icon',
  calendar: 'Calendar|icon',
  clock: 'Clock|icon',
  bell: 'Bell|icon',
  alert: 'Alert|icon',
  eye: 'Eye|icon',
  check: 'Check|icon',
  list: 'List|icon',
  note: 'Note|icon',
  mail: 'Mail|icon',
  phone: 'Phone|icon',
  picture: 'Picture|icon',
  chart: 'Chart|icon',
  target: 'Target|icon',
  flame: 'Flame|icon',
  star: 'Star|icon',
  sparkles: 'Sparkles|icon',
  sun: 'Sun|icon',
  moon: 'Moon|icon',
  weather: 'Weather|icon',
  link: 'Link|icon',
  code: 'Code|icon',
  device: 'Device|icon',
  lock: 'Lock|icon',
  tag: 'Tag|icon',
}

/** A built-in icon or an emoji. Decoration only: the words beside it say what it means. */
export function PageIcon({ icon }: { icon: string }) {
  if (!icon) return null
  if (isIconName(icon)) return <Icon name={icon} />
  return (
    <span className="deck-emoji" aria-hidden="true">
      {icon}
    </span>
  )
}

const EMOJI = 'emoji'
/** Lucide's own names are only in English. */
export const nameOfIcon = (icon: string) => {
  if (isCommonIcon(icon)) return t(ICON_LABELS[icon])
  const words = icon.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** More than these are slow to draw, and too many to look through. */
const MOST_FOUND = 96
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

/** Icons that go with every word, those with it in their name first. */
export function findIcons(search: string, words: Record<string, string>): string[] {
  const wanted = plain(search)
    .split(/[\s-]+/)
    .filter(Boolean)
  const rank = (name: string, others: string) => {
    let sum = 0
    for (const word of wanted) {
      const parts = name.split(/[\s-]/)
      if (parts[0] === word) sum += 0
      else if (parts.includes(word)) sum += 1
      else if (parts.some((part) => part.startsWith(word))) sum += 2
      else if (others.split(/[\s-]/).includes(word)) sum += 3
      else if (others.split(/[\s-]/).some((part) => part.startsWith(word))) sum += 4
      else return Infinity
    }
    return sum
  }
  const common = ICON_NAMES.map((icon) => ({
    icon: icon as string,
    // The deck's own come first of those that suit as well.
    rank: rank(plain(nameOfIcon(icon)), `${icon} ${words[icon] ?? ''}`) - 0.5,
  }))
  const others = Object.entries(words)
    .filter(([icon]) => !isCommonIcon(icon) && !isCommonDrawing(icon))
    .map(([icon, more]) => ({ icon, rank: rank(icon, plain(more)) }))
  return [...common, ...others]
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank || a.icon.length - b.icon.length)
    .map(({ icon }) => icon)
}

/** What to look for each icon by, once it is needed. */
function useIconWords(needed: boolean) {
  const [words, setWords] = useState<Record<string, string>>()
  useEffect(() => {
    if (!needed || words) return
    // Without them, the search still finds the deck's own.
    import('virtual:icon-words').then(
      ({ default: loaded }) => setWords(loaded),
      () => {},
    )
  }, [needed, words])
  return words
}

/** A button that shows the choice, and opens the icons to look through. */
function IconChoice({
  id,
  value,
  emoji = false,
  onChange,
}: {
  id: string
  /** An icon's name, `EMOJI`, or nothing. */
  value: string
  /** Whether an emoji will do too. */
  emoji?: boolean
  onChange: (value: string) => void
}) {
  const list = useId()
  const button = useRef<HTMLButtonElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const iconWords = useIconWords(open)
  const isIcon = value !== EMOJI && isIconName(value)
  const searching = search.trim() !== ''
  const found = searching ? findIcons(search, iconWords ?? {}) : []
  const icons = searching
    ? found.slice(0, MOST_FOUND)
    : [...(isIcon && !isCommonIcon(value) ? [value] : []), ...ICON_NAMES]

  const close = () => popover.current!.hidePopover()
  const words = { '': t('None'), ...(emoji && { [EMOJI]: t('Emoji…') }) }
  const choice = (name: string, label: string, icon?: ReactNode) => (
    <label
      key={name}
      className="deck-icon-choice"
      data-words={icon ? undefined : ''}
      title={icon ? label : undefined}
      // A press chooses and closes. The arrow keys choose too, and leave it open.
      onClick={({ target }) => {
        if (!(target instanceof HTMLInputElement)) requestAnimationFrame(close)
      }}
    >
      <input
        type="radio"
        name={list}
        className="sr-only"
        aria-label={label}
        checked={value === name}
        onChange={() => onChange(name)}
      />
      {icon ?? label}
    </label>
  )
  return (
    <>
      <button
        ref={button}
        type="button"
        id={id}
        className="pds-button pds-button-outline justify-self-start"
        aria-haspopup="dialog"
        aria-describedby={`${list}-value`}
        popoverTarget={list}
      >
        {isIcon && <Icon name={value} />}
        <span id={`${list}-value`}>
          {isIcon ? nameOfIcon(value) : value === EMOJI ? words[EMOJI] : words['']}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div
        ref={popover}
        id={list}
        popover="auto"
        role="dialog"
        aria-label={t('Icon')}
        className="deck-menu deck-icon-choices"
        onToggle={({ newState }) => {
          setOpen(newState === 'open')
          if (newState !== 'open') return setSearch('')
          placeBeside(popover.current!, button.current!.getBoundingClientRect())
          // On a touch screen, the search would bring up a keyboard over the icons.
          const first = matchMedia('(hover: hover)').matches ? '[type="search"]' : ':checked'
          popover.current!.querySelector<HTMLElement>(first)?.focus()
        }}
        onKeyDown={(event) => {
          const { key, target } = event
          const inSearch = target instanceof HTMLInputElement && target.type === 'search'
          const choices = popover.current!.querySelectorAll<HTMLElement>('[type="radio"]')
          if (inSearch && key === 'ArrowDown') {
            event.preventDefault()
            choices[0]?.focus()
          } else if (inSearch && key === 'Enter') {
            // It would send the form that this is in.
            event.preventDefault()
            if (searching && icons[0]) {
              onChange(icons[0])
              close()
            }
          } else if (key === 'Enter' || key === 'Escape') {
            // Escape could close the dialog that this is in.
            event.preventDefault()
            close()
          } else if (key === 'Tab' && inSearch === event.shiftKey) {
            close()
          }
        }}
      >
        <input
          type="search"
          className="pds-input"
          aria-label={t('Search icons')}
          placeholder={t('Search icons')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div role="radiogroup" aria-label={t('Icon')} className="deck-icon-list">
          {!searching && Object.entries(words).map(([name, label]) => choice(name, label))}
          {icons.map((name) => choice(name, nameOfIcon(name), <Icon name={name} />))}
        </div>
        <p className="pds-hint" role="status">
          {!searching
            ? t('Search to see over 2,000 more.')
            : found.length > MOST_FOUND
              ? t('These suit best. Add a word to find others.')
              : found.length > 0
                ? plural(found.length, '1 icon', '{count} icons')
                : iconWords
                  ? t('Nothing found.')
                  : t('Searching…')}
          {searching && currentLanguage() !== 'en' && (
            <span className="block">{t('English words find the most.')}</span>
          )}
        </p>
      </div>
    </>
  )
}

/** Chooses a built-in icon or takes an emoji. */
export function PageIconInput({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const [typing, setTyping] = useState(false)
  // Only an empty box needs to be remembered. What is in it says which kind it is.
  const emoji = value === '' ? typing : !isIconName(value)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <IconChoice
        id={id}
        value={emoji ? EMOJI : value}
        emoji
        onChange={(chosen) => {
          setTyping(chosen === EMOJI)
          onChange(chosen === EMOJI ? '' : chosen)
        }}
      />
      {emoji && (
        <input
          className="pds-input deck-emoji-input"
          aria-label={t('Emoji')}
          maxLength={MAX_EMOJI}
          aria-invalid={value !== '' && !isEmoji(value)}
          value={value}
          // Letters would be the name of an icon, which the list is for.
          onChange={(event) => onChange(event.target.value.replace(/[a-z\s]/gi, ''))}
        />
      )}
    </div>
  )
}

/** Chooses a built-in icon, or none. */
export function IconSelect({
  id,
  value,
  onChange,
}: {
  id: string
  value: string | null
  onChange: (value: string | null) => void
}) {
  return <IconChoice id={id} value={value ?? ''} onChange={(name) => onChange(name || null)} />
}

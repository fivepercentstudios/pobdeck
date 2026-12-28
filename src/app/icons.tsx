import {
  Banknote,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Car,
  ChartColumn,
  Check,
  CircleAlert,
  Clock,
  CloudSun,
  Code,
  Cpu,
  Dumbbell,
  Eye,
  Flame,
  Gamepad2,
  Gift,
  HeartPulse,
  House,
  Image,
  Leaf,
  Link,
  ListChecks,
  Lock,
  Mail,
  Moon,
  Music,
  NotebookPen,
  Package,
  PawPrint,
  Phone,
  Plane,
  ShoppingCart,
  Smile,
  Sparkles,
  Star,
  Sun,
  Tag,
  Target,
  Trophy,
  Icon as LucideDrawing,
  Users,
  Utensils,
  type IconNode,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import drawings from 'virtual:icon-drawings'
import type { LabelColour } from '../shared/colours.js'
import { partOf } from '../shared/icon-parts.js'
import type { IconName } from '../shared/icons.js'
import { isCommonIcon } from '../shared/page-icons.js'

const ICONS: Record<IconName, LucideIcon> = {
  home: House,
  family: Users,
  work: BriefcaseBusiness,
  money: Banknote,
  fun: Smile,
  health: HeartPulse,
  fitness: Dumbbell,
  food: Utensils,
  travel: Plane,
  car: Car,
  shopping: ShoppingCart,
  parcel: Package,
  pet: PawPrint,
  garden: Leaf,
  gift: Gift,
  music: Music,
  book: BookOpen,
  game: Gamepad2,
  trophy: Trophy,
  calendar: CalendarDays,
  clock: Clock,
  bell: Bell,
  alert: CircleAlert,
  eye: Eye,
  check: Check,
  list: ListChecks,
  note: NotebookPen,
  mail: Mail,
  phone: Phone,
  picture: Image,
  chart: ChartColumn,
  target: Target,
  flame: Flame,
  star: Star,
  sparkles: Sparkles,
  sun: Sun,
  moon: Moon,
  weather: CloudSun,
  link: Link,
  code: Code,
  device: Cpu,
  lock: Lock,
  tag: Tag,
}

/** Whether the deck already shows this one of Lucide's under a name of its own. */
const ownDrawings = new Set(
  Object.values(ICONS).map(({ displayName }) => displayName?.toLowerCase()),
)
export const isCommonDrawing = (lucideName: string) =>
  ownDrawings.has(lucideName.replaceAll('-', ''))

const loaded = new Map<string, IconNode>()
async function loadPart(part: number) {
  const { default: found } = await drawings[part]!()
  for (const [name, shapes] of Object.entries(found)) {
    if (loaded.has(name)) continue
    loaded.set(
      name,
      shapes.map(([tag, attributes], index) => [tag, { ...attributes, key: String(index) }]),
    )
  }
}

/** Any of Lucide's icons. Its place is kept while the drawing loads. */
function LoadedIcon({ name }: { name: string }) {
  const [drawing, setDrawing] = useState(() => loaded.get(name))
  useEffect(() => {
    if (drawing) return
    let gone = false
    // Without a connection there is only a space, and the words beside it still say what it means.
    loadPart(partOf(name)).then(
      () => !gone && setDrawing(loaded.get(name)),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [name, drawing])
  return <LucideDrawing iconNode={drawing ?? []} className="deck-icon" aria-hidden="true" />
}

/** Decoration only. The words beside it say what it means. */
export function Icon({ name }: { name: string }) {
  if (!isCommonIcon(name)) return <LoadedIcon key={name} name={name} />
  const Drawing = ICONS[name]
  return <Drawing className="deck-icon" aria-hidden="true" />
}

/** The design system's name for each colour. */
export const TONES: Record<LabelColour, string> = {
  grey: 'neutral',
  blue: 'info',
  green: 'success',
  amber: 'warning',
  red: 'destructive',
  teal: 'teal',
  violet: 'violet',
  pink: 'pink',
}

/** A short status or category, with a coloured background. */
export function Pill({
  colour,
  icon,
  children,
}: {
  colour: LabelColour
  icon?: string
  children: ReactNode
}) {
  return (
    <span className={`pds-badge pds-tone-${TONES[colour]}`}>
      {icon && <Icon name={icon} />}
      {children}
    </span>
  )
}

/** The heading of a widget, or of a group inside one. */
export function Heading({
  level = 2,
  icon,
  colour = 'violet',
  count,
  children,
}: {
  level?: 2 | 3
  icon?: string | undefined
  colour?: LabelColour | undefined
  count?: number | undefined
  children: ReactNode
}) {
  const Tag = level === 2 ? 'h2' : 'h3'
  return (
    <div className="pds-card-heading">
      {icon && (
        <span className={`pds-icon-tile pds-tone-${TONES[colour]}`}>
          <Icon name={icon} />
        </span>
      )}
      <Tag className="pds-card-title">{children}</Tag>
      {count !== undefined && <Pill colour={colour}>{count}</Pill>}
    </div>
  )
}

import type { ModuleUi } from '../../app/deck.js'
import { CharacterInput } from './character-input.js'
import { gallery } from './gallery.js'
import { RoomWidget } from './room-widget.js'

export default {
  title: 'Room',
  gallery,
  widgets: { room: RoomWidget },
  editors: { character_file: CharacterInput },
} satisfies ModuleUi

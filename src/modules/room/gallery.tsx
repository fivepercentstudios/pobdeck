import type { GalleryEntry } from '../../app/deck.js'

export const gallery: Record<string, GalleryEntry> = {
  room: {
    group: 'Pictures',
    about: 'A small 3D room with a character, who can be your agent.',
    icon: 'home',
    settings: () => ({ time: 'day' }),
  },
}

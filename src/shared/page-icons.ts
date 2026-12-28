import { ICON_NAMES, type IconName } from './icons.js'

/** What agents are told about an icon by name. */
export const ICON_BY_NAME = `One of these names: ${ICON_NAMES.join(', ')}. Or the name of any other Lucide icon, such as paw-print or chef-hat.`
/** What agents are told about an icon that can be a built-in one or an emoji. */
export const PAGE_ICON = `One emoji, or an icon’s name. ${ICON_BY_NAME} Empty for none.`

export const MAX_ICON = 40
export const MAX_EMOJI = 16

/** Whether it is one of the deck's own names for the icons that are used most. */
export const isCommonIcon = (icon: string): icon is IconName =>
  (ICON_NAMES as readonly string[]).includes(icon)

/** Whether it is written like an icon's name. The Worker checks that there is such an icon. */
export const isIconName = (icon: string) => /^[a-z][a-z0-9-]*$/.test(icon)

/** An emoji, and not words. */
export const isEmoji = (icon: string) =>
  icon.length <= MAX_EMOJI && !/[\p{L}\s<>&]/u.test(icon) && /\p{Emoji}/u.test(icon)

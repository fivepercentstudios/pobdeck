/** The flags of England, Scotland and Wales are written with letters that cannot be seen. */
const FLAG = /\u{1F3F4}[\u{E0030}-\u{E0039}\u{E0061}-\u{E007A}]{3,6}\u{E007F}/gu
/**
 * Letters, marks and spaces that cannot be seen, and those that change the order of the text. Some
 * scripts and emoji need the joiners, but never three in a row.
 */
const HIDDEN =
  /[\u{E0000}-\u{E007F}\u{AD}\u{61C}\u{180E}\u{200B}\u{202A}-\u{202E}\u{2060}-\u{206F}\u{FEFF}\u{115F}\u{1160}\u{3164}\u{FFA0}\u{0}-\u{8}\u{B}\u{C}\u{E}-\u{1F}\u{7F}-\u{9F}]|[\u{200C}-\u{200F}\u{FE00}-\u{FE0F}\u{E0100}-\u{E01EF}]{3}/u

/** Whether some of the text cannot be seen, so that the owner would not know they are sending it. */
export const hasHidden = (text: string) => HIDDEN.test(text.replace(FLAG, ''))

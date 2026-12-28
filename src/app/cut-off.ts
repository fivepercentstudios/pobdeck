import { useLayoutEffect, useRef, useState } from 'react'

// Browsers round sizes, and that must not hide anything.
const ROUNDING = 1

/** Where an item ends, without the space that keeps it from the next. */
function contentEnd(item: Element) {
  const inner = item.lastElementChild ?? item
  return inner.getBoundingClientRect().bottom - parseFloat(getComputedStyle(inner).paddingBottom)
}

/**
 * For a list in a widget that has a button instead of a scroll bar. Hides the items that do not
 * fit, so that they are not cut in half, and says whether there are any. They keep their place, so
 * hiding them does not change what fits.
 */
export function useCutOff(on: boolean) {
  const body = useRef<HTMLDivElement>(null)
  const [isCut, setCut] = useState(false)

  useLayoutEffect(() => {
    const box = body.current
    const content = box?.firstElementChild
    const widget = box?.parentElement
    if (!on || !box || !content || !widget) return
    const measure = () => {
      const { paddingBottom, borderBottomWidth } = getComputedStyle(widget)
      const edge = parseFloat(paddingBottom) + parseFloat(borderBottomWidth)
      // The room there is without the button, so that the button cannot be what makes it needed.
      const end = widget.getBoundingClientRect().bottom - edge + ROUNDING
      const cut = [...content.children].some((part) => part.getBoundingClientRect().bottom > end)
      const last = box.getBoundingClientRect().bottom + ROUNDING
      const mine = (part: Element) => !part.closest('dialog')
      for (const [index, item] of [...content.querySelectorAll('li')].filter(mine).entries()) {
        // Part of the first is better than none.
        item.toggleAttribute('data-cut', cut && index > 0 && contentEnd(item) > last)
      }
      // A group's name goes too if none of its items fit.
      for (const group of [...content.querySelectorAll('section')].filter(mine)) {
        group.toggleAttribute(
          'data-cut',
          !!group.querySelector('li') && !group.querySelector('li:not([data-cut])'),
        )
      }
      setCut(cut)
    }
    measure()
    // The button makes the body shorter, so this runs again when it comes and goes.
    const sizes = new ResizeObserver(measure)
    for (const part of [widget, box, ...content.children]) sizes.observe(part)
    const changes = new MutationObserver(() => {
      for (const part of content.children) sizes.observe(part)
      measure()
    })
    changes.observe(content, { childList: true, characterData: true, subtree: true })
    return () => {
      sizes.disconnect()
      changes.disconnect()
      for (const part of content.querySelectorAll('[data-cut]')) part.removeAttribute('data-cut')
    }
  }, [on])
  return { body, isCut: on && isCut }
}

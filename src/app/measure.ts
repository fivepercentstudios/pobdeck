import { useLayoutEffect, useState, type RefObject } from 'react'

/** One layout unit is `--pds-space-1`, a quarter of the page's base text size. */
const UNITS_PER_REM = 4
const unitInPixels = () =>
  parseFloat(getComputedStyle(document.documentElement).fontSize) / UNITS_PER_REM
// Browsers round sizes, and that must not add a unit.
const ROUNDING = 0.05

/**
 * How tall each widget would be if it showed all of its content, in layout units. A widget that
 * has nothing in it yet is left out, and one that should not be shown has no height.
 */
export function useNaturalHeights(
  grid: RefObject<HTMLElement | null>,
  /** Changes when the set of widgets does. */
  key: string,
  editing: boolean,
): Record<string, number> {
  const [heights, setHeights] = useState<Record<string, number>>({})

  useLayoutEffect(() => {
    const root = grid.current
    if (!root) return
    const measure = () => {
      const unit = unitInPixels()
      const next: Record<string, number> = {}
      for (const item of root.querySelectorAll<HTMLElement>('[data-widget]')) {
        const body = item.querySelector<HTMLElement>('.deck-widget-body')!
        const content = body.firstElementChild!
        // Content that is told to fill the widget can still be taller than it.
        const inner =
          item.dataset.height === 'fit'
            ? content.getBoundingClientRect().height
            : content.scrollHeight
        // A widget can ask to be left out, except while the dashboard is being arranged.
        if (!editing && content.querySelector('[data-hides-widget]')) {
          next[item.dataset.widget!] = 0
          continue
        }
        if (inner === 0) continue
        const around = item.getBoundingClientRect().height - body.getBoundingClientRect().height
        next[item.dataset.widget!] = Math.ceil((around + inner) / unit - ROUNDING)
      }
      setHeights((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
    }
    measure()
    const sizes = new ResizeObserver(measure)
    for (const item of root.querySelectorAll('[data-widget], .deck-widget-body > *')) {
      sizes.observe(item)
    }
    const content = new MutationObserver(measure)
    content.observe(root, { childList: true, characterData: true, subtree: true })
    return () => {
      sizes.disconnect()
      content.disconnect()
    }
  }, [grid, key, editing])
  return heights
}

/** How far down the grid can go without the page having to scroll, in layout units. */
export function useFoot(grid: RefObject<HTMLElement | null>): number {
  const [foot, setFoot] = useState(0)

  useLayoutEffect(() => {
    const root = grid.current
    const page = root?.closest<HTMLElement>('.deck-app')
    if (!root || !page) return
    const measure = () => {
      const top = root.getBoundingClientRect().top + window.scrollY
      const free =
        document.documentElement.clientHeight -
        top -
        parseFloat(getComputedStyle(page).paddingBottom)
      setFoot(Math.floor(free / unitInPixels() + ROUNDING))
    }
    measure()
    // The page changes size when something above the grid does.
    const sizes = new ResizeObserver(measure)
    sizes.observe(page)
    window.addEventListener('resize', measure)
    return () => {
      sizes.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [grid])
  return foot
}

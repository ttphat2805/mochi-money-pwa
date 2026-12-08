/**
 * Scroll a focused field into the middle of its scroll container once the
 * on-screen keyboard has opened and the sheet has resized.
 *
 * Scrolls only `container` (not `scrollIntoView`), which would also scroll
 * ancestors such as the pinned #root on iOS and make the whole UI jump.
 */
export function revealFieldInContainer(
  field: HTMLElement,
  container: HTMLElement,
  delayMs = 320,
): () => void {
  const timer = setTimeout(() => {
    if (document.activeElement !== field) return
    const c = container.getBoundingClientRect()
    const f = field.getBoundingClientRect()
    const fullyVisible = f.top >= c.top + 8 && f.bottom <= c.bottom - 8
    if (fullyVisible) return
    const target = container.scrollTop + (f.top - c.top) - (c.height - f.height) / 2
    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
  }, delayMs)
  return () => clearTimeout(timer)
}

/** True for elements that open the on-screen keyboard */
export function isTextField(el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement {
  return (
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'submit'].includes(el.type))
  )
}

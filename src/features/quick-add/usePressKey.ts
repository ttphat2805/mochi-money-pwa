import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

const REPEAT_DELAY_MS = 420
const REPEAT_EVERY_MS = 80

/**
 * Handlers that make a numpad key act the moment it is touched, like the
 * system keypad. `click` only fires on release, and browsers drop it when a
 * second finger is already down, so fast two-thumb typing lost digits.
 * `repeat`: keeps firing while held (delete).
 */
export function usePressKey() {
  const latest = useRef<() => void>(() => {})
  const pressed = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const stop = useCallback(() => clearTimeout(timer.current), [])
  useEffect(() => stop, [stop])

  return (action: () => void, { repeat = false } = {}) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return
      pressed.current = true
      stop()
      action()
      if (!repeat) return
      latest.current = action
      const again = () => {
        latest.current()
        timer.current = setTimeout(again, REPEAT_EVERY_MS)
      }
      timer.current = setTimeout(again, REPEAT_DELAY_MS)
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: () => {
      pressed.current = false
      stop()
    },
    // Keyboards and screen readers click without a pointer press. `detail`
    // is 0 for those, so a real tap is never counted twice.
    onClick: (e: MouseEvent) => {
      if (!pressed.current && e.detail === 0) action()
      pressed.current = false
    },
  })
}

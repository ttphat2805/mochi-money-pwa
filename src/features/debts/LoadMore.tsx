import { useEffect, useRef, type RefObject } from 'react'

/** Invisible marker after a long list: asks for more rows shortly before the user scrolls to the end. */
export function LoadMore({ scrollRef, onLoad }: { scrollRef: RefObject<HTMLElement | null>; onLoad: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onLoad(), {
      root: scrollRef.current,
      rootMargin: '0px 0px 500px 0px',
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [scrollRef, onLoad])

  return <div ref={ref} className="h-px" aria-hidden />
}

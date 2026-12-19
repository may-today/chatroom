import { useEffect, useLayoutEffect, useRef, useState, type UIEvent } from 'react'
import type { ChatLine } from './chat-client'

const BOTTOM_THRESHOLD_PX = 100

/**
 * Terminal-style scrolling: stays pinned to the bottom while content grows (intro animation, new lines),
 * counts lines that arrive while the reader has scrolled up, and keeps the viewport still when older lines are prepended.
 */
export function useAutoScroll(lines: ChatLine[]) {
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const previous = useRef<{ height: number; firstKey?: string; lastKey?: string }>({ height: 0 })
  const [atBottom, setAtBottom] = useState(true)
  const [unread, setUnread] = useState(0)

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget
    const bottom = el.scrollTop + el.clientHeight >= el.scrollHeight - BOTTOM_THRESHOLD_PX
    pinned.current = bottom
    setAtBottom(bottom)
    if (bottom) setUnread(0)
  }

  useEffect(() => {
    const container = containerRef.current
    const content = contentRef.current
    if (!container || !content) return
    const observer = new ResizeObserver(() => {
      if (pinned.current) container.scrollTop = container.scrollHeight
      previous.current.height = container.scrollHeight
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const prev = previous.current
    const firstKey = lines[0]?.key
    const lastKey = lines.at(-1)?.key
    const prepended = prev.firstKey !== undefined && firstKey !== prev.firstKey && lines.some((l) => l.key === prev.firstKey)
    if (prepended) container.scrollTop += container.scrollHeight - prev.height
    else if (lastKey !== prev.lastKey && !pinned.current) {
      const since = lines.findLastIndex((l) => l.key === prev.lastKey)
      // Previous tail gone (last message deleted, log replaced on close/reconnect): nothing countable arrived.
      if (since >= 0) setUnread((n) => n + lines.length - 1 - since)
    }
    previous.current = { height: container.scrollHeight, firstKey, lastKey }
  }, [lines])

  const scrollToBottom = () => {
    const container = containerRef.current
    if (!container) return
    pinned.current = true
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
  }

  return { containerRef, contentRef, onScroll, atBottom, unread, scrollToBottom }
}

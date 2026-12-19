import { useEffect, useRef, useState } from 'react'
import type { ChatMessage, ChatUser } from '../../shared/protocol'
import type { ChatLine } from './chat-client'

const TITLE = '「透露」聊天室'

/** Someone else's message that @-mentions me by name. */
export function mentionsMe(msg: ChatMessage, me: ChatUser): boolean {
  return msg.text.includes(`@${me.name}`) && (msg.user.name !== me.name || msg.user.suffix !== me.suffix)
}

/** While the tab is in the background, counts mentions of `me` into the title: "(2) 「透露」聊天室". */
export function useMentionTitle(lines: ChatLine[], me: ChatUser) {
  const [count, setCount] = useState(0)
  const lastKey = useRef(lines.at(-1)?.key)

  useEffect(() => {
    const since = lines.findLastIndex((l) => l.key === lastKey.current)
    lastKey.current = lines.at(-1)?.key
    if (!document.hidden || since < 0) return
    const added = lines.slice(since + 1).filter((l) => l.kind === 'chat' && mentionsMe(l.msg, me)).length
    if (added > 0) setCount((n) => n + added)
  }, [lines, me])

  useEffect(() => {
    const reset = () => {
      if (!document.hidden) setCount(0)
    }
    document.addEventListener('visibilitychange', reset)
    return () => document.removeEventListener('visibilitychange', reset)
  }, [])

  useEffect(() => {
    document.title = count > 0 ? `(${count}) ${TITLE}` : TITLE
    return () => {
      document.title = TITLE
    }
  }, [count])
}

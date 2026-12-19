import type { ChatUser } from '../../shared/protocol'
import { chatClient, type ChatState } from '../lib/chat-client'
import { useAutoScroll } from '../lib/use-auto-scroll'
import { Box } from './Box'
import { MessageLog } from './MessageLog'
import { ScrollToBottom } from './ScrollToBottom'
import { SendBox } from './SendBox'

/** The chat pane and the prompt pane; the function-key bar slots between them on phones (flex order). */
export function Room({ state, user }: { state: ChatState; user: ChatUser }) {
  const scroll = useAutoScroll(state.lines)

  const handleSend = (text: string) => {
    const sent = chatClient.send(text)
    if (sent) scroll.scrollToBottom()
    return sent
  }

  return (
    <>
      <Box title="聊天室 · 端口 5525" className="order-1 mx-2 mt-4 flex min-h-0 flex-1 flex-col sm:mx-3">
        <div ref={scroll.containerRef} onScroll={scroll.onScroll} className="flex-1 overflow-x-hidden overflow-y-scroll pt-3 pb-2">
          <div ref={scroll.contentRef}>
            <MessageLog
              lines={state.lines}
              hasMore={state.hasMore}
              loadingOlder={state.loadingOlder}
              onLoadOlder={() => void chatClient.loadOlder()}
            />
          </div>
        </div>
        {!scroll.atBottom && <ScrollToBottom unread={scroll.unread} onClick={scroll.scrollToBottom} />}
      </Box>
      <Box title="发言" className="order-3 mx-2 mt-4 mb-2 sm:mx-3">
        <SendBox
          user={user}
          status={state.status}
          rejection={state.rejection}
          roomOpen={state.roomOpen}
          cooldownUntil={state.cooldownUntil}
          onSend={handleSend}
        />
      </Box>
    </>
  )
}

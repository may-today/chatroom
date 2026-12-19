import type { ChatUser } from '../../shared/protocol'
import { chatClient, type ChatState } from '../lib/chat-client'
import { useMentionTitle } from '../lib/mention'
import { useAutoScroll } from '../lib/use-auto-scroll'
import { Box } from './Box'
import { ClosedScreen } from './ClosedScreen'
import { MessageLog } from './MessageLog'
import { ScrollToBottom } from './ScrollToBottom'
import { SendBox } from './SendBox'
import { Sidebar } from './Sidebar'

/**
 * The chat pane, the prompt pane and (≥lg) the sidebar in a grid. Below lg the wrapper is `display: contents`,
 * so the panes join the terminal's flex column and the function-key bar can slot between them on phones.
 */
export function Room({ state, user, playing }: { state: ChatState; user: ChatUser; playing: boolean }) {
  const scroll = useAutoScroll(state.lines)
  useMentionTitle(state.lines, user)

  const handleSend = (text: string) => {
    const sent = chatClient.send(text)
    if (sent) scroll.scrollToBottom()
    return sent
  }

  return (
    <div className="contents lg:order-1 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_17rem] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-3 lg:pr-3">
      <Box
        title="聊天室 · 端口 5525"
        className="order-1 mx-2 mt-4 flex min-h-0 flex-1 flex-col sm:mx-3 lg:col-start-1 lg:row-start-1 lg:mr-0"
      >
        <div ref={scroll.containerRef} onScroll={scroll.onScroll} className="flex-1 overflow-x-hidden overflow-y-scroll pt-3 pb-2">
          <div ref={scroll.contentRef}>
            <MessageLog
              lines={state.lines}
              me={user}
              timeZone={state.schedule?.timeZone}
              hasMore={state.hasMore}
              loadingOlder={state.loadingOlder}
              onLoadOlder={() => void chatClient.loadOlder()}
            />
          </div>
        </div>
        {!scroll.atBottom && <ScrollToBottom unread={scroll.unread} onClick={scroll.scrollToBottom} />}
        {/* Over the log rather than instead of it, so the scroll container stays mounted for useAutoScroll. */}
        {!state.roomOpen && (
          <div className="absolute inset-0 flex overflow-y-auto bg-black p-3">
            <ClosedScreen nextChange={state.nextChange} hours={state.schedule?.hours} timeZone={state.schedule?.timeZone} />
          </div>
        )}
      </Box>
      <Box title="发言" className="order-3 mx-2 mt-4 mb-2 sm:mx-3 lg:col-start-1 lg:row-start-2 lg:mr-0">
        <SendBox
          user={user}
          status={state.status}
          rejection={state.rejection}
          roomOpen={state.roomOpen}
          cooldownUntil={state.cooldownUntil}
          onSend={handleSend}
        />
      </Box>
      <Sidebar state={state} playing={playing} />
    </div>
  )
}

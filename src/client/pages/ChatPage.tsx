import { useEffect, useState, useSyncExternalStore } from 'react'
import { Footer } from '../components/Footer'
import { Hero } from '../components/Hero'
import { HeroInfo } from '../components/HeroInfo'
import { Login } from '../components/Login'
import { MessageLog } from '../components/MessageLog'
import { ScrollToBottom } from '../components/ScrollToBottom'
import { SendBox } from '../components/SendBox'
import { WelcomeAlert } from '../components/WelcomeAlert'
import { bgm } from '../lib/bgm'
import { chatClient } from '../lib/chat-client'
import { useAutoScroll } from '../lib/use-auto-scroll'
import { useMediaQuery } from '../lib/use-media-query'

export function ChatPage() {
  const state = useSyncExternalStore(chatClient.subscribe, chatClient.getSnapshot)
  const wide = useMediaQuery('(min-width: 640px)')
  const [heroDone, setHeroDone] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const scroll = useAutoScroll(state.lines)
  const joined = state.user !== null

  useEffect(() => {
    void chatClient.refreshOnline()
    const start = () => bgm.startIfIdle()
    document.addEventListener('click', start, { once: true })
    return () => document.removeEventListener('click', start)
  }, [])

  const handleLogin = (name: string) => {
    chatClient.connect(name)
    bgm.playJoinSequence()
  }

  const handleSend = (text: string) => {
    const sent = chatClient.send(text)
    if (sent) scroll.scrollToBottom()
    return sent
  }

  return (
    <main className="flex flex-col w-screen h-svh bg-black whitespace-pre-wrap overflow-hidden">
      <p className="px-4 pt-2 pb-1">
        <span>欢迎光临 </span>
        <span className="text-ansi-red">5525 回到那一天</span>
        <span>（目前共有</span>
        <span className="text-ansi-cyan">{state.online ?? 0}</span>
        <span>人上线）</span>
      </p>
      <div ref={scroll.containerRef} onScroll={scroll.onScroll} className="relative flex-1 overflow-y-scroll overflow-x-hidden pb-4">
        <div ref={scroll.contentRef}>
          <Login status={state.status} user={state.user} rejection={state.rejection} onSubmit={handleLogin} />
          {joined && (
            <>
              <div className="flex flex-col sm:flex-row mb-4">
                <Hero onDone={() => setHeroDone(true)} />
                {(wide || heroDone) && <HeroInfo onDone={() => setIntroDone(true)} />}
              </div>
              {introDone && (
                <MessageLog
                  lines={state.lines}
                  hasMore={state.hasMore}
                  loadingOlder={state.loadingOlder}
                  onLoadOlder={() => void chatClient.loadOlder()}
                />
              )}
            </>
          )}
        </div>
      </div>
      {state.user && introDone && (
        <>
          {!scroll.atBottom && <ScrollToBottom unread={scroll.unread} onClick={scroll.scrollToBottom} />}
          <SendBox
            user={state.user}
            status={state.status}
            roomOpen={state.roomOpen}
            cooldownUntil={state.cooldownUntil}
            onSend={handleSend}
          />
          {state.welcomeNotice && <WelcomeAlert message={state.welcomeNotice} />}
        </>
      )}
      <Footer />
    </main>
  )
}

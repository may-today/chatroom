import { useEffect, useState } from 'react'
import type { ChatState } from '../lib/chat-client'
import { formatClock, useNow } from '../lib/time'
import { useMediaQuery } from '../lib/use-media-query'
import { Hero } from './Hero'
import { ClosedScreen } from './ClosedScreen'
import { HeroInfo } from './HeroInfo'
import { Login } from './Login'
import { Username } from './Username'

const DIAL_STEP_MS = 350
const TICKER_MS = 4000

/** Set once the intro has started in this page; reloads reset it. */
let introPlayed = false

/** The lobby: modem log, the MV's welcome screen, live room status, and the name prompt pinned at the bottom. */
export function Splash({ state, onLogin }: { state: ChatState; onLogin: (name: string) => void }) {
  const wide = useMediaQuery('(min-width: 640px)')
  // The modem and the art play on every page load; coming back from the room shows them at once.
  const [instant] = useState(() => introPlayed)
  const host = location.hostname
  const dial = [
    'ATDT 5525',
    'CONNECT 33600/ARQ/V34/LAPM/V42BIS',
    `Trying ${host}...`,
    `Connected to ${host}.`,
    "Escape character is '^]'.",
  ]
  // One step per dial line, plus one more that clears the screen once the connection is up.
  const [dialed, setDialed] = useState(instant ? dial.length + 1 : 0)
  const cleared = dialed > dial.length
  const [heroDone, setHeroDone] = useState(instant)

  useEffect(() => {
    if (instant) return
    introPlayed = true
    const timers = Array.from({ length: dial.length + 1 }, (_, i) => setTimeout(() => setDialed(i + 1), DIAL_STEP_MS * (i + 1)))
    return () => timers.forEach(clearTimeout)
  }, [instant, dial.length])

  return (
    <div className="order-1 flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pt-2">
        {cleared ? (
          <>
            <p className="px-4">
              欢迎光临 <span className="text-ansi-red">5525 回到那一天</span>（目前共有
              <span className="text-ansi-cyan">{state.online ?? 0}</span>人上线）
            </p>
            <div className="mb-4 flex flex-col sm:flex-row sm:justify-center">
              <Hero instant={instant} onDone={() => setHeroDone(true)} />
              {(wide || heroDone) && <HeroInfo instant={instant} />}
            </div>
          </>
        ) : (
          <div className="px-4 text-zinc-500">
            {dial.slice(0, dialed).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
      </div>
      <LiveStrip state={state} />
      {state.roomOpen ? (
        <Login status={state.status} user={state.user} rejection={state.rejection} onSubmit={onLogin} />
      ) : (
        <div className="flex px-4 pt-5 pb-2">
          <ClosedScreen nextChange={state.nextChange} hours={state.schedule?.hours} timeZone={state.schedule?.timeZone} />
        </div>
      )}
    </div>
  )
}

/** One line of what is happening in the room right now, readable before joining. */
function LiveStrip({ state }: { state: ChatState }) {
  const { schedule, roomOpen, nextChange, online, preview } = state
  const now = useNow(TICKER_MS)
  const latest = preview.length > 0 ? preview[Math.floor(now / TICKER_MS) % preview.length] : null

  return (
    <div className="mx-4 flex flex-wrap gap-x-5 border-y border-zinc-800 py-1 text-sm">
      {schedule === null ? (
        <span className="text-zinc-500">◌ 读取站台状态…</span>
      ) : (
        <>
          {roomOpen ? (
            <span>
              <span className="text-ansi-green">● 营业中</span>
              {nextChange !== null && ` · 至 ${formatClock(nextChange, schedule.timeZone)}`}
            </span>
          ) : (
            <span>
              <span className="text-ansi-red">○ 打烊中</span>
              {nextChange !== null && ` · ${formatClock(nextChange, schedule.timeZone)} 开站`}
            </span>
          )}
          <span>
            目前 <span className="text-ansi-cyan">{online ?? 0}</span> 人上线
          </span>
          {roomOpen && (
            <span className="min-w-0 flex-1 truncate">
              最新：
              {latest ? (
                <>
                  <Username user={latest.user} />：{latest.text}
                </>
              ) : (
                <span className="text-zinc-500">还没有人发言</span>
              )}
            </span>
          )}
        </>
      )}
    </div>
  )
}


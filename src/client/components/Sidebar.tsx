import { useEffect, useRef } from 'react'
import type { ChatMessage } from '../../shared/protocol'
import { bgm } from '../lib/bgm'
import type { ChatLine, ChatState } from '../lib/chat-client'
import { formatClock, formatDuration, useNow } from '../lib/time'
import { useMediaQuery } from '../lib/use-media-query'
import { CHRISTMAS } from '../lib/holiday'
import { Box } from './Box'
import { Tree } from './Christmas'
import { MAYDAY_LOGO } from './HeroInfo'
import { Username } from './Username'

const PANE = 'px-3 pt-4 pb-2'
/** Cells in the opening-hours bar; the clock row below is `w-[16ch]` to match. */
const BAR_CELLS = 16
const BLOCKS = ' ▁▂▃▄▅▆▇█'
const SPECTRUM_BARS = 16
const SPECTRUM_FRAME_MS = 66
/** Two rows of blank bars: the spectrum at rest. */
const SPECTRUM_IDLE = [' '.repeat(SPECTRUM_BARS), '▁'.repeat(SPECTRUM_BARS)]
const RECENT_SPEAKERS = 6

/** The room's right column on wide screens: the station mark above the live panes. */
export function Sidebar({ state, playing }: { state: ChatState; playing: boolean }) {
  return (
    <aside aria-label="站台资讯" className="hidden min-h-0 flex-col gap-5 overflow-y-auto pt-4 pb-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex">
      <div className="text-center text-sm leading-snug">
        <pre aria-hidden="true" className="font-mono">
          {MAYDAY_LOGO.join('\n')}
        </pre>
        <p className="mt-1 text-ansi-green">Since 1997.3.29</p>
      </div>
      {CHRISTMAS && (
        <div className="flex flex-col items-center text-sm">
          <Tree />
          <p className="mt-1 text-ansi-red">Merry Christmas</p>
        </div>
      )}
      <StationInfo state={state} playing={playing} />
    </aside>
  )
}

/** Opening hours, music and recent speakers; the sidebar on wide screens, a drawer on narrow ones. */
export function StationInfo({ state, playing }: { state: ChatState; playing: boolean }) {
  return (
    <>
      <HoursPane state={state} />
      <MusicPane playing={playing} />
      <SpeakersPane lines={state.lines} />
    </>
  )
}

function HoursPane({ state }: { state: ChatState }) {
  const { roomOpen, lastChange, nextChange, schedule } = state
  const now = useNow(1000)
  const timeZone = schedule?.timeZone

  return (
    <Box title="营业时间" className={`${PANE} text-sm`}>
      {nextChange === null ? (
        <p>
          <span className="text-ansi-green">● 全天营业</span> · 站台时间 {formatClock(now, timeZone)}
        </p>
      ) : roomOpen ? (
        <>
          {lastChange !== null && <HoursBar from={lastChange} to={nextChange} now={now} timeZone={timeZone} />}
          <p className="mt-1">
            距打烊 <span className="text-ansi-yellow">{formatDuration(nextChange - now)}</span>
          </p>
        </>
      ) : (
        <p>
          <span className="text-ansi-red">○ 打烊中</span> · 距开站 <span className="text-ansi-yellow">{formatDuration(nextChange - now)}</span>
        </p>
      )}
    </Box>
  )
}

function HoursBar({ from, to, now, timeZone }: { from: number; to: number; now: number; timeZone: string | undefined }) {
  const progress = Math.min(1, Math.max(0, (now - from) / (to - from)))
  const filled = Math.round(progress * BAR_CELLS)
  return (
    <div>
      <p className="font-mono" role="img" aria-label={`营业已过 ${Math.round(progress * 100)}%`}>
        <span className="text-ansi-green">{'█'.repeat(filled)}</span>
        <span className="text-zinc-500">{'░'.repeat(BAR_CELLS - filled)}</span>
        <span className="ml-2">{Math.round(progress * 100)}%</span>
      </p>
      {/* Same mono cells as the bar, so the two clocks sit under its ends. */}
      <p className="flex w-[16ch] justify-between font-mono text-zinc-400">
        <span>{formatClock(from, timeZone)}</span>
        <span>{formatClock(to, timeZone)}</span>
      </p>
    </div>
  )
}

/** Track, position and a two-row block spectrum drawn straight into the DOM at ~15 fps while playing. */
function MusicPane({ playing }: { playing: boolean }) {
  const topRef = useRef<HTMLSpanElement>(null)
  const bottomRef = useRef<HTMLSpanElement>(null)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  useNow(playing ? 1000 : null)
  const position = bgm.position()

  useEffect(() => {
    const top = topRef.current
    const bottom = bottomRef.current
    if (!playing || reducedMotion || !top || !bottom) return
    const bins = new Uint8Array(32)
    let last = 0
    let frame = requestAnimationFrame(tick)
    function tick(t: number) {
      frame = requestAnimationFrame(tick)
      if (t - last < SPECTRUM_FRAME_MS || !top || !bottom || !bgm.readSpectrum(bins)) return
      last = t
      let upper = ''
      let lower = ''
      for (let i = 0; i < SPECTRUM_BARS; i++) {
        // Bin 0 is DC; 16 bins from 1 cover roughly 0.7–11 kHz.
        const level = Math.round((bins[i + 1] / 255) * 16)
        upper += BLOCKS[Math.max(0, level - 8)]
        lower += BLOCKS[Math.min(8, level)]
      }
      top.textContent = upper
      bottom.textContent = lower
    }
    return () => {
      cancelAnimationFrame(frame)
      top.textContent = SPECTRUM_IDLE[0]
      bottom.textContent = SPECTRUM_IDLE[1]
    }
  }, [playing, reducedMotion])

  return (
    <Box title="正在播放" className={`${PANE} text-sm`}>
      <p>透露 - 五月天（8bit）</p>
      <p aria-hidden="true" className="my-2 font-mono text-xl leading-none text-ansi-green">
        <span ref={topRef}>{SPECTRUM_IDLE[0]}</span>
        {'\n'}
        <span ref={bottomRef}>{SPECTRUM_IDLE[1]}</span>
      </p>
      <p className="flex justify-between">
        <span>
          {playing ? '▶' : '‖'} {position ? formatDuration(position.current * 1000).slice(3) : '00:00'} /{' '}
          {position && Number.isFinite(position.duration) ? formatDuration(position.duration * 1000).slice(3) : '--:--'}
        </span>
        <span className="hidden text-zinc-500 sm:inline">F2 {playing ? '暂停' : '播放'}</span>
      </p>
    </Box>
  )
}

function SpeakersPane({ lines }: { lines: ChatLine[] }) {
  const now = useNow(15_000)
  const recent: ChatMessage[] = []
  const seen = new Set<string>()
  for (let i = lines.length - 1; i >= 0 && recent.length < RECENT_SPEAKERS; i--) {
    const line = lines[i]
    if (line.kind !== 'chat') continue
    const id = `${line.msg.user.name}#${line.msg.user.suffix}`
    if (seen.has(id)) continue
    seen.add(id)
    recent.push(line.msg)
  }

  return (
    <Box title="最近发言" className={`${PANE} text-sm`}>
      {recent.length === 0 ? (
        <p className="text-zinc-500">还没有人发言</p>
      ) : (
        <ul className="space-y-1">
          {recent.map((msg) => {
            const minutes = Math.floor((now - msg.ts) / 60_000)
            return (
              <li key={`${msg.user.name}#${msg.user.suffix}`} className="flex justify-between gap-3">
                <span className="truncate">
                  <Username user={msg.user} />
                </span>
                <span className="shrink-0 text-zinc-500">
                  {minutes < 1 ? '刚刚' : minutes < 60 ? `${minutes} 分钟前` : `${Math.floor(minutes / 60)} 小时前`}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Box>
  )
}
